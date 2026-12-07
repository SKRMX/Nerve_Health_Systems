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
