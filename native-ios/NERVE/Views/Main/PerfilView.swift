import SwiftUI
import StoreKit
import PhotosUI
import PDFKit

// MARK: - Reusable UI Helper Components
struct SettingsTile: View {
    let icon: String
    let title: String

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: icon)
                .foregroundColor(.nervePrimaryTeal)
                .font(.system(size: 18))
                .frame(width: 28)
            Text(title)
                .font(.subheadline)
                .foregroundColor(.white)
            Spacer()
            Image(systemName: "chevron.right")
                .font(.system(size: 14))
                .foregroundColor(.nerveTextMuted)
        }
        .padding(.vertical, 8)
    }
}

struct CustomEditField: View {
    let label: String
    @Binding var text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(label).font(.caption).foregroundColor(.nerveTextMuted)
            TextField(label, text: $text)
                .padding(12)
                .background(Color.black.opacity(0.4))
                .cornerRadius(12)
                .foregroundColor(.white)
        }
    }
}

struct PlanFeatureRow: View {
    let title: String
    let value: String

    var body: some View {
        HStack {
            Text(title).font(.subheadline).foregroundColor(.nerveTextMuted)
            Spacer()
            Text(value).font(.subheadline).bold().foregroundColor(.white)
        }
    }
}

struct SaveButton: View {
    let isSaving: Bool
    let action: () async -> Void

    var body: some View {
        Button(action: {
            Task {
                await action()
            }
        }) {
            HStack {
                if isSaving {
                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                } else {
                    Text("Guardar Cambios en la BD")
                        .fontWeight(.bold)
                }
            }
            .frame(maxWidth: .infinity)
            .frame(height: 50)
            .background(Color.nervePrimaryTeal)
            .foregroundColor(.black)
            .cornerRadius(14)
        }
        .padding(.top, 14)
        .disabled(isSaving)
    }
}

struct WebAdviseCard: View {
    var title: String = "💻 Versión Web de Escritorio"
    var message: String = "Para una mejor experiencia, configuraciones avanzadas y gestión completa, te recomendamos ingresar desde tu PC en nervehealthsystems.com"

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: "laptopcomputer")
                .font(.system(size: 22))
                .foregroundColor(.nervePrimaryTeal)

            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.caption).bold()
                    .foregroundColor(.nervePrimaryTeal)

                Text(message)
                    .font(.caption2)
                    .foregroundColor(.nerveTextMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Spacer()
        }
        .padding(12)
        .background(Color.nervePrimaryTeal.opacity(0.12))
        .overlay(
            RoundedRectangle(cornerRadius: 14)
                .stroke(Color.nervePrimaryTeal.opacity(0.3), lineWidth: 1)
        )
        .cornerRadius(14)
    }
}

