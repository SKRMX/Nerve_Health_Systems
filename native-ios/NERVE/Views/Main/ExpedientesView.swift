import SwiftUI

struct ExpedientesView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var patients: [PatientModel] = []
    @State private var records: [RecordModel] = []
    @State private var searchQuery: String = ""
    @State private var isLoading: Bool = true
    @State private var selectedPatientForDetail: PatientModel? = nil
    @State private var showCreateModal: Bool = false
    @State private var patientForNewRecord: PatientModel? = nil

    var filteredPatients: [PatientModel] {
        if searchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
            return patients
        } else {
            return patients.filter { p in
                p.fullName.localizedCaseInsensitiveContains(searchQuery) ||
                (p.phone?.localizedCaseInsensitiveContains(searchQuery) ?? false)
            }
        }
    }

    // Helper for generating clinical pill tags matching real patient records
    func getTagsForPatient(_ patient: PatientModel, patientRecords: [RecordModel]) -> [(text: String, color: Color)] {
        let diagnoses = patientRecords.compactMap { $0.diagnosis }.filter { !$0.trimmingCharacters(in: .whitespaces).isEmpty }
        if let firstDiag = diagnoses.first {
            let clean = firstDiag.prefix(20)
            return [(String(clean), .nerveTagHTA)]
        } else if !patientRecords.isEmpty {
            return [("\(patientRecords.count) nota(s)", .nerveMetricTeal)]
        } else {
            return [("Sin diagnóstico", .nerveTextMuted)]
        }
    }

    func getLastConsultDateString(for patientRecords: [RecordModel]) -> String {
        guard let firstRec = patientRecords.first, let createdStr = firstRec.createdAt, !createdStr.isEmpty else {
            return "Sin consultas"
        }
        let isoFormatter = ISO8601DateFormatter()
        isoFormatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = isoFormatter.date(from: createdStr) ?? ISO8601DateFormatter().date(from: createdStr) {
            let df = DateFormatter()
            df.locale = Locale(identifier: "es_MX")
            df.dateFormat = "dd MMM"
            return df.string(from: date)
        }
        return "Reciente"
    }

    var body: some View {

        NavigationStack {
            ZStack {
                Color.nerveBackground.ignoresSafeArea()

                VStack(spacing: 14) {
                    // Search Bar
                    HStack {
                        Image(systemName: "magnifyingglass")
                            .foregroundColor(.nerveTextMuted)
                        TextField("Buscar paciente por nombre o teléfono...", text: $searchQuery)
                            .foregroundColor(.white)
                        if !searchQuery.isEmpty {
                            Button(action: { searchQuery = "" }) {
                                Image(systemName: "xmark.circle.fill")
                                    .foregroundColor(.nerveTextMuted)
                            }
                        }
                    }
                    .padding(12)
                    .liquidGlassCard(cornerRadius: 16)
                    .padding(.horizontal)

                    if isLoading {
                        Spacer()
                        ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .nervePrimaryTeal))
                        Spacer()
                    } else if patients.isEmpty {
                        Spacer()
                        VStack(spacing: 16) {
                            Image(systemName: "folder.badge.minus")
                                .font(.system(size: 54))
                                .foregroundColor(.nerveTextMuted)

                            Text("No hay expediente ni pacientes registrados")
                                .font(.headline)
                                .foregroundColor(.white)

                            Text("Los pacientes registrados en tu clínica aparecerán aquí agrupados con su historial clínico completo.")
                                .font(.caption)
                                .foregroundColor(.nerveTextMuted)
                                .multilineTextAlignment(.center)
                                .padding(.horizontal, 32)
                        }
                        Spacer()
                    } else {
                        ScrollView {
                            LazyVStack(spacing: 12) {
                                ForEach(filteredPatients) { patient in
                                    let pRecords = records.filter { $0.patientId == patient.id }
                                    let tags = getTagsForPatient(patient, patientRecords: pRecords)
                                    let lastDateStr = getLastConsultDateString(for: pRecords)

                                    Button(action: {
                                        selectedPatientForDetail = patient
                                    }) {
                                        HStack(spacing: 14) {
                                            // Folder Icon Badge Container
                                            ZStack {
                                                RoundedRectangle(cornerRadius: 12)
                                                    .fill(Color.nervePrimaryDark.opacity(0.35))
                                                    .frame(width: 44, height: 44)
                                                Image(systemName: "folder.fill")
                                                    .font(.system(size: 20))
                                                    .foregroundColor(.nervePrimaryTeal)
                                            }

                                            VStack(alignment: .leading, spacing: 6) {
                                                Text(patient.fullName)
                                                    .font(.system(size: 16, weight: .bold))
                                                    .foregroundColor(.white)

                                                if let phone = patient.phone, !phone.isEmpty {
                                                    Text(phone)
                                                        .font(.caption2)
                                                        .foregroundColor(.nerveTextMuted)
                                                }

                                                // Diagnostic & Allergy Pill Badges
                                                HStack(spacing: 6) {
                                                    ForEach(tags, id: \.text) { tag in
                                                        Text(tag.text)
                                                            .font(.caption2)
                                                            .bold()
                                                            .padding(.horizontal, 8)
                                                            .padding(.vertical, 3)
                                                            .background(tag.color.opacity(0.2))
                                                            .foregroundColor(tag.color)
                                                            .cornerRadius(6)
                                                    }
                                                }
                                            }

                                            Spacer()

                                            VStack(alignment: .trailing, spacing: 4) {
                                                Text("Última consulta")
                                                    .font(.caption2)
                                                    .foregroundColor(.nerveTextMuted)

                                                Text(lastDateStr)
                                                    .font(.caption)
                                                    .bold()
                                                    .foregroundColor(.white)
                                            }

                                            Image(systemName: "chevron.right")
                                                .font(.caption2)
                                                .foregroundColor(.nerveTextMuted)
                                        }
                                        .padding(14)
                                        .liquidGlassCard(cornerRadius: 18)
                                    }
                                }
                            }
                            .padding(.horizontal)
                            .padding(.top, 4)
                        }
                    }
                }
            }
            .navigationTitle("Expedientes")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: {
                        patientForNewRecord = patients.first
                        showCreateModal = true
                    }) {
                        Image(systemName: "doc.badge.plus")
                            .font(.title3)
                            .foregroundColor(.nervePrimaryTeal)
                    }
                }
            }
            .sheet(item: $selectedPatientForDetail) { patient in
                DetalleExpedientePacienteSheet(patient: patient, records: records.filter { $0.patientId == patient.id }) {
                    Task { await loadData() }
                }
                .environmentObject(authVM)
            }
            .sheet(isPresented: $showCreateModal) {
                CrearExpedienteSheet(patients: patients, preselectedPatient: patientForNewRecord) {
                    Task { await loadData() }
                }
                .environmentObject(authVM)
            }
            .task(id: authVM.currentDoctor?.clinicId) {
                await loadData()
            }
        }
    }

    func loadData() async {
        guard let cid = authVM.currentDoctor?.clinicId, !cid.isEmpty else {
            self.isLoading = false
            return
        }
        self.isLoading = true
        let pRes: [PatientModel] = (try? await SupabaseManager.shared.request(endpoint: "patients?select=*&clinic_id=eq.\(cid)&order=first_name.asc")) ?? []
        self.patients = pRes

        var rRes: [RecordModel] = (try? await SupabaseManager.shared.request(endpoint: "medical_records?select=*&clinic_id=eq.\(cid)&order=created_at.desc&limit=100")) ?? []
        if rRes.isEmpty {
            rRes = (try? await SupabaseManager.shared.request(endpoint: "records?select=*&clinic_id=eq.\(cid)&order=created_at.desc&limit=100")) ?? []
        }
        self.records = rRes
        self.isLoading = false
    }
}


