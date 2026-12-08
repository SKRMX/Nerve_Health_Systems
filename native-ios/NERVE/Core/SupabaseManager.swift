import Foundation
import Security

struct NerveAuthUser: Decodable {
    let id: String
    let email: String?
    let name: String?
}

private struct NerveSessionResponse: Decodable {
    let user: NerveAuthUser?
}

private struct NerveSocialAuthResponse: Decodable {
    let user: NerveAuthUser?
    let token: String?
}

private struct NerveStoredSession: Codable {
    let token: String
    let userId: String
}

enum NerveAuthError: LocalizedError {
    case noSession
    case invalidResponse
    case unsupported

    var errorDescription: String? {
        switch self {
        case .noSession: return "La sesión de NERVE venció. Inicia sesión nuevamente."
        case .invalidResponse: return "No se pudo verificar la respuesta del servidor."
        case .unsupported: return "Esta función todavía no está conectada al nuevo backend."
        }
    }
}

// Transitional name retained for existing SwiftUI screens.
// All requests go through Better Auth and the independent NERVE PostgreSQL API.
// This client DOES NOT contact Supabase or expose SQL credentials.
final class SupabaseManager {
    static let shared = SupabaseManager()

    #if DEBUG
    #if targetEnvironment(simulator)
    let apiBaseUrl = "http://localhost:3001"
    #else
    // Physical devices authenticate over TLS against NERVE's isolated HTTPS API.
    let apiBaseUrl = "https://app.nervehealthsystems.com"
    #endif
    #else
    let apiBaseUrl = "https://app.nervehealthsystems.com"
    #endif

    private let service = "com.nervehealth.app.betterauth.v1"
    private let account = "session"
    private var session: NerveStoredSession?

    private init() { session = readSession() }

    var signedInUserId: String? { session?.userId }
    var hasSavedSession: Bool { session != nil }