// MARK: - Main PerfilView Component
struct PerfilView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @StateObject private var storeKitVM = StoreKitManager.shared
    @State private var verifiedPlan: NervePlanAccess?
    @State private var showSignOutAlert = false
    @State private var showDeleteAccountAlert = false
    @State private var showDeletionResultAlert = false
    @State private var deletionRequestMessage = ""
    @State private var isSubmittingDeletionRequest = false
    @State private var activeSheet: ActiveConfigSheet?

    enum ActiveConfigSheet: Identifiable {
        case doctorInfo, whatsapp, clinicInfo, docCustomization
        case prescriptionTemplate, prescriptionPreview, onlineLink
        case publicProfile, schedule, socialLinks, gallery
        case teleconsulta, paymentsBank, appleSubscription
        case inventory, finances, reports, team

        var id: Int { hashValue }
    }

    private struct SettingEntry {
        let icon: String
        let title: String
        let subtitle: String
        let sheet: ActiveConfigSheet
        var status: String? = nil
    }

    var body: some View {
        NavigationStack {
            ZStack {
                Color.nerveBackground.ignoresSafeArea()

                ScrollView {
                    VStack(alignment: .leading, spacing: 22) {
                        profileHeader
                        subscriptionSummary

                        settingsSection(
                            "Consultorio",
                            subtitle: "Identidad profesional y presencia pública",
                            rows: [
                                .init(icon: "person.text.rectangle", title: "Información del médico",
                                      subtitle: "Especialidad, cédula y trayectoria", sheet: .doctorInfo),
                                .init(icon: "cross.case", title: "Datos del consultorio",
                                      subtitle: "Dirección, contacto y ubicación", sheet: .clinicInfo),
                                .init(icon: "calendar.badge.clock", title: "Horarios de atención",
                                      subtitle: "Días, duración de citas y descansos", sheet: .schedule),
                                .init(icon: "link", title: "Enlace de reservas",
                                      subtitle: "Publicar o desactivar la agenda", sheet: .onlineLink,
                                      status: authVM.currentDoctor?.bookingEnabled == true ? "Activo" : nil),
                                .init(icon: "person.crop.square", title: "Perfil público",
                                      subtitle: "Presentación para tus pacientes", sheet: .publicProfile),
                                .init(icon: "globe", title: "Redes sociales",
                                      subtitle: "Enlaces de contacto y difusión", sheet: .socialLinks),
                                .init(icon: "photo.on.rectangle", title: "Galería y fotografías",
                                      subtitle: "Imágenes de tu página pública", sheet: .gallery)
                            ]
                        )

                        settingsSection(
                            "Recetas y documentos",
                            subtitle: "La presentación profesional de tus recetas",
                            rows: [
                                .init(icon: "doc.text", title: "Personalización de documentos",
                                      subtitle: "Membrete, firma y pie de página", sheet: .docCustomization),
                                .init(icon: "slider.horizontal.3", title: "Formato de receta",
                                      subtitle: "Plantilla y tamaño de papel", sheet: .prescriptionTemplate),
                                .init(icon: "doc.richtext", title: "Vista previa de receta",
                                      subtitle: "Documento PDF real, impresión y exportación", sheet: .prescriptionPreview)
                            ]
                        )

                        settingsSection(
                            "Gestión del consultorio",
                            subtitle: "Herramientas para el trabajo diario",
                            rows: [
                                .init(icon: "video", title: "Teleconsulta",
                                      subtitle: "Modalidad y tarifas", sheet: .teleconsulta),
                                .init(icon: "message", title: "WhatsApp y recordatorios",
                                      subtitle: "Conexión pendiente de Evolution API", sheet: .whatsapp),
                                .init(icon: "shippingbox", title: "Inventario",
                                      subtitle: "Existencias y precios de insumos", sheet: .inventory),
                                .init(icon: "chart.bar.doc.horizontal", title: "Finanzas",
                                      subtitle: "Gastos y movimientos registrados", sheet: .finances),
                                .init(icon: "chart.xyaxis.line", title: "Reportes",
                                      subtitle: "Citas y productividad por médico", sheet: .reports),
                                .init(icon: "person.3", title: "Equipo y permisos",
                                      subtitle: "Médicos y personal del consultorio", sheet: .team)
                            ]
                        )

                        settingsSection(
                            "Cuenta y facturación",
                            subtitle: "Planes y preferencias de cobro",
                            rows: [
                                .init(icon: "creditcard", title: "Plan de NERVE",
                                      subtitle: "Suscripción y compras verificadas", sheet: .appleSubscription),
                                .init(icon: "banknote", title: "Preferencias de pago",
                                      subtitle: "Importes y modalidades disponibles", sheet: .paymentsBank)
                            ]
                        )

                        accountFooter
                    }
                    .padding(.horizontal, 18)
                    .padding(.top, 12)
                    // The main tab bar floats above the scroll view.
                    .padding(.bottom, 125)
                }
                .scrollIndicators(.hidden)
            }
            .navigationTitle("Configuración")
            .navigationBarTitleDisplayMode(.large)
            .sheet(item: $activeSheet) { sheet in
                switch sheet {
                case .doctorInfo: DoctorInfoSheet().environmentObject(authVM)
                case .whatsapp: WhatsAppNotifSheet().environmentObject(authVM)
                case .clinicInfo: ClinicDetailsSheet().environmentObject(authVM)
                case .docCustomization: DocumentCustomizationSheet().environmentObject(authVM)
                case .prescriptionTemplate: PrescriptionTemplateSheet().environmentObject(authVM)
                case .prescriptionPreview: PrescriptionPreviewSheet().environmentObject(authVM)
                case .onlineLink: OnlineLinkSheet().environmentObject(authVM)
                case .publicProfile: PublicProfileSheet().environmentObject(authVM)
                case .schedule: ScheduleConfigSheet().environmentObject(authVM)
                case .socialLinks: SocialLinksSheet().environmentObject(authVM)
                case .gallery: GalleryConfigSheet().environmentObject(authVM)
                case .teleconsulta: TeleconsultaConfigSheet().environmentObject(authVM)
                case .paymentsBank: PaymentsBankSheet().environmentObject(authVM)
                case .appleSubscription: AppleSubscriptionSheet().environmentObject(storeKitVM)
                case .inventory: InventoryConfigSheet().environmentObject(authVM)
                case .finances: FinancesConfigSheet().environmentObject(authVM)
                case .reports: ReportsConfigSheet().environmentObject(authVM)
                case .team: TeamConfigSheet().environmentObject(authVM)
                }
            }
            .confirmationDialog(
                "¿Cerrar sesión?",
                isPresented: $showSignOutAlert, titleVisibility: .visible
            ) {
                Button("Cerrar sesión", role: .destructive) { authVM.signOut() }
                Button("Cancelar", role: .cancel) {}
            }
            .confirmationDialog(
                "Solicitar eliminación de cuenta",
                isPresented: $showDeleteAccountAlert, titleVisibility: .visible
            ) {
                Button("Enviar solicitud", role: .destructive) {
                    submitAccountDeletionRequest()
                }
                Button("Cancelar", role: .cancel) {}
            } message: {
                Text("NERVE registrará tu solicitud para revisión. No se borran automáticamente expedientes, recetas o citas que deban conservarse por ley.")
            }
            .alert("Solicitud de eliminación", isPresented: $showDeletionResultAlert) {
                Button("Entendido", role: .cancel) {}
            } message: {
                Text(deletionRequestMessage)
            }
            .task(id: authVM.currentDoctor?.clinicId) {
                verifiedPlan = try? await SupabaseManager.shared.verifiedPlanAccess()
            }
        }
    }

    private func submitAccountDeletionRequest() {
        guard !isSubmittingDeletionRequest else { return }
        isSubmittingDeletionRequest = true
        Task { @MainActor in
            defer { isSubmittingDeletionRequest = false }
            do {
                try await SupabaseManager.shared.requestAccountDeletion()
                deletionRequestMessage = "Tu solicitud quedó registrada en NERVE. Soporte revisará tu identidad y las obligaciones de conservación de los expedientes. No se borraron datos automáticamente."
            } catch {
                deletionRequestMessage = "No pudimos registrar la solicitud: \(error.localizedDescription). Puedes comunicarte con soporte@nervehealthsystems.com."
            }
            showDeletionResultAlert = true
        }
    }

    private func requiredTier(_ sheet: ActiveConfigSheet) -> String? {
        switch sheet {
        case .inventory, .finances, .reports, .gallery,
             .docCustomization, .prescriptionTemplate, .socialLinks:
            return "professional"
        case .team:
            return "clinic"
        default:
            return nil
        }
    }

    private func hasTier(_ required: String) -> Bool {
        guard let verifiedPlan else { return false }
        if required == "clinic" {
            return verifiedPlan.data.tier == "clinic" && verifiedPlan.role == "admin"
        }
        return verifiedPlan.data.tier == "professional" || verifiedPlan.data.tier == "clinic"
    }

    private var profileHeader: some View {
        Button { activeSheet = .doctorInfo } label: {
            HStack(spacing: 14) {
                ZStack {
                    Circle()
                        .fill(Color.nervePrimaryTeal.opacity(0.17))
                        .frame(width: 56, height: 56)

                    if let path = authVM.currentDoctor?.profilePhotoUrl,
                       let url = URL(string: path), !path.isEmpty {
                        AsyncImage(url: url) { image in
                            image.resizable().scaledToFill()
                        } placeholder: {
                            Image(systemName: "person.crop.circle")
                                .font(.system(size: 27, weight: .light))
                                .foregroundStyle(Color.nervePrimaryTeal)
                        }
                        .frame(width: 55, height: 55)
                        .clipShape(Circle())
                    } else {
                        Image(systemName: "person.crop.circle")
                            .font(.system(size: 27, weight: .light))
                            .foregroundStyle(Color.nervePrimaryTeal)
                    }
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text(authVM.currentDoctor?.fullName ?? "Perfil profesional")
                        .font(.system(size: 16, weight: .semibold))
                        .foregroundStyle(.white)
                        .lineLimit(2)
                    Text(authVM.currentDoctor?.specialty ?? "Completa tu especialidad")
                        .font(.subheadline)
                        .foregroundStyle(Color.nervePrimaryTeal)
                        .lineLimit(1)
                    Text(authVM.currentDoctor?.clinicName ?? "Mi consultorio")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                        .lineLimit(1)
                }
                Spacer(minLength: 4)
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.nerveTextMuted)
            }
            .padding(17)
            .background(Color.white.opacity(0.055),
                        in: RoundedRectangle(cornerRadius: 19, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 19, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.09), lineWidth: 1)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Editar perfil profesional")
    }

    private var subscriptionSummary: some View {
        VStack(alignment: .leading, spacing: 13) {
            HStack(spacing: 12) {
                Image(systemName: "checkmark.shield")
                    .font(.title3.weight(.medium))
                    .foregroundStyle(Color.nervePrimaryTeal)
                    .frame(width: 42, height: 42)
                    .background(Color.nervePrimaryTeal.opacity(0.13),
                                in: RoundedRectangle(cornerRadius: 12))

                VStack(alignment: .leading, spacing: 4) {
                    Text("Plan y suscripción")
                        .font(.headline)
                        .foregroundStyle(.white)
                    Text(verifiedPlan?.data.name ?? "Verificando acceso con el servidor")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                }
                Spacer()
            }

            if verifiedPlan?.data.tier != nil && verifiedPlan?.data.tier != "free" {
                HStack(spacing: 8) {
                    Image(systemName: "checkmark.circle.fill")
                    Text("Suscripción verificada")
                }
                .font(.caption.weight(.semibold))
                .foregroundStyle(Color.nervePrimaryTeal)

                if let expiration = storeKitVM.expirationDate {
                    Text("Vigencia hasta \(expiration.formatted(date: .abbreviated, time: .omitted))")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                }
            } else {
                Text(verifiedPlan?.data.tier == "free"
                     ? "NERVE Inicio: agenda, pacientes, expedientes y recetas esenciales sin pago."
                     : "No se pudo verificar el plan del servidor. Las funciones premium permanecen protegidas.")
                    .font(.caption)
                    .foregroundStyle(Color.nerveTextMuted)
                    .fixedSize(horizontal: false, vertical: true)
            }

            HStack {
                if storeKitVM.isTestStore {
                    Label("Entorno de pruebas", systemImage: "hammer")
                        .font(.caption2.weight(.medium))
                        .foregroundStyle(Color.nerveTextMuted)
                }
                Spacer()
                Button {
                    activeSheet = .appleSubscription
                } label: {
                    HStack(spacing: 5) {
                        Text("Ver planes")
                        Image(systemName: "arrow.up.right")
                    }
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.nervePrimaryTeal)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(17)
        .background(
            LinearGradient(
                colors: [
                    Color(red: 0.10, green: 0.18, blue: 0.23).opacity(0.88),
                    Color(red: 0.075, green: 0.10, blue: 0.16)
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            ),
            in: RoundedRectangle(cornerRadius: 19, style: .continuous)
        )
        .overlay {
            RoundedRectangle(cornerRadius: 19, style: .continuous)
                .strokeBorder(Color.white.opacity(0.10), lineWidth: 1)
        }
    }

    private func settingsSection(
        _ title: String,
        subtitle: String,
        rows: [SettingEntry]
    ) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.headline.weight(.semibold))
                    .foregroundStyle(.white)
                Text(subtitle)
                    .font(.caption)
                    .foregroundStyle(Color.nerveTextMuted)
            }
            .padding(.horizontal, 4)

            VStack(spacing: 0) {
                ForEach(Array(rows.enumerated()), id: \.offset) { index, item in
                    Button {
                        if let tier = requiredTier(item.sheet), !hasTier(tier) {
                            activeSheet = .appleSubscription
                        } else {
                            activeSheet = item.sheet
                        }
                    } label: {
                        HStack(spacing: 13) {
                            Image(systemName: item.icon)
                                .font(.system(size: 17, weight: .medium))
                                .foregroundStyle(Color.nervePrimaryTeal)
                                .frame(width: 32, height: 32)
                                .background(Color.nervePrimaryTeal.opacity(0.10),
                                            in: RoundedRectangle(cornerRadius: 9))

                            VStack(alignment: .leading, spacing: 3) {
                                Text(item.title)
                                    .font(.subheadline.weight(.medium))
                                    .foregroundStyle(.white)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                Text(item.subtitle)
                                    .font(.caption)
                                    .foregroundStyle(Color.nerveTextMuted)
                                    .lineLimit(2)
                                    .frame(maxWidth: .infinity, alignment: .leading)
                            }

                            if let required = requiredTier(item.sheet), !hasTier(required) {
                                Label(required == "clinic" ? "Clínica" : "Pro",
                                      systemImage: "lock.fill")
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(Color.nerveTextMuted)
                            } else if let status = item.status {
                                Text(status)
                                    .font(.caption2.weight(.semibold))
                                    .foregroundStyle(Color.nervePrimaryTeal)
                            }

                            Image(systemName: "chevron.right")
                                .font(.caption.weight(.medium))
                                .foregroundStyle(Color.nerveTextMuted.opacity(0.75))
                        }
                        .contentShape(Rectangle())
                        .padding(.horizontal, 15)
                        .padding(.vertical, 13)
                    }
                    .buttonStyle(.plain)

                    if index != rows.count - 1 {
                        Divider()
                            .overlay(Color.white.opacity(0.035))
                            .padding(.leading, 60)
                    }
                }
            }
            .background(Color.white.opacity(0.045),
                        in: RoundedRectangle(cornerRadius: 18, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.07), lineWidth: 1)
            }
        }
    }

    private var accountFooter: some View {
        VStack(spacing: 16) {
            Button { showSignOutAlert = true } label: {
                Label("Cerrar sesión", systemImage: "rectangle.portrait.and.arrow.right")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(Color.nerveStatusRed)
                    .frame(maxWidth: .infinity, minHeight: 48)
            }
            .background(Color.nerveStatusRed.opacity(0.07),
                        in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .buttonStyle(.plain)

            Button { showDeleteAccountAlert = true } label: {
                Text("Solicitar eliminación de cuenta y datos")
                    .font(.caption)
                    .foregroundStyle(Color.nerveStatusRed.opacity(0.85))
            }
            .buttonStyle(.plain)

            HStack(spacing: 18) {
                Link("Privacidad", destination: URL(string:
                    "https://app.nervehealthsystems.com/legal/privacidad")!)
                Link("Términos de uso", destination: URL(string:
                    "https://app.nervehealthsystems.com/legal/terminos")!)
            }
            .font(.caption)
            .foregroundStyle(Color.nerveTextMuted)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 4)
    }
}

// MARK: - 1. Información del Médico
struct DoctorInfoSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var fullName = ""
    @State var specialty = ""
    @State var licenseNumber = ""
    @State var university = ""
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Información del Médico", dismiss: dismiss) {
            VStack(spacing: 12) {
                CustomEditField(label: "Nombre Completo (en recetas)", text: $fullName)
                CustomEditField(label: "Especialidad Médica", text: $specialty)
                CustomEditField(label: "Cédula Profesional", text: $licenseNumber)
                CustomEditField(label: "Universidad / Institución", text: $university)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "full_name": fullName,
                        "specialty": specialty,
                        "license_number": licenseNumber,
                        "university": university
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            fullName = authVM.currentDoctor?.fullName ?? ""
            specialty = authVM.currentDoctor?.specialty ?? ""
            licenseNumber = authVM.currentDoctor?.licenseNumber ?? ""
            university = authVM.currentDoctor?.university ?? ""
        }
    }
}

