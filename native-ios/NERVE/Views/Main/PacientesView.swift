import SwiftUI

struct PacientesView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var searchText = ""
    @State private var patients: [PatientModel] = []
    @State private var isLoading: Bool = true
    @State private var selectedPatient: PatientModel? = nil
    @State private var showAddPatientModal: Bool = false

    var filteredPatients: [PatientModel] {
        if searchText.isEmpty {
            return patients
        } else {
            return patients.filter { p in
                p.fullName.localizedCaseInsensitiveContains(searchText) ||
                (p.phone?.localizedCaseInsensitiveContains(searchText) ?? false) ||
                (p.email?.localizedCaseInsensitiveContains(searchText) ?? false)
            }
        }
    }

    var body: some View {

        NavigationStack {
            ZStack {
                Color.nerveBackground.ignoresSafeArea()

                if isLoading {
                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .nervePrimaryTeal))
                } else if filteredPatients.isEmpty {
                    VStack(spacing: 16) {
                        Image(systemName: "person.crop.circle.badge.exclamationmark")
                            .font(.system(size: 54))
                            .foregroundColor(.nerveTextMuted)
                        Text("No se encontraron pacientes")
                            .font(.headline)
                            .foregroundColor(.white)
                        Text("Presiona el botón para dar de alta a tu primer paciente.")
                            .font(.caption)
                            .foregroundColor(.nerveTextMuted)

                        Button(action: { showAddPatientModal = true }) {
                            HStack {
                                Image(systemName: "person.badge.plus")
                                Text("Registrar Nuevo Paciente").fontWeight(.bold)
                            }
                            .padding(.horizontal, 20)
                            .padding(.vertical, 12)
                            .background(Color.nervePrimaryTeal)
                            .foregroundColor(.black)
                            .cornerRadius(14)
                        }
                    }
                } else {
                    ScrollView {
                        LazyVStack(spacing: 12) {
                            ForEach(filteredPatients) { patient in
                                HStack(spacing: 14) {
                                    // INITIAL GRADIENT AVATAR (NO PHOTOS AS REQUESTED)
                                    ZStack {
                                        Circle()
                                            .fill(
                                                LinearGradient(
                                                    colors: [.nervePrimaryDark, .nerveSurface],
                                                    startPoint: .topLeading,
                                                    endPoint: .bottomTrailing
                                                )
                                            )
                                            .frame(width: 44, height: 44)
                                        Text(patient.firstName?.prefix(1).uppercased() ?? "P")
                                            .font(.headline)
                                            .fontWeight(.bold)
                                            .foregroundColor(.white)
                                    }

                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(patient.fullName)
                                            .font(.system(size: 16, weight: .bold))
                                            .foregroundColor(.white)

                                        HStack(spacing: 6) {
                                            Text(patient.phone ?? "Sin contacto")
                                                .font(.caption)
                                                .foregroundColor(.nerveTextMuted)

                                            if let gender = patient.gender, !gender.isEmpty {
                                                Text("• \(gender)")
                                                    .font(.caption2)
                                                    .foregroundColor(.nerveTextMuted)
                                            }
                                        }
                                    }

                                    Spacer()

                                    Image(systemName: "chevron.right")
                                        .font(.caption2)
                                        .foregroundColor(.nerveTextMuted)
                                }
                                .padding(14)
                                .liquidGlassCard(cornerRadius: 16)
                                .contentShape(Rectangle())
                                .onTapGesture {
                                    selectedPatient = patient
                                }

                            }
                        }
                        .padding(.horizontal)
                        .padding(.top, 8)
                    }
                }
            }
            .navigationTitle("Pacientes")
            .navigationBarTitleDisplayMode(.inline)
            .searchable(text: $searchText, prompt: "Buscar paciente por nombre o teléfono...")
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: { showAddPatientModal = true }) {
                        Image(systemName: "person.badge.plus")
                            .font(.title3)
                            .foregroundColor(.nervePrimaryTeal)
                    }
                }
            }
            .sheet(item: $selectedPatient) { patient in
                PatientDetailSheet(patient: patient) {
                    Task { await loadPatients(clinicId: authVM.currentDoctor?.clinicId) }
                }
            }
            .sheet(isPresented: $showAddPatientModal) {
                CrearPacienteDirectoSheet {
                    Task { await loadPatients(clinicId: authVM.currentDoctor?.clinicId) }
                }
                .environmentObject(authVM)
            }
            .task(id: authVM.currentDoctor?.clinicId) {
                await loadPatients(clinicId: authVM.currentDoctor?.clinicId)
            }
        }
    }

    func loadPatients(clinicId: String?) async {
        guard let cid = clinicId, !cid.isEmpty else {
            self.isLoading = false
            return
        }
        self.isLoading = true
        do {
            let res: [PatientModel] = try await SupabaseManager.shared.request(endpoint: "patients?select=*&clinic_id=eq.\(cid)&order=created_at.desc")
            self.patients = res
            self.isLoading = false
        } catch {
            self.isLoading = false
        }
    }
}

