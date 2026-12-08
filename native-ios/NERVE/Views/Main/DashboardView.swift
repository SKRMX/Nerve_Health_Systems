import SwiftUI

struct DashboardView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var totalPatients: Int = 0
    @State private var citasHoyCount: Int = 0
    @State private var citasAyerCount: Int = 0
    @State private var enEsperaCount: Int = 0
    @State private var completadasCount: Int = 0
    @State private var pendientesCount: Int = 0
    @State private var ingresosHoy: String = "$0"
    @State private var upcomingAppointments: [AppointmentModel] = []
    @State private var clinicModel: ClinicModel? = nil
    @State private var isLoading: Bool = true
    @State private var showNotificationsCenter: Bool = false

    @State private var patientsList: [PatientModel] = []
    @State private var showQuickActionsMenu: Bool = false
    @State private var showNewAppointmentModal: Bool = false
    @State private var showNewPatientModal: Bool = false
    @State private var showNewRecordModal: Bool = false

    var citasHoySubtitle: String {
        if citasHoyCount > citasAyerCount {
            return "↑ \(citasHoyCount - citasAyerCount) vs ayer"
        } else if citasHoyCount < citasAyerCount {
            return "↓ \(citasAyerCount - citasHoyCount) vs ayer"
        } else {
            return "Sin cambios vs ayer"
        }
    }


    var body: some View {

        NavigationStack {
            ZStack(alignment: .bottomTrailing) {
                Color.nerveBackground.ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        // Doctor Greeting Card (Liquid Glass)
                        HStack(spacing: 16) {
                            ZStack {
                                Circle()
                                    .fill(
                                        LinearGradient(
                                            colors: [.nervePrimaryTeal.opacity(0.3), .nerveAccentViolet.opacity(0.3)],
                                            startPoint: .topLeading,
                                            endPoint: .bottomTrailing
                                        )
                                    )
                                    .frame(width: 58, height: 58)

                                Image(systemName: "person.crop.circle.fill")
                                    .font(.system(size: 34))
                                    .foregroundColor(.white)
                            }
                            .overlay(Circle().stroke(Color.nervePrimaryTeal, lineWidth: 2))

                            VStack(alignment: .leading, spacing: 4) {
                                Text("Buenos días,")
                                    .font(.caption)
                                    .foregroundColor(.nerveTextMuted)

                                Text("\(authVM.currentDoctor?.fullName ?? "Dr. Mauricio") 👋")
                                    .font(.title3)
                                    .fontWeight(.bold)
                                    .foregroundColor(.white)

                                HStack(spacing: 6) {
                                    Text(Date().formatted(.dateTime.locale(Locale(identifier: "es_MX")).weekday(.wide).day().month()))
                                        .font(.caption2)
                                        .foregroundColor(.nerveTextMuted)

                                    Text("• \(citasHoyCount) citas hoy")
                                        .font(.caption2)
                                        .bold()
                                        .foregroundColor(.nervePrimaryTeal)
                                }
                            }
                            Spacer()
                            Button(action: { showNotificationsCenter = true }) {
                                ZStack {
                                    Circle().fill(.ultraThinMaterial).frame(width: 40, height: 40)
                                    Image(systemName: "bell.fill")
                                        .font(.system(size: 16))
                                        .foregroundColor(.white)

                                }
                            }
                        }
                        .padding(20)
                        .liquidGlassCard(cornerRadius: 24)

                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: "cross.case.fill")
                                .foregroundColor(.nervePrimaryTeal)
                            Text("Herramienta de gestión para profesionales de salud. No sustituye el juicio clínico, la valoración presencial ni los servicios de emergencia. Ante una urgencia, utiliza los servicios locales de emergencias.")
                                .font(.caption2)
                                .foregroundColor(.nerveTextMuted)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(12)
                        .background(Color.white.opacity(0.05))
                        .clipShape(RoundedRectangle(cornerRadius: 12))

                        // Resumen de hoy Section Header
                        Text("Resumen de hoy")
                            .font(.headline)
                            .fontWeight(.bold)
                            .foregroundColor(.white)
                            .padding(.leading, 4)

                        // Vibrant Metrics 6-Grid
                        LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 14) {
                            MetricCard(title: "Citas hoy", value: "\(citasHoyCount)", subtitle: citasHoySubtitle, icon: "calendar.badge.checkmark", color: .nerveMetricTeal)
                            MetricCard(title: "En espera", value: "\(enEsperaCount)", subtitle: "En sala", icon: "clock.fill", color: .nerveMetricOrange)
                            MetricCard(title: "Completadas", value: "\(completadasCount)", subtitle: "Citas atendidas", icon: "checkmark.circle.fill", color: .nerveMetricGreen)
                            MetricCard(title: "Pacientes", value: "\(totalPatients)", subtitle: "Registrados", icon: "person.2.fill", color: .nerveMetricBlue)
                            MetricCard(title: "Pagos registrados", value: ingresosHoy, subtitle: "Sin conciliación bancaria", icon: "dollarsign.circle.fill", color: .nerveMetricPurple)
                            MetricCard(title: "Pendientes", value: "\(pendientesCount)", subtitle: "Seguimientos", icon: "square.and.pencil", color: .nerveMetricAmber)
                        }

                        // Upcoming Appointments Card
                        HStack {
                            Text("Próximas consultas")
                                .font(.headline)
                                .fontWeight(.bold)
                                .foregroundColor(.white)
                            Spacer()
                            Text("Ver agenda")
                                .font(.caption)
                                .bold()
                                .foregroundColor(.nervePrimaryTeal)
                        }
                        .padding(.top, 4)
                        .padding(.horizontal, 4)

                        ZStack {
                            if upcomingAppointments.isEmpty {
                                HStack {
                                    Spacer()
                                    Text("No hay consultas agendadas próximamente")
                                        .font(.subheadline)
                                        .foregroundColor(.nerveTextMuted)
                                    Spacer()
                                }
                                .padding()
                            } else {
                                ForEach(upcomingAppointments) { app in
                                    UpcomingAppointmentRow(app: app)
                                }
                            }
                        }
                    }
                    .padding(16)
                }


                // Floating Action Button (+) with Quick Action Options
                Button(action: {
                    showQuickActionsMenu = true
                }) {
                    ZStack {
                        Circle()
                            .fill(
                                LinearGradient(
                                    colors: [.nervePrimaryTeal, .nervePrimaryDark],
                                    startPoint: .topLeading,
                                    endPoint: .bottomTrailing
                                )
                            )
                            .frame(width: 56, height: 56)
                            .shadow(color: .nervePrimaryTeal.opacity(0.5), radius: 10, x: 0, y: 4)

                        Image(systemName: "plus")
                            .font(.system(size: 24, weight: .bold))
                            .foregroundColor(.white)
                    }
                }
                .padding(.trailing, 20)
                .padding(.bottom, 20)
                .confirmationDialog("Acciones Rápidas", isPresented: $showQuickActionsMenu, titleVisibility: .visible) {
                    Button("📅 Agendar Nueva Cita") {
                        showNewAppointmentModal = true
                    }
                    Button("👤 Registrar Nuevo Paciente") {
                        showNewPatientModal = true
                    }
                    Button("📄 Crear Expediente / Nota") {
                        showNewRecordModal = true
                    }
                    Button("Cancelar", role: .cancel) {}
                } message: {
                    Text("Selecciona la acción que deseas realizar:")
                }
            }
            .navigationTitle("Práctica Clínica")
            .navigationBarTitleDisplayMode(.inline)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .sheet(isPresented: $showNewAppointmentModal) {
                CrearCitaSheet(selectedDate: Date(), patients: patientsList) {
                    Task { await loadDashboardData() }
                }
                .environmentObject(authVM)
            }

            .sheet(isPresented: $showNewPatientModal) {
                CrearPacienteDirectoSheet {
                    Task { await loadDashboardData() }
                }
                .environmentObject(authVM)
            }
            .sheet(isPresented: $showNewRecordModal) {
                CrearExpedienteSheet(patients: patientsList, preselectedPatient: patientsList.first) {
                    Task { await loadDashboardData() }
                }
                .environmentObject(authVM)
            }
            .sheet(isPresented: $showNotificationsCenter) {
                NotificationsCenterSheet()
            }
            .task(id: authVM.currentDoctor?.clinicId) {
                await loadDashboardData()
            }
        }
    }

    func loadDashboardData() async {
        guard let cid = authVM.currentDoctor?.clinicId, !cid.isEmpty else {
            self.isLoading = false
            return
        }

        let clinicsRes: [ClinicModel] = (try? await SupabaseManager.shared.request(endpoint: "clinics?select=*&id=eq.\(cid)")) ?? []
        if let firstC = clinicsRes.first {
            self.clinicModel = firstC
        }

        let pRes: [PatientModel] = (try? await SupabaseManager.shared.request(endpoint: "patients?select=*&clinic_id=eq.\(cid)")) ?? []
        self.patientsList = pRes
        self.totalPatients = pRes.count

        let calendar = Calendar.current
        let startOfDay = calendar.startOfDay(for: Date())
        guard let endOfDay = calendar.date(byAdding: DateComponents(day: 1, second: -1), to: startOfDay) else {
            self.isLoading = false
            return
        }

        let startOfYesterday = calendar.date(byAdding: .day, value: -1, to: startOfDay)!
        let endOfYesterday = calendar.date(byAdding: .second, value: -1, to: startOfDay)!

        let isoFormatter = ISO8601DateFormatter()
        let startISO = isoFormatter.string(from: startOfDay)
        let endISO = isoFormatter.string(from: endOfDay)
        let startYestISO = isoFormatter.string(from: startOfYesterday)
        let endYestISO = isoFormatter.string(from: endOfYesterday)
        let nowISO = isoFormatter.string(from: Date())

        let todayApps: [AppointmentModel] = (try? await SupabaseManager.shared.request(endpoint: "appointments?select=*&clinic_id=eq.\(cid)&start_time=gte.\(startISO)&start_time=lte.\(endISO)")) ?? []
        let yesterdayApps: [AppointmentModel] = (try? await SupabaseManager.shared.request(endpoint: "appointments?select=*&clinic_id=eq.\(cid)&start_time=gte.\(startYestISO)&start_time=lte.\(endYestISO)")) ?? []

        self.citasHoyCount = todayApps.count
        self.citasAyerCount = yesterdayApps.count
        self.enEsperaCount = todayApps.filter { $0.status == "En sala" || $0.status == "Programado" || $0.status == "scheduled" }.count
        self.completadasCount = todayApps.filter { $0.status == "Completado" || $0.status == "completed" }.count
        self.pendientesCount = todayApps.filter { $0.status == "Pendiente" || $0.status == "En espera" }.count

        // Do not invent earnings from bookings or a default consultation fee.
        // These are payments explicitly marked as paid in NERVE, not
        // bank-settled or independently confirmed payouts.
        let totalIncomeToday = todayApps.reduce(0.0) { total, appointment in
            let isPaid = appointment.paymentStatus?.lowercased() == "pagado"
            let amount = appointment.paymentAmount ?? 0
            return total + (isPaid && amount.isFinite && amount > 0 ? amount : 0)
        }

        let numberFormatter = NumberFormatter()
        numberFormatter.numberStyle = .currency
        numberFormatter.locale = Locale(identifier: "es_MX")
        numberFormatter.maximumFractionDigits = 0
        self.ingresosHoy = numberFormatter.string(from: NSNumber(value: totalIncomeToday)) ?? "$\(Int(totalIncomeToday))"

        let upcoming: [AppointmentModel] = (try? await SupabaseManager.shared.request(endpoint: "appointments?select=*&clinic_id=eq.\(cid)&start_time=gte.\(nowISO)&order=start_time.asc&limit=5")) ?? []
        self.upcomingAppointments = upcoming
        self.isLoading = false
    }

}

