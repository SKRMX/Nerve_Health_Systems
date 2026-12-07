# NERVE iOS — corrección del inicio de sesión nativo

**Fecha:** 6 de diciembre de 2026. **Scope:** solo NERVE.

## Síntoma
En un iPhone físico con la compilación de NERVE aparece `Missing or null Origin` al intentar iniciar sesión; el flujo no avanza. El mensaje proviene de la protección de origen de Better Auth, no de la pantalla de bienvenida ni de la base de datos.

## Causa y corrección
El cliente `URLSession` envía `POST /api/nerve/auth/sign-in/social` con un ID token verificado de Apple, pero no suministraba cabecera `Origin` como lo hace un navegador. Better Auth usa el origen autorizado al procesar las mutaciones de sesión. Se añadió exclusivamente para mutaciones de `/api/nerve/auth/*`:

```swift
if path.hasPrefix("/api/nerve/auth/") && method != "GET" {
    req.setValue(apiBaseUrl, forHTTPHeaderField: "Origin")
}
```

El origen enviado es `https://nervehealthsystems.com` en dispositivo y `http://localhost:3001` en simulador local; las listas de confianza y controles CSRF del servidor siguen activos. Ningún token o contraseña se registra en logs.

## Google
Se comprobó que faltan en el NERVE staging `NERVE_GOOGLE_CLIENT_ID`, `NERVE_GOOGLE_CLIENT_SECRET` y `NERVE_GOOGLE_IOS_CLIENT_ID`. El app bundle actual tampoco tiene un Google iOS Client ID. Por eso Better Auth respondió `PROVIDER_NOT_FOUND` al envío de un token ficticio. No se deben importar credenciales de RoadFlow, Rewindrive u otras aplicaciones; se configurará Google cuando exista el OAuth específico de NERVE.

Hasta entonces el botón Google está deshabilitado con una explicación. Apple continúa disponible.

## Pruebas
- `xcodebuild` Debug para iPhone 16 Pro Max: **BUILD SUCCEEDED**.
- Actualización in situ del bundle `com.nervehealth.app`: **instalada y lanzada**.
- API NERVE sobre HTTPS: **HTTP 200**.
- `node --test tests/autonomous/native-auth-origin-contract.test.mjs`: **2/2 pasan**.
- Comprobación TypeScript backend: **sin errores**.
- No se eliminaron perfiles, consultorios, sesiones ni datos clínicos.

**Límite de validación:** la autenticación real de Apple todavía necesita que el usuario pulse su botón y autorice el acceso desde el iPhone; el agente no puede simular ni emitir su token personal. El error previo de `Origin` queda corregido en la petición.
