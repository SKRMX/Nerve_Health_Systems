# NERVE — Migración a backend autónomo (sin conservar datos de prueba)

**Estado:** Plan técnico inicial, sin cambios aplicados a producción.  
**Rama de trabajo:** `feature/self-hosted-backend`  
**Proyecto:** Nerve Health Systems (Next.js/React, PostgreSQL, futura app iOS).

## Decisión de alcance

El propietario confirma que el proyecto está en desarrollo y que las cuentas y los datos clínicos existentes son de prueba. **No se migrarán** identidades, contraseñas, sesiones, clínicas, pacientes, expedientes, recetas ni archivos desde Supabase al nuevo sistema.

Autorización de descarte limitada a recursos **exclusivos de NERVE**. No se tocarán bases, volúmenes, respaldos, buckets, secretos ni servicios de Rewindrive, Apordia o RoadFlow.

No se ejecutará borrado de Supabase mientras la web actual dependa de ese servicio. El borrado definitivo se realiza solo después de probar el reemplazo y completar el cambio de producción.

## Estado comprobado (6 de diciembre de 2026)

- Código: `SKRMX/Nerve_Health_Systems`; rama `main` identificada en GitHub.
- Mac mini: proyecto local en `/Users/mauriciocarrizales/Desktop/NERVE/nerve-core`, sin cambios pendientes en la revisión.
- KVM 2 Hostinger: Ubuntu 22.04, 2 vCPU, 8 GiB RAM y ~100 GiB disco; aprox. 3 GiB RAM y 24 GiB disco ocupados en la muestra consultada.
- Supabase: `Nerve Health Systems` figura `ACTIVE_HEALTHY` en la consola conectada; una consulta de metadatos posterior terminó con timeout, por lo que no puede asumirse acceso operativo continuo.
- SSH: un intento automatizado `root@69.62.87.145` desde la Mac mini fue rechazado (`Permission denied`). **No hay acceso SSH validado todavía**. No habilitar accesos públicos por este motivo.
- Dependencia Supabase detectada en el clon local: 29 archivos importan librerías Supabase; 19 usan SSR; 12 invocan operaciones de Auth; 44 usan `.from()`; 5 usan Storage; 1 Realtime; 1 RPC. Estas métricas proceden de búsqueda estática (un mismo archivo puede contarse en varias categorías).
- `supabase_schema.sql` contiene modelos como `clinics`, `users`, `patients`, `appointments`, `medical_records`, `prescriptions`, funciones y políticas ligadas a `auth.uid()`. Hay otros SQL de perfiles, fotos, galería, teleconsulta y pagos.
- NERVE ya depende de diversas integraciones externas para pagos/notificaciones, independientes de Supabase.

## Arquitectura propuesta

```text
NERVE Web (Next.js) ─────┐
                         ├── HTTPS/API propia ──> backend NERVE / KVM 2
NERVE iOS (Capacitor o    │                             │
cliente nativo futuro) ──┘                        Auth Google/Apple
                                                     │
                                               PostgreSQL NERVE
                                                     │
                                         Almacenamiento privado NERVE
```

