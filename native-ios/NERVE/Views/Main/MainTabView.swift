import SwiftUI

struct MainTabView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var selectedTab: Int = 0
    @State private var isClinicAdministrator = false

    var body: some View {
        TabView(selection: $selectedTab) {
            Group {
                if isClinicAdministrator {
                    ClinicAdministrationView()
                } else {
                    DashboardView()
                }
            }
                .tabItem {
                    Label(isClinicAdministrator ? "Clínica" : "Inicio",
                          systemImage: "square.grid.2x2.fill")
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
        .task(id: authVM.currentDoctor?.clinicId) {
            guard authVM.isAuthenticated else {
                isClinicAdministrator = false
                return
            }
            do {
                let access = try await SupabaseManager.shared.verifiedPlanAccess()
                isClinicAdministrator = access.data.tier == "clinic" && access.role == "admin"
            } catch {
                // Never grant access because a plan lookup failed.
                isClinicAdministrator = false
            }
        }
    }
}

// MARK: - Clínica: home exclusivo para administradores con plan verificado.
struct ClinicAdministrationView: View {
    @State private var days = 30
    @State private var report: NerveClinicReport?
    @State private var isLoading = false
    @State private var error: String?

    private var currency: NumberFormatter {
        let formatter = NumberFormatter()
        formatter.numberStyle = .currency
        formatter.locale = Locale(identifier: "es_MX")
        return formatter
    }

    private func pesos(_ amount: Double) -> String {
        currency.string(from: NSNumber(value: amount)) ?? "—"
    }

    private func load() async {
        guard !isLoading else { return }
        isLoading = true
        defer { isLoading = false }
        do {
            let end = Date().addingTimeInterval(24 * 3600)
            let start = Date().addingTimeInterval(-Double(days) * 24 * 3600)
            report = try await SupabaseManager.shared.clinicAdministrationReport(from: start, to: end)
            error = nil
        } catch {
            report = nil
            self.error = error.localizedDescription
        }
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Color.nerveBackground.ignoresSafeArea()
                ScrollView {
                    VStack(alignment: .leading, spacing: 18) {
                        HStack {
                            VStack(alignment: .leading, spacing: 5) {
                                Text("NERVE CLÍNICA")
                                    .font(.caption.weight(.bold))
                                    .tracking(2)
                                    .foregroundColor(.nervePrimaryTeal)
                                Text("Administración general")
                                    .font(.title2.bold())
                                    .foregroundColor(.white)
                                Text("Resultados de todos tus profesionales")
                                    .font(.subheadline)
                                    .foregroundColor(.nerveTextMuted)
                            }
                            Spacer()
                            Image(systemName: "cross.case.circle.fill")
                                .font(.system(size: 36))
                                .foregroundColor(.nervePrimaryTeal)
                        }
                        .padding(18)
                        .liquidGlassCard(cornerRadius: 20)

                        Picker("Periodo", selection: $days) {
                            Text("7 días").tag(7)
                            Text("30 días").tag(30)
                            Text("90 días").tag(90)
                        }
                        .pickerStyle(.segmented)
                        .onChange(of: days) { _, _ in Task { await load() } }

                        if isLoading {
                            ProgressView("Consultando la clínica")
                                .tint(.nervePrimaryTeal)
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .padding(24)
                        }
                        if let error {
                            Text(error)
                                .font(.subheadline)
                                .foregroundColor(.orange)
                                .padding(14)
                                .liquidGlassCard(cornerRadius: 14)
                        }

                        if let data = report {
                            let s = data.summary
                            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                                MetricCard(title: "Citas", value: "\(s.appointments)",
                                           subtitle: "Del periodo", icon: "calendar",
                                           color: .nerveMetricTeal)
                                MetricCard(title: "Atendidas", value: "\(s.completed)",
                                           subtitle: "Finalizadas", icon: "checkmark.circle.fill",
                                           color: .nerveMetricGreen)
                                MetricCard(title: "Médicos activos", value: "\(s.activeDoctors)",
                                           subtitle: "De \(s.doctors) registrados", icon: "stethoscope",
                                           color: .nerveMetricBlue)
                                MetricCard(title: "Recepción", value: "\(s.activeReceptionists)",
                                           subtitle: "Personal activo", icon: "person.2.fill",
                                           color: .nerveMetricPurple)
                                MetricCard(title: "Pagos registrados", value: pesos(s.recordedPayments),
                                           subtitle: "Sin conciliación", icon: "dollarsign.circle",
                                           color: .nerveMetricAmber)
                                MetricCard(title: "Gastos registrados", value: pesos(s.recordedExpenses),
                                           subtitle: "Gastos del periodo", icon: "chart.bar",
                                           color: .nerveMetricOrange)
                            }
                            Text("Productividad por médico")
                                .font(.headline)
                                .foregroundColor(.white)
                                .padding(.top, 7)

                            if data.doctors.isEmpty {
                                Text("No hay profesionales vinculados a esta clínica.")
                                    .foregroundColor(.nerveTextMuted)
                            }
                            ForEach(data.doctors) { doctor in
                                VStack(alignment: .leading, spacing: 12) {
                                    HStack {
                                        VStack(alignment: .leading, spacing: 4) {
                                            Text(doctor.name).font(.headline).foregroundColor(.white)
                                            Text(doctor.specialty ?? "Especialidad pendiente")
                                                .font(.caption).foregroundColor(.nerveTextMuted)
                                        }
                                        Spacer()
                                        Text(doctor.active ? "Activo" : "Inactivo")
                                            .font(.caption.bold())
                                            .foregroundColor(doctor.active ? .nervePrimaryTeal : .nerveTextMuted)
                                    }
                                    HStack(spacing: 12) {
                                        detail("Citas", String(doctor.appointments))
                                        detail("Atendidas", String(doctor.completed))
                                        detail("Canceladas", String(doctor.cancelled))
                                    }
                                    HStack {
                                        Text("Pacientes únicos: \(doctor.patients)")
                                        Spacer()
                                        Text(doctor.attendanceRate.map { "\($0)% atención" } ?? "Sin citas")
                                    }
                                    .font(.caption)
                                    .foregroundColor(.nerveTextMuted)
                                    Divider().background(Color.white.opacity(0.1))
                                    HStack {
                                        Text("Pagos registrados")
                                            .foregroundColor(.nerveTextMuted)
                                        Spacer()
                                        Text(pesos(doctor.recordedPayments))
                                            .foregroundColor(.white)
                                            .bold()
                                    }
                                    .font(.subheadline)
                                }
                                .padding(17)
                                .liquidGlassCard(cornerRadius: 20)
                            }
                            Text("Los pagos son registros internos, no depósitos bancarios verificados.")
                                .font(.caption2).foregroundColor(.nerveTextMuted)
                        }
                    }
                    .padding(16)
                    .padding(.bottom, 45)
                }
                .refreshable { await load() }
            }
            .navigationTitle("Clínica")
            .navigationBarTitleDisplayMode(.inline)
            .task { await load() }
        }
    }

    private func detail(_ label: String, _ value: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(value).font(.title3.bold()).foregroundColor(.white)
            Text(label).font(.caption2).foregroundColor(.nerveTextMuted)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}
