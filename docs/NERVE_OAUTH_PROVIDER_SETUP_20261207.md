# NERVE Web OAuth — Google y Apple — 2026-12-07

## Google Cloud (realizado)
- Proyecto exclusivo: NERVE Health Systems, ID `nerve-health-systems`.
- Pantalla de consentimiento: NERVE Health Systems, usuarios externos.
- Estado de publicación OAuth: **En producción** (observado en consola).
- Cliente: NERVE Web Production, aplicación web.
- Origin: `https://app.nervehealthsystems.com`.
- Callback: `https://app.nervehealthsystems.com/api/nerve/auth/callback/google`.
- URLs de marca: homepage NERVE, privacidad y términos /legal.
- Dominio autorizado: `nervehealthsystems.com`.
- JSON de cliente: almacenado en la Mac en un directorio privado `.secrets/oauth`; **no incluir secretos en Git**.

## Apple Developer (realizado)
- Services ID: `com.nervehealth.app.web`, nombre `NERVE Health Systems Web`.
- Primary App ID: `com.nervehealth.app`.
- Team ID: `99STZ9YQFW`.
- Domain: `app.nervehealthsystems.com`.
- Callback: `https://app.nervehealthsystems.com/api/nerve/auth/callback/apple`.
- Sign in with Apple Key ID: `Q85AV3RZ8C`.
- Private .p8 resguardado en la Mac en `.secrets/oauth`; **no incluir ni publicar el archivo**.
- Clave exclusiva NERVE; no modifica claves de Rewindrive ni Apordia.

## Configuración de NERVE en VPS
El portal autónomo `https://app.nervehealthsystems.com` continúa activo. Google y Apple ya están configurados en `/var/www/nerve-autonomous/.env.production`, y se recompiló/reinició **únicamente** `nerve-autonomous` (PM2). `GET /api/nerve/auth-capabilities` responde `{"google":true,"apple":true}`. Ambas solicitudes OAuth inician correctamente y usan callbacks registrados, cookies Secure y HttpOnly. **Pendiente**: validar consentimiento, retorno real, sesión, cierre de sesión y registro en navegador para cuentas reales. Las copias temporales de claves fueron eliminadas del VPS, y la clave SSH temporal fue revocada.

No activar productos/cobros ni tocar `nerve-core`, `nerve-api`, bases de datos antiguas ni otros proyectos. Al concluir, revocar la clave SSH temporal NERVE de la máquina remota y limpiar sus archivos privados temporales.