    private func readSession() -> NerveStoredSession? {
        let q: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var data: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &data) == errSecSuccess,
              let bytes = data as? Data else { return nil }
        return try? JSONDecoder().decode(NerveStoredSession.self, from: bytes)
    }

    private func storeSession(_ newSession: NerveStoredSession?) {
        session = newSession
        let q: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
        SecItemDelete(q as CFDictionary)
        guard let value = newSession,
              let bytes = try? JSONEncoder().encode(value) else { return }
        var attrs = q
        attrs[kSecValueData as String] = bytes
        attrs[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(attrs as CFDictionary, nil)
    }

    private func execute(
        path: String, method: String = "GET", body: Data? = nil,
        authenticated: Bool = true
    ) async throws -> (Data, HTTPURLResponse) {
        guard let url = URL(string: apiBaseUrl + path) else { throw URLError(.badURL) }
        if authenticated && session == nil { throw NerveAuthError.noSession }
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.timeoutInterval = 25
        req.setValue("application/json", forHTTPHeaderField: "Accept")
        if body != nil { req.setValue("application/json", forHTTPHeaderField: "Content-Type") }
        // Better Auth applies browser Origin/CSRF checks to session mutations.
        // URLSession does not automatically attach Origin like a browser does.
        // Use only this app's own first-party API origin; do not disable
        // Better Auth's server-side origin or CSRF protections.
        if path.hasPrefix("/api/nerve/auth/") && method != "GET" {
            req.setValue(apiBaseUrl, forHTTPHeaderField: "Origin")
        }
        if authenticated, let token = session?.token {
            req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        }
        req.httpBody = body
        let (responseData, response) = try await URLSession.shared.data(for: req)
        guard let http = response as? HTTPURLResponse else { throw NerveAuthError.invalidResponse }
        guard (200...299).contains(http.statusCode) else {
            let value = (try? JSONSerialization.jsonObject(with: responseData)) as? [String: Any]
            let message = value?["error"] as? String
                ?? value?["message"] as? String
                ?? "La solicitud fue rechazada (HTTP \(http.statusCode))."
            throw NSError(domain: "NERVE.HTTP", code: http.statusCode,
                          userInfo: [NSLocalizedDescriptionKey: message])
        }
        return (responseData, http)
    }

    private func acquireSession(_ data: Data, response: HTTPURLResponse) throws -> NerveAuthUser {
        let decoded = try JSONDecoder().decode(NerveSocialAuthResponse.self, from: data)
        guard let user = decoded.user,
              let token = response.value(forHTTPHeaderField: "set-auth-token") ?? decoded.token,
              !token.isEmpty else {
            throw NerveAuthError.invalidResponse
        }
        storeSession(NerveStoredSession(token: token, userId: user.id))
        return user
    }

    // Verified Apple/Google ID tokens are exchanged for a Better Auth session.
    // Tokens are never persisted; only the server-issued session is kept in Keychain.
    func signInWithSocialToken(
        provider: String,
        identityToken: String,
        nonce: String? = nil
    ) async throws -> NerveAuthUser {
        guard ["apple", "google"].contains(provider), !identityToken.isEmpty else {
            throw NerveAuthError.invalidResponse
        }
        var identity: [String: String] = ["token": identityToken]
        if let nonce, !nonce.isEmpty { identity["nonce"] = nonce }
        let body = try JSONSerialization.data(withJSONObject: [
            "provider": provider,
            "idToken": identity
        ])
        let (data, response) = try await execute(
            path: "/api/nerve/auth/sign-in/social",
            method: "POST",
            body: body,
            authenticated: false
        )
        return try acquireSession(data, response: response)
    }

    func restoreVerifiedSession() async throws -> NerveAuthUser {
        let (data, _) = try await execute(path: "/api/nerve/auth/get-session")
        let decoded = try JSONDecoder().decode(NerveSessionResponse.self, from: data)
        guard let user = decoded.user, user.id == session?.userId else {
            clearSession()
            throw NerveAuthError.noSession
        }
        return user
    }

    func clearSession() { storeSession(nil) }

    func signOut() async {
        _ = try? await execute(path: "/api/nerve/auth/sign-out", method: "POST")
        clearSession()
    }

    // Start a verified deletion request on the server. This does NOT destroy
    // patient records; health record retention needs human review.
    func requestAccountDeletion() async throws {
        _ = try await execute(
            path: "/api/nerve/account/deletion-request",
            method: "POST",
            body: Data("{}".utf8)
        )
    }

    // Ask the server whether the authenticated user needs a private clinic.
    // Do NOT infer this from a failed profile GET or JSON decoding error.
    func needsClinicOnboarding() async throws -> Bool {
        let (data, _) = try await execute(path: "/api/nerve/me")
        guard let payload = try JSONSerialization.jsonObject(with: data) as? [String: Any],
              let required = payload["onboarding_required"] as? Bool else {
            throw NerveAuthError.invalidResponse
        }
        return required
    }

    func registerClinic(
        name: String, fullName: String, specialty: String,
        license: String, phone: String
    ) async throws {
        let payload: [String: Any] = [
            "clinic_name": name, "full_name": fullName,
            "specialty": specialty, "license_number": license, "phone": phone
        ]
        let body = try JSONSerialization.data(withJSONObject: payload)
        _ = try await execute(path: "/api/nerve/clinics/register", method: "POST", body: body)
    }

    private func queryValue(_ pairs: [URLQueryItem], key: String, prefix: String = "") -> String? {
        pairs.first(where: { $0.name == key && $0.value?.hasPrefix(prefix) == true })?
            .value?.dropFirst(prefix.count).description
    }

    // The existing UI still uses PostgREST-style endpoints. Translate only
    // explicitly supported operations into NERVE's tenant-scoped API.
    func request<T: Decodable>(
        endpoint: String, method: String = "GET",
        headers: [String: String] = [:], body: Data? = nil
    ) async throws -> T {
        let url = URLComponents(string: "http://internal/\(endpoint)")
        let path = url?.path.trimmingCharacters(in: CharacterSet(charactersIn: "/")) ?? ""
        let pairs = url?.queryItems ?? []
        var target: String
        let kind = path
        switch path {
        case "doctor_profiles":
            target = "/api/nerve/doctor/profile"
        case "clinics":
            guard method == "GET" else { throw NerveAuthError.unsupported }
            target = "/api/nerve/me"
        case "users":
            guard method == "GET" else { throw NerveAuthError.unsupported }
            target = "/api/nerve/team"
        case "patients":
            if let id = queryValue(pairs, key: "id", prefix: "eq.") {
                guard UUID(uuidString: id) != nil else { throw NerveAuthError.invalidResponse }
                target = "/api/nerve/patients/\(id)"
            } else {
                target = "/api/nerve/patients?limit=250"
            }
        case "appointments":
            if method == "PATCH" || method == "DELETE" {
                guard let id = queryValue(pairs, key: "id", prefix: "eq."),
                      UUID(uuidString: id) != nil else {
                    throw NerveAuthError.unsupported
                }
                target = "/api/nerve/appointments/\(id)"
            } else {
                target = "/api/nerve/appointments"
            }
            if method == "GET" {
                let from = queryValue(pairs, key: "start_time", prefix: "gte.")
                let to = queryValue(pairs, key: "start_time", prefix: "lte.")
                let fmt = ISO8601DateFormatter()
                fmt.formatOptions = [.withInternetDateTime]
                let now = Date()
                let first = from ?? fmt.string(from: now.addingTimeInterval(-30 * 86400))
                let last = to ?? fmt.string(from: now.addingTimeInterval(59 * 86400))
                var query = URLComponents()
                query.queryItems = [URLQueryItem(name: "from", value: first),
                                    URLQueryItem(name: "to", value: last)]
                target += "?" + (query.percentEncodedQuery ?? "")
            }
        case "medical_records", "records":
            target = "/api/nerve/records"
            if method == "GET",
               let pid = queryValue(pairs, key: "patient_id", prefix: "eq.") {
                guard UUID(uuidString: pid) != nil else { throw NerveAuthError.invalidResponse }
                target += "?patient_id=\(pid)"
            }
        case "prescriptions":
            target = "/api/nerve/prescriptions"
            if method == "GET" {
                guard let pid = queryValue(pairs, key: "patient_id", prefix: "eq."),
                      UUID(uuidString: pid) != nil else { throw NerveAuthError.invalidResponse }
                target += "?patient_id=\(pid)"
            }
        case "inventory_items":
            if method == "PATCH" || method == "DELETE" {
                guard let id = queryValue(pairs, key: "id", prefix: "eq."),
                      UUID(uuidString: id) != nil else { throw NerveAuthError.invalidResponse }
                target = "/api/nerve/inventory/\(id)"
            } else {
                target = "/api/nerve/inventory"
            }
        case "clinic_expenses":
            target = "/api/nerve/expenses"
        default:
            throw NerveAuthError.unsupported
        }

        let (raw, _) = try await execute(path: target, method: method, body: body)
        guard let object = try JSONSerialization.jsonObject(with: raw) as? [String: Any] else {
            throw NerveAuthError.invalidResponse
        }
        var value: Any
        if kind == "clinics" {
            value = object["clinic"] ?? NSNull()
        } else if kind == "users" {
            value = object["data"] ?? NSNull()
        } else {
            value = object["data"] ?? NSNull()
        }
        if value is NSNull { throw NerveAuthError.invalidResponse }
        if !(value is [Any]) { value = [value] }
        let list = try JSONSerialization.data(withJSONObject: value)
        return try JSONDecoder().decode(T.self, from: list)
    }

    // Deletes only an inventory item of the active clinic, after explicit
    // user confirmation. The server checks role/tenant and writes an audit log.
    func removeInventoryItem(id: String) async throws {
        guard UUID(uuidString: id) != nil else { throw NerveAuthError.invalidResponse }
        _ = try await execute(path: "/api/nerve/inventory/\(id)", method: "DELETE")
    }

    func reportSummary(from: Date, to: Date) async throws -> NerveReportSummary {
        let formatter = ISO8601DateFormatter()
        var query = URLComponents()
        query.queryItems = [
            URLQueryItem(name: "from", value: formatter.string(from: from)),
            URLQueryItem(name: "to", value: formatter.string(from: to))
        ]
        let path = "/api/nerve/reports/summary?" + (query.percentEncodedQuery ?? "")
        let (data, _) = try await execute(path: path)
        return try JSONDecoder().decode(NerveReportResponse.self, from: data).data
    }

    func uploadImage(imageData: Data, folder: String = "gallery") async throws -> String {
        // No public storage fallback for a clinical SaaS.
        throw NerveAuthError.unsupported
    }
}

