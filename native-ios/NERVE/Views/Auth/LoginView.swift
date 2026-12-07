import SwiftUI

struct LoginView: View {
    @EnvironmentObject var authVM: AuthViewModel
    @State private var showRegisterSheet: Bool = false

    var body: some View {
        ZStack {
            // Dark Background with Ambient Glowing Orbs
            Color.nerveBackground
                .ignoresSafeArea()

            VStack {
                Spacer()

                // Brand Hero Header
                VStack(spacing: 12) {
                    ZStack {
                        Circle()
                            .fill(Color.nervePrimaryTeal.opacity(0.15))
                            .frame(width: 90, height: 90)
                            .blur(radius: 10)

                        Image("NerveLogo")
                            .resizable()
                            .aspectRatio(contentMode: .fit)
                            .frame(width: 70, height: 70)
                    }

                    Text("NERVE")
                        .font(.system(size: 32, weight: .bold, design: .rounded))
                        .foregroundColor(.white)
                        .tracking(3)

                    Text("SISTEMA CLÍNICO NATIVO")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(.nervePrimaryTeal)
                        .tracking(2.5)
                }

                Spacer()

                // Liquid Glass Login Form Container
                VStack(spacing: 20) {
                    Text("Iniciar Sesión")
                        .font(.title2)
                        .fontWeight(.bold)
                        .foregroundColor(.white)

                    Text("Accede a tu consultorio médico")
                        .font(.caption)
                        .foregroundColor(.nerveTextMuted)

                    #if DEBUG
                    Button("Comprobar conexión con NERVE Dev") {
                        Task { await authVM.checkBackend() }
                    }
                    .font(.caption)
                    .foregroundColor(.nervePrimaryTeal)
                    if let status = authVM.backendStatus {
                        Text(status)
                            .font(.caption2)
                            .foregroundColor(.nerveTextMuted)
                            .multilineTextAlignment(.center)
                    }
                    #endif

                    if let success = authVM.successMessage {
                        Text(success)
                            .font(.caption)
                            .foregroundColor(.nervePrimaryTeal)
                            .multilineTextAlignment(.center)
                    }

                    if let error = authVM.errorMessage {
                        Text(error)
                            .font(.caption)
                            .foregroundColor(.nerveStatusRed)
                            .multilineTextAlignment(.center)
                            .padding(10)
                            .background(Color.nerveStatusRed.opacity(0.1))
                            .cornerRadius(12)
                    }

                    // Email Field
                    HStack {
                        Image(systemName: "envelope.fill")
                            .foregroundColor(.nerveTextMuted)
                        TextField("Correo Electrónico", text: $authVM.emailInput)
                            .textInputAutocapitalization(.never)
                            .keyboardType(.emailAddress)
                            .foregroundColor(.white)
                    }
                    .padding()
                    .background(Color.black.opacity(0.4))
                    .cornerRadius(16)

                    // Password Field
                    HStack {
                        Image(systemName: "lock.fill")
                            .foregroundColor(.nerveTextMuted)
                        SecureField("Contraseña", text: $authVM.passwordInput)
                            .foregroundColor(.white)
                    }
                    .padding()
                    .background(Color.black.opacity(0.4))
                    .cornerRadius(16)

                    // Main Submit Button
                    Button(action: {
                        Task {
                            await authVM.login()
                        }
                    }) {
                        HStack {
                            if authVM.isLoading {
                                ProgressView()
                                    .progressViewStyle(CircularProgressViewStyle(tint: .black))
                            } else {
                                Text("Entrar a la App")
                                    .fontWeight(.bold)
                            }
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 52)
                        .background(Color.nervePrimaryTeal)
                        .foregroundColor(.black)
                        .cornerRadius(16)
                    }
                    .disabled(authVM.isLoading)

                    // Face ID Button
                    Button(action: {
                        authVM.authenticateWithFaceID()
                    }) {
                        HStack(spacing: 10) {
                            Image(systemName: "faceid")
                                .font(.system(size: 22))
                                .foregroundColor(.nervePrimaryTeal)
                            Text("Acceso Rápido con Face ID")
                                .font(.subheadline)
                                .fontWeight(.semibold)
                                .foregroundColor(.white)
                        }
                        .frame(maxWidth: .infinity)
                        .frame(height: 50)
                        .background(Color.white.opacity(0.08))
                        .cornerRadius(16)
                    }

                    // Register Wizard Switcher
                    Button(action: {
                        showRegisterSheet = true
                    }) {
                        HStack {
                            Text("¿No tienes cuenta?")
                                .foregroundColor(.nerveTextMuted)
                            Text("Regístrate aquí")
                                .fontWeight(.bold)
                                .foregroundColor(.nervePrimaryTeal)
                        }
                        .font(.footnote)
                    }
                }
                .padding(26)
                .liquidGlassCard(cornerRadius: 28)
                .padding(.horizontal, 20)

                Spacer()
            }
        }
        .sheet(isPresented: $showRegisterSheet) {
            RegisterWizardView()
                .environmentObject(authVM)
        }
    }
}
