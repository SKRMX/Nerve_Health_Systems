import SwiftUI
import AuthenticationServices
import Combine

// NERVE — elegant, native social sign in. Professional information is
// completed later in Perfil; no passwords, Face ID shortcut, or separate sign-up.
struct LoginView: View {
    @EnvironmentObject private var authVM: AuthViewModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var pendingAppleNonce = ""
    @State private var selectedMessage = 0

    private let messageTimer = Timer.publish(every: 5.0, on: .main, in: .common).autoconnect()

    private let messages: [NerveLoginMessage] = [
        .init(
            title: "Tu consultorio, en orden.",
            detail: "Organiza agenda, pacientes y expedientes clínicos desde NERVE."
        ),
        .init(
            title: "Tus pacientes reservan fácilmente.",
            detail: "Comparte tu página pública y recibe solicitudes sin que tengan que crear una cuenta."
        ),
        .init(
            title: "Más tiempo para tus pacientes.",
            detail: "Consulta las próximas citas y administra tu día desde el iPhone o la web."
        ),
        .init(
            title: "Comienza con lo esencial.",
            detail: "Accede con Apple o Google. Completa los datos de tu consultorio después, desde Perfil."
        )
    ]

    var body: some View {
        GeometryReader { geometry in
            ZStack {
                LoginNeuralBackground()

                VStack(spacing: 0) {
                    brand
                        .padding(.top, geometry.size.height < 700 ? 18 : 43)

                    Spacer(minLength: 24)

                    editorialCarousel
                        .frame(maxWidth: 460)

                    Spacer(minLength: 40)
                }
                .frame(maxWidth: .infinity)
                .padding(.horizontal, 28)
            }
            .safeAreaInset(edge: .bottom, spacing: 0) {
                accessDock
            }
        }
        .preferredColorScheme(.dark)
        .onReceive(messageTimer) { _ in
            guard !authVM.isLoading else { return }
            if reduceMotion {
                selectedMessage = (selectedMessage + 1) % messages.count
            } else {
                withAnimation(.easeInOut(duration: 0.42)) {
                    selectedMessage = (selectedMessage + 1) % messages.count
                }
            }
        }
    }

    private var brand: some View {
        VStack(spacing: 8) {
            Image("NerveLoginMark")
                .resizable()
                .scaledToFit()
                .frame(width: 128, height: 104)
                .shadow(color: .cyan.opacity(0.23), radius: 12)
                .accessibilityHidden(true)

            Text("NERVE")
                .font(.system(size: 35, weight: .semibold, design: .rounded))
                .tracking(5)
                .foregroundStyle(.white)

            Text("SISTEMA CLÍNICO NATIVO")
                .font(.system(size: 10, weight: .semibold))
                .tracking(2.9)
                .foregroundStyle(Color(red: 0.52, green: 0.80, blue: 0.78))
                .padding(.top, 2)
        }
        .accessibilityElement(children: .combine)
    }