// MARK: - NERVE Autonomous API Models
struct NerveDoctorReport: Decodable, Identifiable {
    let id: String
    let name: String
    let specialty: String?
    let total: Int
    let completed: Int
    let cancelled: Int
    let scheduled: Int
    let patients: Int
    let completionRate: Int?

    enum CodingKeys: String, CodingKey {
        case id, name, specialty, total, completed, cancelled, scheduled, patients
        case completionRate = "completion_rate"
    }
}

struct NerveReportSummary: Decodable {
    let totalPatients: Int
    let activeDoctors: Int
    let totalAppointments: Int
    let completedAppointments: Int
    let cancelledAppointments: Int
    let scheduledAppointments: Int
    let completionRate: Int?
    let doctors: [NerveDoctorReport]

    enum CodingKeys: String, CodingKey {
        case totalPatients = "total_patients"
        case activeDoctors = "active_doctors"
        case totalAppointments = "total_appointments"
        case completedAppointments = "completed_appointments"
        case cancelledAppointments = "cancelled_appointments"
        case scheduledAppointments = "scheduled_appointments"
        case completionRate = "completion_rate"
        case doctors
    }
}

private struct NerveReportResponse: Decodable {
    let data: NerveReportSummary
}

// MARK: - Doctor Profile
struct NerveWorkDay: Codable {
    let active: Bool
    let start: String
    let end: String
}