// MARK: - Metric Card Component (Native Apple Glass & Vibrant Badges)
struct MetricCard: View {
    let title: String
    let value: String
    let subtitle: String
    let icon: String
    let color: Color

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                ZStack {
                    Circle()
                        .fill(color.opacity(0.18))
                        .frame(width: 36, height: 36)
                    Image(systemName: icon)
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(color)
                }
                Spacer()
            }

            Text(value)
                .font(.system(size: 26, weight: .bold, design: .rounded))
                .foregroundColor(.white)

            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.caption)
                    .fontWeight(.bold)
                    .foregroundColor(.white)

                Text(subtitle)
                    .font(.caption2)
                    .foregroundColor(subtitle.contains("↑") ? .nervePrimaryTeal : .nerveTextMuted)
            }
        }
        .padding(16)
        .liquidGlassCard(cornerRadius: 20)
    }
}

// MARK: - Upcoming Appointment Row Component
struct UpcomingAppointmentRow: View {
    let app: AppointmentModel

    var patientTitle: String {
        app.publicPatientName ?? app.title ?? "Paciente"
    }

    var initialLetter: String {
        String(patientTitle.prefix(1)).uppercased()
    }

    var body: some View {
        HStack(spacing: 14) {
            Text(app.formattedTime)
                .font(.caption)
                .bold()
                .foregroundColor(.nervePrimaryTeal)
                .frame(width: 60, alignment: .leading)

            ZStack {
                Circle()
                    .fill(
                        LinearGradient(
                            colors: [.nervePrimaryDark, .nerveSurface],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .frame(width: 36, height: 36)
                Text(initialLetter)
                    .font(.caption)
                    .fontWeight(.bold)
                    .foregroundColor(.white)
            }

            VStack(alignment: .leading, spacing: 2) {
                Text(patientTitle)
                    .font(.subheadline)
                    .fontWeight(.semibold)
                    .foregroundColor(.white)
                Text(app.displayType)
                    .font(.caption2)
                    .foregroundColor(.nerveTextMuted)
            }

            Spacer()
        }
        .padding(12)
        .liquidGlassCard(cornerRadius: 16)
    }
}

// MARK: - Centro de Notificaciones
// No unsupported WhatsApp, billing or subscription events should be shown
// as actual notifications before a verified server-side event feed exists.
struct NotificationsCenterSheet: View {
    @Environment(\.dismiss) var dismiss

    var body: some View {
        SheetContainer(title: "Centro de notificaciones", dismiss: dismiss) {
            VStack(alignment: .center, spacing: 15) {
                Image(systemName: "bell.slash")
                    .font(.system(size: 34, weight: .light))
                    .foregroundStyle(Color.nervePrimaryTeal)
                    .padding(.top, 20)
                Text("Sin avisos nuevos")
                    .font(.headline)
                    .foregroundStyle(.white)
                Text("Los avisos de citas y del consultorio aparecerán aquí cuando estén disponibles y verificados. Todavía no hay una conexión de WhatsApp o de cobros automáticos habilitada.")
                    .font(.subheadline)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(Color.nerveTextMuted)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 20)
            }
            .frame(maxWidth: .infinity)
        }
    }
}