// MARK: - 2. Notificaciones por WhatsApp
struct WhatsAppNotifSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var waPhone = ""
    @State var waEnabled = false
    @State var waStatus: String = "Sin vincular"
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Notificaciones por WhatsApp", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Servidor de Envíos").font(.caption).foregroundColor(.nerveTextMuted)
                        HStack {
                            Circle().fill(Color.orange).frame(width: 8, height: 8)
                            Text(waStatus).font(.subheadline).bold().foregroundColor(.white)
                        }
                    }
                    Spacer()
                    Image(systemName: "message.circle.fill")
                        .font(.system(size: 36)).foregroundColor(.green)
                }

                Divider().background(Color.nerveBorderSlate)

                // Mensaje Informativo para Vincular QR en la Web
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        Image(systemName: "laptopcomputer")
                            .foregroundColor(.nervePrimaryTeal)
                        Text("VINCULACIÓN WHATSAPP BUSINESS")
                            .font(.caption).bold()
                            .foregroundColor(.nervePrimaryTeal)
                    }

                    Text("Para escanear el Código QR de tu WhatsApp Business por primera vez o gestionar la conexión de tu línea médica, ingresa a la versión web desde tu computadora:")
                        .font(.caption)
                        .foregroundColor(.nerveTextMuted)

                    Button(action: {
                        if let url = URL(string: "https://app.nervehealthsystems.com/autonomous-dashboard/configuracion") {
                            UIApplication.shared.open(url)
                        }
                    }) {
                        HStack {
                            Image(systemName: "safari.fill")
                            Text("Abrir NERVE Web (app.nervehealthsystems.com)")
                                .font(.caption).bold()
                        }
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(Color.nervePrimaryTeal.opacity(0.15))
                        .foregroundColor(.nervePrimaryTeal)
                        .cornerRadius(10)
                        .overlay(
                            RoundedRectangle(cornerRadius: 10)
                                .stroke(Color.nervePrimaryTeal.opacity(0.4), lineWidth: 1)
                        )
                    }
                }
                .padding(14)
                .liquidGlassCard(cornerRadius: 16)

                Text("Los mensajes automáticos todavía no están conectados a Evolution API en esta base de NERVE. Se puede guardar el teléfono, pero no se enviarán confirmaciones.")
                    .font(.footnote)
                    .foregroundColor(.orange)
                Toggle("Recordatorios automáticos (no disponibles)", isOn: $waEnabled)
                    .tint(.nervePrimaryTeal).foregroundColor(.nerveTextMuted)
                    .disabled(true)

                CustomEditField(label: "Teléfono / WhatsApp de Envíos", text: $waPhone)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "clinic_phone": waPhone
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            waPhone = authVM.currentDoctor?.clinicPhone ?? ""
        }
    }
}

// MARK: - 3. Consultorio / Clínica
struct ClinicDetailsSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var clinicName = ""
    @State var clinicSubtitle = ""
    @State var clinicAddress = ""
    @State var clinicPhone = ""
    @State var clinicEmail = ""
    @State var clinicCity = ""
    @State var clinicState = ""
    @State var clinicPostalCode = ""
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Consultorio / Clínica", dismiss: dismiss) {
            VStack(spacing: 12) {
                CustomEditField(label: "Nombre del Consultorio", text: $clinicName)
                CustomEditField(label: "Subtítulo / Lema", text: $clinicSubtitle)
                CustomEditField(label: "Dirección de Atención", text: $clinicAddress)
                CustomEditField(label: "Teléfono de Clínica", text: $clinicPhone)
                CustomEditField(label: "Correo Electrónico de Clínica", text: $clinicEmail)
                CustomEditField(label: "Ciudad", text: $clinicCity)
                CustomEditField(label: "Estado", text: $clinicState)
                CustomEditField(label: "Código Postal", text: $clinicPostalCode)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "clinic_name": clinicName,
                        "clinic_subtitle": clinicSubtitle,
                        "clinic_address": clinicAddress,
                        "clinic_phone": clinicPhone,
                        "clinic_email": clinicEmail,
                        "clinic_city": clinicCity,
                        "clinic_state": clinicState,
                        "clinic_postal_code": clinicPostalCode
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            let doc = authVM.currentDoctor
            clinicName = doc?.clinicName ?? ""
            clinicSubtitle = doc?.clinicSubtitle ?? ""
            clinicAddress = doc?.clinicAddress ?? ""
            clinicPhone = doc?.clinicPhone ?? doc?.phone ?? ""
            clinicEmail = doc?.clinicEmail ?? ""
            clinicCity = doc?.clinicCity ?? ""
            clinicState = doc?.clinicState ?? ""
            clinicPostalCode = doc?.clinicPostalCode ?? ""
        }
    }
}

// MARK: - 4. Personalización de Documentos
struct DocumentCustomizationSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var footerText = ""
    @State var signatureLabel = ""
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Personalización de Documentos", dismiss: dismiss) {
            VStack(spacing: 12) {
                CustomEditField(label: "Texto al Pie de Receta", text: $footerText)
                CustomEditField(label: "Etiqueta de Firma Médico", text: $signatureLabel)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "footer_text": footerText,
                        "signature_label": signatureLabel
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            footerText = authVM.currentDoctor?.footerText ?? ""
            signatureLabel = authVM.currentDoctor?.signatureLabel ?? ""
        }
    }
}

// MARK: - 5. Plantilla de Receta
struct PrescriptionTemplateSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var templateStyle = "classic"
    @State var pageSize = "full"
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Plantilla de Receta", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                Text("Estilo de Plantilla").font(.caption).foregroundColor(.nerveTextMuted)
                Picker("Estilo", selection: $templateStyle) {
                    Text("Clásico").tag("classic")
                    Text("Moderno").tag("modern")
                }.pickerStyle(.segmented)

                Text("Tamaño de Hoja").font(.caption).foregroundColor(.nerveTextMuted)
                Picker("Tamaño", selection: $pageSize) {
                    Text("Carta Completa").tag("full")
                    Text("Media Carta").tag("half")
                }.pickerStyle(.segmented)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "template_style": templateStyle,
                        "page_size": pageSize
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            templateStyle = authVM.currentDoctor?.templateStyle ?? "classic"
            pageSize = authVM.currentDoctor?.pageSize ?? "full"
        }
    }
}

// MARK: - 6. Vista Previa de Receta
// The preview uses the exact same PDF renderer as the prescription workflow.
// Unlike the old text mock-up, this displays a real, zoomable PDF document.
private struct NerveLivePDFPreview: UIViewRepresentable {
    let data: Data

    func makeUIView(context: Context) -> PDFView {
        let view = PDFView()
        view.autoScales = true
        view.displayMode = .singlePageContinuous
        view.displayDirection = .vertical
        view.backgroundColor = UIColor.systemGray6
        view.usePageViewController(false)
        view.document = PDFDocument(data: data)
        return view
    }

    func updateUIView(_ view: PDFView, context: Context) {
        if view.document?.dataRepresentation() != data {
            view.document = PDFDocument(data: data)
        }
    }
}

struct PrescriptionPreviewSheet: View {
    @EnvironmentObject private var authVM: AuthViewModel
    @Environment(\.dismiss) private var dismiss
    @State private var previewPDF: Data?
    @State private var renderError: String?

    private let previewPatient = "VISTA PREVIA — SIN VALIDEZ"

    var body: some View {
        SheetContainer(title: "Vista previa de receta", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Tu receta, tal como se imprime")
                            .font(.headline)
                            .foregroundStyle(.white)
                        Text("Documento PDF generado con los datos y la plantilla de tu perfil.")
                            .font(.caption)
                            .foregroundStyle(Color.nerveTextMuted)
                    }
                    Spacer()
                    Button {
                        generatePreview()
                    } label: {
                        Image(systemName: "arrow.clockwise")
                            .font(.subheadline.weight(.medium))
                            .frame(width: 36, height: 36)
                    }
                    .accessibilityLabel("Actualizar la vista previa")
                    .tint(.nervePrimaryTeal)
                }

                if let data = previewPDF {
                    NerveLivePDFPreview(data: data)
                        .frame(height: 535)
                        .clipShape(RoundedRectangle(cornerRadius: 13))
                        .overlay {
                            RoundedRectangle(cornerRadius: 13)
                                .strokeBorder(Color.white.opacity(0.15), lineWidth: 1)
                        }
                        .accessibilityLabel("Vista previa del PDF de receta")

                    HStack(spacing: 11) {
                        Button {
                            PrescriptionPDFHelper.printPrescription(pdfData: data)
                        } label: {
                            Label("Imprimir", systemImage: "printer")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.bordered)
                        .tint(.nervePrimaryTeal)

                        Button {
                            PrescriptionPDFHelper.sharePrescription(
                                pdfData: data,
                                patientName: "Muestra_NERVE_No_Valida"
                            )
                        } label: {
                            Label("Compartir PDF", systemImage: "square.and.arrow.up")
                                .frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(.nervePrimaryTeal)
                    }

                    Text("Este archivo es una muestra visual claramente identificada, no una receta para pacientes. Los documentos clínicos se generan desde el expediente con los datos reales del paciente.")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                        .fixedSize(horizontal: false, vertical: true)
                } else if let renderError {
                    Label(renderError, systemImage: "exclamationmark.triangle")
                        .font(.footnote)
                        .foregroundStyle(.orange)
                } else {
                    ProgressView("Preparando documento…")
                        .tint(.nervePrimaryTeal)
                }

                Button {
                    dismiss()
                } label: {
                    Text("Volver a la configuración")
                        .font(.subheadline)
                }
                .tint(.nerveTextMuted)
            }
        }
        .onAppear { generatePreview() }
    }

    private func generatePreview() {
        let pdf = PrescriptionPDFHelper.generatePrescriptionPDF(
            doctor: authVM.currentDoctor,
            patientName: previewPatient,
            diagnosis: "",
            medications: [],
            generalInstructions: "DOCUMENTO DE MUESTRA. NO VALIDO PARA PRESCRIBIR."
        )
        if pdf.isEmpty {
            previewPDF = nil
            renderError = "No fue posible generar el PDF. Comprueba los datos de tu perfil."
        } else {
            previewPDF = pdf
            renderError = nil
        }
    }
}

