import SwiftUI

struct AgendaView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var selectedDate = Date()
    @State private var appointments: [AppointmentModel] = []
    @State private var patients: [PatientModel] = []
    @State private var isLoading: Bool = true
    @State private var showCreateModal: Bool = false
    @State private var appointmentToDelete: AppointmentModel? = nil
    @State private var appointmentToEdit: AppointmentModel? = nil
    @State private var showDeleteConfirmation: Bool = false
    @State private var selectedPatientForRecord: PatientModel? = nil
    @State private var showCreateRecordSheet: Bool = false
    @State private var agendaErrorMessage: String?


    var calendarDays: [Date] {
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        return (-2...5).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }
    }

    var body: some View {

        NavigationStack {
            ZStack(alignment: .bottom) {
                Color.nerveBackground.ignoresSafeArea()

                VStack(spacing: 16) {
                    if let agendaErrorMessage {
                        Label(agendaErrorMessage, systemImage: "exclamationmark.triangle.fill")
                            .font(.footnote).foregroundColor(.orange).padding(.horizontal, 20)
                    }
                    // HORIZONTAL DATE STRIP SELECTOR
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 10) {
                            ForEach(calendarDays, id: \.self) { date in
                                let isSelected = Calendar.current.isDate(date, inSameDayAs: selectedDate)
                                Button(action: {
                                    withAnimation(.spring(response: 0.3)) {
                                        selectedDate = date
                                    }
                                }) {
                                    VStack(spacing: 4) {
                                        Text(date.formatted(.dateTime.locale(Locale(identifier: "es_MX")).weekday(.short)).capitalized.prefix(3))
                                            .font(.caption2)
                                            .fontWeight(.bold)
                                            .foregroundColor(isSelected ? .black : .nerveTextMuted)

                                        Text(date.formatted(.dateTime.day()))
                                            .font(.title3)
                                            .fontWeight(.bold)
                                            .foregroundColor(isSelected ? .black : .white)
                                    }
                                    .frame(width: 48, height: 60)
                                    .background(
                                        isSelected ?
                                        AnyView(
                                            RoundedRectangle(cornerRadius: 14)
                                                .fill(Color.nervePrimaryTeal)
                                                .shadow(color: .nervePrimaryTeal.opacity(0.4), radius: 8, x: 0, y: 3)
                                        ) :
                                        AnyView(
                                            RoundedRectangle(cornerRadius: 14)
                                                .fill(.ultraThinMaterial)
                                                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Color.white.opacity(0.08), lineWidth: 1))
                                        )
                                    )
                                }
                            }
                        }
                        .padding(.horizontal, 16)
                    }
                    .padding(.top, 8)

                    // DAY SUMMARY HEADER
                    HStack {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(selectedDate.formatted(.dateTime.locale(Locale(identifier: "es_MX")).weekday(.wide).day().month(.wide)).capitalized)
                                .font(.headline)
                                .fontWeight(.bold)
                                .foregroundColor(.white)

                            Text("\(appointments.count) citas programadas")
                                .font(.caption)
                                .foregroundColor(.nerveTextMuted)
                        }
                        Spacer()
                        
                        DatePicker("", selection: $selectedDate, displayedComponents: [.date])
                            .labelsHidden()
                            .datePickerStyle(.compact)
                            .tint(.nervePrimaryTeal)
                    }
                    .padding(.horizontal, 20)

                    // APPOINTMENTS LIST (TIMELINE LAYOUT)
                    if isLoading {
                        Spacer()
                        ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .nervePrimaryTeal))
                        Spacer()
                    } else if appointments.isEmpty {
                        Spacer()
                        VStack(spacing: 16) {
                            Image(systemName: "calendar.badge.minus")
                                .font(.system(size: 54))
                                .foregroundColor(.nerveTextMuted)
                            Text("No hay citas agendadas para esta fecha")
                                .font(.headline)
                                .foregroundColor(.white)
                            Text("Presiona el botón para agendar una nueva consulta con tus pacientes.")
                                .font(.caption)
                                .foregroundColor(.nerveTextMuted)
                                .multilineTextAlignment(.center)
                                .padding(.horizontal, 32)
                        }
                        Spacer()
                    } else {
                        ScrollView {
                            LazyVStack(spacing: 14) {
                                ForEach(appointments) { item in
                                    AppointmentCardRow(
                                        appointment: item,
                                        patients: patients,
                                        onStatusChange: { newStatus in
                                            Task { await updateAppointmentStatus(appointment: item, newStatus: newStatus) }
                                        },
                                        onOpenRecord: { patient in
                                            self.selectedPatientForRecord = patient
                                            self.showCreateRecordSheet = true
                                        },
                                        onEdit: {
                                            self.appointmentToEdit = item
                                        },
                                        onDelete: {
                                            self.appointmentToDelete = item
                                            self.showDeleteConfirmation = true
                                        }
                                    )
                                }
                            }
                            .padding(.horizontal, 16)
                            .padding(.bottom, 80)
                        }
                    }
                }

                // BOTTOM AGENDAR CITA BUTTON
                Button(action: { showCreateModal = true }) {
                    HStack {
                        Image(systemName: "plus.circle.fill")
                            .font(.title3)
                        Text("Agendar nueva cita")
                            .font(.headline)
                            .fontWeight(.bold)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(
                        LinearGradient(
                            colors: [.nervePrimaryTeal, .nervePrimaryDark],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .foregroundColor(.black)
                    .cornerRadius(18)
                    .shadow(color: .nervePrimaryTeal.opacity(0.4), radius: 10, x: 0, y: 4)
                }
                .padding(.horizontal, 20)
                .padding(.bottom, 16)
            }
            .navigationTitle("Agenda")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showCreateModal = true }) {
                        Image(systemName: "calendar.badge.plus")
                            .font(.title3)
                            .foregroundColor(.nervePrimaryTeal)
                    }
                }
            }
            .sheet(isPresented: $showCreateModal) {
                CrearCitaSheet(selectedDate: selectedDate, patients: patients) {
                    Task { await loadAppointments() }
                }
                .environmentObject(authVM)
            }
            .sheet(isPresented: $showCreateRecordSheet) {
                CrearExpedienteSheet(patients: patients, preselectedPatient: selectedPatientForRecord) {
                    Task { await loadAppointments() }
                }
                .environmentObject(authVM)
            }
            .sheet(item: $appointmentToEdit) { item in
                EditAppointmentSheet(appointment: item) { newDate in
                    selectedDate = newDate
                    Task { await loadAppointments() }
                }
            }
            .alert("¿Cancelar cita?", isPresented: $showDeleteConfirmation, presenting: appointmentToDelete) { app in
                Button("Cancelar cita", role: .destructive) {
                    Task { await deleteAppointment(app) }
                }
                Button("Cancelar", role: .cancel) {}
            } message: { app in
                Text("Esta acción marcará como cancelada la cita. El registro se conserva para auditoría.")
            }
            .task(id: authVM.currentDoctor?.clinicId) {
                await loadAppointments()
            }
            .onChange(of: selectedDate) { oldValue, newValue in
                Task {
                    await loadAppointments()
                }
            }
        }
    }

    func loadAppointments() async {
        guard let cid = authVM.currentDoctor?.clinicId, !cid.isEmpty else {
            self.isLoading = false
            return
        }
        self.isLoading = true
        do {
            let pRes: [PatientModel] = (try? await SupabaseManager.shared.request(endpoint: "patients?select=*&clinic_id=eq.\(cid)&order=first_name.asc")) ?? []
            self.patients = pRes

            let formatter = DateFormatter()
            formatter.dateFormat = "yyyy-MM-dd"
            let dateStr = formatter.string(from: selectedDate)

            let res: [AppointmentModel] = try await SupabaseManager.shared.request(endpoint: "appointments?select=*&clinic_id=eq.\(cid)&order=start_time.asc")

            let isoFormatter = ISO8601DateFormatter()
            isoFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            let isoFormatterSimple = ISO8601DateFormatter()

            let calendar = Calendar.current
            let filtered = res.filter { app in
                guard let st = app.startTime else { return false }
                if st.contains(dateStr) {
                    return true
                }
                if let parsedDate = isoFormatter.date(from: st) ?? isoFormatterSimple.date(from: st) {
                    return calendar.isDate(parsedDate, inSameDayAs: selectedDate)
                }
                return false
            }

            self.appointments = filtered
            self.isLoading = false
        } catch {
            self.agendaErrorMessage = error.localizedDescription
            self.isLoading = false
        }
    }

    func updateAppointmentStatus(appointment: AppointmentModel, newStatus: String) async {
        let payload: [String: Any] = ["status": newStatus]
        do {
            let body = try JSONSerialization.data(withJSONObject: payload)
            let _: [AppointmentModel] = try await SupabaseManager.shared.request(
                endpoint: "appointments?id=eq.\(appointment.id)", method: "PATCH", body: body
            )
            agendaErrorMessage = nil
            await loadAppointments()
        } catch {
            agendaErrorMessage = error.localizedDescription
        }
        // WhatsApp notifications are not sent until Evolution API is truly configured.
    }

    func deleteAppointment(_ app: AppointmentModel) async {
        do {
            let _: [AppointmentModel] = try await SupabaseManager.shared.request(
                endpoint: "appointments?id=eq.\(app.id)", method: "DELETE"
            )
            agendaErrorMessage = nil
            await loadAppointments()
        } catch {
            agendaErrorMessage = error.localizedDescription
        }
    }
}