// MARK: - Detalle del Expediente de un Paciente Específico
struct DetalleExpedientePacienteSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    let patient: PatientModel
    let records: [RecordModel]
    let onReload: () -> Void

    @State private var showCreateModalForPatient: Bool = false

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 16) {
                // Header Paciente
                HStack(spacing: 14) {
                    ZStack {
                        Circle()
                            .fill(Color.nervePrimaryTeal.opacity(0.2))
                            .frame(width: 52, height: 52)
                        Text(String(patient.fullName.prefix(1)).uppercased())
                            .font(.title2).bold()
                            .foregroundColor(.nervePrimaryTeal)
                    }

                    VStack(alignment: .leading, spacing: 2) {
                        Text(patient.fullName)
                            .font(.title3).bold().foregroundColor(.white)
                        if let phone = patient.phone, !phone.isEmpty {
                            Text("Tel: \(phone)").font(.caption).foregroundColor(.nerveTextMuted)
                        }
                    }

                    Spacer()

                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }
                .padding(.horizontal, 20)
                .padding(.top, 20)

                HStack {
                    Text("HISTORIAL DE CONSULTAS Y NOTAS").font(.caption).bold().foregroundColor(.nerveTextMuted)
                    Spacer()
                    Button(action: { showCreateModalForPatient = true }) {
                        HStack(spacing: 4) {
                            Image(systemName: "plus.circle.fill")
                            Text("Nueva Nota").fontWeight(.bold)
                        }
                        .font(.caption)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(Color.nervePrimaryTeal)
                        .foregroundColor(.black)
                        .cornerRadius(10)
                    }
                }
                .padding(.horizontal, 20)

                if records.isEmpty {
                    VStack(spacing: 12) {
                        Spacer()
                        Image(systemName: "doc.text.magnifyingglass")
                            .font(.system(size: 44))
                            .foregroundColor(.nerveTextMuted)
                        Text("Sin notas médicas grabadas aún para este paciente.")
                            .font(.subheadline).foregroundColor(.white)
                        Button(action: { showCreateModalForPatient = true }) {
                            Text("Agregar la Primera Nota Clínica")
                                .font(.caption).bold()
                                .padding(.horizontal, 16)
                                .padding(.vertical, 10)
                                .background(Color.nervePrimaryTeal)
                                .foregroundColor(.black)
                                .cornerRadius(12)
                        }
                        Spacer()
                    }
                    .frame(maxWidth: .infinity)
                } else {
                    ScrollView {
                        VStack(spacing: 12) {
                            ForEach(records) { record in
                                VStack(alignment: .leading, spacing: 8) {
                                    HStack {
                                        Text(record.diagnosis ?? "Consulta Médica General")
                                            .font(.headline)
                                            .foregroundColor(.white)
                                        Spacer()
                                        if let date = record.createdAt {
                                            Text(formatDate(date))
                                                .font(.caption2)
                                                .foregroundColor(.nervePrimaryTeal)
                                        }
                                    }

                                    if let notes = record.clinicalNotes ?? record.subjetivo ?? record.treatment, !notes.isEmpty {
                                        Text(notes)
                                            .font(.subheadline)
                                            .foregroundColor(.nerveTextMuted)
                                    }

                                    Divider().background(Color.nerveBorderSlate).padding(.vertical, 2)

                                    HStack(spacing: 10) {
                                        Button(action: {
                                            printOrShareRecordPDF(record: record, patientName: patient.fullName, isPrint: true)
                                        }) {
                                            HStack(spacing: 5) {
                                                Image(systemName: "printer.fill")
                                                Text("Imprimir Receta")
                                            }
                                            .font(.caption2).bold()
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 6)
                                            .background(Color.blue.opacity(0.2))
                                            .foregroundColor(.cyan)
                                            .cornerRadius(8)
                                            .overlay(
                                                RoundedRectangle(cornerRadius: 8)
                                                    .stroke(Color.cyan.opacity(0.4), lineWidth: 1)
                                            )
                                        }

                                        Button(action: {
                                            printOrShareRecordPDF(record: record, patientName: patient.fullName, isPrint: false)
                                        }) {
                                            HStack(spacing: 5) {
                                                Image(systemName: "square.and.arrow.up.fill")
                                                Text("Compartir Receta PDF")
                                            }
                                            .font(.caption2).bold()
                                            .padding(.horizontal, 12)
                                            .padding(.vertical, 6)
                                            .background(Color.nervePrimaryTeal.opacity(0.2))
                                            .foregroundColor(.nervePrimaryTeal)
                                            .cornerRadius(8)
                                            .overlay(
                                                RoundedRectangle(cornerRadius: 8)
                                                    .stroke(Color.nervePrimaryTeal.opacity(0.4), lineWidth: 1)
                                            )
                                        }
                                    }
                                    .padding(.top, 2)

                                }
                                .padding(14)
                                .liquidGlassCard(cornerRadius: 16)
                            }
                        }
                        .padding(.horizontal, 20)
                    }
                }
            }
        }
        .sheet(isPresented: $showCreateModalForPatient) {
            CrearExpedienteSheet(patients: [patient], preselectedPatient: patient) {
                onReload()
                dismiss()
            }
            .environmentObject(authVM)
        }
    }

    func printOrShareRecordPDF(record: RecordModel, patientName: String, isPrint: Bool) {
        let fullText = (record.clinicalNotes ?? record.subjetivo ?? record.treatment ?? "")
        let (meds, genInst) = parseMedicationsFromNotes(fullText)

        let pdfData = PrescriptionPDFHelper.generatePrescriptionPDF(
            doctor: authVM.currentDoctor,
            patientName: patientName,
            diagnosis: record.diagnosis ?? "Consulta Médica",
            medications: meds,
            generalInstructions: genInst
        )

        if isPrint {
            PrescriptionPDFHelper.printPrescription(pdfData: pdfData)
        } else {
            PrescriptionPDFHelper.sharePrescription(pdfData: pdfData, patientName: patientName)
        }
    }

    func parseMedicationsFromNotes(_ notes: String) -> (meds: [(name: String, dosage: String, instructions: String)], genInst: String) {
        var meds: [(name: String, dosage: String, instructions: String)] = []
        var genInst = ""

        let lines = notes.components(separatedBy: "\n")
        var isReadingMeds = false

        for line in lines {
            let trimmed = line.trimmingCharacters(in: .whitespaces)
            if trimmed.contains("TRATAMIENTO Y PRESCRIPCIÓN") || trimmed.contains("Prescripción Médica") {
                isReadingMeds = true
                continue
            }

            if isReadingMeds {
                if trimmed.lowercased().starts(with: "indicaciones generales:") {
                    genInst = trimmed.replacingOccurrences(of: "Indicaciones generales:", with: "", options: .caseInsensitive).trimmingCharacters(in: .whitespaces)
                    continue
                }

                if !trimmed.isEmpty {
                    var cleanLine = trimmed
                    if let dotIdx = cleanLine.firstIndex(of: ".") {
                        let prefix = cleanLine[..<dotIdx]
                        if Int(prefix) != nil {
                            cleanLine = String(cleanLine[cleanLine.index(after: dotIdx)...]).trimmingCharacters(in: .whitespaces)
                        }
                    }

                    var name = cleanLine
                    var dosage = ""
                    var inst = ""

                    if let openParen = cleanLine.firstIndex(of: "("), let closeParen = cleanLine.firstIndex(of: ")") {
                        name = String(cleanLine[..<openParen]).trimmingCharacters(in: .whitespaces)
                        let parenContent = String(cleanLine[cleanLine.index(after: openParen)..<closeParen])
                        dosage = parenContent.replacingOccurrences(of: "Dosis:", with: "", options: .caseInsensitive).trimmingCharacters(in: .whitespaces)

                        let rest = String(cleanLine[cleanLine.index(after: closeParen)...]).trimmingCharacters(in: .whitespaces)
                        if rest.starts(with: "-") {
                            inst = String(rest.dropFirst()).trimmingCharacters(in: .whitespaces)
                        }
                    } else if cleanLine.contains("-") {
                        let parts = cleanLine.components(separatedBy: "-")
                        name = parts[0].trimmingCharacters(in: .whitespaces)
                        inst = parts.dropFirst().joined(separator: "-").trimmingCharacters(in: .whitespaces)
                    }

                    if !name.isEmpty {
                        meds.append((name: name, dosage: dosage, instructions: inst))
                    }
                }
            }
        }

        if meds.isEmpty {
            meds.append((name: notes, dosage: "", instructions: ""))
        }

        return (meds, genInst)
    }

    func formatDate(_ dateStr: String) -> String {
        let formatter = ISO8601DateFormatter()
        if let date = formatter.date(from: dateStr) {
            let df = DateFormatter()
            df.locale = Locale(identifier: "es_MX")
            df.dateStyle = .medium
            return df.string(from: date)
        }
        return dateStr.prefix(10).description
    }
}