// MARK: - 7. Enlace de Reserva Online (URL Oficial Servidor)
struct OnlineLinkSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var slug = ""
    @State var bookingEnabled = false
    @State var isSaving = false
    @State var isCopied = false

    var serverDomainLink: String {
        let cleanSlug = slug.isEmpty ? "tu-nombre" : slug
        return "https://app.nervehealthsystems.com/autonomous-doctor/\(cleanSlug)"
    }

    var body: some View {
        SheetContainer(title: "Enlace de Reserva Online", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                Text("Tu página de reserva pública NERVE:")
                    .font(.caption).foregroundColor(.nerveTextMuted)

                HStack {
                    Text(serverDomainLink)
                        .font(.subheadline).bold().foregroundColor(.nervePrimaryTeal)
                        .lineLimit(1)
                    Spacer()
                    Button(action: {
                        UIPasteboard.general.string = serverDomainLink
                        isCopied = true
                        DispatchQueue.main.asyncAfter(deadline: .now() + 2) { isCopied = false }
                    }) {
                        Image(systemName: isCopied ? "checkmark.circle.fill" : "doc.on.doc.fill")
                            .foregroundColor(isCopied ? .green : .nervePrimaryTeal)
                    }
                    .disabled(!bookingEnabled || authVM.currentDoctor?.slug != slug)
                }
                .padding(12)
                .background(Color.black.opacity(0.4))
                .cornerRadius(12)

                CustomEditField(label: "Identificador Único (Slug)", text: $slug)

                Toggle("Publicar agenda para reservas", isOn: $bookingEnabled)
                    .tint(.nervePrimaryTeal)
                    .foregroundColor(.white)

                Text(bookingEnabled
                    ? "La agenda será visible para quienes tengan este enlace. Comprueba los horarios y prueba la reserva antes de compartirlo."
                    : "Tu agenda está privada. Configura primero los horarios y activa la publicación cuando esté lista.")
                    .font(.footnote)
                    .foregroundColor(bookingEnabled ? .orange : .nerveTextMuted)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "slug": slug.lowercased().trimmingCharacters(in: .whitespacesAndNewlines),
                        "booking_enabled": bookingEnabled
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            slug = authVM.currentDoctor?.slug ?? ""
            bookingEnabled = authVM.currentDoctor?.bookingEnabled ?? false
        }
    }
}

// MARK: - 8. Perfil Público & Foto de Perfil (Con Carga de Foto)
struct PublicProfileSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var bio = ""
    @State var selectedPhotoItem: PhotosPickerItem? = nil
    @State var isUploadingPhoto = false
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Perfil Público & Foto", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                // Photo Picker Header
                HStack(spacing: 16) {
                    if let photoUrl = authVM.currentDoctor?.profilePhotoUrl, !photoUrl.isEmpty, let url = URL(string: photoUrl) {
                        AsyncImage(url: url) { phase in
                            switch phase {
                            case .success(let img):
                                img.resizable().aspectRatio(contentMode: .fill)
                            default:
                                Image(systemName: "person.crop.circle.fill").font(.system(size: 50)).foregroundColor(.white)
                            }
                        }
                        .frame(width: 70, height: 70)
                        .clipShape(Circle())
                        .overlay(Circle().stroke(Color.nervePrimaryTeal, lineWidth: 2))
                    } else {
                        Image(systemName: "person.crop.circle.fill")
                            .font(.system(size: 60))
                            .foregroundColor(.nerveTextMuted)
                    }

                    VStack(alignment: .leading, spacing: 8) {
                        PhotosPicker(selection: $selectedPhotoItem, matching: .images) {
                            HStack {
                                if isUploadingPhoto {
                                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                } else {
                                    Image(systemName: "photo.badge.plus")
                                    Text("Cambiar Foto de Perfil").font(.caption).bold()
                                }
                            }
                            .padding(.horizontal, 14)
                            .padding(.vertical, 8)
                            .background(Color.nervePrimaryTeal)
                            .foregroundColor(.black)
                            .cornerRadius(10)
                        }
                        .disabled(true)
                        .onChange(of: selectedPhotoItem) { oldValue, newItem in
                            Task {
                                if let data = try? await newItem?.loadTransferable(type: Data.self) {
                                    isUploadingPhoto = true
                                    if let url = try? await SupabaseManager.shared.uploadImage(imageData: data, folder: "profile") {
                                        _ = await authVM.updateAnyDoctorProfile(payload: ["profile_photo_url": url])
                                    }
                                    isUploadingPhoto = false
                                }
                            }
                        }

                        Text("Carga de imagen pendiente de conectar al almacenamiento público seguro de NERVE.")
                            .font(.caption2).foregroundColor(.nerveTextMuted)
                    }
                }

                Divider().background(Color.nerveBorderSlate)

                Text("Reseña Biográfica y Experiencia Médica").font(.caption).foregroundColor(.nerveTextMuted)
                TextEditor(text: $bio)
                    .frame(height: 120)
                    .padding(8)
                    .background(Color.black.opacity(0.4))
                    .cornerRadius(12)
                    .foregroundColor(.white)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: ["bio": bio])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            bio = authVM.currentDoctor?.bio ?? ""
        }
    }
}

// MARK: - 9. Horarios de Atención & Hora de Comida (Edición Completa de Horas)
struct ScheduleConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss

    @State var durationMinutes = 30
    @State var breakEnabled = false
    @State var breakStart = Date()
    @State var breakEnd = Date()

    @State var days: [DayScheduleState] = [
        DayScheduleState(id: "1", name: "Lunes", active: true, startStr: "09:00", endStr: "18:00"),
        DayScheduleState(id: "2", name: "Martes", active: true, startStr: "09:00", endStr: "18:00"),
        DayScheduleState(id: "3", name: "Miércoles", active: true, startStr: "09:00", endStr: "18:00"),
        DayScheduleState(id: "4", name: "Jueves", active: true, startStr: "09:00", endStr: "18:00"),
        DayScheduleState(id: "5", name: "Viernes", active: true, startStr: "09:00", endStr: "18:00"),
        DayScheduleState(id: "6", name: "Sábado", active: true, startStr: "09:00", endStr: "14:00"),
        DayScheduleState(id: "0", name: "Domingo", active: false, startStr: "09:00", endStr: "18:00")
    ]
    @State var isSaving = false

    struct DayScheduleState: Identifiable {
        let id: String
        let name: String
        var active: Bool
        var startStr: String
        var endStr: String
    }

    var body: some View {
        SheetContainer(title: "Horarios de Atención & Comida", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Duración de la cita")
                        .font(.subheadline)
                        .foregroundColor(.white)
                    Spacer()
                    Picker("Minutos", selection: $durationMinutes) {
                        ForEach(Array(stride(from: 10, through: 120, by: 5)), id: \.self) { minutes in
                            Text("\(minutes) min").tag(minutes)
                        }
                    }
                    .tint(.nervePrimaryTeal)
                }

                // Section: Days of Week
                Text("DÍAS Y HORAS DE ATENCIÓN").font(.caption).bold().foregroundColor(.nerveTextMuted)

                ForEach($days) { $day in
                    VStack(alignment: .leading, spacing: 8) {
                        Toggle(day.name, isOn: $day.active)
                            .tint(.nervePrimaryTeal)
                            .foregroundColor(.white)

                        if day.active {
                            HStack {
                                Text("Inicio:").font(.caption).foregroundColor(.nerveTextMuted)
                                TextField("09:00", text: $day.startStr)
                                    .frame(width: 70)
                                    .multilineTextAlignment(.center)
                                    .padding(6)
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(8)
                                    .foregroundColor(.white)

                                Spacer()

                                Text("Fin:").font(.caption).foregroundColor(.nerveTextMuted)
                                TextField("18:00", text: $day.endStr)
                                    .frame(width: 70)
                                    .multilineTextAlignment(.center)
                                    .padding(6)
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(8)
                                    .foregroundColor(.white)
                            }
                            .padding(.leading, 12)
                        }
                    }
                    .padding(10)
                    .background(Color.black.opacity(0.2))
                    .cornerRadius(12)
                }

                Divider().background(Color.nerveBorderSlate)

                // Section: Break / Lunch Time
                Text("HORA DE COMIDA / DESCANSO").font(.caption).bold().foregroundColor(.nerveTextMuted)

                Toggle("Habilitar Hora de Comida", isOn: $breakEnabled)
                    .tint(.nervePrimaryTeal)
                    .foregroundColor(.white)

                if breakEnabled {
                    HStack {
                        DatePicker("Inicio Comida", selection: $breakStart, displayedComponents: .hourAndMinute)
                            .foregroundColor(.white)
                        Spacer()
                        DatePicker("Fin Comida", selection: $breakEnd, displayedComponents: .hourAndMinute)
                            .foregroundColor(.white)
                    }
                    .font(.subheadline)
                }

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    var daysDict: [String: [String: Any]] = [:]
                    for d in days {
                        daysDict[d.id] = ["active": d.active, "start": d.startStr, "end": d.endStr]
                    }
                    let payload: [String: Any] = [
                        "schedule_settings": [
                            "duration": durationMinutes,
                            "break_enabled": breakEnabled,
                            "break_start": Self.hourMinute.string(from: breakStart),
                            "break_end": Self.hourMinute.string(from: breakEnd),
                            "days": daysDict
                        ]
                    ]
                    let didSave = await authVM.updateAnyDoctorProfile(payload: payload)
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            guard let saved = authVM.currentDoctor?.scheduleSettings else { return }
            durationMinutes = saved.duration ?? 30
            breakEnabled = saved.breakEnabled ?? false
            if let time = saved.breakStart, let date = Self.hourMinute.date(from: time) {
                breakStart = date
            }
            if let time = saved.breakEnd, let date = Self.hourMinute.date(from: time) {
                breakEnd = date
            }
            if let storedDays = saved.days {
                for i in days.indices {
                    if let day = storedDays[days[i].id] {
                        days[i].active = day.active
                        days[i].startStr = day.start
                        days[i].endStr = day.end
                    }
                }
            }
        }
    }

    private static let hourMinute: DateFormatter = {
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm"
        formatter.locale = Locale(identifier: "en_US_POSIX")
        return formatter
    }()
}

