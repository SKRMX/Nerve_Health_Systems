import SwiftUI

// MARK: - NERVE Brand Colors for Liquid Glass & Native Apple Materials
extension Color {
    static let nerveBackground = Color(red: 0.02, green: 0.04, blue: 0.08) // #050B14
    static let nerveSurface = Color(red: 0.04, green: 0.07, blue: 0.12)    // #0B132B
    static let nervePrimaryTeal = Color(red: 0.18, green: 0.83, blue: 0.75) // #2DD4BF
    static let nervePrimaryDark = Color(red: 0.05, green: 0.58, blue: 0.53) // #0D9488
    static let nerveTextMuted = Color(red: 0.58, green: 0.64, blue: 0.72)   // #94A3B8
    static let nerveBorderSlate = Color(red: 0.12, green: 0.16, blue: 0.23) // #1E293B
    static let nerveAccentViolet = Color(red: 0.55, green: 0.36, blue: 0.96) // #8B5CF6
    static let nerveStatusRed = Color(red: 0.94, green: 0.27, blue: 0.27)    // #EF4444

    // Metric Grid Colors
    static let nerveMetricTeal = Color(red: 0.18, green: 0.83, blue: 0.75)
    static let nerveMetricOrange = Color(red: 0.96, green: 0.56, blue: 0.26)
    static let nerveMetricGreen = Color(red: 0.16, green: 0.78, blue: 0.47)
    static let nerveMetricBlue = Color(red: 0.23, green: 0.51, blue: 0.96)
    static let nerveMetricPurple = Color(red: 0.61, green: 0.35, blue: 0.96)
    static let nerveMetricAmber = Color(red: 0.95, green: 0.70, blue: 0.20)

    // Diagnostic & Allergy Pill Tags
    static let nerveTagHTA = Color(red: 0.96, green: 0.45, blue: 0.30)
    static let nerveTagDiabetes = Color(red: 0.85, green: 0.50, blue: 0.20)
    static let nerveTagAlergia = Color(red: 0.65, green: 0.40, blue: 0.90)
    static let nerveTagSinAlergias = Color(red: 0.20, green: 0.75, blue: 0.50)
    static let nerveTagLumbalgia = Color(red: 0.90, green: 0.70, blue: 0.25)
    static let nerveTagAsma = Color(red: 0.30, green: 0.60, blue: 0.90)
}

// MARK: - Native Apple Liquid Glass Card Modifier
struct LiquidGlassCardModifier: ViewModifier {
    var cornerRadius: CGFloat = 20

    func body(content: Content) -> some View {
        content
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(.ultraThinMaterial)
                    .overlay(
                        RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                            .fill(Color.nerveSurface.opacity(0.45))
                    )
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .stroke(
                        LinearGradient(
                            colors: [
                                Color.white.opacity(0.18),
                                Color.nervePrimaryTeal.opacity(0.25),
                                Color.white.opacity(0.04)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: 1
                    )
            )
            .shadow(color: Color.black.opacity(0.25), radius: 12, x: 0, y: 6)
    }
}

// MARK: - View Extension Helper
extension View {
    func liquidGlassCard(cornerRadius: CGFloat = 20) -> some View {
        self.modifier(LiquidGlassCardModifier(cornerRadius: cornerRadius))
    }
}