// MARK: - Sheet para Registrar Paciente Directo desde el Directorio
struct CrearPacienteDirectoSheet: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss
    let onSaveSuccess: () -> Void

    @State private var firstName: String = ""
    @State private var lastName: String = ""
    @State private var phone: String = ""
    @State private var email: String = ""
    @State private var selectedBirthDate: Date = Date()
    @State private var isSaving: Bool = false

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    Text("Registrar Nuevo Paciente")
                        .font(.title2).bold().foregroundColor(.white)
                    Spacer()
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }

                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        CustomEditField(label: "Nombre(s)", text: $firstName)
                        CustomEditField(label: "Apellidos", text: $lastName)
                        CustomEditField(label: "Teléfono / WhatsApp", text: $phone)
                        CustomEditField(label: "Correo Electrónico", text: $email)

                        VStack(alignment: .leading, spacing: 6) {
                            Text("Fecha de Nacimiento (Opcional)")
                                .font(.caption)
                                .fontWeight(.semibold)
                                .foregroundColor(.nerveTextMuted)

                            HStack {
                                Image(systemName: "calendar")
                                    .foregroundColor(.nervePrimaryTeal)

                                DatePicker(
                                    "Fecha de Nacimiento",
                                    selection: $selectedBirthDate,
                                    in: ...Date(),
                                    displayedComponents: .date
                                )
                                .datePickerStyle(.compact)
                                .colorScheme(.dark)
                                .accentColor(.nervePrimaryTeal)
                                .labelsHidden()

                                Spacer()
                            }
                            .padding(12)
                            .background(Color.white.opacity(0.06))
                            .cornerRadius(12)
                        }

                        Button(action: savePatient) {
                            HStack {
                                if isSaving {
                                    ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                } else {
                                    Image(systemName: "person.badge.plus")
                                    Text("Guardar Paciente en la BD")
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
                        .disabled(isSaving || firstName.isEmpty || lastName.isEmpty)
                    }
                    .padding(20)
                    .liquidGlassCard(cornerRadius: 22)
                }
            }
            .padding(20)
        }
    }

    func savePatient() {
        guard let cid = authVM.currentDoctor?.clinicId, !cid.isEmpty else { return }
        isSaving = true

        Task {
            let df = DateFormatter()
            df.dateFormat = "yyyy-MM-dd"
            let dobStr = df.string(from: selectedBirthDate)

            var bodyObj: [String: Any] = [
                "clinic_id": cid,
                "first_name": firstName.trimmingCharacters(in: .whitespaces),
                "last_name": lastName.trimmingCharacters(in: .whitespaces),
                "birth_date": dobStr
            ]
            if !phone.trimmingCharacters(in: .whitespaces).isEmpty {
                bodyObj["phone"] = phone.trimmingCharacters(in: .whitespaces)
            }
            if !email.trimmingCharacters(in: .whitespaces).isEmpty {
                bodyObj["email"] = email.trimmingCharacters(in: .whitespaces)
            }

            if let jsonData = try? JSONSerialization.data(withJSONObject: bodyObj) {
                let _: [PatientModel]? = try? await SupabaseManager.shared.request(
                    endpoint: "patients",
                    method: "POST",
                    headers: ["Prefer": "return=representation"],
                    body: jsonData
                )
            }

            await MainActor.run {
                isSaving = false
                onSaveSuccess()
                dismiss()
            }
        }
    }
}


