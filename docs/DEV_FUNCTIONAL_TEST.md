# NERVE · Prueba funcional local (Better Auth + PostgreSQL)

Actualizado: 2026-12-06. **Entorno de desarrollo, no producción.**

## Dónde probar

- En la Mac mini: http://localhost:3001/autonomous-login
- iOS SwiftUI en simulador de iPhone 18 Pro: abrir el proyecto `../nerve_ios/NERVE.xcodeproj`, ejecutar el scheme `NERVE` en Debug. El simulador utiliza `http://localhost:3001`.
- No escribir datos médicos verdaderos. La conexión local de desarrollo usa HTTP y no sustituye un despliegue HTTPS.

## Crear tu propia cuenta de prueba

1. En la Mac mini abre `http://localhost:3001/autonomous-login`.
2. Selecciona **Crear cuenta**; introduce nombre, correo y **contraseña de prueba nueva de 12 caracteres o más** (no reutilices una real).
3. Después de registrarte, la página `/autonomous-register` permite configurar el consultorio, especialidad y cédula de ejemplo.
4. En `/autonomous-dashboard` verifica que la clínica aparece y crea un **paciente ficticio**; cierra sesión y vuelve a entrar para comprobar persistencia.
5. En el simulador, abre NERVE, pulsa **Comprobar conexión con NERVE Dev** y usa las mismas credenciales de Better Auth. Si ya configuraste la clínica web, debe abrirse el panel.

## Servidor y base

- Proyecto backend: `nerve-core-autonomous`.
- Base dedicada: PostgreSQL `nerve_dev` (túnel SSH local 127.0.0.1:55435). Cuenta de ejecución `nerve_dev_user`.
- Auth: Better Auth con sesiones en la propia base. El plugin bearer permite que iOS envíe su sesión en Keychain.
- Email y contraseña solo están habilitados en desarrollo con `NERVE_ENABLE_DEV_EMAIL_AUTH=true`. En producción están desactivados; allí deben configurarse Google/Apple OAuth y URLs HTTPS.
- Para iniciar con variables locales: `cd ~/Desktop/NERVE/nerve-core-autonomous && set -a && source .env.autonomous.local && set +a && ./node_modules/.bin/next dev --port 3001`.

## Pruebas automatizadas

En `nerve-core-autonomous`:

```sh
node --env-file=.env.autonomous.local tests/autonomous/auth-e2e.test.mjs
node --env-file=.env.autonomous.local --test tests/autonomous/db-security.test.mjs tests/autonomous/public-booking.test.mjs
./node_modules/.bin/tsc --noEmit
```

Todos pasaron el 2026-12-06. Los usuarios/clínicas/pacientes de prueba del script se eliminan al finalizar. El test de seguridad de DB usa rollback.

## Límites conocidos

- Solo se han comprobado íntegramente registro, sesión, clínica, pacientes, consulta del perfil médico, separación por clínica y reserva pública.
- La app iOS compila, está instalada en simulador y ya usa Better Auth. **Todavía no se ha validado manualmente en pantalla la creación de cuenta y cada uno de sus módulos**.
- Otras pantallas nativas conservan algunos modelos y llamadas antiguas; los adaptadores a la API nueva son parciales y fallan cerrados si no existe endpoint compatible.
- La conexión de un iPhone físico y el despliegue público deben usar un backend de staging HTTPS; no enviar datos reales por HTTP LAN.
- Pendientes: OAuth Apple/Google, notificaciones Evolution Go, reglas de suscripción RevenueCat/Stripe y validación clínica/seguridad antes de App Store.

## Preferencia de instalación iOS

En pruebas futuras priorizar **iPhone 16 Pro Max físico por conexión inalámbrica**, comprobando en devicectl que Transport Type sea localNetwork. Solo usar cable o simulador como alternativa si la instalación Wi-Fi falla. No guardar identificadores personales del dispositivo en Git. El 2026-12-06 NERVE se instaló y abrió exitosamente por Wi-Fi en este equipo.