struct NerveScheduleSettings: Codable {
    let duration: Int?
    let days: [String: NerveWorkDay]?
    let breakEnabled: Bool?
    let breakStart: String?
    let breakEnd: String?

    enum CodingKeys: String, CodingKey {
        case duration, days
        case breakEnabled = "break_enabled"
        case breakStart = "break_start"
        case breakEnd = "break_end"
    }
}

struct DoctorProfileModel: Codable, Identifiable {
    let id: String
    let userId: String?
    let fullName: String?
    let specialty: String?
    let licenseNumber: String?
    let university: String?
    let clinicName: String?
    let clinicSubtitle: String?
    let clinicAddress: String?
    let clinicPhone: String?
    let clinicEmail: String?
    let clinicCity: String?
    let clinicState: String?
    let clinicPostalCode: String?
    let timezone: String?
    let footerText: String?
    let signatureLabel: String?
    let templateStyle: String?
    let pageSize: String?
    let slug: String?
    let bio: String?
    let profilePhotoUrl: String?
    let galleryImages: [String]?
    let socialLinks: [String: String]?
    let scheduleSettings: NerveScheduleSettings?
    let bookingEnabled: Bool?
    let whatsappRemindersEnabled: Bool?
    let presencialPrice: Double?
    let teleconsultaEnabled: Bool?
    let teleconsultaPrice: Double?
    let paymentMode: String?
    let anticipoAmount: Double?
    let bankName: String?
    let bankAccountClabe: String?
    let bankBeneficiaryName: String?
    let bankRfc: String?
    let countryCode: String?
    let currency: String?
    let phone: String?
    let clinicId: String?

    enum CodingKeys: String, CodingKey {
        case id
        case userId = "user_id"
        case fullName = "full_name"
        case specialty
        case licenseNumber = "license_number"
        case university
        case clinicName = "clinic_name"
        case clinicSubtitle = "clinic_subtitle"
        case clinicAddress = "clinic_address"
        case clinicPhone = "clinic_phone"
        case clinicEmail = "clinic_email"
        case clinicCity = "clinic_city"
        case clinicState = "clinic_state"
        case clinicPostalCode = "clinic_postal_code"
        case timezone
        case footerText = "footer_text"
        case signatureLabel = "signature_label"
        case templateStyle = "template_style"
        case pageSize = "page_size"
        case slug
        case bio
        case profilePhotoUrl = "profile_photo_url"
        case galleryImages = "gallery_images"
        case socialLinks = "social_links"
        case scheduleSettings = "schedule_settings"
        case bookingEnabled = "booking_enabled"
        case whatsappRemindersEnabled = "whatsapp_reminders_enabled"
        case presencialPrice = "presencial_price"
        case teleconsultaEnabled = "teleconsulta_enabled"
        case teleconsultaPrice = "teleconsulta_price"
        case paymentMode = "payment_mode"
        case anticipoAmount = "anticipo_amount"
        case bankName = "bank_name"
        case bankAccountClabe = "bank_account_clabe"
        case bankBeneficiaryName = "bank_beneficiary_name"
        case bankRfc = "bank_rfc"
        case countryCode = "country_code"
        case currency
        case phone
        case clinicId = "clinic_id"
    }
}