// MARK: - 10. Redes Sociales
struct SocialLinksSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var website = ""
    @State var facebook = ""
    @State var instagram = ""
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Redes Sociales y Enlaces Externos", dismiss: dismiss) {
            VStack(spacing: 12) {
                CustomEditField(label: "Sitio Web Oficial", text: $website)
                CustomEditField(label: "Página de Facebook", text: $facebook)
                CustomEditField(label: "Perfil de Instagram", text: $instagram)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "social_links": ["website": website, "facebook": facebook, "instagram": instagram]
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            let links = authVM.currentDoctor?.socialLinks
            website = links?["website"] ?? ""
            facebook = links?["facebook"] ?? ""
            instagram = links?["instagram"] ?? ""
        }
    }
}

// MARK: - 11. Galería de Imágenes y Flyers (PhotosPicker Nativo)
struct GalleryConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State private var selectedItem: PhotosPickerItem? = nil
    @State private var uploadedImages: [String] = []
    @State private var isUploading = false
    @State private var isSaving = false

    var body: some View {
        SheetContainer(title: "Galería de Imágenes & Flyers", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                PhotosPicker(selection: $selectedItem, matching: .images) {
                    HStack {
                        if isUploading {
                            ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                        } else {
                            Image(systemName: "plus.circle.fill")
                            Text("Subir Nuevo Flyer o Foto del Consultorio")
                                .fontWeight(.bold)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 50)
                    .background(Color.nervePrimaryTeal)
                    .foregroundColor(.black)
                    .cornerRadius(14)
                }
                .disabled(true)
                .onChange(of: selectedItem) { oldValue, newItem in
                    Task {
                        if let data = try? await newItem?.loadTransferable(type: Data.self) {
                            isUploading = true
                            if let url = try? await SupabaseManager.shared.uploadImage(imageData: data, folder: "gallery") {
                                uploadedImages.append(url)
                                _ = await authVM.updateAnyDoctorProfile(payload: ["gallery_images": uploadedImages])
                            }
                            isUploading = false
                        }
                    }
                }


                Text("La subida de fotografías y flyers estará disponible al conectar el almacenamiento público de NERVE.")
                    .font(.footnote).foregroundColor(.orange)

                Text("Imágenes y Flyers Cargados (\(uploadedImages.count))")
                    .font(.caption).bold().foregroundColor(.nerveTextMuted)

                if uploadedImages.isEmpty {
                    Text("No has cargado imágenes en la galería aún.")
                        .font(.caption).foregroundColor(.nerveTextMuted).padding(.vertical, 8)
                } else {
                    LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 12) {
                        ForEach(Array(uploadedImages.enumerated()), id: \.offset) { index, imgUrl in
                            ZStack(alignment: .topTrailing) {
                                AsyncImage(url: URL(string: imgUrl)) { image in
                                    image.resizable().aspectRatio(contentMode: .fill)
                                } placeholder: {
                                    Color.nerveSurface
                                }
                                .frame(height: 100)
                                .cornerRadius(12)
                                .clipped()

                                Button(action: {
                                    uploadedImages.remove(at: index)
                                    Task {
                                        _ = await authVM.updateAnyDoctorProfile(payload: ["gallery_images": uploadedImages])
                                    }
                                }) {
                                    Image(systemName: "xmark.circle.fill")
                                        .foregroundColor(.red)
                                        .background(Color.black.clipShape(Circle()))
                                }
                                .padding(6)
                            }
                        }
                    }
                }

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let didSave = await authVM.updateAnyDoctorProfile(payload: ["gallery_images": uploadedImages])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            uploadedImages = authVM.currentDoctor?.galleryImages ?? []
        }
    }
}

// MARK: - 12. Teleconsulta Médica
struct TeleconsultaConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var teleconsultaEnabled = false
    @State var teleconsultaPrice = "0"
    @State var presencialPrice = "0"
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Teleconsulta Médica (Videollamadas)", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 14) {
                Toggle("Habilitar Consultas Online por Videollamada", isOn: $teleconsultaEnabled)
                    .tint(.nervePrimaryTeal).foregroundColor(.white)

                CustomEditField(label: "Precio de consulta presencial ($ MXN)", text: $presencialPrice)
                CustomEditField(label: "Precio por teleconsulta ($ MXN)", text: $teleconsultaPrice)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let priceVal = Double(teleconsultaPrice) ?? 0.0
                    let presencialVal = Double(presencialPrice) ?? 0.0
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "teleconsulta_enabled": teleconsultaEnabled,
                        "teleconsulta_price": priceVal,
                        "presencial_price": presencialVal
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            teleconsultaEnabled = authVM.currentDoctor?.teleconsultaEnabled ?? false
            teleconsultaPrice = "\(authVM.currentDoctor?.teleconsultaPrice ?? 0)"
            presencialPrice = "\(authVM.currentDoctor?.presencialPrice ?? 0)"
        }
    }
}

// MARK: - 13. Depósito Directo e Internacionalización
struct PaymentsBankSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State var paymentMode = "ninguno"
    @State var anticipoAmount = "0"
    @State var bankName = ""
    @State var clabe = ""
    @State var beneficiary = ""
    @State var rfc = ""
    @State var isSaving = false

    var body: some View {
        SheetContainer(title: "Depósito Directo (Stripe & Banco)", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 14) {
                Text("Modo de Cobro en Línea").font(.caption).foregroundColor(.nerveTextMuted)
                Picker("Modo", selection: $paymentMode) {
                    Text("Anticipo").tag("anticipo")
                    Text("Pago Total").tag("completo")
                    Text("Sin Cobro").tag("ninguno")
                }.pickerStyle(.segmented)

                CustomEditField(label: "Monto de Anticipo ($ MXN)", text: $anticipoAmount)

                Divider().background(Color.nerveBorderSlate).padding(.vertical, 4)

                Text("La conexión con Stripe Connect o Mercado Pago todavía no está validada en la base nueva. No introduzcas CLABE, RFC ni datos bancarios aquí.")
                    .font(.footnote)
                    .foregroundColor(.orange)

                Text("Estos ajustes solo guardan una preferencia administrativa; no cobran automáticamente a pacientes.")
                    .font(.caption)
                    .foregroundColor(.nerveTextMuted)

                SaveButton(isSaving: isSaving) {
                    isSaving = true
                    let antVal = Double(anticipoAmount) ?? 0.0
                    let didSave = await authVM.updateAnyDoctorProfile(payload: [
                        "payment_mode": paymentMode,
                        "anticipo_amount": antVal
                    ])
                    isSaving = false
                    if didSave { dismiss() }
                }
            }
        }
        .onAppear {
            let doc = authVM.currentDoctor
            paymentMode = doc?.paymentMode ?? "ninguno"
            anticipoAmount = "\(doc?.anticipoAmount ?? 0)"
            bankName = doc?.bankName ?? ""
            clabe = doc?.bankAccountClabe ?? ""
            beneficiary = doc?.bankBeneficiaryName ?? ""
            rfc = doc?.bankRfc ?? ""
        }
    }
}

// MARK: - 14. Suscripciones Nativas de Apple (StoreKit 2 Compliant)
struct AppleSubscriptionSheet: View {
    @EnvironmentObject var storeKitVM: StoreKitManager
    @Environment(\.dismiss) var dismiss
    @State private var selectedProductId: String = ""
    @State private var isPurchasing: Bool = false

    var body: some View {
        SheetContainer(title: "Planes de NERVE", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                // Header Banner
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Funciones y suscripciones")
                            .font(.headline).foregroundColor(.white)
                        Text("Las herramientas clínicas esenciales seguirán disponibles sin contratar un plan en esta etapa.")
                            .font(.caption).foregroundColor(.nerveTextMuted)
                    }
                    Spacer()
                    Image(systemName: "apple.logo")
                        .font(.system(size: 32))
                        .foregroundColor(.white)
                }

                Divider().background(Color.nerveBorderSlate)

                if let msg = storeKitVM.statusMessage {
                    HStack {
                        Image(systemName: "checkmark.circle.fill").foregroundColor(.nervePrimaryTeal)
                        Text(msg).font(.caption).foregroundColor(.white)
                    }
                    .padding(10)
                    .background(Color.nervePrimaryTeal.opacity(0.15))
                    .cornerRadius(10)
                }

                if let err = storeKitVM.purchaseErrorMessage {
                    HStack {
                        Image(systemName: "exclamationmark.triangle.fill").foregroundColor(.red)
                        Text(err).font(.caption).foregroundColor(.red)
                    }
                    .padding(10)
                    .background(Color.red.opacity(0.15))
                    .cornerRadius(10)
                }

                // Selección de Producto StoreKit (Real o Fallback)
                VStack(spacing: 10) {
                    if storeKitVM.products.isEmpty {
                        Text("No hay planes disponibles en la tienda. Aún no se puede contratar una suscripción real.")
                            .font(.caption)
                            .foregroundColor(.nerveTextMuted)
                    } else {
                        ForEach(storeKitVM.products, id: \.identifier) { product in
                            let annual = product.identifier.localizedCaseInsensitiveContains("annual")
                            SubscriptionOptionCard(
                                title: product.storeProduct.localizedTitle,
                                priceText: product.storeProduct.localizedPriceString + (annual ? " / año" : " / mes"),
                                periodText: storeKitVM.isTestStore
                                    ? (annual ? "Simulación anual, sin cargo" : "Simulación mensual, sin cargo")
                                    : (annual ? "Renovación anual automática" : "Renovación mensual automática"),
                                isSelected: selectedProductId == product.identifier
                            ) {
                                selectedProductId = product.identifier
                            }
                        }
                    }
                }

