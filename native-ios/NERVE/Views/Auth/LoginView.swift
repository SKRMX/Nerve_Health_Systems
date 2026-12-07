import SwiftUI
import AuthenticationServices

struct LoginView: View {
    @EnvironmentObject private var authVM: AuthViewModel
    @State private var pendingAppleNonce = ""

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                Color.nerveBackground.ignoresSafeArea()

                Circle()
                    .fill(Color.nervePrimaryTeal.opacity(0.18))
                    .frame(width: 300, height: 300)
                    .blur(radius: 95)
                    .offset(x: geometry.size.width * 0.43, y: -geometry.size.height * 0.29)
                    .accessibilityHidden(true)

                Circle()
                    .fill(Color.blue.opacity(0.12))
                    .frame(width: 250, height: 250)
                    .blur(radius: 100)
                    .offset(x: -geometry.size.width * 0.5, y: geometry.size.height * 0.27)
                    .accessibilityHidden(true)

                ScrollView(showsIndicators: false) {
                    VStack(spacing: 0) {
                        Spacer(minLength: 80)

                        VStack(spacing: 15) {
                            ZStack {
                                Circle()
                                    .fill(Color.nervePrimaryTeal.opacity(0.14))
                                    .frame(width: 105, height: 105)
                                    .blur(radius: 16)
                                Image("NerveLogo")
                                    .resizable()
                                    .scaledToFit()
                                    .frame(width: 78, height: 78)
                            }

                            Text("NERVE")
                                .font(.system(size: 39, weight: .bold, design: .rounded))
                                .tracking(4)
                                .foregroundStyle(.white)

                            Text("Tu consultorio, bajo control.")
                                .font(.subheadline)
                                .foregroundStyle(.white.opacity(0.65))
                        }
                        .padding(.bottom, 52)

                        VStack(spacing: 16) {
                            VStack(spacing: 7) {
                                Text("Bienvenido a NERVE")
                                    .font(.title2.weight(.bold))
                                    .foregroundStyle(.white)
                                Text("Inicia sesión o crea tu cuenta en segundos.")
                                    .font(.subheadline)
                                    .foregroundStyle(.white.opacity(0.65))
                                    .multilineTextAlignment(.center)
                            }
                            .padding(.bottom, 8)

                            SignInWithAppleButton(
                                .continue,
                                onRequest: { request in
                                    pendingAppleNonce = NerveNonce.create()
                                    request.nonce = NerveNonce.hash(pendingAppleNonce)
                                    request.requestedScopes = [.email, .fullName]
                                },
                                onCompletion: { result in
                                    let nonce = NerveNonce.hash(pendingAppleNonce)
                                    pendingAppleNonce = ""
                                    Task {
                                        await authVM.signInWithApple(result: result, nonce: nonce)
                                    }
                                }
                            )
                            .signInWithAppleButtonStyle(.white)
                            .frame(height: 54)
                            .clipShape(RoundedRectangle(cornerRadius: 15, style: .continuous))
                            .disabled(authVM.isLoading)
                            .accessibilityLabel("Continuar con Apple")

                            Button {
                                Task { await authVM.signInWithGoogle() }
                            } label: {
                                HStack(spacing: 12) {
                                    Text("G")
                                        .font(.system(size: 21, weight: .bold))
                                        .foregroundStyle(Color(red: 0.21, green: 0.42, blue: 0.87))
                                    Text("Continuar con Google")
                                        .font(.system(size: 16, weight: .semibold))
                                        .foregroundStyle(.white)
                                }
                                .frame(maxWidth: .infinity)
                                .frame(height: 54)
                                .background(Color.white.opacity(0.09),
                                            in: RoundedRectangle(cornerRadius: 15, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 15, style: .continuous)
                                        .strokeBorder(.white.opacity(0.16), lineWidth: 1)
                                )
                            }
                            .disabled(authVM.isLoading)
                            .accessibilityLabel("Continuar con Google")

                            if authVM.isLoading {
                                ProgressView("Verificando tu cuenta…")
                                    .tint(.nervePrimaryTeal)
                                    .foregroundStyle(.white)
                                    .padding(.top, 3)
                            }

                            if let message = authVM.errorMessage {
                                Text(message)
                                    .font(.footnote)
                                    .foregroundStyle(Color.nerveStatusRed)
                                    .multilineTextAlignment(.center)
                                    .padding(12)
                                    .frame(maxWidth: .infinity)
                                    .background(Color.nerveStatusRed.opacity(0.12),
                                                in: RoundedRectangle(cornerRadius: 12))
                                    .accessibilityAddTraits(.updatesFrequently)
                            }

                            Label("Completarás tus datos profesionales después, desde tu perfil.",
                                  systemImage: "checkmark.shield")
                                .font(.footnote)
                                .foregroundStyle(.white.opacity(0.65))
                                .multilineTextAlignment(.center)
                                .padding(.top, 8)
                        }
                        .padding(24)
                        .liquidGlassCard(cornerRadius: 28)
                        .padding(.horizontal, 20)

                        Spacer(minLength: 60)

                        HStack(spacing: 20) {
                            Link("Privacidad", destination: URL(string: "https://nervehealthsystems.com/legal/privacidad")!)
                            Link("Términos de uso", destination: URL(string: "https://nervehealthsystems.com/legal/terminos")!)
                        }
                        .font(.caption)
                        .foregroundStyle(.white.opacity(0.6))
                        .padding(.bottom, 30)
                    }
                    .frame(maxWidth: 510)
                    .frame(minHeight: geometry.size.height)
                    .frame(maxWidth: .infinity)
                }
            }
        }
    }
}
