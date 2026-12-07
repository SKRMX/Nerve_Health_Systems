import SwiftUI
import AuthenticationServices

// NERVE sign-in: Apple and Google are the only account entry points.
// This view contains no separate registration, password, or biometric shortcuts.
struct LoginView: View {
    @EnvironmentObject private var authVM: AuthViewModel
    @State private var pendingAppleNonce = ""
    @State private var tipIndex = 0

    private let cyan = Color(red: 0.30, green: 0.94, blue: 0.97)
    private let tips = [
        "Tu agenda y los expedientes médicos se administran desde un solo lugar.",
        "Tus pacientes pueden reservar desde tu página pública, sin crear una cuenta.",
        "Completa la especialidad, cédula y datos de tu consultorio desde Perfil."
    ]

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                LoginNeuralBackground()

                ScrollView(showsIndicators: false) {
                    VStack(spacing: 0) {
                        Color.clear.frame(height: geometry.size.height < 700 ? 26 : 54)

                        brand
                            .padding(.bottom, geometry.size.height < 700 ? 20 : 30)

                        loginCard
                            .padding(.horizontal, 31)
                            .frame(maxWidth: 490)

                        Spacer(minLength: 28)

                        HStack(spacing: 26) {
                            Link("Privacidad", destination: URL(string: "https://nervehealthsystems.com/legal/privacidad")!)
                            Link("Términos de uso", destination: URL(string: "https://nervehealthsystems.com/legal/terminos")!)
                        }
                        .font(.system(size: 12, weight: .medium))
                        .foregroundStyle(.white.opacity(0.52))
                        .padding(.bottom, 14)
                    }
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: geometry.size.height)
                }
                .scrollBounceBehavior(.basedOnSize)
            }
        }
        .preferredColorScheme(.dark)
    }

    private var brand: some View {
        VStack(spacing: 9) {
            ZStack {
                // The true NERVE mark comes from the SVG inside Logo_Nerve_IOS.icon,
                // not from the former asset with an opaque white square.
                Image("NerveLoginMark")
                    .resizable()
                    .renderingMode(.template)
                    .scaledToFit()
                    .foregroundStyle(Color(red: 0.07, green: 0.35, blue: 0.56))
                    .frame(width: 154, height: 109)
                    .offset(x: 3.6, y: 5.5)
                    .blur(radius: 1.4)

                Image("NerveLoginMark")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 154, height: 109)
                    .shadow(color: .cyan.opacity(0.55), radius: 13, x: 0, y: 0)
                    .shadow(color: .blue.opacity(0.45), radius: 17, x: 5, y: 6)
            }
            .frame(height: 108)
            .accessibilityHidden(true)

            Text("NERVE")
                .font(.system(size: 37, weight: .bold, design: .rounded))
                .tracking(4.2)
                .foregroundStyle(.white)
                .shadow(color: .black.opacity(0.25), radius: 7, y: 3)

            Text("SISTEMA CLÍNICO NATIVO")
                .font(.system(size: 11, weight: .bold, design: .rounded))
                .tracking(3.1)
                .foregroundStyle(Color(red: 0.50, green: 0.84, blue: 0.76))
                .padding(.top, 1)
        }
        .accessibilityElement(children: .combine)
    }

    private var loginCard: some View {
        VStack(spacing: 0) {
            Text("Iniciar Sesión")
                .font(.system(size: 28, weight: .bold, design: .rounded))
                .foregroundStyle(.white)

            Text("Accede a tu consultorio médico")
                .font(.system(size: 14))
                .foregroundStyle(.white.opacity(0.74))
                .padding(.top, 12)
                .padding(.bottom, 22)

            googleButton
                .padding(.bottom, 13)

            SignInWithAppleButton(
                .signIn,
                onRequest: { request in
                    pendingAppleNonce = NerveNonce.create()
                    request.nonce = NerveNonce.hash(pendingAppleNonce)
                    request.requestedScopes = [.email, .fullName]
                },
                onCompletion: { result in
                    let nonce = NerveNonce.hash(pendingAppleNonce)
                    pendingAppleNonce = ""
                    Task { await authVM.signInWithApple(result: result, nonce: nonce) }
                }
            )
            .signInWithAppleButtonStyle(.white)
            .frame(height: 59)
            .clipShape(Capsule())
            .disabled(authVM.isLoading)
            .accessibilityLabel("Iniciar con Apple")

            if authVM.isLoading {
                ProgressView("Verificando tu cuenta…")
                    .tint(cyan)
                    .foregroundStyle(.white.opacity(0.8))
                    .font(.footnote)
                    .padding(.top, 16)
            }

            if let message = authVM.errorMessage {
                Text(message)
                    .font(.system(size: 12))
                    .foregroundStyle(Color(red: 1.0, green: 0.77, blue: 0.76))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(12)
                    .frame(maxWidth: .infinity)
                    .background(Color.red.opacity(0.13), in: RoundedRectangle(cornerRadius: 12))
                    .padding(.top, 14)
                    .accessibilityAddTraits(.updatesFrequently)
            }

            factSection
                .padding(.top, 27)
        }
        .padding(.horizontal, 22)
        .padding(.top, 26)
        .padding(.bottom, 25)
        .background(glassSurface)
        .shadow(color: .cyan.opacity(0.14), radius: 28, x: -8, y: -3)
        .shadow(color: .black.opacity(0.29), radius: 25, x: 0, y: 12)
    }

    private var googleButton: some View {
        Button {
            Task { await authVM.signInWithGoogle() }
        } label: {
            HStack(spacing: 17) {
                Circle()
                    .fill(.white)
                    .frame(width: 49, height: 49)
                    .overlay {
                        Image("GoogleG")
                            .resizable()
                            .scaledToFit()
                            .frame(width: 30, height: 30)
                    }
                    .padding(.leading, 6)

                Text("Iniciar con Google")
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundStyle(Color(red: 0.06, green: 0.09, blue: 0.17))
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .frame(height: 60)
            .frame(maxWidth: .infinity)
            .background(
                LinearGradient(
                    colors: [
                        Color(red: 0.47, green: 0.73, blue: 1.0),
                        Color(red: 0.26, green: 0.50, blue: 0.97)
                    ],
                    startPoint: .leading,
                    endPoint: .trailing
                ),
                in: Capsule()
            )
            .overlay(Capsule().strokeBorder(.white.opacity(0.23), lineWidth: 1))
            .shadow(color: Color.blue.opacity(0.23), radius: 13, y: 3)
        }
        .buttonStyle(.plain)
        .disabled(authVM.isLoading)
        .accessibilityLabel("Iniciar con Google")
    }

    private var factSection: some View {
        VStack(spacing: 15) {
            HStack(spacing: 12) {
                Rectangle()
                    .fill(.white.opacity(0.23))
                    .frame(height: 1)
                Text("¿Sabías que?")
                    .font(.system(size: 14, weight: .medium))
                    .foregroundStyle(.white.opacity(0.66))
                    .fixedSize(horizontal: true, vertical: false)
                Rectangle()
                    .fill(.white.opacity(0.23))
                    .frame(height: 1)
            }

            Button {
                withAnimation(.easeInOut(duration: 0.25)) {
                    tipIndex = (tipIndex + 1) % tips.count
                }
            } label: {
                HStack(alignment: .center, spacing: 12) {
                    Image(systemName: "lightbulb.fill")
                        .symbolRenderingMode(.palette)
                        .foregroundStyle(Color.yellow, Color.orange)
                        .font(.system(size: 29, weight: .medium))
                        .shadow(color: Color.yellow.opacity(0.55), radius: 10)
                        .frame(width: 34)

                    Text(tips[tipIndex])
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(.white)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .id(tipIndex)
                        .transition(.opacity)

                    Image(systemName: "chevron.right")
                        .font(.system(size: 15, weight: .bold))
                        .foregroundStyle(cyan.opacity(0.85))
                }
                .frame(maxWidth: .infinity, minHeight: 48)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Dato sobre NERVE. Toca para ver otro.")
        }
    }

    private var glassSurface: some View {
        RoundedRectangle(cornerRadius: 30, style: .continuous)
            .fill(.ultraThinMaterial)
            .overlay {
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .fill(Color(red: 0.10, green: 0.13, blue: 0.22).opacity(0.48))
            }
            .overlay {
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .fill(
                        RadialGradient(
                            colors: [
                                Color(red: 0.27, green: 0.90, blue: 0.99).opacity(0.36),
                                Color(red: 0.25, green: 0.64, blue: 0.81).opacity(0.10),
                                .clear
                            ],
                            center: .topLeading,
                            startRadius: 0,
                            endRadius: 260
                        )
                    )
            }
            .overlay {
                RoundedRectangle(cornerRadius: 30, style: .continuous)
                    .strokeBorder(
                        LinearGradient(
                            colors: [
                                cyan.opacity(0.78),
                                Color.white.opacity(0.22),
                                Color.white.opacity(0.10),
                                cyan.opacity(0.11)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1.1
                    )
            }
    }
}

// Deliberately static, lightweight curved neurites: no location, animation,
// CPU polling, or network calls. Scales with any iPhone orientation.
private struct LoginNeuralBackground: View {
    private let nodes: [NeuronNode] = [
        .init(id: 0, x: 0.76, y: 0.26, size: 1.0),
        .init(id: 1, x: 0.90, y: 0.33, size: 0.65),
        .init(id: 2, x: 0.99, y: 0.45, size: 1.15),
        .init(id: 3, x: 0.70, y: 0.42, size: 0.62),
        .init(id: 4, x: 0.59, y: 0.35, size: 0.65),
        .init(id: 5, x: 0.78, y: 0.58, size: 0.74),
        .init(id: 6, x: 0.05, y: 0.66, size: 1.0),
        .init(id: 7, x: 0.17, y: 0.79, size: 0.64),
        .init(id: 8, x: 0.03, y: 0.83, size: 0.95),
        .init(id: 9, x: 0.28, y: 0.82, size: 0.52),
        .init(id: 10, x: 0.51, y: 0.31, size: 0.77)
    ]

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                LinearGradient(
                    colors: [
                        Color(red: 0.035, green: 0.045, blue: 0.095),
                        Color(red: 0.028, green: 0.056, blue: 0.13),
                        Color(red: 0.019, green: 0.031, blue: 0.082)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                )

                Circle()
                    .fill(Color(red: 0.08, green: 0.47, blue: 0.75).opacity(0.21))
                    .frame(width: 300, height: 300)
                    .blur(radius: 100)
                    .position(x: geometry.size.width * 0.93, y: geometry.size.height * 0.39)

                Circle()
                    .fill(Color(red: 0.05, green: 0.68, blue: 0.85).opacity(0.16))
                    .frame(width: 280, height: 360)
                    .blur(radius: 85)
                    .position(x: geometry.size.width * 0.02, y: geometry.size.height * 0.77)

                NeuronFilaments()
                    .stroke(
                        Color(red: 0.18, green: 0.82, blue: 1.0).opacity(0.38),
                        style: StrokeStyle(lineWidth: 5, lineCap: .round)
                    )
                    .blur(radius: 13)

                NeuronFilaments()
                    .stroke(
                        LinearGradient(
                            colors: [
                                Color(red: 0.37, green: 0.82, blue: 1.0).opacity(0.28),
                                Color(red: 0.44, green: 0.91, blue: 1.0).opacity(0.52),
                                Color(red: 0.38, green: 0.76, blue: 1.0).opacity(0.26)
                            ],
                            startPoint: .topTrailing,
                            endPoint: .bottomLeading
                        ),
                        style: StrokeStyle(lineWidth: 1.25, lineCap: .round, lineJoin: .round)
                    )
                    .shadow(color: .cyan.opacity(0.18), radius: 7)

                ForEach(nodes) { node in
                    NeuronSpark(size: node.size)
                        .position(
                            x: geometry.size.width * node.x,
                            y: geometry.size.height * node.y
                        )
                }
            }
            .frame(width: geometry.size.width, height: geometry.size.height)
            .drawingGroup()
        }
        .ignoresSafeArea()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

private struct NeuronNode: Identifiable {
    let id: Int
    let x: CGFloat
    let y: CGFloat
    let size: CGFloat
}

private struct NeuronSpark: View {
    let size: CGFloat

    var body: some View {
        ZStack {
            Circle()
                .fill(Color.cyan.opacity(0.36))
                .frame(width: 34 * size, height: 34 * size)
                .blur(radius: 12 * size)
            Circle()
                .fill(Color(red: 0.65, green: 0.96, blue: 1.0).opacity(0.72))
                .frame(width: 6 * size, height: 6 * size)
                .shadow(color: .cyan, radius: 9 * size)
            Capsule()
                .fill(Color.cyan.opacity(0.47))
                .frame(width: 1.4, height: 24 * size)
            Capsule()
                .fill(Color.cyan.opacity(0.47))
                .frame(width: 24 * size, height: 1.4)
            Circle()
                .fill(Color.white.opacity(0.92))
                .frame(width: 2.6 * size, height: 2.6 * size)
        }
        .frame(width: 46 * size, height: 46 * size)
    }
}

private struct NeuronFilaments: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        let w = rect.width
        let h = rect.height

        func curve(
            _ fromX: CGFloat, _ fromY: CGFloat,
            _ c1x: CGFloat, _ c1y: CGFloat,
            _ c2x: CGFloat, _ c2y: CGFloat,
            _ toX: CGFloat, _ toY: CGFloat
        ) {
            path.move(to: CGPoint(x: w * fromX, y: h * fromY))
            path.addCurve(
                to: CGPoint(x: w * toX, y: h * toY),
                control1: CGPoint(x: w * c1x, y: h * c1y),
                control2: CGPoint(x: w * c2x, y: h * c2y)
            )
        }

        // Right-side neural tree.
        curve(1.07, 0.23, 0.97, 0.26, 0.82, 0.27, 0.76, 0.26)
        curve(0.76, 0.26, 0.70, 0.27, 0.70, 0.36, 0.70, 0.42)
        curve(0.76, 0.26, 0.80, 0.30, 0.85, 0.31, 0.90, 0.33)
        curve(0.90, 0.33, 0.96, 0.38, 0.97, 0.41, 0.99, 0.45)
        curve(0.99, 0.45, 0.88, 0.47, 0.82, 0.50, 0.78, 0.58)
        curve(0.78, 0.58, 0.78, 0.64, 0.91, 0.71, 1.05, 0.75)
        curve(0.78, 0.58, 0.67, 0.57, 0.64, 0.61, 0.61, 0.64)
        curve(0.70, 0.42, 0.61, 0.38, 0.57, 0.37, 0.59, 0.35)
        curve(0.59, 0.35, 0.57, 0.33, 0.55, 0.29, 0.51, 0.31)
        curve(0.59, 0.35, 0.61, 0.30, 0.68, 0.24, 0.67, 0.20)
        curve(0.90, 0.33, 0.92, 0.26, 1.05, 0.26, 1.12, 0.28)
        curve(0.99, 0.45, 0.98, 0.52, 1.04, 0.57, 1.10, 0.59)
        curve(0.70, 0.42, 0.67, 0.49, 0.70, 0.54, 0.78, 0.58)
        curve(0.90, 0.33, 0.85, 0.36, 0.88, 0.42, 0.99, 0.45)

        // A second network peeks from behind the glass card.
        curve(0.92, 0.55, 0.92, 0.62, 1.01, 0.64, 1.10, 0.68)
        curve(0.92, 0.55, 0.86, 0.52, 0.79, 0.53, 0.78, 0.58)
        curve(0.67, 0.73, 0.77, 0.72, 0.83, 0.69, 0.88, 0.65)

        // Bottom-left dendrites.
        curve(-0.12, 0.59, -0.02, 0.63, 0.03, 0.66, 0.05, 0.66)
        curve(0.05, 0.66, 0.15, 0.67, 0.18, 0.72, 0.17, 0.79)
        curve(0.17, 0.79, 0.15, 0.82, 0.09, 0.83, 0.03, 0.83)
        curve(0.03, 0.83, -0.01, 0.84, -0.05, 0.90, -0.10, 0.95)
        curve(0.17, 0.79, 0.23, 0.77, 0.26, 0.79, 0.28, 0.82)
        curve(0.28, 0.82, 0.25, 0.89, 0.22, 0.94, 0.20, 1.06)
        curve(0.05, 0.66, 0.06, 0.59, -0.01, 0.55, -0.13, 0.54)
        curve(0.03, 0.83, 0.03, 0.75, -0.04, 0.72, -0.13, 0.72)
        curve(0.28, 0.82, 0.33, 0.78, 0.35, 0.71, 0.37, 0.68)
        curve(0.17, 0.79, 0.09, 0.75, 0.12, 0.70, 0.05, 0.66)
        return path
    }
}