                PlanFeatureRow(title: "Agenda y pacientes básicos", value: "Sin pago")
                PlanFeatureRow(title: "Notas y recetas básicas", value: "Sin pago")
                PlanFeatureRow(title: "Plan Profesional", value: "1 médico")
                PlanFeatureRow(title: "Plan Clínica", value: "Hasta 10 médicos activos")

                Text("El plan Inicio incluye agenda interna, pacientes, expedientes y recetas de texto. Las funciones premium se habilitan únicamente cuando el servidor confirma una suscripción vigente. Los servicios externos, como videollamadas y recordatorios automáticos, dependen de su disponibilidad real.")
                    .font(.caption)
                    .foregroundColor(.nerveTextMuted)
                    .fixedSize(horizontal: false, vertical: true)

                if selectedProductId.isEmpty && !storeKitVM.products.isEmpty {
                    Text("Selecciona un plan y revisa su precio y periodo antes de continuar.")
                        .font(.caption)
                        .foregroundColor(.nerveTextMuted)
                }

                // Compra integrada mediante StoreKit y RevenueCat
                Button(action: {
                    Task {
                        isPurchasing = true
                        guard let prod = storeKitVM.products.first(where: { $0.identifier == selectedProductId }) else {
                            isPurchasing = false
                            return
                        }
                        let success = await storeKitVM.purchase(product: prod)
                        if success { dismiss() }
                        isPurchasing = false
                    }
                }) {
                    HStack {
                        if isPurchasing {
                            ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                        } else {
                            Image(systemName: "creditcard.fill")
                            Text(storeKitVM.isTestStore ? "Probar suscripción (sin cargo)" : "Suscribirse")
                                .fontWeight(.bold)
                        }
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 52)
                    .background(Color.white)
                    .foregroundColor(.black)
                    .cornerRadius(16)
                }
                .disabled(isPurchasing || selectedProductId.isEmpty || !storeKitVM.products.contains(where: { $0.identifier == selectedProductId }))

                // Botón de Restaurar Compras (Obligatorio por Guía 3.1.2)
                Button(action: {
                    Task {
                        await storeKitVM.restorePurchases()
                    }
                }) {
                    Text("Restaurar compras previas")
                        .font(.caption)
                        .fontWeight(.bold)
                        .foregroundColor(.nervePrimaryTeal)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                }

                Divider().background(Color.nerveBorderSlate)

                // 🌟 CLÁUSULA LEGAL Y DISCLOSURE MANDATORIO (REQUERIDO POR APPLE 3.1.2)
                VStack(alignment: .leading, spacing: 6) {
                    Text("Información sobre la Suscripción Auto-renovable:")
                        .font(.caption2).bold().foregroundColor(.white)

                    Text("• La suscripción se renovará automáticamente a menos que desactives la renovación automática al menos 24 horas antes del final del período actual en la configuración de tu cuenta de Apple ID.")
                        .font(.system(size: 10)).foregroundColor(.nerveTextMuted)

                    Text("• El precio, impuestos aplicables y periodo exacto se muestran en la ficha del plan y en la confirmación de compra de Apple.")
                        .font(.system(size: 10)).foregroundColor(.nerveTextMuted)

                    Text("• Puedes administrar o cancelar tu suscripción desde tu cuenta de App Store. La compra queda asociada a tu Apple ID y a tu cuenta profesional de NERVE.")
                        .font(.system(size: 10)).foregroundColor(.nerveTextMuted)

                    VStack(alignment: .leading, spacing: 8) {
                        Link("Términos de uso de NERVE", destination: URL(string: "https://app.nervehealthsystems.com/legal/terminos")!)
                        Link("Política de privacidad", destination: URL(string: "https://app.nervehealthsystems.com/legal/privacidad")!)
                        Link("Contrato de licencia estándar de Apple (EULA)", destination: URL(string: "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/")!)
                        Link("Gestionar o cancelar suscripción", destination: URL(string: "https://apps.apple.com/account/subscriptions")!)
                    }
                    .font(.caption2.bold())
                    .foregroundColor(.cyan)
                    .padding(.top, 4)
                }
            }
        }
        .task {
            await storeKitVM.fetchProducts()
        }
    }
}

// MARK: - Custom Subscription Option Card View
struct SubscriptionOptionCard: View {
    let title: String
    let priceText: String
    let periodText: String
    let isSelected: Bool
    let onTap: () -> Void

    var body: some View {
        Button(action: onTap) {
            HStack {
                VStack(alignment: .leading, spacing: 3) {
                    Text(title)
                        .font(.subheadline).bold().foregroundColor(.white)
                    Text(periodText)
                        .font(.caption2).foregroundColor(.nerveTextMuted)
                }
                Spacer()
                Text(priceText)
                    .font(.subheadline).bold().foregroundColor(.nervePrimaryTeal)
                Image(systemName: isSelected ? "checkmark.circle.fill" : "circle")
                    .foregroundColor(isSelected ? .nervePrimaryTeal : .nerveTextMuted)
            }
            .padding(12)
            .background(isSelected ? Color.nervePrimaryTeal.opacity(0.15) : Color.black.opacity(0.3))
            .cornerRadius(12)
            .overlay(
                RoundedRectangle(cornerRadius: 12)
                    .stroke(isSelected ? Color.nervePrimaryTeal : Color.white.opacity(0.1), lineWidth: 1)
            )
        }
    }
}


// MARK: - Reusable Sheet Layout Helper
struct SheetContainer<Content: View>: View {
    @EnvironmentObject private var authVM: AuthViewModel
    let title: String
    let dismiss: DismissAction
    let content: Content

    init(title: String, dismiss: DismissAction, @ViewBuilder content: () -> Content) {
        self.title = title
        self.dismiss = dismiss
        self.content = content()
    }

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Text(title)
                        .font(.title2).bold().foregroundColor(.white)
                    Spacer()
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }

                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        if let error = authVM.errorMessage, !error.isEmpty {
                            Label(error, systemImage: "exclamationmark.triangle.fill")
                                .font(.footnote)
                                .foregroundColor(.orange)
                                .padding(12)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color.orange.opacity(0.12), in: RoundedRectangle(cornerRadius: 12))
                        }
                        content
                    }
                    .padding(20)
                    .liquidGlassCard(cornerRadius: 22)
                }
            }
            .padding(20)
        }
    }
}

// MARK: - 8. Módulo de Inventario & Stock
struct InventoryConfigSheet: View {
    @EnvironmentObject private var authVM: AuthViewModel
    @Environment(\.dismiss) private var dismiss

    @State private var items: [InventoryItemModel] = []
    @State private var isLoading = true
    @State private var isSaving = false
    @State private var showEditor = false
    @State private var showDeleteConfirmation = false
    @State private var editingItem: InventoryItemModel?
    @State private var pendingDeletion: InventoryItemModel?
    @State private var moduleError: String?

    @State private var itemName = ""
    @State private var itemSKU = ""
    @State private var itemStock = "0"
    @State private var itemBuyPrice = "0"
    @State private var itemSalePrice = "0"
    @State private var itemMinStock = "5"

    private var lowStockCount: Int {
        items.filter {
            let qty = $0.quantity ?? 0
            return qty > 0 && qty <= ($0.minStock ?? 5)
        }.count
    }

    private var depletedCount: Int {
        items.filter { ($0.quantity ?? 0) == 0 }.count
    }

    private var inventoryValue: Double {
        items.reduce(0) {
            $0 + Double($1.quantity ?? 0) * ($1.purchasePrice ?? 0)
        }
    }

    var body: some View {
        SheetContainer(title: "Inventario", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 17) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Insumos del consultorio")
                            .font(.headline)
                            .foregroundStyle(.white)
                        Text("Existencias y precios registrados en NERVE")
                            .font(.caption)
                            .foregroundStyle(Color.nerveTextMuted)
                    }
                    Spacer()
                    Button {
                        resetEditor()
                        showEditor = true
                    } label: {
                        Image(systemName: "plus")
                            .font(.subheadline.weight(.semibold))
                            .frame(width: 38, height: 38)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(.nervePrimaryTeal)
                    .accessibilityLabel("Agregar insumo")
                }

                if let moduleError {
                    Label(moduleError, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote)
                        .foregroundStyle(.orange)
                        .fixedSize(horizontal: false, vertical: true)
                }

                HStack(spacing: 8) {
                    metricCell("Productos", value: "\(items.count)")
                    metricCell("Stock bajo", value: "\(lowStockCount)")
                    metricCell("Agotados", value: "\(depletedCount)")
                }
                VStack(alignment: .leading, spacing: 3) {
                    Text("Valor de compra del inventario")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                    Text(inventoryValue.formatted(.currency(code: "MXN")))
                        .font(.title3.weight(.semibold))
                        .foregroundStyle(.white)
                }
                .padding(14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.white.opacity(0.05),
                            in: RoundedRectangle(cornerRadius: 13))

                if isLoading {
                    ProgressView("Cargando inventario…").tint(.nervePrimaryTeal)
                } else if items.isEmpty {
                    ContentUnavailableView(
                        "Sin insumos registrados",
                        systemImage: "shippingbox",
                        description: Text("Agrega el primer producto de tu clínica.")
                    )
                } else {
                    ForEach(items) { item in
                        HStack(spacing: 12) {
                            VStack(alignment: .leading, spacing: 5) {
                                Text(item.name ?? "Insumo")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle(.white)
                                Text("SKU: \(item.category ?? "Sin clave")")
                                    .font(.caption)
                                    .foregroundStyle(Color.nerveTextMuted)
                                Text((item.price ?? 0).formatted(.currency(code: "MXN")))
                                    .font(.caption)
                                    .foregroundStyle(Color.nervePrimaryTeal)
                            }
                            Spacer()
                            VStack(alignment: .trailing, spacing: 5) {
                                Text("\(item.quantity ?? 0) uds.")
                                    .font(.subheadline.weight(.semibold))
                                    .foregroundStyle((item.quantity ?? 0) <= (item.minStock ?? 5)
                                        ? .orange : .white)
                                HStack(spacing: 12) {
                                    Button {
                                        prepareToEdit(item)
                                        showEditor = true
                                    } label: {
                                        Image(systemName: "pencil")
                                    }
                                    .accessibilityLabel("Editar \(item.name ?? "insumo")")

                                    Button(role: .destructive) {
                                        pendingDeletion = item
                                        showDeleteConfirmation = true
                                    } label: {
                                        Image(systemName: "trash")
                                    }
                                    .accessibilityLabel("Eliminar \(item.name ?? "insumo")")
                                }
                                .font(.subheadline)
                            }
                        }
                        .padding(14)
                        .background(Color.white.opacity(0.045),
                                    in: RoundedRectangle(cornerRadius: 14))
                    }
                }