// MARK: - Struct para Fármaco Draft
struct MedicationDraft: Identifiable {
    let id = UUID()
    var name: String = ""
    var dosage: String = ""
    var instructions: String = ""
}

// MARK: - Sheet para Crear Nuevo Expediente / Nota Médica y Receta
struct CrearExpedienteSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    let patients: [PatientModel]
    var preselectedPatient: PatientModel? = nil
    let onSaveSuccess: () -> Void

    @State private var selectedPatientId: String = ""
    @State private var diagnosis: String = ""
    @State private var clinicalNotes: String = ""
    @State private var medications: [MedicationDraft] = [MedicationDraft()]
    @State private var generalInstructions: String = ""
    @State private var isSaving: Bool = false
    @State private var isSavedSuccessfully: Bool = false
    @State private var saveErrorMessage: String? = nil
    @State private var generatedPDFData: Data? = nil

    var selectedPatient: PatientModel? {
        patients.first(where: { $0.id == selectedPatientId }) ?? preselectedPatient ?? patients.first
    }

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Text(isSavedSuccessfully ? "Receta y Expediente Listos" : "Nuevo Expediente y Receta")
                        .font(.title2).bold().foregroundColor(.white)
                    Spacer()
                    Button(action: {
                        if isSavedSuccessfully { onSaveSuccess() }
                        dismiss()
                    }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }

                if isSavedSuccessfully {
                    // 🌟 PANTALLA DE ÉXITO Y ACCIONES DE IMPRESIÓN / COMPARTIR
                    ScrollView {
                        VStack(spacing: 22) {
                            Image(systemName: "checkmark.circle.fill")
                                .font(.system(size: 64))
                                .foregroundColor(.nervePrimaryTeal)

                            VStack(spacing: 6) {
                                Text("¡Expediente y Receta Guardados!")
                                    .font(.title3).bold()
                                    .foregroundColor(.white)

                                Text("La información de \(selectedPatient?.fullName ?? "el paciente") se ha guardado exitosamente en la base de datos de Supabase.")
                                    .font(.subheadline)
                                    .foregroundColor(.nerveTextMuted)
                                    .multilineTextAlignment(.center)
                                    .padding(.horizontal, 10)
                            }

                            VStack(spacing: 14) {
                                Button(action: {
                                    if let pdfData = generatedPDFData {
                                        PrescriptionPDFHelper.printPrescription(pdfData: pdfData)
                                    }
                                }) {
                                    HStack {
                                        Image(systemName: "printer.fill")
                                        Text("Imprimir Receta (AirPrint)")
                                            .fontWeight(.bold)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 52)
                                    .background(Color.blue.opacity(0.3))
                                    .foregroundColor(.cyan)
                                    .cornerRadius(14)
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 14)
                                            .stroke(Color.cyan.opacity(0.6), lineWidth: 1)
                                    )
                                }

                                Button(action: {
                                    if let pdfData = generatedPDFData {
                                        let name = selectedPatient?.fullName ?? "Paciente"
                                        PrescriptionPDFHelper.sharePrescription(pdfData: pdfData, patientName: name)
                                    }
                                }) {
                                    HStack {
                                        Image(systemName: "square.and.arrow.up.fill")
                                        Text("Compartir PDF (WhatsApp / Correo)")
                                            .fontWeight(.bold)
                                    }
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 52)
                                    .background(Color.nervePrimaryTeal)
                                    .foregroundColor(.black)
                                    .cornerRadius(14)
                                }

                                Button(action: {
                                    onSaveSuccess()
                                    dismiss()
                                }) {
                                    Text("Finalizar y Cerrar")
                                        .font(.subheadline)
                                        .fontWeight(.bold)
                                        .foregroundColor(.nerveTextMuted)
                                        .padding(.vertical, 8)
                                }
                            }
                            .padding(.top, 10)
                        }
                        .padding(24)
                        .liquidGlassCard(cornerRadius: 22)
                    }
                } else {
                    // FORMULARIO DE CAPTURA
                    ScrollView {
                        VStack(alignment: .leading, spacing: 16) {
                            if let errorMsg = saveErrorMessage {
                                HStack {
                                    Image(systemName: "exclamationmark.triangle.fill")
                                        .foregroundColor(.red)
                                    Text(errorMsg)
                                        .font(.caption)
                                        .foregroundColor(.red)
                                }
                                .padding(10)
                                .background(Color.red.opacity(0.15))
                                .cornerRadius(10)
                            }

                            Text("Paciente").font(.caption).foregroundColor(.nerveTextMuted)
                            if patients.isEmpty {
                                Text("Cargando pacientes del consultorio...").font(.caption).foregroundColor(.nerveTextMuted)
                            } else {
                                Picker("Seleccionar Paciente", selection: $selectedPatientId) {
                                    Text("Selecciona un paciente...").tag("")
                                    ForEach(patients) { p in
                                        Text(p.fullName).tag(p.id)
                                    }
                                }
                                .pickerStyle(.menu)
                                .padding(8)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color.black.opacity(0.4))
                                .cornerRadius(12)
                                .foregroundColor(.white)
                            }

                            VStack(alignment: .leading, spacing: 6) {
                                Text("Diagnóstico Principal").font(.caption).foregroundColor(.nerveTextMuted)
                                TextField("Ej. Rinofaringitis Aguda / Hipertensión Arterial", text: $diagnosis)
                                    .padding(12)
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(12)
                                    .foregroundColor(.white)
                            }

                            VStack(alignment: .leading, spacing: 6) {
                                Text("Notas Clínicas y Evolución").font(.caption).foregroundColor(.nerveTextMuted)
                                TextEditor(text: $clinicalNotes)
                                    .frame(height: 90)
                                    .padding(8)
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(12)
                                    .foregroundColor(.white)
                            }

                            // SECCIÓN MULTI-MEDICAMENTOS / RECETA MÉDICA
                            VStack(alignment: .leading, spacing: 12) {
                                HStack {
                                    Image(systemName: "pill.fill")
                                        .foregroundColor(.nervePrimaryTeal)
                                    Text("Prescripción Médica (Receta)")
                                        .font(.headline)
                                        .bold()
                                        .foregroundColor(.white)
                                    Spacer()
                                }

                                ForEach($medications) { $med in
                                    VStack(alignment: .leading, spacing: 8) {
                                        HStack {
                                            Text("Fármaco Recetado")
                                                .font(.caption)
                                                .fontWeight(.bold)
                                                .foregroundColor(.nervePrimaryTeal)
                                            Spacer()
                                            if medications.count > 1 {
                                                Button(action: {
                                                    if let idx = medications.firstIndex(where: { $0.id == med.id }) {
                                                        medications.remove(at: idx)
                                                    }
                                                }) {
                                                    Image(systemName: "trash.fill")
                                                        .font(.caption)
                                                        .foregroundColor(.red.opacity(0.8))
                                                }
                                            }
                                        }

                                        TextField("Nombre del medicamento (Ej. Amoxicilina 500mg)", text: $med.name)
                                            .padding(10)
                                            .background(Color.black.opacity(0.3))
                                            .cornerRadius(10)
                                            .foregroundColor(.white)

                                        HStack(spacing: 8) {
                                            TextField("Dosis (Ej. 1 cápsula c/8h)", text: $med.dosage)
                                                .padding(10)
                                                .background(Color.black.opacity(0.3))
                                                .cornerRadius(10)
                                                .foregroundColor(.white)

                                            TextField("Indicaciones (Ej. Por 7 días)", text: $med.instructions)
                                                .padding(10)
                                                .background(Color.black.opacity(0.3))
                                                .cornerRadius(10)
                                                .foregroundColor(.white)
                                        }
                                    }
                                    .padding(12)
                                    .background(Color.white.opacity(0.05))
                                    .cornerRadius(12)
                                }

                                Button(action: {
                                    medications.append(MedicationDraft())
                                }) {
                                    HStack {
                                        Image(systemName: "plus.circle.fill")
                                        Text("Agregar otro medicamento a la receta")
                                            .font(.caption)
                                            .fontWeight(.bold)
                                    }
                                    .padding(.vertical, 8)
                                    .padding(.horizontal, 14)
                                    .background(Color.nervePrimaryTeal.opacity(0.15))
                                    .foregroundColor(.nervePrimaryTeal)
                                    .cornerRadius(10)
                                }

                                VStack(alignment: .leading, spacing: 6) {
                                    Text("Indicaciones y Medidas Generales").font(.caption).foregroundColor(.nerveTextMuted)
                                    TextField("Ej. Reposo relativo 3 días, abundante hidratación", text: $generalInstructions)
                                        .padding(12)
                                        .background(Color.black.opacity(0.4))
                                        .cornerRadius(12)
                                        .foregroundColor(.white)
                                }
                            }

                            Button(action: saveRecord) {
                                HStack {
                                    if isSaving {
                                        ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                    } else {
                                        Image(systemName: "checkmark.circle.fill")
                                        Text("Guardar Expediente y Generar Receta")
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
                            .disabled(isSaving || diagnosis.isEmpty)
                        }
                        .padding(20)
                        .liquidGlassCard(cornerRadius: 22)
                    }
                }
            }
            .padding(20)
        }
        .onAppear {
            if let p = preselectedPatient {
                selectedPatientId = p.id
            } else if let first = patients.first {
                selectedPatientId = first.id
            }
        }
    }

    func saveRecord() {
        guard let cid = authVM.currentDoctor?.clinicId, !cid.isEmpty else {
            saveErrorMessage = "No se encontró la clínica asociada a la cuenta."
            return
        }
        let docId = authVM.currentDoctor?.userId ?? authVM.currentDoctor?.id
        isSaving = true
        saveErrorMessage = nil

        Task {
            let pid = selectedPatientId.isEmpty ? (patients.first?.id ?? "") : selectedPatientId
            
            // Format combined treatment string for medical_records
            var formattedTreatment = ""
            var validMeds: [[String: String]] = []
            var pdfMedList: [(name: String, dosage: String, instructions: String)] = []

            for (idx, med) in medications.enumerated() {
                let name = med.name.trimmingCharacters(in: .whitespaces)
                guard !name.isEmpty else { continue }
                let dosage = med.dosage.trimmingCharacters(in: .whitespaces)
                let inst = med.instructions.trimmingCharacters(in: .whitespaces)

                validMeds.append(["medication": name, "dosage": dosage, "instructions": inst])
                pdfMedList.append((name: name, dosage: dosage, instructions: inst))

                formattedTreatment += "\(idx + 1). \(name)"
                if !dosage.isEmpty { formattedTreatment += " (Dosis: \(dosage))" }
                if !inst.isEmpty { formattedTreatment += " - \(inst)" }
                formattedTreatment += "\n"
            }

            if !generalInstructions.trimmingCharacters(in: .whitespaces).isEmpty {
                formattedTreatment += "Indicaciones generales: \(generalInstructions)"
            }

            var fullClinicalNotes = clinicalNotes
            if !formattedTreatment.isEmpty {
                if !fullClinicalNotes.isEmpty { fullClinicalNotes += "\n\n" }
                fullClinicalNotes += "--- TRATAMIENTO Y PRESCRIPCIÓN ---\n" + formattedTreatment
            }

            var bodyObj: [String: Any] = [
                "clinic_id": cid,
                "patient_id": pid,
                "diagnosis": diagnosis,
                "clinical_notes": fullClinicalNotes
            ]
            if let validDocId = docId, !validDocId.isEmpty {
                bodyObj["doctor_id"] = validDocId
            }

            do {
                // The server persists the medical note and its medications
                // in one PostgreSQL transaction with tenant-scoped audit log.
                if !validMeds.isEmpty {
                    bodyObj["prescription_details"] = validMeds
                }
                let jsonData = try JSONSerialization.data(withJSONObject: bodyObj)
                let created: [RecordModel] = try await SupabaseManager.shared.request(
                    endpoint: "medical_records", method: "POST", body: jsonData
                )
                guard created.first != nil else { throw NerveAuthError.invalidResponse }

                // 🌟 GENERAR EL PDF DE LA RECETA PARA IMPRESIÓN/COMPARTIR
                let pdfData = PrescriptionPDFHelper.generatePrescriptionPDF(
                    doctor: authVM.currentDoctor,
                    patientName: selectedPatient?.fullName ?? "Paciente",
                    diagnosis: diagnosis,
                    medications: pdfMedList,
                    generalInstructions: generalInstructions
                )

                await MainActor.run {
                    isSaving = false
                    generatedPDFData = pdfData
                    isSavedSuccessfully = true
                }
            } catch {
                // Clinical data and tokens must never appear in debug logs.
                await MainActor.run {
                    isSaving = false
                    saveErrorMessage = "Error al guardar en la BD: \(error.localizedDescription)"
                }
            }
        }
    }
}


