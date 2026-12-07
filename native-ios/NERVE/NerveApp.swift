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
                StoreKitManager.shared.configure()
                NotificationManager.shared.requestAuthorization()
            }
        }
    }
}
