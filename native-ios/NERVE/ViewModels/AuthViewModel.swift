import AuthenticationServices
import Foundation
import SwiftUI

@MainActor
final class AuthViewModel: ObservableObject {
    @Published var isAuthenticated = false
    @Published var isCheckingSession = true
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var currentDoctor: DoctorProfileModel?
    @Published var needsProfileSetup = false

    init() {
        UserDefaults.standard.removeObject(forKey: "nerve_is_authenticated")
        UserDefaults.standard.removeObject(forKey: "nerve_pending_registration_v2")
        Task { await restoreSession() }
    }

    private func restoreSession() async {
        defer { isCheckingSession = false }
        guard SupabaseManager.shared.hasSavedSession else { return }
        do {
            let user = try await SupabaseManager.shared.restoreVerifiedSession()
            try await finishAuthentication(user)
        } catch {
            isAuthenticated = false
            SupabaseManager.shared.clearSession()
        }
    }

    private func doctorProfile() async -> DoctorProfileModel? {
        let records: [DoctorProfileModel]? = try? await SupabaseManager.shared.request(
            endpoint: "doctor_profiles?select=*&limit=1"
        )
        return records?.first
    }

    private func finishAuthentication(_ user: NerveAuthUser) async throws {
        var profile = await doctorProfile()

        if profile == nil {
            // Only Better Auth's verified identity can create an account.
            // The new consultorio is private and has no public booking link.
            // All professional and clinical fields are completed later in Perfil.
            let providerName = user.name?.trimmingCharacters(in: .whitespacesAndNewlines)
            let displayName = (providerName?.isEmpty == false ? providerName : nil) ?? "Profesional de salud"
            try await SupabaseManager.shared.registerClinic(
                name: "Mi consultorio",
                fullName: displayName,
                specialty: "",
                license: "",
                phone: ""
            )
            profile = await doctorProfile()
        }
        guard let profile else {
            throw NSError(domain: "NERVE.Auth", code: 404,
                          userInfo: [NSLocalizedDescriptionKey:
                            "Tu cuenta ya está autenticada, pero no se pudo abrir el consultorio. Comprueba la conexión al servidor."])
        }
        currentDoctor = profile
        needsProfileSetup = (profile.specialty ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
            || (profile.licenseNumber ?? "").trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
        isAuthenticated = true
        errorMessage = nil
        Task { await StoreKitManager.shared.identify(userID: user.id) }
    }

    func signInWithApple(result: Result<ASAuthorization, Error>, nonce: String) async {
        guard !isLoading else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let auth = try result.get()
            guard let credential = auth.credential as? ASAuthorizationAppleIDCredential,
                  let bytes = credential.identityToken,
                  let token = String(data: bytes, encoding: .utf8),
                  !token.isEmpty else {
                throw NerveSocialLoginError.invalidAppleCredential
            }
            let user = try await SupabaseManager.shared.signInWithSocialToken(
                provider: "apple", identityToken: token, nonce: nonce
            )
            try await finishAuthentication(user)
        } catch {
            isAuthenticated = false
            let nsError = error as NSError
            if nsError.domain == ASAuthorizationError.errorDomain &&
                nsError.code == ASAuthorizationError.canceled.rawValue {
                return
            }
            errorMessage = error.localizedDescription
        }
    }

    func signInWithGoogle() async {
        guard !isLoading else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let token = try await NerveGoogleSignIn.signInToken()
            let user = try await SupabaseManager.shared.signInWithSocialToken(
                provider: "google", identityToken: token
            )
            try await finishAuthentication(user)
        } catch {
            isAuthenticated = false
            errorMessage = error.localizedDescription
        }
    }

    func loadDoctorProfileAsync(email: String? = nil) async {
        currentDoctor = await doctorProfile()
        needsProfileSetup = (currentDoctor?.specialty ?? "").isEmpty
            || (currentDoctor?.licenseNumber ?? "").isEmpty
    }

    func updateAnyDoctorProfile(payload: [String: Any]) async -> Bool {
        guard let doctor = currentDoctor,
              let body = try? JSONSerialization.data(withJSONObject: payload) else { return false }
        do {
            let updated: [DoctorProfileModel] = try await SupabaseManager.shared.request(
                endpoint: "doctor_profiles?id=eq.\(doctor.id)", method: "PATCH",
                headers: ["Prefer": "return=representation"], body: body
            )
            if let item = updated.first {
                currentDoctor = item
                needsProfileSetup = (item.specialty ?? "").isEmpty
                    || (item.licenseNumber ?? "").isEmpty
                return true
            }
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func signOut() {
        isAuthenticated = false
        currentDoctor = nil
        needsProfileSetup = false
        Task {
            await StoreKitManager.shared.forgetCurrentUser()
            NerveGoogleSignIn.signOut()
            await SupabaseManager.shared.signOut()
        }
    }
}
