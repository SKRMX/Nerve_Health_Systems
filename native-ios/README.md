# NERVE iOS nativo (SwiftUI)

Esta carpeta contiene una copia versionada de la aplicación nativa que se prueba en la Mac mini desde `~/Desktop/NERVE/nerve_ios`. No confundir con el proyecto iOS Capacitor en `/ios`: ambos usan `com.nervehealth.app` y no deben publicarse como aplicaciones distintas.

## RevenueCat

SDK oficial mediante Swift Package Manager, referencia `https://github.com/RevenueCat/purchases-ios-spm.git`. La versión verificada en Xcode 27.2 fue **5.107.0**.

- Debug: RevenueCat **Test Store**, sin cobros.
- Release: clave pública de NERVE iOS, sin cobros habilitados hasta configurar App Store Connect.
- Identity: `Better Auth user.id` y entitlements `nerve_solo`, `nerve_clinic`.
- Cualquier pantalla que no tenga productos muestra que no hay planes disponibles, nunca precios o periodos ficticios.
- El backend deberá validarlo con eventos firmados y estado en PostgreSQL de NERVE.
- App Store Connect y certificados de compras de NERVE todavía no están conectados a RevenueCat; no publicar.

## Probar en la Mac mini

Abrir `native-ios/NERVE.xcodeproj` (o la copia de trabajo `~/Desktop/NERVE/nerve_ios/NERVE.xcodeproj`) con Xcode. El binario de desarrollo usa NERVE Better Auth local en `localhost:3001` (simulador) o `192.168.1.65:3001` (dispositivo físico); no utilizar con datos clínicos reales mientras la app no use HTTPS.

Preferencia de instalación: iPhone 16 Pro Max por Wi-Fi; usar Xcode/device control y confirmar que el transporte sea `localNetwork`, con fallback cable si la conexión inalámbrica no está disponible.

La lógica aún no ha pasado todos los requisitos de seguridad clínica, publicación en tienda ni OAuth nativo Apple/Google. Revisar `docs/REVENUECAT_NERVE_CONFIG.md` y `docs/STORE_OAUTH_PRODUCTION.md`.
