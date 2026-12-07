import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var selectedTab: Int = 0

    var body: some View {
        TabView(selection: $selectedTab) {
            DashboardView()
                .tabItem {
                    Label("Inicio", systemImage: "square.grid.2x2.fill")
                }
                .tag(0)

            AgendaView()
                .tabItem {
                    Label("Agenda", systemImage: "calendar")
                }
                .tag(1)

            PacientesView()
                .tabItem {
                    Label("Pacientes", systemImage: "person.2.fill")
                }
                .tag(2)

            ExpedientesView()
                .tabItem {
                    Label("Expedientes", systemImage: "folder.fill")
                }
                .tag(3)

            PerfilView()
                .tabItem {
                    Label("Perfil", systemImage: "person.crop.circle.fill")
                }
                .tag(4)
        }
        .accentColor(.nervePrimaryTeal)
    }
}
