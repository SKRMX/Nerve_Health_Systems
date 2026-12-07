# NERVE — inicio de sesión Apple y Google, Icon Composer (2026-12-06)

## Decisión implementada
- Solo Continuar con Apple y Continuar con Google, en SwiftUI y en el acceso web autónomo.
- Sin contraseña ni asistente de datos médicos en las pantallas de ingreso. El registro antiguo se respaldó y se retiró del target iOS.
- Tras verificar un proveedor con Better Auth, se crea un consultorio privado llamado Mi consultorio. Especialidad, cédula, universidad y nombre de clínica se completan posteriormente en Perfil/Configuración.
- No se activa página pública ni suscripción automáticamente.
- Se quitó la solicitud de permiso de notificaciones del inicio de sesión.

## Icono original
- Archivo original: ~/Desktop/NERVE/logo/Logo_Nerve_IOS.icon.
- Copia para Xcode: ~/Desktop/NERVE/nerve_ios/NERVE/Logo_Nerve_IOS.icon.
- Asset catalog compilado con CFBundleIconName=Logo_Nerve_IOS, variantes para iPhone y iPad. El origen es Icon Composer, no PNG.

## Estado OAuth
- SwiftUI utiliza SignInWithAppleButton, nonce criptográfico y GoogleSignIn-iOS 10.1.0 por SPM.
- Los tokens son enviados a Better Auth mediante POST /api/nerve/auth/sign-in/social; los proveedores deben validarse antes de emitir sesión de la app.
- Los ID de cliente de Google y secretos OAuth de NERVE aún no se han configurado. El botón no puede completar una sesión real todavía.
- El Xcode de la Mac responde No Accounts al activar la capacidad Sign in with Apple y el perfil comodín 99STZ9YQFW.* carece de esa capacidad. Release la mantiene exigida. Debug se firma sin ese entitlement para poder evaluar la interfaz, no significa que Apple OAuth ya funcione.
- Better Auth de producción debe desplegarse por HTTPS antes de publicar.

## Pruebas realizadas
- Compilación SwiftUI para iPhone simulador y dispositivo físico: correcta.
- Icono compuesto validado en Info.plist compilado.
- iPhone 16 Pro Max: instalación y apertura verificadas; devicectl detectó conexión wired en las pruebas, aunque Wi-Fi sigue siendo la preferida.
- Captura de la pantalla sin avisos de permisos, verificada en simulador iPhone 18 Pro.
- Prueba de API: token falso de Apple rechazado; actualización anónima rechazada; consultorio privado creado sin formulario; posterior edición de perfil profesional y nombre de clínica persistente en PostgreSQL; cuentas sintéticas eliminadas.
- Regresión de aislamiento entre clínicas y reservas sin cuenta de paciente: aprobada.

## Por completar antes de llamar al login funcional
1. Configurar App ID explícito com.nervehealth.app y capacidad Sign in with Apple en Apple Developer; iniciar sesión también en Xcode > Settings > Accounts y generar un perfil válido.
2. Crear clientes Google OAuth web e iOS solo para NERVE; añadir NERVE_GOOGLE_IOS_CLIENT_ID y NERVE_GOOGLE_REVERSED_CLIENT_ID públicos al build y credenciales servidor a Better Auth.
3. Habilitar backend nuevo HTTPS del dominio de NERVE, confirmar callbacks, validación real de tokens y persistencia de sesión en dispositivo físico.
4. Probar ambos proveedores y cierre de sesión en un iPhone real. No usar datos médicos reales en el entorno HTTP local.