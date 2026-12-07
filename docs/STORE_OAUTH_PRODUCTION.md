# NERVE · Registro de aplicaciones y OAuth de producción
Fecha de revisión: 2026-12-06. Identificadores previstos no equivalen a registros confirmados.

## Identificadores

| Elemento | Valor / estado |
|---|---|
| Apple Developer Team ID (de provisioning local) | 99STZ9YQFW |
| iOS Bundle ID en el código | com.nervehealth.app |
| Android Package ID en el código Capacitor | com.nervehealth.app |
| Web y API | https://nervehealthsystems.com |
| Nombre | NERVE Health Systems |
| Apple Services ID WEB | com.nervehealth.web (PROPUESTO, pendiente de disponibilidad y registro) |
| App Store SKU | NERVE-IOS-001 (PROPUESTO, pendiente) |

## Apple Developer y App Store Connect

1. Iniciar sesión en https://developer.apple.com/account/resources/identifiers/list/bundleId con el equipo 99STZ9YQFW; buscar com.nervehealth.app antes de crear nada. Registrar App ID explícito y activar Sign in with Apple.
2. Crear y asociar un Services ID web en https://developer.apple.com/account/resources/identifiers/list/serviceId. Propuesta: com.nervehealth.web; dominio nervehealthsystems.com; URL de retorno https://nervehealthsystems.com/api/nerve/auth/callback/apple.
3. Crear clave específica para Sign in with Apple y guardar .p8 solo en almacén de secretos del servidor (nunca en Git, chat, ni app).
4. En https://appstoreconnect.apple.com/apps comprobar que la app NERVE no exista, y crear la app con el bundle ID del proyecto, idioma principal español y SKU único. El Apple App ID numérico lo asigna Apple.
5. Volver a Xcode > Settings > Accounts, iniciar sesión, regenerar provisioning para App ID explícito, habilitar la capacidad nativa y ejecutar pruebas de firma.
6. Web usa el Services ID como client ID; iOS usa su Bundle ID como audiencia del ID token.

## Google Play y Google Cloud (servicios distintos)

1. Crear/seleccionar el proyecto Google Cloud NERVE en https://console.cloud.google.com/auth/overview, configurar Audience, branding y dominios autorizados.
2. Cliente Web: origen https://nervehealthsystems.com, redirect exacto https://nervehealthsystems.com/api/nerve/auth/callback/google.
3. Cliente iOS: Bundle ID com.nervehealth.app.
4. Cliente Android: Package Name com.nervehealth.app y SHA-1 del certificado de firma de producción de Google Play. Para builds locales puede ser necesario otro cliente con SHA-1 de debug.
5. En https://play.google.com/console/ localizar NERVE antes de crear otra app. Si no existe, crear entrada de app, configurar Play App Signing, políticas y pruebas internas; el nombre de paquete será permanente.
6. La web tendrá un client ID + secreto en el servidor; los client IDs nativos se usan para validar audiencias. Nunca enviar secretos web a iOS/Android.

## Variables servidor

Usar .env.production.example solo como plantilla. Producción requiere BETTER_AUTH_URL=https://nervehealthsystems.com, NERVE_DATABASE_URL de la DB dedicada con TLS, BETTER_AUTH_SECRET, NERVE_GOOGLE_CLIENT_ID, NERVE_GOOGLE_CLIENT_SECRET, NERVE_GOOGLE_IOS_CLIENT_ID, NERVE_GOOGLE_ANDROID_CLIENT_ID, NERVE_APPLE_CLIENT_ID (Services ID), NERVE_APPLE_TEAM_ID=99STZ9YQFW, NERVE_APPLE_KEY_ID, NERVE_APPLE_PRIVATE_KEY y NERVE_APPLE_APP_BUNDLE_ID=com.nervehealth.app.

Correos y contraseñas de prueba: solo NODE_ENV distinto de production; no usar login de prueba con datos reales.

## Verificaciones efectuadas y pendientes

- El sitio https://nervehealthsystems.com respondió HTTP 200, pero las rutas /api/nerve/health y /api/nerve/auth/get-session devolvieron 404. El backend nuevo NO está en el dominio público.
- En Xcode se firmó, instaló y abrió NERVE en iPhone 16 Pro Max sobre localNetwork (Wi-Fi). La firma provisional tenía identificador comodín 99STZ9YQFW.*.
- Al habilitar Sign in with Apple mediante entitlements Xcode respondió No Accounts y que el perfil actual carece de esa capacidad. Se revirtió la referencia al entitlement para conservar la compilación de desarrollo.
- Safari App Store Connect redirigió a login con authResult=FAILED. La sesión de Apple debe completarla el titular y no se pueden registrar IDs a ciegas.
- No se verificó acceso con permisos de escritura en Google Cloud / Play Console. No se han creado clientes OAuth reales ni nueva ficha Play.
- Esta Mac no tiene Java Runtime operativo; aún no se creó un AAB de producción ni se verificaron sus certificados de firma.
- No habilitar para usuarios reales sin HTTPS, OAuth extremo a extremo, pruebas RLS / aislamiento de clínicas, eliminación de cuenta y cumplimiento de App Store / Play.

Referencias oficiales:
https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web
https://developer.apple.com/help/app-store-connect/create-an-app-record/add-a-new-app
https://codelabs.developers.google.com/sign-in-with-google-android
https://support.google.com/googleplay/android-developer/answer/9859152