// MARK: - Patient Detail Sheet
struct PatientDetailSheet: View {
    @State private var currentPatient: PatientModel
    let onReload: () -> Void
    @Environment(\.dismiss) var dismiss
    @State private var showEditModal: Bool = false

    init(patient: PatientModel, onReload: @escaping () -> Void) {
        _currentPatient = State(initialValue: patient)
        self.onReload = onReload
    }

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 20) {
                HStack {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(currentPatient.fullName)
                            .font(.title2).bold().foregroundColor(.white)
                        Text("Detalles del expediente")
                            .font(.caption).foregroundColor(.nerveTextMuted)
                    }
                    Spacer()
                    Button(action: { showEditModal = true }) {
                        HStack(spacing: 6) {
                            Image(systemName: "pencil")
                            Text("Editar")
                        }
                        .font(.caption).bold()
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Color.nervePrimaryTeal.opacity(0.15))
                        .foregroundColor(.nervePrimaryTeal)
                        .cornerRadius(10)
                    }
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2)
                            .foregroundColor(.nerveTextMuted)
                    }
                }

                Divider().background(Color.nerveBorderSlate)

                VStack(alignment: .leading, spacing: 14) {
                    DetailRow(icon: "phone.fill", label: "Teléfono", value: currentPatient.phone ?? "No especificado")
                    DetailRow(icon: "envelope.fill", label: "Correo", value: currentPatient.email ?? "No especificado")
                    DetailRow(icon: "calendar", label: "Nacimiento", value: currentPatient.birthDate ?? "No especificado")
                }
                .padding()
                .liquidGlassCard(cornerRadius: 20)


                Button(action: { showEditModal = true }) {
                    HStack {
                        Image(systemName: "square.and.pencil")
                        Text("Editar Datos del Paciente").fontWeight(.bold)
                    }
                    .frame(maxWidth: .infinity)
                    .frame(height: 50)
                    .background(Color.nervePrimaryTeal)
                    .foregroundColor(.black)
                    .cornerRadius(14)
                }

                Spacer()
            }
            .padding(24)
            .sheet(isPresented: $showEditModal) {
                EditarPacienteSheet(patient: currentPatient) {
                    onReload()
                    Task {
                        if let res: [PatientModel] = try? await SupabaseManager.shared.request(endpoint: "patients?select=*&id=eq.\(currentPatient.id)") {
                            if let updated = res.first {
                                await MainActor.run {
                                    self.currentPatient = updated
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

// MARK: - Modal para Editar Paciente
struct EditarPacienteSheet: View {
    let patient: PatientModel
    @Environment(\.dismiss) var dismiss
    let onSaveSuccess: () -> Void

    @State private var firstName: String = ""
    @State private var lastName: String = ""
    @State private var phone: String = ""
    @State private var email: String = ""
    @State private var selectedBirthDate: Date = Date()
    @State private var isSaving: Bool = false

    init(patient: PatientModel, onSaveSuccess: @escaping () -> Void) {
        self.patient = patient
        self.onSaveSuccess = onSaveSuccess
        _firstName = State(initialValue: patient.firstName ?? "")
        _lastName = State(initialValue: patient.lastName ?? "")
        _phone = State(initialValue: patient.phone ?? "")
        _email = State(initialValue: patient.email ?? "")

        if let existingDob = patient.dateOfBirth, !existingDob.isEmpty {
            let df = DateFormatter()
            df.dateFormat = "yyyy-MM-dd"
            if let parsed = df.date(from: existingDob) {
                _selectedBirthDate = State(initialValue: parsed)
            } else {
                let isoDf = ISO8601DateFormatter()
                if let parsedIso = isoDf.date(from: existingDob) {
                    _selectedBirthDate = State(initialValue: parsedIso)
                }
            }
        }
    }

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("Editar Paciente")
                            .font(.title2).bold().foregroundColor(.white)
                        Text("Actualiza la información del expediente clínico.")
                            .font(.caption).foregroundColor(.nerveTextMuted)
                    }
                    Spacer()
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2).foregroundColor(.nerveTextMuted)
                    }
                }

                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        CustomEditField(label: "Nombre", text: $firstName)
                        CustomEditField(label: "Apellido", text: $lastName)
                        CustomEditField(label: "Correo Electrónico (Opcional)", text: $email)
                        CustomEditField(label: "Teléfono", text: $phone)

                        // Fecha de Nacimiento con Selector/Calendario Nativo de iOS
                        VStack(alignment: .leading, spacing: 6) {
                            Text("Fecha de Nacimiento")
                                .font(.caption)
                                .fontWeight(.semibold)
                                .foregroundColor(.nerveTextMuted)

                            HStack {
                                Image(systemName: "calendar")
                                    .foregroundColor(.nervePrimaryTeal)

                                DatePicker(
                                    "Fecha de Nacimiento",
                                    selection: $selectedBirthDate,
                                    in: ...Date(),
                                    displayedComponents: .date
                                )
                                .datePickerStyle(.compact)
                                .colorScheme(.dark)
                                .accentColor(.nervePrimaryTeal)
                                .labelsHidden()

                                Spacer()
                            }
                            .padding(12)
                            .background(Color.white.opacity(0.06))
                            .cornerRadius(12)
                        }

                        HStack(spacing: 12) {
                            Button(action: { dismiss() }) {
                                Text("Cancelar")
                                    .fontWeight(.medium)
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 48)
                                    .background(Color.white.opacity(0.08))
                                    .foregroundColor(.white)
                                    .cornerRadius(12)
                            }

                            Button(action: updatePatient) {
                                HStack {
                                    if isSaving {
                                        ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                    } else {
                                        Text("Guardar Cambios")
                                            .fontWeight(.bold)
                                    }
                                }
                                .frame(maxWidth: .infinity)
                                .frame(height: 48)
                                .background(Color.nervePrimaryTeal)
                                .foregroundColor(.black)
                                .cornerRadius(12)
                            }
                            .disabled(isSaving || firstName.isEmpty)
                        }
                        .padding(.top, 10)
                    }
                    .padding(20)
                    .liquidGlassCard(cornerRadius: 22)
                }
            }
            .padding(20)
        }
    }

    func updatePatient() {
        isSaving = true
        Task {
            let df = DateFormatter()
            df.dateFormat = "yyyy-MM-dd"
            let dobStr = df.string(from: selectedBirthDate)

            let bodyObj: [String: Any] = [
                "first_name": firstName.trimmingCharacters(in: .whitespaces),
                "last_name": lastName.trimmingCharacters(in: .whitespaces),
                "phone": phone.trimmingCharacters(in: .whitespaces),
                "email": email.trimmingCharacters(in: .whitespaces),
                "birth_date": dobStr
            ]

            if let jsonData = try? JSONSerialization.data(withJSONObject: bodyObj) {
                let _: [PatientModel]? = try? await SupabaseManager.shared.request(
                    endpoint: "patients?id=eq.\(patient.id)",
                    method: "PATCH",
                    headers: ["Prefer": "return=representation"],
                    body: jsonData
                )
            }

            await MainActor.run {
                isSaving = false
                onSaveSuccess()
                dismiss()
            }
        }
    }
}



struct DetailRow: View {
    let icon: String
    let label: String
    let value: String

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundColor(.nervePrimaryTeal)
                .frame(width: 24)
            Text("\(label):")
                .foregroundColor(.nerveTextMuted)
                .font(.subheadline)
            Text(value)
                .foregroundColor(.white)
                .font(.subheadline).bold()
            Spacer()
        }
    }
}