- **Base de datos:** PostgreSQL en instancia ya gestionada del KVM 2, con **base de datos, usuario y esquema separados** para NERVE. No reutilizar el mismo rol privilegiado de las otras apps.
- **Autenticación:** Better Auth sobre PostgreSQL, con inicio de sesión de Google y Apple; sesiones y permisos gestionados por NERVE. Confirmar flujos web y cliente iOS antes de la implementación definitiva.
- **Autorización multi-tenant:** el servidor obtiene la clínica activa y el rol del usuario desde una sesión verificada; cada consulta filtra por `clinic_id`. No aceptar `clinic_id` del navegador como prueba de autorización. Pruebas negativas entre clínicas obligatorias.
- **Acceso a datos:** eliminar llamadas SQL/REST de Supabase desde el navegador; sustituirlas por endpoints server-side validados. Las suscripciones y webhooks conservarán sus verificaciones propias.
- **Archivos privados:** almacenamiento aislado de NERVE con rutas no públicas, límites de tamaño, verificación de tipos, enlaces temporales o descargas autorizadas y respaldos cifrados.
- **Realtime:** sustituir el único uso de Realtime por polling selectivo o SSE autenticado tras auditar el caso de uso.
- **Seguridad:** cookies `HttpOnly`/`Secure` para web, CSRF/anti-replay para OAuth, validación de firmas/tokens en API iOS, límites de intentos, auditoría de acceso a expedientes, control de secretos y TLS extremo a extremo.
- **Disponibilidad:** healthchecks y alertas; tener un VPS activo **no garantiza** por sí solo disponibilidad ni recuperabilidad. Copias externas cifradas son necesarias.

## Secuencia de ejecución

1. **Inventariar sin tocar datos:** rutas API, modelos, SQL, dependencias de Auth/RPC/Storage/Realtime y configuración del VPS. No imprimir secretos ni datos clínicos.
2. **Preparar acceso de despliegue:** credencial SSH restringida o mecanismo seguro equivalente; documentar rollback. No modificar SSH de los proyectos ajenos.
3. **PostgreSQL NERVE de desarrollo:** nueva base `nerve_dev` aislada, rol de aplicación mínimo, migraciones versionadas y datos sintéticos nuevos. No importar datos de Supabase.
4. **Auth Google/Apple:** implementar Better Auth + OAuth verificando credenciales, callback web, sesiones, invitaciones y roles. Para iOS, diseñar interoperabilidad con Sign in with Apple y APIs autenticadas.
5. **Modelo clínico multi-tenant:** recrear entidades y relaciones con migraciones reproducibles; garantizar aislamiento de organizaciones; agregar tests de autorización.
6. **Rutas y pantallas:** sustituir Auth, consultas `.from()`, RPC `register_tenant`, Storage y Realtime módulo por módulo.
7. **Archivos y pagos:** validar expedientes, fotos, recetas PDF, callbacks, webhooks, URLs firmadas y acceso autorizado.
8. **Pruebas E2E:** registro sin actividad previa, OAuth Google/Apple, invitados, sesiones, reservas públicas, seguridad clínica, pagos, backup/restore y regresiones.
9. **Despliegue progresivo:** probar en staging; actualizar Next.js, DNS/proxy y credenciales sin apagar servicios ajenos. Pruebas de humo y observabilidad.
10. **Retiro de Supabase:** solo cuando no queden importaciones activas ni conexiones de producción, ejecutar limpieza **exclusiva de NERVE** con una lista de recursos identificados y verificados. No conservar los datos de prueba.

## Criterios de aceptación

- Registro y login web funcionando con Google y Apple aun tras más de 7 días sin clientes.
- Una cuenta puede crear su clínica y otra puede entrar mediante invitación.
- Un médico no puede leer expedientes de otra clínica, aun manipulando solicitudes HTTP.
- Ninguna ruta crítica requiere URL/anon key/service role de Supabase.
- No quedan dependencias de Auth, Data API, Storage o Realtime de Supabase en ejecución.
- El usuario puede subir y recuperar fotos/recetas con autorización, sin URL pública permanente.
- Backups cifrados automatizados y prueba de restauración documentada.
- Monitoreo con alertas para caídas, errores de OAuth y fallos de backup.
- Rollback aplicable antes de retirar Supabase.
- Ningún otro proyecto alojado en el KVM 2 resulta alterado.

## Nota de protección

La autorización para eliminar datos de prueba **no es** autorización para eliminar recursos del VPS compartidos, modificar o borrar otras aplicaciones ni exponer la base de datos de NERVE al puerto 5432 públicamente. Nunca ejecutar limpieza en producción sin identificar los recursos exactos y demostrar que NERVE ya no los utiliza.