struct PatientModel: Codable, Identifiable {
    let id: String
    let firstName: String?
    let lastName: String?
    let phone: String?
    let email: String?
    let gender: String?
    let dateOfBirth: String?
    let address: String?
    let clinicId: String?

    var fullName: String {
        let fn = firstName ?? ""
        let ln = lastName ?? ""
        let combined = "\(fn) \(ln)".trimmingCharacters(in: .whitespaces)
        return combined.isEmpty ? "Paciente" : combined
    }

    var birthDate: String? {
        dateOfBirth
    }

    enum CodingKeys: String, CodingKey {
        case id
        case firstName = "first_name"
        case lastName = "last_name"
        case phone
        case email
        case gender
        case dateOfBirth = "birth_date"
        case address
        case clinicId = "clinic_id"
    }

}

struct AppointmentModel: Codable, Identifiable {
    let id: String
    let title: String?
    let publicPatientName: String?
    let startTime: String?
    let endTime: String?
    let status: String?
    let type: String?
    let appointmentType: String?
    let patientId: String?
    let clinicId: String?
    let doctorId: String?
    let notes: String?
    let teleconsultaUrl: String?
    let paymentAmount: Double?
    let paymentStatus: String?

    var localizedStatus: String {
        switch (status ?? "").lowercased() {
        case "scheduled", "programado": return "Programado"
        case "checked_in", "en sala": return "En sala"
        case "completed", "completado": return "Completado"
        case "cancelled", "canceled", "cancelado": return "Cancelado"
        default: return status ?? "Sin estado"
        }
    }

    var displayType: String {
        let val = (type ?? appointmentType ?? "").lowercased()
        return val.contains("teleconsulta") ? "Teleconsulta Online" : "Consulta Presencial"
    }

    var formattedTime: String {
        guard let startTimeStr = startTime, !startTimeStr.isEmpty else { return "--:--" }
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        var date = formatter.date(from: startTimeStr)
        if date == nil {
            let altFormatter = ISO8601DateFormatter()
            date = altFormatter.date(from: startTimeStr)
        }
        guard let validDate = date else { return "--:--" }
        let timeFormatter = DateFormatter()
        timeFormatter.locale = Locale(identifier: "es_MX")
        timeFormatter.dateFormat = "hh:mm a"
        return timeFormatter.string(from: validDate).uppercased()
    }

    enum CodingKeys: String, CodingKey {
        case id
        case title
        case publicPatientName = "public_patient_name"
        case startTime = "start_time"
        case endTime = "end_time"
        case status
        case type
        case appointmentType = "appointment_type"
        case patientId = "patient_id"
        case clinicId = "clinic_id"
        case doctorId = "doctor_id"
        case notes
        case teleconsultaUrl = "teleconsulta_url"
        case paymentAmount = "payment_amount"
        case paymentStatus = "payment_status"
    }
}


struct RecordModel: Codable, Identifiable {
    let id: String
    let patientId: String?
    let clinicId: String?
    let diagnosis: String?
    let clinicalNotes: String?
    let subjetivo: String?
    let treatment: String?
    let createdAt: String?

    enum CodingKeys: String, CodingKey {
        case id
        case patientId = "patient_id"
        case clinicId = "clinic_id"
        case diagnosis
        case clinicalNotes = "clinical_notes"
        case subjetivo
        case treatment
        case createdAt = "created_at"
    }
}

struct PrescriptionMedication: Codable, Identifiable {
    var id: String { medication + dosage + instructions }
    let medication: String
    let dosage: String
    let instructions: String
}

struct PrescriptionDetails: Codable {
    let medications: [PrescriptionMedication]
}

struct PrescriptionModel: Codable, Identifiable {
    let id: String
    let clinicId: String?
    let patientId: String?
    let doctorId: String?
    let details: PrescriptionDetails?
    let createdAt: String?