// MARK: - Tarjeta Individual de Cita con Hora, Acciones y WhatsApp
struct AppointmentCardRow: View {
    let appointment: AppointmentModel
    let patients: [PatientModel]
    let onStatusChange: (String) -> Void
    let onOpenRecord: (PatientModel?) -> Void
    let onEdit: () -> Void
    let onDelete: () -> Void

    @State private var showAtenderMenu: Bool = false

    var matchingPatient: PatientModel? {
        patients.first(where: { $0.id == appointment.patientId })
    }

    var formattedTime: String {
        guard let startTimeStr = appointment.startTime, !startTimeStr.isEmpty else { return "--:--" }
        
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

    var statusColor: Color {
        switch appointment.localizedStatus {
        case "En sala":
            return .orange
        case "Completado":
            return .green
        case "Cancelado":
            return .red
        default:
            return .nervePrimaryTeal
        }
    }

    var body: some View {
        VStack(spacing: 12) {
            HStack(alignment: .center, spacing: 14) {
                // HORA PROMINENTE
                VStack(spacing: 2) {
                    Image(systemName: "clock.fill")
                        .font(.caption)
                        .foregroundColor(.nervePrimaryTeal)
                    Text(formattedTime)
                        .font(.system(size: 14, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 8)
                .background(Color.nervePrimaryTeal.opacity(0.15))
                .cornerRadius(10)
                .overlay(
                    RoundedRectangle(cornerRadius: 10)
                        .stroke(Color.nervePrimaryTeal.opacity(0.4), lineWidth: 1)
                )

                // DATOS DEL PACIENTE Y CONSULTA
                VStack(alignment: .leading, spacing: 4) {
                    Text(appointment.publicPatientName ?? appointment.title ?? "Paciente")
                        .font(.system(size: 16, weight: .bold))
                        .foregroundColor(.white)
                    
                    HStack(spacing: 6) {
                        Text(appointment.displayType)
                            .font(.caption)
                            .foregroundColor(.nerveTextMuted)

                        if let phone = matchingPatient?.phone, !phone.isEmpty {
                            Text("• \(phone)")
                                .font(.caption)
                                .foregroundColor(.nervePrimaryTeal)
                        }
                    }
                }

                Spacer()

                // SELECTOR DE ESTADO RAPIDO
                Menu {
                    Button(action: { onStatusChange("Programado") }) {
                        Label("Programado", systemImage: "calendar")
                    }
                    Button(action: { onStatusChange("En sala") }) {
                        Label("En Sala de Espera", systemImage: "hourglass")
                    }
                    Button(action: { onStatusChange("Completado") }) {
                        Label("Completado", systemImage: "checkmark.circle.fill")
                    }
                    Button(action: { onStatusChange("Cancelado") }) {
                        Label("Cancelar Cita", systemImage: "xmark.circle.fill")
                    }
                } label: {
                    HStack(spacing: 4) {
                        Text(appointment.localizedStatus)
                            .font(.caption).bold()
                        Image(systemName: "chevron.down")
                            .font(.caption2)
                    }
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .background(statusColor.opacity(0.2))
                    .foregroundColor(statusColor)
                    .cornerRadius(8)
                }
            }

            Divider().background(Color.white.opacity(0.1))

            // BARRA DE ACCIONES (VIDEOLLAMADA, ATENDER, WHATSAPP, ELIMINAR)
            HStack(spacing: 8) {
                // Botón Videollamada para Teleconsultas
                if appointment.displayType.contains("Teleconsulta") || (appointment.teleconsultaUrl != nil && !appointment.teleconsultaUrl!.isEmpty) {
                    Button(action: {
                        let roomHash = String(appointment.id.prefix(12)).lowercased()
                        let fallbackUrl = "https://meet.jit.si/NERVE-\(roomHash)"
                        let urlString = (appointment.teleconsultaUrl != nil && !appointment.teleconsultaUrl!.isEmpty) ? appointment.teleconsultaUrl! : fallbackUrl
                        if let url = URL(string: urlString) {
                            UIApplication.shared.open(url)
                        }
                    }) {
                        HStack(spacing: 5) {
                            Image(systemName: "video.fill")
                            Text("Videollamada")
                                .font(.caption).fontWeight(.bold)
                        }
                        .padding(.vertical, 7)
                        .padding(.horizontal, 10)
                        .background(Color.blue.opacity(0.3))
                        .foregroundColor(Color.cyan)
                        .cornerRadius(8)
                        .overlay(
                            RoundedRectangle(cornerRadius: 8)
                                .stroke(Color.cyan.opacity(0.6), lineWidth: 1)
                        )
                    }
                }

                // Botón Atender
                Button(action: {
                    showAtenderMenu = true
                }) {
                    HStack(spacing: 5) {
                        Image(systemName: "stethoscope")
                        Text(appointment.localizedStatus == "En sala" ? "Atendiendo..." : "Atender Cita")
                            .font(.caption).fontWeight(.bold)
                    }
                    .padding(.vertical, 7)
                    .padding(.horizontal, 10)
                    .background(Color.nervePrimaryTeal)
                    .foregroundColor(.black)
                    .cornerRadius(8)
                }
                .confirmationDialog("Atender Consulta", isPresented: $showAtenderMenu, titleVisibility: .visible) {
                    if appointment.displayType.contains("Teleconsulta") || (appointment.teleconsultaUrl != nil && !appointment.teleconsultaUrl!.isEmpty) {
                        Button("📹 Abrir Videollamada y Tomar Nota") {
                            let roomHash = String(appointment.id.prefix(12)).lowercased()
                            let fallbackUrl = "https://meet.jit.si/NERVE-\(roomHash)"
                            let urlString = (appointment.teleconsultaUrl != nil && !appointment.teleconsultaUrl!.isEmpty) ? appointment.teleconsultaUrl! : fallbackUrl
                            if let url = URL(string: urlString) {
                                UIApplication.shared.open(url)
                            }
                            onStatusChange("En sala")
                            onOpenRecord(matchingPatient)
                        }
                    }

                    Button("📄 Tomar Nota Clínica (Crear Expediente)") {
                        onStatusChange("En sala")
                        onOpenRecord(matchingPatient)
                    }

                    Button("✅ Marcar Cita como Completada") {
                        onStatusChange("Completado")
                    }

                    Button("⏳ Cambiar a Sala de Espera") {
                        onStatusChange("En sala")
                    }

                    Button("Cancelar", role: .cancel) {}
                } message: {
                    Text("Selecciona una acción para atender la consulta de \(appointment.publicPatientName ?? "este paciente"):")
                }

                // Botón Enviar WhatsApp
                if let phone = matchingPatient?.phone, !phone.isEmpty {
                    Button(action: { openWhatsApp(phone: phone, patientName: appointment.publicPatientName ?? "Paciente", time: formattedTime) }) {
                        HStack(spacing: 5) {
                            Image(systemName: "message.fill")
                            Text("WhatsApp")
                                .font(.caption).fontWeight(.bold)
                        }
                        .padding(.vertical, 7)
                        .padding(.horizontal, 8)
                        .background(Color.green.opacity(0.2))
                        .foregroundColor(.green)
                        .cornerRadius(8)
                    }
                }

                Spacer()

                Menu {
                    if appointment.localizedStatus != "Cancelado" &&
                       appointment.localizedStatus != "Completado" {
                        Button(action: onEdit) {
                            Label("Editar fecha y motivo", systemImage: "calendar.badge.clock")
                        }
                    }
                    Button(role: .destructive, action: onDelete) {
                        Label("Cancelar cita", systemImage: "calendar.badge.minus")
                    }
                } label: {
                    Image(systemName: "ellipsis")
                        .font(.headline)
                        .foregroundColor(.nervePrimaryTeal)
                        .padding(10)
                        .background(Color.white.opacity(0.07),
                                    in: RoundedRectangle(cornerRadius: 10))
                }
                .accessibilityLabel("Más opciones de la cita")
            }
        }
        .padding(14)
        .liquidGlassCard(cornerRadius: 16)
    }

    func openWhatsApp(phone: String, patientName: String, time: String) {
        let cleanPhone = phone.components(separatedBy: CharacterSet.decimalDigits.inverted).joined()
        let formattedPhone = cleanPhone.hasPrefix("52") ? cleanPhone : "52\(cleanPhone)"
        let msg = "Hola \(patientName), te recordamos tu cita médica programada para hoy a las \(time). ¡Te esperamos en NERVE Health Systems!"
        let encodedMsg = msg.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
        if let url = URL(string: "https://wa.me/\(formattedPhone)?text=\(encodedMsg)") {
            UIApplication.shared.open(url)
        }
    }
}

// MARK: - Editar y reprogramar cita existente
struct EditAppointmentSheet: View {
    let appointment: AppointmentModel
    let onSave: (Date) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var newStart = Date()
    @State private var reason = ""
    @State private var notes = ""
    @State private var isSaving = false
    @State private var saveError: String?

    private func parseISO(_ text: String?) -> Date? {
        guard let text else { return nil }
        let withFractions = ISO8601DateFormatter()
        withFractions.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return withFractions.date(from: text) ?? ISO8601DateFormatter().date(from: text)
    }

    private var durationSeconds: TimeInterval {
        guard let start = parseISO(appointment.startTime),
              let end = parseISO(appointment.endTime), end > start else { return 1800 }
        return min(max(end.timeIntervalSince(start), 300), 8 * 3600)
    }

    var body: some View {
        SheetContainer(title: "Reprogramar cita", dismiss: dismiss) {
            VStack(alignment: .leading, spacing: 17) {
                Text("Paciente: " + (appointment.publicPatientName ??
                       appointment.title ?? "Paciente registrado"))
                    .font(.subheadline)
                    .foregroundStyle(.white)

                VStack(alignment: .leading, spacing: 8) {
                    Text("Nueva fecha y hora")
                        .font(.caption.weight(.medium))
                        .foregroundStyle(Color.nerveTextMuted)
                    DatePicker(
                        "Nueva fecha y hora", selection: $newStart,
                        in: Date()..., displayedComponents: [.date, .hourAndMinute]
                    )
                    .labelsHidden()
                    .datePickerStyle(.graphical)
                    .tint(.nervePrimaryTeal)
                    .colorScheme(.dark)
                }
                .padding(12)
                .background(Color.white.opacity(0.055),
                            in: RoundedRectangle(cornerRadius: 15))

                CustomEditField(label: "Motivo o título de la cita", text: $reason)

                VStack(alignment: .leading, spacing: 7) {
                    Text("Notas internas")
                        .font(.caption)
                        .foregroundStyle(Color.nerveTextMuted)
                    TextEditor(text: $notes)
                        .frame(minHeight: 80)
                        .scrollContentBackground(.hidden)
                        .padding(9)
                        .background(Color.white.opacity(0.055),
                                    in: RoundedRectangle(cornerRadius: 12))
                        .foregroundStyle(.white)
                }

                Text("Se conserva la duración original de la cita. La reprogramación no enviará un WhatsApp automático hasta configurar Evolution API.")
                    .font(.caption)
                    .foregroundStyle(Color.nerveTextMuted)
                    .fixedSize(horizontal: false, vertical: true)

                if let saveError {
                    Label(saveError, systemImage: "exclamationmark.triangle.fill")
                        .font(.footnote)
                        .foregroundStyle(.orange)
                }

                SaveButton(isSaving: isSaving) {
                    await update()
                }
                .disabled(isSaving)
            }
        }
        .onAppear {
            newStart = max(parseISO(appointment.startTime) ?? Date(), Date())
            reason = appointment.title ?? ""
            notes = appointment.notes ?? ""
        }
    }

    @MainActor
    private func update() async {
        guard !isSaving else { return }
        let cleanReason = reason.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanReason.isEmpty else {
            saveError = "Escribe un motivo para la cita."
            return
        }
        isSaving = true
        saveError = nil
        defer { isSaving = false }

        do {
            let formatter = ISO8601DateFormatter()
            let body = try JSONSerialization.data(withJSONObject: [
                "start_time": formatter.string(from: newStart),
                "end_time": formatter.string(from: newStart.addingTimeInterval(durationSeconds)),
                "title": cleanReason,
                "notes": notes
            ])
            let _: [AppointmentModel] = try await SupabaseManager.shared.request(
                endpoint: "appointments?id=eq.\(appointment.id)", method: "PATCH", body: body
            )
            onSave(newStart)
            dismiss()
        } catch {
            saveError = error.localizedDescription
        }
    }
}

// MARK: - Sheet para Agendar Cita con Búsqueda de Paciente y Registro de Nuevo Paciente
struct CrearCitaSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    let selectedDate: Date
    let patients: [PatientModel]
    let onSaveSuccess: () -> Void

    @State private var mode: Int = 0 // 0 = Buscar Paciente, 1 = Nuevo Paciente
    @State private var searchQuery: String = ""
    @State private var selectedPatient: PatientModel? = nil

    // Formulario Nuevo Paciente
    @State private var newFirstName: String = ""
    @State private var newLastName: String = ""
    @State private var newPhone: String = ""
    @State private var newEmail: String = ""

    // Datos de la Cita
    @State private var appointmentDate: Date = Date()
    @State private var type: String = "presencial"
    @State private var reason: String = ""
    @State private var isSaving: Bool = false
    @State private var saveErrorMessage: String?

    var filteredPatients: [PatientModel] {
        if searchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
            return patients
        } else {
            return patients.filter { p in
                p.fullName.localizedCaseInsensitiveContains(searchQuery) ||
                (p.phone?.localizedCaseInsensitiveContains(searchQuery) ?? false) ||
                (p.email?.localizedCaseInsensitiveContains(searchQuery) ?? false)
            }
        }
    }

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 16) {
                HStack {
                    Text("Agendar Nueva Cita")
                        .font(.title2).bold().foregroundColor(.white)
                    Spacer()
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }

                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        if let saveErrorMessage {
                            Label(saveErrorMessage, systemImage: "exclamationmark.triangle.fill")
                                .font(.footnote)
                                .foregroundColor(.orange)
                        }
                        // Selector de Modo: Buscar Existente vs Crear Nuevo
                        Picker("Modo de Paciente", selection: $mode) {
                            Text("🔍 Buscar Paciente").tag(0)
                            Text("➕ Nuevo Paciente").tag(1)
                        }
                        .pickerStyle(.segmented)

                        // MODO 0: Buscar Paciente Existente con Filtro Dinámico
                        if mode == 0 {
                            VStack(alignment: .leading, spacing: 10) {
                                HStack {
                                    Image(systemName: "magnifyingglass").foregroundColor(.nerveTextMuted)
                                    TextField("Escribe nombre, teléfono o correo...", text: $searchQuery)
                                        .foregroundColor(.white)
                                }
                                .padding(12)
                                .background(Color.black.opacity(0.4))
                                .cornerRadius(12)

                                Text("Resultados de Búsqueda (\(filteredPatients.count))")
                                    .font(.caption).bold().foregroundColor(.nerveTextMuted)

                                ScrollView {
                                    VStack(spacing: 8) {
                                        ForEach(filteredPatients) { p in
                                            Button(action: { selectedPatient = p }) {
                                                HStack {
                                                    VStack(alignment: .leading, spacing: 2) {
                                                        Text(p.fullName)
                                                            .font(.subheadline).bold()
                                                            .foregroundColor(.white)
                                                        if let phone = p.phone, !phone.isEmpty {
                                                            Text("Tel: \(phone)").font(.caption).foregroundColor(.nervePrimaryTeal)
                                                        }
                                                    }
                                                    Spacer()
                                                    if selectedPatient?.id == p.id {
                                                        Image(systemName: "checkmark.circle.fill")
                                                            .foregroundColor(.nervePrimaryTeal)
                                                    }
                                                }
                                                .padding(12)
                                                .background(selectedPatient?.id == p.id ? Color.nervePrimaryTeal.opacity(0.15) : Color.black.opacity(0.3))
                                                .cornerRadius(10)
                                                .overlay(
                                                    RoundedRectangle(cornerRadius: 10)
                                                        .stroke(selectedPatient?.id == p.id ? Color.nervePrimaryTeal : Color.clear, lineWidth: 1)
                                                )
                                            }
                                        }
                                    }
                                }
                                .frame(maxHeight: 160)
                            }
                        }

                        // MODO 1: Formulario de Registro de Nuevo Paciente
                        else {
                            VStack(alignment: .leading, spacing: 10) {
                                Text("DATOS DEL NUEVO PACIENTE").font(.caption).bold().foregroundColor(.nerveTextMuted)

                                CustomEditField(label: "Nombre(s)", text: $newFirstName)
                                CustomEditField(label: "Apellidos", text: $newLastName)
                                CustomEditField(label: "Teléfono / WhatsApp", text: $newPhone)
                                CustomEditField(label: "Correo Electrónico", text: $newEmail)
                            }
                        }

                        Divider().background(Color.nerveBorderSlate)

                        // DATOS DE LA CITA
                        Text("DATOS DE LA CONSULTA").font(.caption).bold().foregroundColor(.nerveTextMuted)

                        DatePicker("Fecha y Hora de la Cita", selection: $appointmentDate, displayedComponents: [.date, .hourAndMinute])
                            .font(.subheadline)
                            .foregroundColor(.white)
                            .tint(.nervePrimaryTeal)

                        Text("Tipo de Consulta").font(.caption).foregroundColor(.nerveTextMuted)
                        Picker("Tipo", selection: $type) {
                            Text("Presencial").tag("presencial")
                            Text("Teleconsulta Online").tag("teleconsulta")
                        }
                        .pickerStyle(.segmented)

                        CustomEditField(label: "Motivo de Consulta / Notas", text: $reason)

                        Button(action: saveAppointment) {
                            HStack {
                                if isSaving {
                                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                } else {
                                    Image(systemName: "calendar.badge.plus")
                                    Text("Agendar Cita en la BD")
                                        .fontWeight(.bold)
                                }
                            }
                            .frame(maxWidth: .infinity)
                            .frame(height: 52)
                            .background(Color.nervePrimaryTeal)
                            .foregroundColor(.black)
                            .cornerRadius(14)
                        }
                        .padding(.top, 10)
                        .disabled(isSaving)
                    }
                    .padding(20)
                    .liquidGlassCard(cornerRadius: 22)
                }
            }
            .padding(20)
        }
        .onAppear {
            appointmentDate = selectedDate
            if let first = patients.first {
                selectedPatient = first
            }
        }
    }

    func saveAppointment() {
        guard !isSaving else { return }
        guard let doctorId = authVM.currentDoctor?.userId, !doctorId.isEmpty else {
            saveErrorMessage = "No se encontró el médico de la sesión."
            return
        }
        isSaving = true
        saveErrorMessage = nil

        Task {
            do {
                let patientId: String
                if mode == 1 {
                    let given = newFirstName.trimmingCharacters(in: .whitespacesAndNewlines)
                    let family = newLastName.trimmingCharacters(in: .whitespacesAndNewlines)
                    guard !given.isEmpty, !family.isEmpty else {
                        throw NSError(domain: "NERVE.Appointment", code: 400,
                            userInfo: [NSLocalizedDescriptionKey: "Nombre y apellidos del paciente son obligatorios."])
                    }
                    let data = try JSONSerialization.data(withJSONObject: [
                        "first_name": given, "last_name": family,
                        "phone": newPhone, "email": newEmail
                    ])
                    let patients: [PatientModel] = try await SupabaseManager.shared.request(
                        endpoint: "patients", method: "POST", body: data
                    )
                    guard let patient = patients.first else { throw NerveAuthError.invalidResponse }
                    patientId = patient.id
                } else {
                    guard let selected = selectedPatient else {
                        throw NSError(domain: "NERVE.Appointment", code: 400,
                            userInfo: [NSLocalizedDescriptionKey: "Selecciona un paciente antes de agendar."])
                    }
                    patientId = selected.id
                }

                let formatter = ISO8601DateFormatter()
                let duration = max(10, min(120, authVM.currentDoctor?.scheduleSettings?.duration ?? 30))
                let payload: [String: Any] = [
                    "patient_id": patientId,
                    "doctor_id": doctorId,
                    "title": reason.isEmpty ? "Consulta médica" : reason,
                    "notes": reason,
                    "start_time": formatter.string(from: appointmentDate),
                    "end_time": formatter.string(from: appointmentDate.addingTimeInterval(Double(duration) * 60)),
                    "appointment_type": type
                ]
                let data = try JSONSerialization.data(withJSONObject: payload)
                let created: [AppointmentModel] = try await SupabaseManager.shared.request(
                    endpoint: "appointments", method: "POST", body: data
                )
                guard created.first != nil else { throw NerveAuthError.invalidResponse }

                // A local reminder is optional; no unverified remote WhatsApp
                // message or clinical summary is sent from the device.
                isSaving = false
                onSaveSuccess()
                dismiss()
            } catch {
                isSaving = false
                saveErrorMessage = error.localizedDescription
            }
        }
    }
}
