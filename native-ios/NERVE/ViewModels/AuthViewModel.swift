import Foundation
import LocalAuthentication
import SwiftUI

struct NervePendingRegistration: Codable {
    let email: String
    let fullName: String
    let specialty: String
    let licenseNumber: String
    let clinicName: String
    let whatsappPhone: String
}

private struct NerveAnyJSON: Decodable {
    init(from decoder: Decoder) throws { }
}

@MainActor
final class AuthViewModel: ObservableObject {
    @Published var isAuthenticated = false
    @Published var isCheckingSession = true
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var successMessage: String?
    @Published var backendStatus: String?

    @Published var emailInput = ""
    @Published var passwordInput = ""
    @Published var registerStep = 1
    @Published var regFullName = ""
    @Published var regEmail = ""
    @Published var regPassword = ""
    @Published var regSpecialty = ""
    @Published var regCedula = ""
    @Published var regClinicName = ""
    @Published var regWhatsAppPhone = ""
    @Published var currentDoctor: DoctorProfileModel?

    private let pendingKey = "nerve_pending_registration_v2"
    private var pending: NervePendingRegistration? {
        get {
            guard let data = UserDefaults.standard.data(forKey: pendingKey) else { return nil }
            return try? JSONDecoder().decode(NervePendingRegistration.self, from: data)
        }
        set {
            if let value = newValue, let data = try? JSONEncoder().encode(value) {
                UserDefaults.standard.set(data, forKey: pendingKey)
            } else {
                UserDefaults.standard.removeObject(forKey: pendingKey)
            }
        }
    }

    init() {
        // Clear legacy insecure access marker. Only a valid Supabase session can grant entry.
        UserDefaults.standard.removeObject(forKey: "nerve_is_authenticated")
        Task { await restoreSession() }
    }

    private func restoreSession() async {
        defer { isCheckingSession = false }
        guard SupabaseManager.shared.hasSavedSession else { return }
        do {
            let user = try await SupabaseManager.shared.restoreVerifiedSession()
            if let profile = await fetchDoctorProfile(userId: user.id) {
                currentDoctor = profile
                isAuthenticated = true
                Task { await StoreKitManager.shared.identify(userID: user.id) }
            }
        } catch {
            SupabaseManager.shared.clearSession()
            isAuthenticated = false
        }
    }