    enum CodingKeys: String, CodingKey {
        case id
        case clinicId = "clinic_id"
        case patientId = "patient_id"
        case doctorId = "doctor_id"
        case details
        case createdAt = "created_at"
    }
}


struct ClinicModel: Codable, Identifiable {
    let id: String
    let name: String?
    let subscriptionTier: String?
    let subscriptionStatus: String?

    enum CodingKeys: String, CodingKey {
        case id
        case name
        case subscriptionTier = "subscription_tier"
        case subscriptionStatus = "subscription_status"
    }
}

struct UserModel: Codable, Identifiable {
    let id: String
    let clinicId: String?
    let email: String?
    let role: String?
    let firstName: String?
    let lastName: String?

    enum CodingKeys: String, CodingKey {
        case id
        case clinicId = "clinic_id"
        case email
        case role
        case firstName = "first_name"
        case lastName = "last_name"
    }
}

struct ClinicExpenseModel: Codable, Identifiable {
    let id: String
    let concept: String
    let category: String
    let amount: Double
    let expenseDate: String?

    enum CodingKeys: String, CodingKey {
        case id, concept, category, amount
        case expenseDate = "expense_date"
    }
}

struct InventoryItemModel: Codable, Identifiable {
    let id: String
    let clinicId: String?
    let name: String?
    let category: String?
    let quantity: Int?
    let price: Double?
    let purchasePrice: Double?
    let minStock: Int?

    enum CodingKeys: String, CodingKey {
        case id
        case clinicId = "clinic_id"
        case name
        case category = "sku"
        case quantity = "stock"
        case price = "sale_price"
        case purchasePrice = "purchase_price"
        case minStock = "min_stock_alert"
    }
}
// MARK: - Verified plans and clinic administration (Better Auth session)
struct NervePlanInfo: Decodable {
    let name: String
    let tier: String
    let capabilities: [String: Bool]
}
struct NervePlanAccess: Decodable {
    let data: NervePlanInfo
    let role: String
}
struct NerveClinicDoctor: Decodable, Identifiable {
    let id: String
    let name: String
    let specialty: String?
    let active: Bool
    let appointments: Int
    let completed: Int
    let cancelled: Int
    let patients: Int
    let recordedPayments: Double
    let attendanceRate: Int?
}
struct NerveClinicTotals: Decodable {
    let appointments: Int
    let completed: Int
    let cancelled: Int
    let recordedPayments: Double
    let recordedExpenses: Double
    let totalPatients: Int
    let doctors: Int
    let activeDoctors: Int
    let activeReceptionists: Int
}
struct NerveClinicReport: Decodable {
    let from: String
    let to: String
    let summary: NerveClinicTotals
    let doctors: [NerveClinicDoctor]
}
private struct NerveClinicReportEnvelope: Decodable {
    let data: NerveClinicReport
}

extension SupabaseManager {
    func verifiedPlanAccess() async throws -> NervePlanAccess {
        let (data, _) = try await execute(path: "/api/nerve/plan")
        return try JSONDecoder().decode(NervePlanAccess.self, from: data)
    }

    func clinicAdministrationReport(from: Date, to: Date) async throws -> NerveClinicReport {
        let dateFormatter = DateFormatter()
        dateFormatter.calendar = Calendar(identifier: .gregorian)
        dateFormatter.locale = Locale(identifier: "en_US_POSIX")
        dateFormatter.timeZone = TimeZone(secondsFromGMT: 0)
        dateFormatter.dateFormat = "yyyy-MM-dd"
        let start = dateFormatter.string(from: from)
        let end = dateFormatter.string(from: to)
        var components = URLComponents()
        components.queryItems = [
            URLQueryItem(name: "from", value: start),
            URLQueryItem(name: "to", value: end)
        ]
        let path = "/api/nerve/clinic/dashboard?" + (components.percentEncodedQuery ?? "")
        let (data, _) = try await execute(path: path)
        let decoder = JSONDecoder()
        decoder.keyDecodingStrategy = .convertFromSnakeCase
        return try decoder.decode(NerveClinicReportEnvelope.self, from: data).data
    }
}
