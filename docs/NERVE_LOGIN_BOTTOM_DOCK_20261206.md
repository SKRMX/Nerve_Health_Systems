# NERVE — inicio de sesión con dock inferior

Fecha: 6 de diciembre de 2026.

Se ha aplicado en `native-ios/NERVE/Views/Auth/LoginView.swift` el diseño solicitado según el video de referencia:

- Fondo neuronal original preservado, marca real NERVE en cabecera.
- Sin tarjeta central ni iconos caricaturescos en el texto editorial.
- Mensajes sobre funciones existentes de NERVE (agenda, pacientes, expedientes, reservas públicas sin cuenta y configuración posterior del perfil), con paginación y cambio automático cada cinco segundos. Respeta la preferencia del sistema para reducir movimiento.
- Acciones de acceso y enlaces legales en una franja inferior oscura, fija: botón Apple oficial, botón Google con logotipo original, Privacidad y Términos de uso.
- Sin correo/contraseña, acceso Face ID adicional ni registro manual. No se han modificado la implementación de Better Auth ni los servicios externos.

## Pruebas

- Copia previa: `~/Desktop/NERVE/backups/nerve_login_bottomdock_20261206/LoginView.swift`.
- Compilación iOS simulador: `BUILD SUCCEEDED`.
- Compilación Debug en dispositivo físico iPhone 16 Pro Max: `BUILD SUCCEEDED`.
- Screenshot: `~/Desktop/NERVE/AppStore_Screenshots/NERVE_Login_Bottom_Dock_QA_Ready.png`.
- Instalación y apertura en iPhone 16 Pro Max confirmadas mediante `devicectl`, transporte `localNetwork` (Wi-Fi).
- **Pendiente aparte:** verificar OAuth real con Apple/Google y Better Auth de NERVE. La instalación correcta no acredita autenticación real.

Todos los cambios son exclusivos del proyecto NERVE. El icono original creado en Icon Composer permanece sin cambios.
