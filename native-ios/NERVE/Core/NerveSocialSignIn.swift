import Foundation
import AuthenticationServices
import CryptoKit
import GoogleSignIn
import Security
import UIKit

enum NerveSocialLoginError: LocalizedError {
    case missingGoogleConfiguration
    case noWindow
    case missingToken
    case invalidAppleCredential
    case cancelled

    var errorDescription: String? {
        switch self {
        case .missingGoogleConfiguration:
            return "El acceso con Google aún no tiene el cliente OAuth de NERVE configurado. No se ha iniciado sesión."
        case .noWindow:
            return "No se encontró una ventana activa para iniciar sesión."
        case .missingToken:
            return "El proveedor no devolvió un token de identidad válido."
        case .invalidAppleCredential:
            return "Apple no devolvió la credencial necesaria para iniciar sesión."
        case .cancelled:
            return "Se canceló el inicio de sesión."
        }
    }
}

enum NerveNonce {
    static func create() -> String {
        var bytes = [UInt8](repeating: 0, count: 32)
        guard SecRandomCopyBytes(kSecRandomDefault, bytes.count, &bytes) == errSecSuccess else {
            return UUID().uuidString + UUID().uuidString
        }
        return bytes.map { String(format: "%02x", $0) }.joined()
    }

    static func hash(_ nonce: String) -> String {
        SHA256.hash(data: Data(nonce.utf8))
            .map { String(format: "%02x", $0) }.joined()
    }
}

@MainActor
enum NerveGoogleSignIn {
    static var isConfigured: Bool {
        let clientID = (Bundle.main.object(forInfoDictionaryKey: "NerveGoogleClientID") as? String ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard clientID.hasSuffix(".apps.googleusercontent.com") else { return false }
        let prefix = clientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
        let scheme = "com.googleusercontent.apps." + prefix
        let configured = (Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] ?? [])
            .flatMap { $0["CFBundleURLSchemes"] as? [String] ?? [] }
        return configured.contains(scheme)
    }

    static func signInToken() async throws -> String {
        let clientID = (Bundle.main.object(forInfoDictionaryKey: "NerveGoogleClientID") as? String ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        guard isConfigured, clientID.hasSuffix(".apps.googleusercontent.com") else {
            throw NerveSocialLoginError.missingGoogleConfiguration
        }

        let prefix = clientID.replacingOccurrences(of: ".apps.googleusercontent.com", with: "")
        let expectedScheme = "com.googleusercontent.apps." + prefix
        let configuredSchemes = (Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]] ?? [])
            .flatMap { $0["CFBundleURLSchemes"] as? [String] ?? [] }
        guard configuredSchemes.contains(expectedScheme) else {
            throw NerveSocialLoginError.missingGoogleConfiguration
        }
        guard let activeScene = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive }),
              let window = activeScene.windows.first(where: { $0.isKeyWindow }),
              let initialController = window.rootViewController else {
            throw NerveSocialLoginError.noWindow
        }
        var presenting = initialController
        while let next = presenting.presentedViewController { presenting = next }
        GIDSignIn.sharedInstance.configuration = GIDConfiguration(clientID: clientID)
        let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: presenting)
        guard let token = result.user.idToken?.tokenString, !token.isEmpty else {
            throw NerveSocialLoginError.missingToken
        }
        return token
    }

    static func handleRedirect(_ url: URL) {
        _ = GIDSignIn.sharedInstance.handle(url)
    }

    static func signOut() {
        GIDSignIn.sharedInstance.signOut()
    }
}
