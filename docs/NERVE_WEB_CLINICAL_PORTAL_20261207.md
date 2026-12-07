# NERVE Web autónoma — consolidación del flujo clínico
Fecha: 2026-12-07

## Objetivo
Sustituir el panel técnico mínimo por una experiencia real de consultorio sin regresar a Supabase ni trasladar expedientes a una segunda base. Rutas bajo `/autonomous-dashboard` con la sesión Better Auth y datos en PostgreSQL NERVE autónomo.

## Módulos implementados
- **Inicio:** KPIs de pacientes/citas del día, agenda próxima, actividad de siete días y accesos al expediente.
- **Agenda:** calendario semanal, lista de consultas, filtro por fecha, altas con pacientes y médico, modalidades, cambios de estado y acceso a historial. Nuevo `GET /api/nerve/doctors` solo entrega profesionales activos de la clínica para que recepción pueda programar. Creación y reprogramación usan bloqueo transaccional de horario por médico, rechazando colisiones (409).
- **Pacientes:** alta, búsqueda y edición, contacto y fecha de nacimiento, ficha persistente.
- **Expedientes:** notas clínicas, diagnósticos y medicamentos guardados transaccionalmente con la nota; vista por paciente y explorador de registros.
- **Recetas:** registro y consulta de medicamentos e indicaciones, vinculados a pacientes.
- **Archivos clínicos:** listado y carga privada, con las validaciones existentes en backend.
- **Inventario:** lectura en plan Inicio; alta/edición con plan permitido.
- **Finanzas y reportes:** interfaz para planes/roles habilitados, guardias efectivas en la API.
- **Configuración:** perfil profesional, cédula, localización, horarios, slug y reservas públicas; publicación exige datos completos.
- **Mi plan:** muestra estado verificado por servidor, sin activar ventas o cargos inexistentes.
- **Clínica:** enlace al dashboard separado si plan verificado `clinic` y rol `admin`.

## Seguridad y compatibilidad
- No se usa `@/lib/supabase` ni sesiones Supabase en el nuevo portal.
- Pacientes, citas y documentos se consultan por las APIs `/api/nerve/` existentes, conservando la misma identidad, tenant y PostgreSQL.
- Las acciones y respuestas verifican la sesión, rol y plan en el servidor. El menú no se considera control de acceso.
- Se omite la eliminación de pacientes desde la UI para no borrar accidentalmente documentación clínica.
- No se procesan cobros de suscripciones o citas en esta iteración.
- No se promete el envío de mensajes de WhatsApp ni el funcionamiento de teleconsulta mientras las integraciones no estén activas.
- La nueva app iOS puede seguir usando otro entorno; no declarar sincronización iOS/web sin verificar la conexión al mismo backend.

## Pruebas esperadas para desplegar
1. `npx tsc --noEmit` y ESLint sobre archivos nuevos y APIs modificadas.
2. `node --test tests/autonomous/portal-ui-contract.test.mjs` y tests de políticas de plan.
3. Construir la versión nueva en directorio separado en el VPS, con las mismas variables y conexión a PostgreSQL **sin migrar ni modificar la BD**.
4. Comprobar páginas, OAuth de Google y Apple, denegación anónima, API de salud y sitio heredado.
5. Cambiar solo Nginx del subdominio app a la versión nueva, con backup del vhost y posibilidad inmediata de volver al puerto anterior.
6. Validar desde el navegador una sesión real, persistencia de pacientes existentes, creación de cita, expediente, receta y logout.

## Pendientes separados
- Suscripciones comerciales reales RevenueCat/App Store Connect.
- Integraciones de pagos y transferencias a profesionales.
- Invitación segura de nuevos médicos y recepción.
- Controles clínicos granulares de acceso por médico/ámbito cuando existan varias cuentas activas.
- Sincronización verificada y builds nuevos de iOS hacia el entorno de producción.


## Verificación posterior al despliegue (2026-12-07)

PUBLICADO: https://app.nervehealthsystems.com/autonomous-dashboard en commit 428d955. El servicio activo de NERVE app es PM2 nerve-autonomous-canary en 127.0.0.1:3005; el servicio anterior nerve-autonomous continúa en 127.0.0.1:3004 como respaldo. Solo el vhost app.nervehealthsystems.com cambió de puerto 3004 a 3005. Su configuración previa se conserva en /root/nerve-backups/app.nervehealthsystems.com.before-clinical-portal.20261207.conf.

Se generó una copia pg_dump -Fc antes de cambiar el tráfico, guardada en /root/nerve-backups/nerve_autonomous_before_web_portal_20261207.dump, modo 0600. Verificación antes/después: 2 pacientes, 2 usuarios, 0 citas y 0 expedientes. No se restauró la BD ni se añadieron registros ficticios. No restaurar este respaldo encima de la BD vigente sin un procedimiento aprobado.

Comprobaciones: Next.js build 0, TypeScript y ESLint OK, 5 pruebas de contrato OK, políticas por plan OK, 13 rutas nuevas con HTTP 200, endpoints clínicos sin sesión con HTTP 401, bloqueos de API heredada con HTTP 404, inicio OAuth Google y Apple con HTTP 200, destino de autorización y callback correctos y cookies Secure/HttpOnly. El sitio principal nervehealthsystems.com mantiene HTTP 200 y TLS correcto. La configuración Nginx pasó nginx -t.

Reversión del frontend (no de la BD): reemplazar exclusivamente el vhost de app con el archivo .conf de backup y ejecutar nginx -t y systemctl reload nginx. El servicio anterior del puerto 3004 permanece activo. No alterar las aplicaciones anteriores de NERVE ni los datos clínicos para revertir la interfaz.

PENDIENTE DE PRUEBA REAL: volver a entrar con Google y Apple y confirmar carga del paciente ya registrado, creación real de citas, historial, recetas, archivos, navegación móvil y permisos de otros roles/planes. Pendientes de integración: pagos de consultas, compras RevenueCat, avisos externos de WhatsApp, teleconsulta y conexión efectiva con la app iOS. No afirmar que esos servicios funcionan porque ya aparezcan en un menú.