// MARK: - Prescription PDF Generator Helper
class PrescriptionPDFHelper {
    static func generatePrescriptionPDF(
        doctor: DoctorProfileModel?,
        patientName: String,
        diagnosis: String,
        medications: [(name: String, dosage: String, instructions: String)],
        generalInstructions: String = ""
    ) -> Data {
        let pdfMetaData = [
            kCGPDFContextCreator: "NERVE Health Systems",
            kCGPDFContextAuthor: doctor?.fullName ?? "Médico",
            kCGPDFContextTitle: "Receta Médica - \(patientName)"
        ]
        let format = UIGraphicsPDFRendererFormat()
        format.documentInfo = pdfMetaData as [String: Any]

        // Match the web settings: letter (8.5×11) or half letter (8.5×5.5).
        let pageWidth: CGFloat = 612
        let pageHeight: CGFloat = doctor?.pageSize == "half" ? 396 : 792
        let isHalfPage = pageHeight == 396
        let pageRect = CGRect(x: 0, y: 0, width: pageWidth, height: pageHeight)

        let renderer = UIGraphicsPDFRenderer(bounds: pageRect, format: format)

        let data = renderer.pdfData { (context) in
            context.beginPage()

            let margin: CGFloat = 40
            let contentWidth = pageWidth - margin * 2
            var currentY: CGFloat = isHalfPage ? 20 : 40

            // Web recipe themes: Classic = teal, Modern = blue, Minimal = gray.
            let template = doctor?.templateStyle ?? "classic"
            let tealColor: UIColor
            switch template {
            case "modern": tealColor = UIColor(red: 0.15, green: 0.39, blue: 0.92, alpha: 1)
            case "minimal": tealColor = UIColor(red: 0.58, green: 0.64, blue: 0.72, alpha: 1)
            default: tealColor = UIColor(red: 0.05, green: 0.58, blue: 0.53, alpha: 1)
            }
            let darkText = UIColor(red: 0.06, green: 0.09, blue: 0.16, alpha: 1.0) // #0f172a
            let subText = UIColor(red: 0.39, green: 0.45, blue: 0.55, alpha: 1.0) // #64748b
            let lightGrayText = UIColor(red: 0.58, green: 0.64, blue: 0.72, alpha: 1.0) // #94a3b8
            let boxBg = template == "modern"
                ? UIColor(red: 0.94, green: 0.97, blue: 1.0, alpha: 1.0)
                : template == "minimal" ? UIColor.white
                : UIColor(red: 0.97, green: 0.98, blue: 0.99, alpha: 1.0)
            let boxBorder = UIColor(red: 0.89, green: 0.91, blue: 0.94, alpha: 1.0) // #e2e8f0

            // 1. ENCABEZADO MÉDICO Y CONSULTORIO (ESTILO WEB DUAL-COLUMN)
            let headerStartY = currentY

            // Columna Izquierda: Clínica / Consultorio
            let clinicTitle = !(doctor?.clinicName ?? "").isEmpty ? doctor!.clinicName! : (doctor?.fullName ?? "Consultorio Médico")
            let clinicSubtitle = doctor?.clinicSubtitle ?? "Atención Médica Especializada"
            var contactInfo = ""
            if let p = doctor?.clinicPhone, !p.isEmpty { contactInfo += "Tel: \(p)" }
            if let e = doctor?.clinicEmail, !e.isEmpty {
                if !contactInfo.isEmpty { contactInfo += "  |  " }
                contactInfo += e
            }

            let leftTitleAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 18), .foregroundColor: darkText]
            let leftSubAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 10), .foregroundColor: subText]
            let leftContactAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 9), .foregroundColor: lightGrayText]

            clinicTitle.draw(at: CGPoint(x: margin, y: currentY), withAttributes: leftTitleAttrs)
            currentY += 24
            if !clinicSubtitle.isEmpty {
                clinicSubtitle.draw(at: CGPoint(x: margin, y: currentY), withAttributes: leftSubAttrs)
                currentY += 14
            }
            if !contactInfo.isEmpty {
                contactInfo.draw(at: CGPoint(x: margin, y: currentY), withAttributes: leftContactAttrs)
            }

            // Columna Derecha: Datos del Médico (Alineado a la derecha)
            var rightY = headerStartY
            if !(doctor?.clinicName ?? "").isEmpty {
                let docName = doctor?.fullName ?? "Médico Tratante"
                let docNameAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 14), .foregroundColor: darkText]
                let size = docName.size(withAttributes: docNameAttrs)
                docName.draw(at: CGPoint(x: pageWidth - margin - size.width, y: rightY), withAttributes: docNameAttrs)
                rightY += 18
            }

            if let specialty = doctor?.specialty, !specialty.isEmpty {
                let specAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 10), .foregroundColor: tealColor]
                let size = specialty.size(withAttributes: specAttrs)
                specialty.draw(at: CGPoint(x: pageWidth - margin - size.width, y: rightY), withAttributes: specAttrs)
                rightY += 14
            }

            if let lic = doctor?.licenseNumber, !lic.isEmpty {
                let licText = "Cédula Prof.: \(lic)"
                let licAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 9), .foregroundColor: subText]
                let size = licText.size(withAttributes: licAttrs)
                licText.draw(at: CGPoint(x: pageWidth - margin - size.width, y: rightY), withAttributes: licAttrs)
                rightY += 12
            }

            if let univ = doctor?.university, !univ.isEmpty {
                let univAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 8), .foregroundColor: lightGrayText]
                let size = univ.size(withAttributes: univAttrs)
                univ.draw(at: CGPoint(x: pageWidth - margin - size.width, y: rightY), withAttributes: univAttrs)
            }

            currentY = max(currentY + 12, rightY + 12)

            // Línea divisoria teal inferior del encabezado
            let headerLine = UIBezierPath()
            headerLine.move(to: CGPoint(x: margin, y: currentY))
            headerLine.addLine(to: CGPoint(x: pageWidth - margin, y: currentY))
            tealColor.setStroke()
            headerLine.lineWidth = template == "modern" ? 3 : (template == "minimal" ? 0.5 : 2)
            headerLine.stroke()

            currentY += 16

            // 2. CONTENEDOR DE DATOS DEL PACIENTE, FECHA Y DIAGNÓSTICO
            let df = DateFormatter()
            df.locale = Locale(identifier: "es_MX")
            df.dateFormat = "dd 'de' MMMM 'de' yyyy"
            let dateStr = df.string(from: Date())

            let patientBoxHeight: CGFloat = diagnosis.isEmpty ? 44 : 62
            let patientBoxRect = CGRect(x: margin, y: currentY, width: contentWidth, height: patientBoxHeight)

            let pBg = UIBezierPath(roundedRect: patientBoxRect, cornerRadius: 8)
            boxBg.setFill()
            pBg.fill()
            let pStroke = UIBezierPath(roundedRect: patientBoxRect, cornerRadius: 8)
            boxBorder.setStroke()
            pStroke.lineWidth = 1
            pStroke.stroke()

            let pLabelAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 8), .foregroundColor: lightGrayText]
            let pValueAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 12), .foregroundColor: darkText]

            "PACIENTE".draw(at: CGPoint(x: margin + 12, y: currentY + 8), withAttributes: pLabelAttrs)
            patientName.draw(at: CGPoint(x: margin + 12, y: currentY + 20), withAttributes: pValueAttrs)

            "FECHA".draw(at: CGPoint(x: pageWidth - margin - 180, y: currentY + 8), withAttributes: pLabelAttrs)
            dateStr.draw(at: CGPoint(x: pageWidth - margin - 180, y: currentY + 20), withAttributes: pValueAttrs)

            if !diagnosis.isEmpty {
                "DIAGNÓSTICO".draw(at: CGPoint(x: margin + 12, y: currentY + 40), withAttributes: pLabelAttrs)
                diagnosis.draw(at: CGPoint(x: margin + 85, y: currentY + 38), withAttributes: pValueAttrs)
            }

            currentY += patientBoxHeight + 20

            // 3. SECCIÓN Rx PRESCRIPCIÓN MÉDICA
            let rxAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 24), .foregroundColor: tealColor]
            "Rx".draw(at: CGPoint(x: margin, y: currentY), withAttributes: rxAttrs)

            currentY += 32

            let sepLine = UIBezierPath()
            sepLine.move(to: CGPoint(x: margin, y: currentY))
            sepLine.addLine(to: CGPoint(x: pageWidth - margin, y: currentY))
            boxBorder.setStroke()
            sepLine.lineWidth = 1
            sepLine.stroke()

            currentY += 14

            // FÁRMACOS RECETADOS (CON BARRA LATERAL TEAL EXACTA AL WEB)
            var medIdx = 1
            for med in medications {
                guard !med.name.trimmingCharacters(in: .whitespaces).isEmpty else { continue }

                // Split multi-drug recipes across PDF pages rather than
                // overlapping the signature or clipping medication text.
                let requiredHeight: CGFloat = 17 +
                    (med.dosage.isEmpty ? 0 : 14) +
                    (med.instructions.isEmpty ? 0 : 14) + 12
                if currentY + requiredHeight > pageHeight - 142 {
                    context.beginPage()
                    currentY = isHalfPage ? 30 : 55
                    "Rx — Continuación".draw(
                        at: CGPoint(x: margin, y: currentY),
                        withAttributes: [
                            .font: UIFont.boldSystemFont(ofSize: 15),
                            .foregroundColor: tealColor
                        ]
                    )
                    currentY += 34
                }

                let medStartY = currentY

                let medTitle = "\(medIdx). \(med.name)"
                let medTitleAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 12), .foregroundColor: darkText]
                medTitle.draw(at: CGPoint(x: margin + 14, y: currentY), withAttributes: medTitleAttrs)
                currentY += 16

                if !med.dosage.isEmpty {
                    let dosageText = "Dosis: \(med.dosage)"
                    let dosageAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 10), .foregroundColor: UIColor(red: 0.20, green: 0.25, blue: 0.33, alpha: 1.0)]
                    dosageText.draw(at: CGPoint(x: margin + 14, y: currentY), withAttributes: dosageAttrs)
                    currentY += 14
                }

                if !med.instructions.isEmpty {
                    let instText = "Instrucciones: \(med.instructions)"
                    let instAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.italicSystemFont(ofSize: 9), .foregroundColor: subText]
                    instText.draw(at: CGPoint(x: margin + 14, y: currentY), withAttributes: instAttrs)
                    currentY += 14
                }

                // Dibujar la barra lateral teal `#0d9488`
                let sideBar = UIBezierPath()
                sideBar.move(to: CGPoint(x: margin + 4, y: medStartY))
                sideBar.addLine(to: CGPoint(x: margin + 4, y: currentY - 2))
                tealColor.setStroke()
                sideBar.lineWidth = template == "modern" ? 3 : (template == "minimal" ? 0.5 : 2.5)
                sideBar.stroke()

                currentY += 12
                medIdx += 1
            }

            if !generalInstructions.trimmingCharacters(in: .whitespaces).isEmpty {
                // The preview disclaimer must never collide with the signature.
                if currentY + 110 > pageHeight - 135 {
                    context.beginPage()
                    currentY = isHalfPage ? 30 : 55
                }
                currentY += 8
                let genTitleAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 10), .foregroundColor: subText]
                "INDICACIONES GENERALES:".draw(at: CGPoint(x: margin + 4, y: currentY), withAttributes: genTitleAttrs)
                currentY += 16
                let genBodyAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 9.5), .foregroundColor: darkText]
                let rect = CGRect(x: margin + 4, y: currentY, width: contentWidth - 8, height: 80)
                generalInstructions.draw(in: rect, withAttributes: genBodyAttrs)
            }

            // 4. BLOQUE DE FIRMA Y LEYENDA LEGAL EN PIE DE PÁGINA (IGUAL A WEB)
            let footerY = pageHeight - 120

            // Línea de Firma (Derecha)
            let sigLineWidth: CGFloat = 180
            let sigLineX = pageWidth - margin - sigLineWidth
            let sigLinePath = UIBezierPath()
            sigLinePath.move(to: CGPoint(x: sigLineX, y: footerY))
            sigLinePath.addLine(to: CGPoint(x: pageWidth - margin, y: footerY))
            UIColor(red: 0.20, green: 0.25, blue: 0.33, alpha: 1.0).setStroke()
            sigLinePath.lineWidth = 1
            sigLinePath.stroke()

            let docSigName = doctor?.fullName ?? "Nombre del Médico"
            let docSigAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: 11), .foregroundColor: darkText]
            let sigSize = docSigName.size(withAttributes: docSigAttrs)
            docSigName.draw(at: CGPoint(x: sigLineX + (sigLineWidth - sigSize.width) / 2, y: footerY + 6), withAttributes: docSigAttrs)

            let sigLabel = doctor?.signatureLabel ?? [doctor?.specialty, doctor?.licenseNumber != nil ? "Céd. \(doctor!.licenseNumber!)" : nil].compactMap({ $0 }).joined(separator: " - ")
            let labelText = sigLabel.isEmpty ? "Médico Firmante" : (doctor?.signatureLabel ?? sigLabel)
            let labelAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 8), .foregroundColor: subText]
            let labelSize = labelText.size(withAttributes: labelAttrs)
            labelText.draw(at: CGPoint(x: sigLineX + (sigLineWidth - labelSize.width) / 2, y: footerY + 20), withAttributes: labelAttrs)

            // Pie de Página Inferior
            let bottomSep = UIBezierPath()
            bottomSep.move(to: CGPoint(x: margin, y: pageHeight - 50))
            bottomSep.addLine(to: CGPoint(x: pageWidth - margin, y: pageHeight - 50))
            boxBorder.setStroke()
            bottomSep.lineWidth = 1
            bottomSep.stroke()

            let footLegalStr = doctor?.footerText ?? "Esta receta es un documento médico oficial."
            let footAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 8), .foregroundColor: lightGrayText]
            let footSize = footLegalStr.size(withAttributes: footAttrs)
            footLegalStr.draw(at: CGPoint(x: (pageWidth - footSize.width) / 2, y: pageHeight - 44), withAttributes: footAttrs)

            let addressParts = [doctor?.clinicAddress, doctor?.clinicCity, doctor?.clinicState, doctor?.clinicPostalCode != nil ? "C.P. \(doctor!.clinicPostalCode!)" : nil].compactMap({ $0 })
            let fullAddress = addressParts.joined(separator: ", ")
            if !fullAddress.isEmpty {
                let addAttrs: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 7.5), .foregroundColor: UIColor(red: 0.69, green: 0.72, blue: 0.77, alpha: 1.0)]
                let addSize = fullAddress.size(withAttributes: addAttrs)
                fullAddress.draw(at: CGPoint(x: (pageWidth - addSize.width) / 2, y: pageHeight - 30), withAttributes: addAttrs)
            }
        }

        return data
    }

    static func printPrescription(pdfData: Data) {
        let printController = UIPrintInteractionController.shared
        let printInfo = UIPrintInfo(dictionary: nil)
        printInfo.outputType = .general
        printInfo.jobName = "Receta Médica"
        printController.printInfo = printInfo
        printController.printingItem = pdfData
        printController.present(animated: true, completionHandler: nil)
    }

    static func sharePrescription(pdfData: Data, patientName: String) {
        let cleanName = patientName.replacingOccurrences(of: " ", with: "_")
        let tempUrl = FileManager.default.temporaryDirectory.appendingPathComponent("Receta_Medica_\(cleanName).pdf")
        try? pdfData.write(to: tempUrl)

        let activityVC = UIActivityViewController(activityItems: [tempUrl], applicationActivities: nil)
        
        if let topVC = UIApplication.shared.keyWindowPresentedController {
            topVC.present(activityVC, animated: true)
        }
    }
}

extension UIApplication {
    var keyWindowPresentedController: UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap { $0.windows }.first(where: { $0.isKeyWindow })
        var topController = window?.rootViewController
        while let presented = topController?.presentedViewController {
            topController = presented
        }
        return topController
    }
}



