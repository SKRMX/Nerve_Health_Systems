# NERVE · Acceso neuronal Liquid Glass

Actualizado 2026-12-06. Diseño exclusivo de NERVE Health Systems.

## Interfaz implementada
- Archivo iOS: `native-ios/NERVE/Views/Auth/LoginView.swift` (se prueba en Mac mini con `~/Desktop/NERVE/nerve_ios`).
- Se mantiene **únicamente** el acceso con Google y Apple: no existe formulario de contraseña, registro separado ni botón Face ID.
- Estética basada en la referencia del proyecto: azul marino oscuro, filamentos neuronales estáticos y puntos cian, marca NERVE original, tarjeta translúcida con gradientes y borde, botones grandes, bloque interactivo `¿Sabías que?` y vínculos legales.
- Google utiliza el logotipo a color incluido en el SDK oficial GoogleSignIn-iOS. Se copió como recurso de NERVE para el botón.
- La marca que se muestra sobre el título se generó con transparencia a partir del **SVG del propio archivo Icon Composer del usuario**. El icono de la app (`Logo_Nerve_IOS.icon`) permanece intacto.
- Se preservó `SignInWithAppleButton` nativo por accesibilidad, localización y guía de interfaz de Apple.
- Los datos informativos no contienen afirmaciones clínicas de IA no verificadas. Se pueden alternar pulsando la tarjeta.
- El diseño funciona en tamaños de pantalla distintos mediante `GeometryReader` y `ScrollView`, sin redibujados con timers.

## Firma y pruebas
- Xcode validó `com.nervehealth.app` con perfil explícito `99STZ9YQFW.com.nervehealth.app` y entitlement `com.apple.developer.applesignin=Default` en Debug, ahora que la cuenta de Xcode está disponible.
- La app Debug para simulador compiló correctamente y se comprobó visualmente en `Escritorio/NERVE/AppStore_Screenshots/NERVE_Login_Neuronal_QA_Ready.png`.
- La interfaz no implica que OAuth esté completo: Google requiere cliente OAuth de NERVE y Apple requiere que Better Auth tenga los secretos, audience y endpoints correctos; solo la verificación del token por servidor concede sesión.
- El iPhone 16 Pro Max se detectó por `localNetwork` para la instalación; si falla, documentar el resultado real.

## Archivos originales y copias
- Icon Composer: `~/Desktop/NERVE/logo/Logo_Nerve_IOS.icon` (no modificado).
- Copia previa de `LoginView.swift` y Xcode project: `~/Desktop/NERVE/backups/nerve_login_neurons_20261206/`.
- Todos los recursos nuevos están únicamente dentro de NERVE y usan el mismo Bundle ID.

## Comprobaciones futuras
1. Probar Google con cliente OAuth real y URI de retorno autorizada de NERVE.
2. Probar Apple con cuenta real y Better Auth accesible por HTTPS.
3. Verificar restauración de sesión, configuración de datos profesionales y notificaciones voluntarias después del acceso.