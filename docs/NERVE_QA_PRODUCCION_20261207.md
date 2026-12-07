# NERVE — informe de validación para producción (7 de diciembre de 2026)

## Alcance, entornos y protección de datos
- Proyecto: `SKRMX/Nerve_Health_Systems`, rama `feature/self-hosted-backend`.
- Entorno de pruebas destructivas: `nerve_dev`, aplicación local `http://localhost:3001`. Ninguna cuenta sintética ni expediente se escribió deliberadamente en `nerve_autonomous` de producción.
- `tests/autonomous/qa-guard.mjs` rechaza automáticamente bases distintas de `nerve_dev` u orígenes diferentes de localhost:3001. Se comprobó el rechazo con una URL de prueba `nerve_prod`.
- Producción se verificó únicamente con peticiones anónimas de lectura y análisis de configuración del servidor.
- El proyecto contiene datos de salud de alta sensibilidad; esta revisión funcional no equivale a auditoría independiente, prueba de penetración ni dictamen legal.

## Resultados comprobados
- `node --env-file=.env.autonomous.local --test --test-concurrency=1 tests/autonomous/*.test.mjs`: **24/24 pruebas aprobadas**, 0 fallos, después de actualizar Next.js.
- Revisión de acceso por clínica: aislamiento de pacientes/citas, bloqueos de horarios, rechazo de operaciones entre clínicas y datos sintéticos retirados.
- Registro sintético y onboarding, persistencia de perfil, inventario y gastos, historial clínico, recetas, agenda (alta, edición, completar y cancelar).
- Reservas públicas: perfil/horarios, rechazo de cita superpuesta, límites de contacto y protección de intentos.
- RevenueCat: webhooks simulados con firmas válidas e inválidas, duplicados, eventos fuera de orden, caducidad, bloqueo entre apps. **No son compras reales de tienda**.
- Clínica: admin puede activar hasta 10 médicos y el 11º es rechazado (HTTP 409). Recepción puede consultar pacientes, pero no notas clínicas, equipo ni dashboard (HTTP 403). Plan vencido conserva acceso básico.
- Chrome/Puppeteer en desarrollo tras la actualización: cuenta/consultorio ficticios; formulario de paciente; creación de nota; receta; cita; persistencia PostgreSQL; navegación posterior y limpieza completa. **Aprobado**.
- Se corrigió el HTTP 500 del enrutamiento en desarrollo. Next 16.5.1 requiere `proxy.ts` en vez del antiguo `middleware.ts`, y se agregó prueba de regresión para rutas clínicas.
- `npm audit --omit=dev`: **0 vulnerabilidades reportadas** después de actualizar Next.js a 16.5.1, Capacitor Android/iOS a 8.4.3 y corregir transitivas. La CLI de Capacitor se mantiene como dependencia de desarrollo; el resto del árbol de desarrollo se analiza por separado.
- TypeScript y ESLint de componentes modificados pasan. Se preparó un workflow para CI de TypeScript, políticas y vulnerabilidades en `/tmp/nerve-qa-20261207/nerve-web-verify.yml` en la Mac mini, pero **no se pudo publicar en GitHub** porque la integración OAuth no tiene permiso `workflow`. La ejecución continua en GitHub Actions aún está pendiente.

## Operaciones y seguridad del VPS
- `app.nervehealthsystems.com`: páginas clínicas y legales HTTP 200, API de salud 200, APIs de pacientes/equipo/clínica sin sesión HTTP 401, check read-only reproducible en `scripts/smoke-production-readonly.sh`.
- El sitio principal sigue en línea. Sus endpoints heredados `/api/checkout`, `/api/checkout/*`, `/api/webhooks/stripe` y `/api/webhooks/mercadopago` devuelven HTTP 410 mediante Nginx. Archivo de configuración anterior preservado.
- Se instaló `nerve-autonomous-backup.timer` con respaldos diarios de `nerve_autonomous`, 14 días de retención local, permisos 0600 y SHA-256. Primera copia correcta; verificamos su integridad y el contenido de archivo `pg_restore`. **Aún falta ensayo de restauración efectiva y respaldo cifrado fuera del VPS**.

