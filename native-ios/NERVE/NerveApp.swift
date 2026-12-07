import SwiftUI

@main
struct NerveApp: App {
    @StateObject private var authVM = AuthViewModel()

    var body: some Scene {
        WindowGroup {
            Group {
                if authVM.isCheckingSession {
                    ProgressView("Verificando sesión...")
                        .tint(.nervePrimaryTeal)
                } else if authVM.isAuthenticated {
                    MainTabView()
                        .environmentObject(authVM)
                } else {
                    LoginView()
                        .environmentObject(authVM)
                }
            }
            .preferredColorScheme(.dark)
            .onAppear {
                // Push permission is requested later from notification settings,
                // never over the Apple/Google sign-in screen.
                StoreKitManager.shared.configure()
            }
            .onOpenURL { url in
                NerveGoogleSignIn.handleRedirect(url)
            }
        }
    }
}