                Button {
                    Task { await loadInventory() }
                } label: {
                    Label("Actualizar inventario", systemImage: "arrow.clockwise")
                        .font(.subheadline)
                }
                .tint(.nervePrimaryTeal)
            }
        }
        .sheet(isPresented: $showEditor) {
            NavigationStack {
                ZStack {
                    Color.nerveBackground.ignoresSafeArea()
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            CustomEditField(label: "Nombre", text: $itemName)
                            CustomEditField(label: "Clave o SKU", text: $itemSKU)
                            CustomEditField(label: "Existencias", text: $itemStock)
                            CustomEditField(label: "Precio de compra (MXN)", text: $itemBuyPrice)
                            CustomEditField(label: "Precio de venta (MXN)", text: $itemSalePrice)
                            CustomEditField(label: "Alerta de stock mínimo", text: $itemMinStock)

                            if let moduleError {
                                Label(moduleError, systemImage: "exclamationmark.triangle.fill")
                                    .font(.footnote)
                                    .foregroundStyle(.orange)
                            }

                            SaveButton(isSaving: isSaving) {
                                if await saveInventoryItem() {
                                    showEditor = false
                                }
                            }
                        }
                        .padding(20)
                    }
                }
                .navigationTitle(editingItem == nil ? "Nuevo insumo" : "Editar insumo")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Cerrar") { showEditor = false }
                            .tint(.nervePrimaryTeal)
                    }
                }
            }
            .preferredColorScheme(.dark)
        }
        .alert("¿Eliminar este insumo?",
               isPresented: $showDeleteConfirmation, presenting: pendingDeletion) { item in
            Button("Eliminar", role: .destructive) {
                Task { await deleteInventoryItem(item) }
            }
            Button("Cancelar", role: .cancel) {}
        } message: { item in
            Text("Se eliminará \(item.name ?? "el insumo") del inventario. Los movimientos históricos no deben borrarse.")
        }
        .task { await loadInventory() }
    }

    private func metricCell(_ title: String, value: String) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(title)
                .font(.caption2)
                .foregroundStyle(Color.nerveTextMuted)
            Text(value)
                .font(.headline)
                .foregroundStyle(.white)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(11)
        .background(Color.white.opacity(0.05),
                    in: RoundedRectangle(cornerRadius: 12))
    }

    private func resetEditor() {
        editingItem = nil
        itemName = ""
        itemSKU = ""
        itemStock = "0"
        itemBuyPrice = "0"
        itemSalePrice = "0"
        itemMinStock = "5"
        moduleError = nil
    }

    private func prepareToEdit(_ item: InventoryItemModel) {
        editingItem = item
        itemName = item.name ?? ""
        itemSKU = item.category ?? ""
        itemStock = String(item.quantity ?? 0)
        itemBuyPrice = String(item.purchasePrice ?? 0)
        itemSalePrice = String(item.price ?? 0)
        itemMinStock = String(item.minStock ?? 5)
        moduleError = nil
    }

    @MainActor
    private func loadInventory() async {
        isLoading = true
        defer { isLoading = false }
        do {
            let rows: [InventoryItemModel] = try await SupabaseManager.shared.request(
                endpoint: "inventory_items?order=name.asc"
            )
            items = rows
            moduleError = nil
        } catch {
            moduleError = error.localizedDescription
        }
    }

    @MainActor
    private func saveInventoryItem() async -> Bool {
        guard !isSaving else { return false }
        guard !itemName.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              let qty = Int(itemStock), qty >= 0,
              let minQty = Int(itemMinStock), minQty >= 0,
              let purchasePrice = Double(itemBuyPrice.replacingOccurrences(of: ",", with: ".")),
              let salePrice = Double(itemSalePrice.replacingOccurrences(of: ",", with: ".")),
              purchasePrice.isFinite, purchasePrice >= 0,
              salePrice.isFinite, salePrice >= 0 else {
            moduleError = "Revisa el nombre, las existencias y los importes."
            return false
        }
        isSaving = true
        defer { isSaving = false }
        let payload: [String: Any] = [
            "name": itemName.trimmingCharacters(in: .whitespacesAndNewlines),
            "sku": itemSKU.trimmingCharacters(in: .whitespacesAndNewlines),
            "stock": qty,
            "purchase_price": purchasePrice,
            "sale_price": salePrice,
            "min_stock_alert": minQty
        ]
        do {
            let body = try JSONSerialization.data(withJSONObject: payload)
            let endpoint: String
            let method: String
            if let editingItem {
                endpoint = "inventory_items?id=eq.\(editingItem.id)"
                method = "PATCH"
            } else {
                endpoint = "inventory_items"
                method = "POST"
            }
            let _: [InventoryItemModel] = try await SupabaseManager.shared.request(
                endpoint: endpoint, method: method, body: body
            )
            await loadInventory()
            return true
        } catch {
            moduleError = error.localizedDescription
            return false
        }
    }

    @MainActor
    private func deleteInventoryItem(_ item: InventoryItemModel) async {
        do {
            try await SupabaseManager.shared.removeInventoryItem(id: item.id)
            pendingDeletion = nil
            await loadInventory()
        } catch {
            moduleError = error.localizedDescription
        }
    }
}

// MARK: - 9. Módulo de Finanzas e Ingresos
struct FinancesConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss

    @State private var expenses: [ClinicExpenseModel] = []
    @State private var completedAppointments: Int = 0
    @State private var isLoading = true
    @State private var showNewExpense = false
    @State private var isSavingExpense = false
    @State private var moduleError: String?
    @State private var newConcept = ""
    @State private var newCategory = "Operación"
    @State private var newAmount = ""

    private var totalExpenses: Double {
        expenses.reduce(0.0) { $0 + $1.amount }
    }
    private var formattedExpenses: String {
        totalExpenses.formatted(.currency(code: "MXN"))
    }
    private var csvSummary: String {
        let header = "concepto,categoria,monto_mxn,fecha\n"
        return header + expenses.map { item in
            let c = item.concept.replacingOccurrences(of: "\"", with: "\"\"")
            let category = item.category.replacingOccurrences(of: "\"", with: "\"\"")
            return "\"\(c)\",\"\(category)\",\(item.amount),\(item.expenseDate ?? "")"
        }.joined(separator: "\n")
    }

    var body: some View {
        SheetContainer(title: "Finanzas e Ingresos", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 16) {
                Text("Registros del consultorio")
                    .font(.caption).foregroundColor(.nerveTextMuted)

                if let moduleError {
                    Label(moduleError, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote).foregroundColor(.orange)
                }
                if isLoading {
                    ProgressView().tint(.nervePrimaryTeal)
                } else {
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Gastos registrados").font(.caption).foregroundColor(.nerveTextMuted)
                            Text(formattedExpenses).font(.title3.bold()).foregroundColor(.white)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        VStack(alignment: .leading, spacing: 4) {
                            Text("Citas completadas").font(.caption).foregroundColor(.nerveTextMuted)
                            Text("\(completedAppointments)").font(.title3.bold()).foregroundColor(.nervePrimaryTeal)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .padding(14)
                    .background(Color.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 14))
                }

                Text("Los gastos son registros de NERVE. No equivalen a cobros bancarios conciliados.")
                    .font(.footnote).foregroundColor(.nerveTextMuted)

                HStack {
                    Text("Gastos").font(.headline).foregroundColor(.white)
                    Spacer()
                    Button {
                        showNewExpense = true
                    } label: {
                        Label("Registrar gasto", systemImage: "plus.circle.fill")
                            .font(.caption.bold())
                    }
                    .tint(.nervePrimaryTeal)
                }

                if expenses.isEmpty && !isLoading {
                    Text("Todavía no hay gastos registrados.")
                        .font(.footnote).foregroundColor(.nerveTextMuted)
                }
                ForEach(expenses) { item in
                    HStack(alignment: .top) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(item.concept).foregroundColor(.white)
                            Text("\(item.category) · \(item.expenseDate ?? "Sin fecha")")
                                .font(.caption).foregroundColor(.nerveTextMuted)
                        }
                        Spacer(minLength: 8)
                        Text(item.amount.formatted(.currency(code: "MXN")))
                            .font(.subheadline.bold()).foregroundColor(.white)
                    }
                    .padding(12)
                    .background(Color.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 12))
                }

                if !expenses.isEmpty {
                    ShareLink(item: csvSummary) {
                        Label("Compartir datos de gastos (CSV)", systemImage: "square.and.arrow.up")
                    }
                    .font(.subheadline).tint(.nervePrimaryTeal)
                }

                Text("Los pagos de Stripe y Mercado Pago aparecerán cuando se habilite su integración verificable.")
                    .font(.caption).foregroundColor(.nerveTextMuted)
            }
        }
        .sheet(isPresented: $showNewExpense) {
            ZStack {
                Color.nerveBackground.ignoresSafeArea()
                VStack(alignment: .leading, spacing: 16) {
                    HStack {
                        Text("Registrar gasto").font(.title2.bold()).foregroundColor(.white)
                        Spacer()
                        Button { showNewExpense = false } label: {
                            Image(systemName: "xmark.circle.fill").foregroundColor(.nerveTextMuted)
                        }
                    }
                    CustomEditField(label: "Concepto", text: $newConcept)
                    CustomEditField(label: "Categoría", text: $newCategory)
                    CustomEditField(label: "Importe ($ MXN)", text: $newAmount)
                        .keyboardType(.decimalPad)
                    if let moduleError {
                        Text(moduleError).font(.footnote).foregroundColor(.orange)
                    }
                    SaveButton(isSaving: isSavingExpense) {
                        if await saveExpense() { showNewExpense = false }
                    }
                    Spacer()
                }
                .padding(22)
            }
        }
        .onAppear { Task { await loadFinances() } }
    }

    @MainActor
    private func loadFinances() async {
        isLoading = true
        do {
            let current: [ClinicExpenseModel] = try await SupabaseManager.shared.request(
                endpoint: "clinic_expenses"
            )
            expenses = current
            let appointments: [AppointmentModel] = try await SupabaseManager.shared.request(
                endpoint: "appointments"
            )
            completedAppointments = appointments.filter {
                ["completed", "completado"].contains(($0.status ?? "").lowercased())
            }.count
            moduleError = nil
        } catch {
            moduleError = error.localizedDescription
        }
        isLoading = false
    }

    @MainActor
    private func saveExpense() async -> Bool {
        guard !newConcept.trimmingCharacters(in: .whitespaces).isEmpty,
              let value = Double(newAmount.replacingOccurrences(of: ",", with: ".")),
              value > 0, value.isFinite, value <= 1_000_000 else {
            moduleError = "Escribe un concepto y un importe válido."
            return false
        }
        isSavingExpense = true
        defer { isSavingExpense = false }
        do {
            let payload: [String: Any] = [
                "concept": newConcept, "category": newCategory, "amount": value
            ]
            let body = try JSONSerialization.data(withJSONObject: payload)
            let _: [ClinicExpenseModel] = try await SupabaseManager.shared.request(
                endpoint: "clinic_expenses", method: "POST", body: body
            )
            moduleError = nil
            newConcept = ""
            newAmount = ""
            await loadFinances()
            return true
        } catch {
            moduleError = error.localizedDescription
            return false
        }
    }
}

