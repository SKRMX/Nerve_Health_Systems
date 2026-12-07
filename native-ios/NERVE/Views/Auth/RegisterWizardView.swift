import SwiftUI

struct RegisterWizardView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @Environment(\.dismiss) var dismiss

    var body: some View {
        ZStack {
            Color.nerveBackground.ignoresSafeArea()

            VStack(spacing: 20) {
                // Header Bar
                HStack {
                    Text("Registro de Consultorio")
                        .font(.headline)
                        .foregroundColor(.white)
                    Spacer()
                    Button(action: { dismiss() }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.title2)
                            .foregroundColor(.nerveTextMuted)
                    }
                }
                .padding(.top)

                // Progress Indicator (4 steps)
                HStack(spacing: 8) {
                    ForEach(1...4, id: \.self) { step in
                        Rectangle()
                            .fill(step <= authVM.registerStep ? Color.nervePrimaryTeal : Color.white.opacity(0.15))
                            .frame(height: 4)
                            .cornerRadius(2)
                    }
                }

                ScrollView {
                    VStack(spacing: 20) {
                        if authVM.registerStep == 1 {
                            // Step 1: Personal Credentials
                            VStack(alignment: .leading, spacing: 16) {
                                Text("Paso 1: Datos Personales")
                                    .font(.title3).bold().foregroundColor(.white)

                                TextField("Nombre Completo con Título (ej. Dr. Juan Pérez)", text: $authVM.regFullName)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                TextField("Correo Electrónico", text: $authVM.regEmail)
                                    .keyboardType(.emailAddress)
                                    .autocapitalization(.none)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                SecureField("Contraseña", text: $authVM.regPassword)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                Button(action: { authVM.registerStep = 2 }) {
                                    Text("Siguiente: Datos Médicos ➔")
                                        .fontWeight(.bold)
                                        .frame(maxWidth: .infinity)
                                        .frame(height: 50)
                                        .background(Color.nervePrimaryTeal)
                                        .foregroundColor(.black)
                                        .cornerRadius(14)
                                }
                            }
                        } else if authVM.registerStep == 2 {
                            // Step 2: Medical Specialty
                            VStack(alignment: .leading, spacing: 16) {
                                Text("Paso 2: Especialidad & Cédula")
                                    .font(.title3).bold().foregroundColor(.white)

                                TextField("Especialidad Médica (ej. Cardiología / Pediatría)", text: $authVM.regSpecialty)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                TextField("Cédula Profesional / Licencia", text: $authVM.regCedula)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                HStack {
                                    Button("⬅️ Atrás") { authVM.registerStep = 1 }
                                        .foregroundColor(.nerveTextMuted)
                                    Spacer()
                                    Button("Siguiente ➔") { authVM.registerStep = 3 }
                                        .fontWeight(.bold)
                                        .foregroundColor(.nervePrimaryTeal)
                                }
                            }
                        } else if authVM.registerStep == 3 {
                            // Step 3: Clinic Setup & WhatsApp Notifications
                            VStack(alignment: .leading, spacing: 16) {
                                Text("Paso 3: Datos de tu Consultorio")
                                    .font(.title3).bold().foregroundColor(.white)

                                TextField("Nombre del Consultorio / Clínica", text: $authVM.regClinicName)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                TextField("Teléfono de WhatsApp (Notificaciones de Citas)", text: $authVM.regWhatsAppPhone)
                                    .keyboardType(.phonePad)
                                    .padding()
                                    .background(Color.black.opacity(0.4))
                                    .cornerRadius(14)
                                    .foregroundColor(.white)

                                HStack {
                                    Button("⬅️ Atrás") { authVM.registerStep = 2 }
                                        .foregroundColor(.nerveTextMuted)
                                    Spacer()
                                    Button("Siguiente: Plan de Suscripción ➔") { authVM.registerStep = 4 }
                                        .fontWeight(.bold)
                                        .foregroundColor(.nervePrimaryTeal)
                                }
                            }
                        } else {
                            // Step 4: Plan & 14-Day Free Trial Overview
                            VStack(alignment: .leading, spacing: 16) {
                                HStack {
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text("Paso 4: Tu Plan de Suscripción")
                                            .font(.title3).bold().foregroundColor(.white)
                                        Text("🎁 14 Días de Prueba Gratis Incluidos")
                                            .font(.subheadline).bold().foregroundColor(.nervePrimaryTeal)
                                    }
                                    Spacer()
                                    Image(systemName: "gift.fill")
                                        .font(.system(size: 36))
                                        .foregroundColor(.nervePrimaryTeal)
                                }

                                Divider().background(Color.nerveBorderSlate)

                                VStack(alignment: .leading, spacing: 10) {
                                    TrialFeatureRow(icon: "checkmark.circle.fill", text: "Acceso completo e ilimitado por 14 días gratis")
                                    TrialFeatureRow(icon: "checkmark.circle.fill", text: "Pacientes, expedientes y recetas sin tope")
                                    TrialFeatureRow(icon: "checkmark.circle.fill", text: "Sin cobro inmediato ni penalización")
                                    TrialFeatureRow(icon: "apple.logo", text: "Plan Individual después de la prueba: $149 MXN / mes (Apple Pay)")
                                }
                                .padding(12)
                                .background(Color.black.opacity(0.3))
                                .cornerRadius(16)

                                Button(action: {
                                    Task {
                                        await authVM.registerDoctorComplete()
                                        dismiss()
                                    }
                                }) {
                                    HStack {
                                        if authVM.isLoading {
                                            ProgressView().progressViewStyle(CircularProgressViewStyle(tint: .black))
                                        } else {
                                            Image(systemName: "sparkles")
                                            Text("Comenzar Prueba Gratis de 14 Días")
                                                .fontWeight(.bold)
                                        }
                                    }
                                    .frame(maxWidth: .infinity)
                                    .frame(height: 52)
                                    .background(Color.nervePrimaryTeal)
                                    .foregroundColor(.black)
                                    .cornerRadius(14)
                                }
                                .padding(.top, 8)
                            }
                        }
                    }
                    .padding(20)
                    .liquidGlassCard(cornerRadius: 24)
                }
            }
            .padding()
        }
    }
}

struct TrialFeatureRow: View {
    let icon: String
    let text: String

    var body: some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .foregroundColor(.nervePrimaryTeal)
            Text(text)
                .font(.caption)
                .foregroundColor(.white)
            Spacer()
        }
    }
}