    private func fetchDoctorProfile(userId: String) async -> DoctorProfileModel? {
        // Never enumerate doctor profiles by email: tenant context comes from auth.uid().
        guard let encodedId = userId.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) else { return nil }
        let list: [DoctorProfileModel]? = try? await SupabaseManager.shared.request(
            endpoint: "doctor_profiles?select=*&user_id=eq.\(encodedId)&limit=1"
        )
        return list?.first
    }

    private func finalizeSignedInUser(_ user: NerveAuthUser) async throws {
        if await fetchDoctorProfile(userId: user.id) == nil, let draft = pending,
           draft.email.caseInsensitiveCompare(user.email ?? "") == .orderedSame {
            try await createTenant(for: user, draft: draft)
        }
        guard let profile = await fetchDoctorProfile(userId: user.id) else {
            throw NSError(domain: "NERVE.Auth", code: 404, userInfo: [
                NSLocalizedDescriptionKey: "Tu usuario existe, pero no tiene un consultorio asociado. Revisa la configuración de tu cuenta."
            ])
        }
        currentDoctor = profile
        isAuthenticated = true
        Task { await StoreKitManager.shared.identify(userID: user.id) }
        pending = nil
    }

    func login() async {
        let email = emailInput.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard !email.isEmpty, !passwordInput.isEmpty else {
            errorMessage = "Ingresa tu correo y contraseña."
            return
        }
        isLoading = true
        errorMessage = nil
        successMessage = nil
        defer { isLoading = false }
        do {
            let user = try await SupabaseManager.shared.signIn(email: email, password: passwordInput)
            passwordInput = ""
            try await finalizeSignedInUser(user)
        } catch {
            isAuthenticated = false
            errorMessage = error.localizedDescription
        }
    }

    func authenticateWithFaceID() {
        guard SupabaseManager.shared.hasSavedSession else {
            errorMessage = "Primero inicia sesión con tu contraseña para activar Face ID."
            return
        }
        let context = LAContext()
        var reasonError: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &reasonError) else {
            errorMessage = "Face ID no está disponible en este dispositivo."
            return
        }
        context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics,
                               localizedReason: "Desbloquea tu sesión de NERVE") { success, _ in
            Task { @MainActor in
                guard success else {
                    self.errorMessage = "No se completó la autenticación biométrica."
                    return
                }
                self.isLoading = true
                defer { self.isLoading = false }
                do {
                    let user = try await SupabaseManager.shared.restoreVerifiedSession()
                    try await self.finalizeSignedInUser(user)
                } catch {
                    self.errorMessage = error.localizedDescription
                }
            }
        }
    }

    private func createTenant(for user: NerveAuthUser, draft: NervePendingRegistration) async throws {
        let clinic = draft.clinicName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            ? "Consultorio \(draft.fullName)" : draft.clinicName
        // Backend trusts the Better Auth session and derives user/clinic IDs itself.
        try await SupabaseManager.shared.registerClinic(
            name: clinic, fullName: draft.fullName,
            specialty: draft.specialty, license: draft.licenseNumber,
            phone: draft.whatsappPhone
        )
    }

    func registerDoctorComplete() async {
        let email = regEmail.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        guard regFullName.trimmingCharacters(in: .whitespacesAndNewlines).count >= 3,
              email.contains("@"), regPassword.count >= 12 else {
            errorMessage = "Completa tu nombre, correo y una contraseña de al menos 12 caracteres."
            return
        }
        isLoading = true
        errorMessage = nil
        successMessage = nil
        defer { isLoading = false }
        let draft = NervePendingRegistration(
            email: email, fullName: regFullName, specialty: regSpecialty,
            licenseNumber: regCedula, clinicName: regClinicName,
            whatsappPhone: regWhatsAppPhone
        )
        do {
            let user = try await SupabaseManager.shared.signUp(
                email: email, password: regPassword, fullName: regFullName
            )
            pending = draft
            regPassword = ""
            if let user {
                try await finalizeSignedInUser(user)
            } else {
                emailInput = email
                successMessage = "Cuenta solicitada. Revisa tu correo, confirma tu dirección y después inicia sesión para terminar la configuración."
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func loadDoctorProfileAsync(email: String? = nil) async {
        guard let userId = SupabaseManager.shared.signedInUserId else { return }
        currentDoctor = await fetchDoctorProfile(userId: userId)
    }

    func updateAnyDoctorProfile(payload: [String: Any]) async -> Bool {
        guard let doctor = currentDoctor,
              let body = try? JSONSerialization.data(withJSONObject: payload) else { return false }
        do {
            let updated: [DoctorProfileModel] = try await SupabaseManager.shared.request(
                endpoint: "doctor_profiles?id=eq.\(doctor.id)", method: "PATCH",
                headers: ["Prefer": "return=representation"], body: body
            )
            if let item = updated.first { currentDoctor = item }
            return !updated.isEmpty
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func checkBackend() async {
        backendStatus = "Comprobando..."
        guard let url = URL(string: SupabaseManager.shared.apiBaseUrl + "/api/nerve/health") else {
            backendStatus = "URL no válida"
            return
        }
        do {
            let (data, response) = try await URLSession.shared.data(from: url)
            let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
            let code = (response as? HTTPURLResponse)?.statusCode ?? 0
            backendStatus = (code == 200 && json?["status"] as? String == "ok")
                ? "Better Auth + PostgreSQL: servidor disponible"
                : "Servidor no disponible (HTTP \(code))"
        } catch {
            backendStatus = "Sin conexión: \(error.localizedDescription)"
        }
    }

    func signOut() {
        isAuthenticated = false
        currentDoctor = nil
        passwordInput = ""
        Task {
            await StoreKitManager.shared.forgetCurrentUser()
            await SupabaseManager.shared.signOut()
        }
    }
}
