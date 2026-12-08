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

## Pruebas ampliadas y disponibilidad de personal (7 diciembre 2026, tarde)
- Restauración real en VPS: copia diaria `nerve_autonomous_20261207T234334Z.dump` verificada SHA-256 y restaurada en base efímera; 21 tablas, 2 clínicas y 2 pacientes; la base de prueba se destruyó. El respaldo no contenía historiales, recetas ni citas: **sigue pendiente una restauración con datos clínicos completos sintéticos**.
- Prueba concurrente aislada: 102 solicitudes, 40 pacientes, 20 escrituras clínicas, 14 solicitudes para el mismo médico/hora (1 éxito y 13 rechazos), 22 lecturas autenticadas; 0 fallos inesperados, p95 ~2.7-3.3 s. Se limpió toda la información ficticia.
- Equivalencia web/iOS por API: cookie web y token bearer nativo sobre una misma cuenta ficticia en `nerve_dev`; pacientes, notas clínicas, recetas y citas se pudieron crear y consultar desde ambos métodos; todos los fixtures eliminados. **No es validación visual de la app instalada en el iPhone físico**.
- Copia externa cifrada (en la Mac mini): clave privada cifrada y protegida en Keychain, solo certificado público en el VPS, CMS AES-256 para transferencia. Archivo cifrado recuperado y descifrado para comparar SHA-256. LaunchAgent diario a las 09:30 local, con retención de 30 días; primera ejecución manual correcta. **Pendiente confirmar una ejecución de calendario autónoma; FileVault está desactivado en la Mac**.
- Sitio principal `nervehealthsystems.com`: se retiró encaminamiento activo que enviaba ciertas rutas de API y reservas a staging (`:3002`). Ahora redirecciona 307 al portal canónico `app.nervehealthsystems.com`, manteniendo el marketing HTTP 200. Backup del archivo Nginx: `/root/nerve-backups/nervehealthsystems.com.before-canonical-app-20261207.conf`.
- Incorporación segura del personal: migración `007_team_invitations.sql`, invitación por correo verificado y rol, token aleatorio de un solo uso (solo SHA-256 almacenado), expiración de siete días, posibilidad de revocar, cuota horaria y trazabilidad. Un usuario debe acceder con su propia cuenta autenticada y correo verificado. UI clínica para crear/copiar/revocar y página de aceptación. Pruebas completas de API y Chrome aprobadas en desarrollo.
- Acceso de empleados tras caducar el plan Clínica: médicos adicionales y recepcionistas reciben 403; el administrador conserva su historial y funcionalidades gratuitas. Verificado mediante integración.
- **27/27 pruebas automatizadas aprobadas** en entorno `nerve_dev` con server estable (149.3 s). Además: compilación TypeScript sin errores, ESLint de archivos cambiados sin errores, npm audit --omit=dev reporta 0 vulnerabilidades.
- La ejecución previa de 26/27 ocurrió durante un reinicio deliberado de desarrollo al editar `next.config.ts`; la nueva ejecución estable fue 27/27.
- Pendientes antes del lanzamiento abierto: experiencia nativa visual iPhone real, credenciales y productos comerciales RevenueCat/App Store, eliminación de cuentas iniciada dentro de app, revisión legal de privacidad/sensibles/conservación de expedientes, prueba de desastres con registros clínicos ficticios completos, verificación autónoma del backup offsite y hardening físico FileVault, monitoreo de recursos y pen test externo. No declarar aprobación legal o clínica.

## Recuperación con datos clínicos completos y solicitudes de eliminación (7 dic 2026)
- Segundo simulacro de desastres **sin escribir en producción**: se restauró la copia real de `nerve_autonomous` en base efímera, se agregaron registros completamente ficticios de paciente, cita, nota y receta, se exportó esa base con `pg_dump`, se restauró en otra base efímera y se compararon: `1:1:1:1`. Ambas bases efímeras y el volcado temporal se limpiaron. Resultado `CLINICAL_DATA_RESTORE_DRILL_PASSED`.
- Se añadió `db/migrations/008_account_deletion_requests.sql` con cola mínima de solicitudes de cuenta autenticada, sin PHI, y `GET/POST /api/nerve/account/deletion-request`, status pendiente, sin borrado automático. Las solicitudes repetidas generan el mismo ID; otro usuario no puede verlas. Los registros médicos siguen intactos, incluidos expedientes de una clínica que solicita eliminación.
- El portal permite iniciar y consultar solicitudes en `/autonomous-account`, accesible desde `Mi cuenta y privacidad`; la política de privacidad explica que se revisan obligaciones legales de conservación. No se promete borrado inmediato. La app nativa usa la API autenticada desde su confirmación, ya no `mailto:`; las pruebas web, API cookie y bearer pasaron. Versión SwiftUI firmada compilada e instalada en el iPhone 16 Pro Max. La interacción manual del botón en el teléfono sigue sin confirmación.
- Soporte debe revisar manualmente las filas `pending` de `nerve.account_deletion_requests` desde PostgreSQL con acceso autorizado, verificar identidad y custodia clínica, preparar exportación/reasignación cuando aplique y cumplir plazos legales. Solo después de ejecución efectiva y verificada corresponde cambiar `status` a `completed` (con `resolved_at`). Esta implementación registra la **iniciación**, no automatiza la eliminación ni exime una revisión jurídica.
- Apple requiere iniciación de eliminación dentro de la app (guía 5.1.1(v)); en industrias sanitarias puede existir un flujo de verificación. La conservación de expedientes está regulada por NOM-004-SSA3-2012. Estas tareas no constituyen una auditoría legal independiente.
- `next.config.ts` ahora tiene `ignoreBuildErrors:false` para exigir TypeScript correcto en los builds de producción.