// MARK: - 11. Módulo de Reportes e Indicadores
struct ReportsConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss

    private enum Period: String, CaseIterable, Identifiable {
        case current = "Este mes"
        case last = "Mes anterior"
        case last3 = "Últimos 3"

        var id: String { rawValue }
    }

    @State private var period: Period = .current
    @State private var summary: NerveReportSummary?
    @State private var isLoading = false
    @State private var reportError: String?

    private var timeRange: (Date, Date) {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(
            identifier: authVM.currentDoctor?.timezone ?? "America/Mexico_City"
        ) ?? .current
        guard let current = calendar.dateInterval(of: .month, for: Date()) else {
            return (Date().addingTimeInterval(-30 * 86400), Date())
        }
        switch period {
        case .current: return (current.start, current.end)
        case .last:
            return (calendar.date(byAdding: .month, value: -1, to: current.start) ?? current.start,
                    current.start)
        case .last3:
            return (calendar.date(byAdding: .month, value: -2, to: current.start) ?? current.start,
                    current.end)
        }
    }

    private var reportCSV: String {
        guard let summary else { return "" }
        let header = "medico,especialidad,citas,completadas,canceladas,pacientes,tasa_cumplimiento\n"
        return header + summary.doctors.map { item in
            let name = item.name.replacingOccurrences(of: "\"", with: "\"\"")
            let specialty = (item.specialty ?? "").replacingOccurrences(of: "\"", with: "\"\"")
            return "\"\(name)\",\"\(specialty)\",\(item.total),\(item.completed),\(item.cancelled),\(item.patients),\(item.completionRate.map(String.init) ?? "")"
        }.joined(separator: "\n")
    }

    var body: some View {
        SheetContainer(title: "Reportes e Indicadores", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 18) {
                Text("Resultados de tu clínica")
                    .font(.headline).foregroundColor(.white)
                Picker("Periodo", selection: $period) {
                    ForEach(Period.allCases) { option in
                        Text(option.rawValue).tag(option)
                    }
                }
                .pickerStyle(.segmented)

                if isLoading {
                    ProgressView("Calculando indicadores…").tint(.nervePrimaryTeal)
                }

                if let reportError {
                    Label(reportError, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote).foregroundColor(.orange)
                }

                if let summary {
                    VStack(spacing: 12) {
                        PlanFeatureRow(title: "Pacientes registrados", value: "\(summary.totalPatients)")
                        Divider().background(Color.nerveBorderSlate)
                        PlanFeatureRow(title: "Médicos activos", value: "\(summary.activeDoctors)")
                        Divider().background(Color.nerveBorderSlate)
                        PlanFeatureRow(title: "Citas en el periodo", value: "\(summary.totalAppointments)")
                        Divider().background(Color.nerveBorderSlate)
                        PlanFeatureRow(title: "Citas completadas", value: "\(summary.completedAppointments)")
                        Divider().background(Color.nerveBorderSlate)
                        PlanFeatureRow(title: "Citas canceladas", value: "\(summary.cancelledAppointments)")
                        Divider().background(Color.nerveBorderSlate)
                        PlanFeatureRow(
                            title: "Tasa de atención",
                            value: summary.completionRate.map { "\($0)%" } ?? "Sin datos"
                        )
                    }
                    .padding(16)
                    .background(Color.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 15))

                    Text("Actividad por médico")
                        .font(.headline).foregroundColor(.white)

                    if summary.doctors.isEmpty {
                        Text("No hay médicos activos para este periodo.")
                            .foregroundColor(.nerveTextMuted).font(.footnote)
                    }
                    ForEach(summary.doctors) { doctor in
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(doctor.name).font(.subheadline.bold()).foregroundColor(.white)
                                    Text(doctor.specialty ?? "Profesional médico")
                                        .font(.caption).foregroundColor(.nerveTextMuted)
                                }
                                Spacer()
                                Text("\(doctor.completed) / \(doctor.total)")
                                    .font(.subheadline.bold()).foregroundColor(.nervePrimaryTeal)
                            }

                            GeometryReader { geo in
                                ZStack(alignment: .leading) {
                                    Capsule().fill(Color.white.opacity(0.10))
                                    Capsule()
                                        .fill(Color.nervePrimaryTeal)
                                        .frame(width: geo.size.width *
                                            CGFloat(doctor.total > 0 ?
                                                Double(doctor.completed) / Double(doctor.total) : 0))
                                }
                            }
                            .frame(height: 7)

                            HStack {
                                Text("Programadas: \(doctor.scheduled)")
                                Spacer()
                                Text("Canceladas: \(doctor.cancelled)")
                            }
                            .font(.caption2).foregroundColor(.nerveTextMuted)
                        }
                        .padding(15)
                        .background(Color.white.opacity(0.05), in: RoundedRectangle(cornerRadius: 14))
                    }

                    ShareLink(item: reportCSV) {
                        Label("Compartir resumen CSV", systemImage: "square.and.arrow.up")
                            .font(.subheadline.bold())
                    }
                    .tint(.nervePrimaryTeal)
                    .padding(.top, 4)
                }

                Button {
                    Task { await loadMetrics() }
                } label: {
                    Label("Actualizar indicadores", systemImage: "arrow.clockwise")
                        .font(.subheadline)
                }
                .tint(.nervePrimaryTeal)
                .disabled(isLoading)

                Text("Calculado con los registros reales de NERVE para el periodo seleccionado. No incluye ingresos bancarios sin conciliar.")
                    .font(.caption).foregroundColor(.nerveTextMuted)
            }
        }
        .task(id: period) { await loadMetrics() }
    }

    @MainActor
    private func loadMetrics() async {
        isLoading = true
        reportError = nil
        defer { isLoading = false }
        do {
            let dates = timeRange
            let updated = try await SupabaseManager.shared.reportSummary(
                from: dates.0, to: dates.1
            )
            if !Task.isCancelled { summary = updated }
        } catch {
            if !Task.isCancelled { reportError = error.localizedDescription }
        }
    }
}

// MARK: - 12. Módulo de Equipo y Colaboradores
struct TeamConfigSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    @State private var teamMembers: [UserModel] = []
    @State private var isLoading = true

    var body: some View {
        SheetContainer(title: "Equipo y Colaboradores", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 14) {
                WebAdviseCard(message: "Para dar de alta nuevos médicos, gestionar permisos de recepción y roles del equipo, ingresa al portal web en app.nervehealthsystems.com")

                Text("Personal Médico y Administrativo").font(.caption).foregroundColor(.nerveTextMuted)

                if isLoading {
                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .nervePrimaryTeal))
                } else if teamMembers.isEmpty {
                    Text("No se encontraron colaboradores en la clínica.")
                        .font(.caption).foregroundColor(.nerveTextMuted)
                } else {
                    ForEach(teamMembers) { member in
                        HStack {
                            Image(systemName: "person.circle.fill")
                                .font(.title2).foregroundColor(.nervePrimaryTeal)
                            VStack(alignment: .leading, spacing: 2) {
                                Text("\(member.firstName ?? "") \(member.lastName ?? "")".trimmingCharacters(in: .whitespaces).isEmpty ? (member.email ?? "Usuario") : "\(member.firstName ?? "") \(member.lastName ?? "")")
                                    .font(.subheadline).bold().foregroundColor(.white)
                                Text("Rol: \(member.role?.capitalized ?? "Doctor") • \(member.email ?? "")")
                                    .font(.caption).foregroundColor(.nerveTextMuted)
                            }
                            Spacer()
                        }
                        .padding(10)
                        .background(Color.black.opacity(0.3))
                        .cornerRadius(10)
                    }
                }
            }
        }
        .onAppear {
            Task { await loadTeam() }
        }
    }

    func loadTeam() async {
        guard let cid = authVM.currentDoctor?.clinicId else { return }
        let res: [UserModel]? = try? await SupabaseManager.shared.request(endpoint: "users?clinic_id=eq.\(cid)")
        await MainActor.run {
            teamMembers = res ?? []
            isLoading = false
        }
    }
}