    private var editorialCarousel: some View {
        VStack(spacing: 22) {
            TabView(selection: $selectedMessage) {
                ForEach(messages.indices, id: \.self) { index in
                    VStack(spacing: 12) {
                        Text(messages[index].title)
                            .font(.system(size: 26, weight: .semibold, design: .rounded))
                            .tracking(-0.5)
                            .foregroundStyle(.white)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)

                        Text(messages[index].detail)
                            .font(.system(size: 15))
                            .foregroundStyle(.white.opacity(0.70))
                            .multilineTextAlignment(.center)
                            .lineSpacing(3)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.horizontal, 4)
                    .tag(index)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .frame(height: 158)
            .accessibilityLabel("Funciones de NERVE")

            HStack(spacing: 8) {
                ForEach(messages.indices, id: \.self) { index in
                    Capsule(style: .continuous)
                        .fill(index == selectedMessage
                              ? Color(red: 0.51, green: 0.84, blue: 0.85)
                              : Color.white.opacity(0.26))
                        .frame(width: index == selectedMessage ? 21 : 6, height: 4)
                }
            }
            .accessibilityHidden(true)
        }
        .padding(.bottom, 6)
    }

    private var accessDock: some View {
        VStack(spacing: 11) {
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
                    Task { await authVM.signInWithApple(result: result, nonce: nonce) }
                }
            )
            .signInWithAppleButtonStyle(.white)
            .frame(height: 54)
            .clipShape(RoundedRectangle(cornerRadius: 13, style: .continuous))
            .disabled(authVM.isLoading)
            .accessibilityLabel("Continuar con Apple")

            googleButton

            if !NerveGoogleSignIn.isConfigured {
                Text("Google estará disponible cuando se configure la conexión de NERVE.")
                    .font(.caption2)
                    .foregroundStyle(.white.opacity(0.57))
                    .multilineTextAlignment(.center)
            }

            if authVM.isLoading {
                ProgressView("Verificando tu cuenta…")
                    .font(.footnote)
                    .tint(Color(red: 0.52, green: 0.86, blue: 0.86))
                    .foregroundStyle(.white.opacity(0.78))
                    .padding(.top, 4)
            }

            if let error = authVM.errorMessage {
                Text(error)
                    .font(.footnote)
                    .foregroundStyle(Color(red: 1, green: 0.75, blue: 0.75))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.vertical, 3)
                    .accessibilityAddTraits(.updatesFrequently)
            }

            HStack(spacing: 30) {
                Link("Privacidad", destination: URL(string: "https://app.nervehealthsystems.com/legal/privacidad")!)
                Link("Términos de uso", destination: URL(string: "https://app.nervehealthsystems.com/legal/terminos")!)
            }
            .font(.system(size: 12, weight: .medium))
            .foregroundStyle(.white.opacity(0.58))
            .padding(.top, 11)
            .padding(.bottom, 4)
        }
        .frame(maxWidth: 450)
        .padding(.horizontal, 26)
        .padding(.top, 22)
        .padding(.bottom, 11)
        .frame(maxWidth: .infinity)
        // A feathered vignette extends ABOVE the buttons instead of creating
        // a rectangular dock with a visible horizontal edge.
        .background(alignment: .bottom) {
            LinearGradient(
                stops: [
                    .init(color: .clear, location: 0.00),
                    .init(color: Color(red: 0.015, green: 0.025, blue: 0.055).opacity(0.16), location: 0.23),
                    .init(color: Color(red: 0.017, green: 0.028, blue: 0.060).opacity(0.53), location: 0.52),
                    .init(color: Color(red: 0.018, green: 0.027, blue: 0.057).opacity(0.91), location: 0.83),
                    .init(color: Color(red: 0.018, green: 0.026, blue: 0.054), location: 1.00)
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .frame(height: 425)
            .offset(y: 35)
            .ignoresSafeArea(edges: .bottom)
            .allowsHitTesting(false)
        }
    }

    private var googleButton: some View {
        Button {
            Task { await authVM.signInWithGoogle() }
        } label: {
            HStack(spacing: 12) {
                Image("GoogleG")
                    .resizable()
                    .scaledToFit()
                    .frame(width: 21, height: 21)

                Text(NerveGoogleSignIn.isConfigured ? "Continuar con Google" : "Google · Pendiente")
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundStyle(.white.opacity(NerveGoogleSignIn.isConfigured ? 0.94 : 0.55))
            }
            .frame(maxWidth: .infinity)
            .frame(height: 54)
            .background(
                RoundedRectangle(cornerRadius: 13, style: .continuous)
                    .fill(Color(red: 0.17, green: 0.19, blue: 0.25))
            )
            .overlay {
                RoundedRectangle(cornerRadius: 13, style: .continuous)
                    .strokeBorder(Color.white.opacity(0.13), lineWidth: 0.8)
            }
        }
        .buttonStyle(.plain)
        .disabled(authVM.isLoading || !NerveGoogleSignIn.isConfigured)
        .accessibilityLabel(NerveGoogleSignIn.isConfigured
                            ? "Continuar con Google"
                            : "Google no configurado todavía en NERVE")
    }
}

private struct NerveLoginMessage {
    let title: String
    let detail: String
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