## Bloqueos antes de anunciar alta pública y cobros
1. Probar OAuth Google y Apple extremo a extremo en producción con cuentas autorizadas, alta/reingreso/salida y móvil, sin usar datos clínicos reales.
2. Completar invitaciones seguras de médicos/recepción y verificar segregación granular por médico; la prueba existente inyecta empleados sintéticos directamente en DB de desarrollo y verifica la API, no un flujo integral de invitación.
3. App iOS: validar en iPhone físico inicio de sesión y sincronía de pacientes/expedientes/recetas/citas contra la misma base de datos de producción.
4. Configurar productos comerciales y credenciales App Store Connect/Google Play, RevenueCat Billing web cuando corresponda, webhook autenticado al **dominio correcto**, y probar compras, restauración, renovación, cancelación y caducidad reales. No habilitar cobros sin ello.
5. Realizar recuperación real de respaldo en base temporal, configurar copia externa cifrada, telemetría/alertas y prueba de fallos. Revisar almacenamiento clínico y permisos sobre documentación.
6. Revisar política de privacidad, protección de datos sensibles de salud, consentimiento, conservación, exportación, eliminación conforme al marco legal aplicable, y aprobación del proceso de App Store.
7. Verificar que las funciones Premium dependientes de terceros (teleconsulta, recordatorios automáticos) operan antes de anunciarlas.

## Política de salida
- Mantener la operación web en modo controlado mientras se completan bloqueos anteriores.
- No afirmar que NERVE ya está aprobado para uso clínico masivo ni que las suscripciones están disponibles en tiendas.
- Para todo despliegue: compilación separada, prueba sanitaria y HTTP sin sesión, copia de la configuración Nginx, cambio reversible de upstream, comprobación pública y verificación de errores.

## Despliegue final de la corrección de seguridad (2026-12-07)
- Código de aplicación validado: commit `6f3ae76`, Next.js 16.5.1 y `proxy.ts`. Rama `feature/self-hosted-backend`.
- Build de producción correcto en `/var/www/nerve-autonomous-secure`; `npm audit --omit=dev --audit-level=moderate` reportó **0 vulnerabilidades**.
- Servicio PM2 `nerve-autonomous-secure`, loopback `127.0.0.1:3008`, online. Nginx `app.nervehealthsystems.com` cambia de `3007` a `3008`; servicio anterior `nerve-autonomous-clinic10` sigue operativo para reversión. Backup del vhost: `/root/nerve-backups/app.nervehealthsystems.com.before-secure-20261207.conf`.
- 17 verificaciones públicas read-only aprobadas (páginas 200, APIs privadas 401, checkout heredado 404), OAuth capabilities Google y Apple ambos `true`, sin confirmar retorno OAuth real.
- Se ejecutaron 30 solicitudes breves a la API de salud con 5 trabajadores: **30/30 HTTP 200 + status ok**, p95 observado 443 ms, sin errores. Es un smoke ligero, **no una prueba de carga sostenida ni ensayo de cientos de médicos**.
- PM2 del nuevo servicio en línea sin reinicios; archivo de errores de servicio vacío en revisión posterior. Servicio de respaldos diarios activo.
- Se creó vigilancia horaria del portal mediante una tarea de ChatGPT para avisos por indisponibilidad. No sustituye telemetría completa, monitoreo de bases de datos ni alertas de infraestructura.
- **Estado para lanzamiento:** funciona la versión web comprobada y la seguridad de dependencias mejoró, pero los bloqueos de OAuth real, App Store/RevenueCat comercial, invitaciones de equipo, validación móvil, recuperación efectiva y copia externa continúan abiertos. No declarar aprobado el tratamiento de datos clínicos reales a escala hasta cerrar esas verificaciones.
