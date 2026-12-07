# NERVE Health Systems — auditoría de paridad web ↔ iOS
**Fecha:** 6-7 de diciembre de 2026 · **Ámbito:** NERVE únicamente

## 1. Alcance y criterio
Se comparó el código fuente real de la web tradicional, el nuevo backend autónomo Better Auth/PostgreSQL y la aplicación iOS SwiftUI. Se examinó el video del 6/12 a las 23:00 mostrando ajustes móviles. Se verificaron en staging las operaciones de lectura/escritura con una identidad de prueba y limpieza completa.

- **No se asume** que la presencia de una pantalla equivale a funcionalidad.
- **No se asume** que la web antigua y la app iOS comparten actualmente la misma base de datos.
- Una acción funcional debe producir una respuesta autenticada de NERVE, persistir en PostgreSQL, reflejarse al recargar y mostrar errores reales al usuario.
- La página pública de reservas independiente de assets legacy está activa en `/autonomous-doctor/<slug>` vía Nginx de NERVE; la API oculta médicos sin agenda publicada y la publicación exige datos médicos y horario. La web principal existente permanece intacta.
- No se guardaron ni modificaron datos médicos reales en las pruebas: únicamente un consultorio sintético temporal y registros ficticios eliminados después.

## 2. Arquitectura confirmada
| Capa | Ubicación | Estado / tecnología |
|---|---|---|
| Web previa | \`src/app/dashboard/*\` | Next.js / React; la mayoría de pantallas usan hooks y tablas de Supabase; **no es todavía funcionalmente equivalente** al backend nuevo |
| Login web nuevo | \`src/app/autonomous-login\`, \`autonomous-register\` | Apple/Google mediante Better Auth; onboarding crea clínica privada |
| App iOS nativa | \`native-ios/NERVE\` y \`~/Desktop/NERVE/nerve_ios\` | SwiftUI, Apple/Google, RevenueCat; API HTTPS de NERVE, con diseño independiente |
| Servidor autónomo | \`src/app/api/nerve/*\`, VPS \`127.0.0.1:3002\` | Next.js Node, Better Auth, roles y aislamiento por clínica |
| API pública | \`https://nervehealthsystems.com/api/nerve/\` | Nginx: proxy sólo de esa ruta al backend aislado; web principal no modificada |
| Datos | PostgreSQL **nerve_dev** | Staging aislado, no producción clínica autorizada |
| Suscripciones | RevenueCat | SDK iOS integrado; Test Store para Debug. Cobro comercial y webhooks externos aún no activos |
| Fotos y archivos clínicos | \`/api/nerve/attachments\` | Archivos clínicos privados y autenticados. No equivale a galería pública ni carga de perfil |
| Reservas de pacientes | \`/api/nerve/public/availability\`, \`/book\` | Lógica propia sin cuenta para pacientes; reprogramación e integraciones de pago pendientes |

## 3. Persistencia verificada (sin exponer PII)
La DB mostró 1 clínica, 1 membresía, 1 perfil médico. Campos no vacíos: nombre médico, especialidad, cédula, dirección, teléfono, correo y pie de receta. Antes de la auditoría: sin slug público, sin agenda publicada, sin horario guardado, redes vacías, galería vacía. No había registros de pacientes, citas, notas ni inventario.

Se probaron de extremo a extremo con la API local sobre la misma DB de staging:
- Registro de clínica privada y acceso protegido; rechazo de tokens inválidos.
- Edición y recarga de nombre, especialidad, cédula, universidad, consultorio, horarios, redes y precios.
- Lectura de equipo filtrado por clínica.
- Registro y lectura de inventario y gastos con importes numéricos válidos.
- Creación y listado de pacientes sintéticos, nota médica y prescripción **atómica**.
- Creación, consulta, completado y cancelación **no destructiva** de cita.
- Reportes por periodo y por médico calculados realmente en PostgreSQL, con control de rol; 1 cita ficticia cancelada se contabilizó correctamente.
- Eliminación de todos los registros de QA al terminar: DB siguió con 1 clínica y 1 perfil; 0 registros sintéticos.

## 4. Matriz por módulo
\`Listo API\` = operaciones verificadas en staging; \`Parcial\` = pantalla existe pero aún faltan funciones o proveedor; \`Pendiente\` = no se debe presentar como activo.

| Módulo | Referencia web legacy | iOS / API nueva (tras esta intervención) | Paridad |
|---|---|---|---|
| Acceso | Email y roles legacy; nuevo /autonomous-login Apple/Google | Apple nativo + Better Auth HTTPS, sesión en Keychain; Google requiere OAuth de NERVE | Parcial |
| Inicio / Dashboard | KPIs, gráficas, notificaciones | Resumen SwiftUI; falta detalle y equivalencia total de métricas | Parcial |
| Agenda | Calendario, pacientes, editar/confirmar/cancelar | Crear, listar y cambiar estados por API tenant-scoped; cancelar sin borrar. Reminders no se envían sin proveedor | Listo API, UI parcial |
| Pacientes | Crear, buscar, ver, editar | API creada, lectura/edición; alcance de formularios menor que la web | Parcial |
| Expedientes | Historial, notas extensas, receta, PDF, adjuntos | Notas, medicamentos y PDF nativo; transacción de nota + receta; adjuntos clínicos avanzados aún parciales | Parcial |
| Médico y clínica | Datos completos de profesional, clínica, recetario | Campos persistentes y validación de guardados; errores visibles | Listo API, UI parcial |
| Horarios | Días, duración, descansos, disponibilidad | Días, duración y descanso configurables y **recargados del servidor** | Listo API |
| Reserva pública | Página del médico y booking sin cuenta | Endpoints de disponibilidad y reserva ya existen; página autónoma sin dependencia de assets legacy añadida, falta validar publicación completa | Parcial |
| Redes sociales | Página web, Instagram/Facebook, varios enlaces | Guardado y recarga de enlaces validados | Listo API, UI parcial |
| Galería y avatar | Upload público, fotos/flyers | Botones deshabilitados porque aún falta almacenamiento público seguro en API nueva | Pendiente |
| Teleconsulta | URL, tarifas, Jitsi, avisos | Ajustes boolean + precios persistentes; videollamada y entrega de enlace por proveedor requieren verificación | Parcial |
| WhatsApp / Evolution | QR, instancia, recordatorios de línea del doctor | Número configurable; se retiró falso estado "sincronizado" y avisos automáticos no confirmados | Pendiente |
| Inventario | Stock, SKU, precios, alertas | Listar y crear stock reales. Edición, borrado, importación y alertas completas faltan | Parcial |
| Finanzas | Ingresos, gastos, exportación, métodos de cobro | Gastos reales, suma y exportación CSV; sin conciliación Stripe/MP ni cobros activos | Parcial |
| Reportes | Periodos actual/anterior/últimos tres, estadísticas por médico | API de reportes por clínica, periodos, desglose por médico, progreso y CSV; gráficas avanzadas pendientes | Parcial avanzada |
| Equipo | Altas, perfiles y permisos | Consulta real de colaboradores por clínica; altas y roles no implementados | Parcial |
| Suscripción | Checkout y planes web legacy | RevenueCat Test Store / entitlement, productos comerciales no operativos | Parcial |
| Asistente IA | Concepto de asistente | Respuestas médicas de demostración eliminadas; sin proveedor clínico real | Pendiente |
| Superadmin | Panel global web | No portar indiscriminadamente: permisos privilegiados y panel nativo separados | Pendiente |

## 5. Errores detectados y corregidos
1. La app cerraba sheets incluso si un PATCH devolvía error; ahora sólo cierra tras un \`Bool\` de éxito y muestra error.
2. API de inventario exigía \`stock/sku/sale_price\`, mientras iOS enviaba \`quantity/category/price\`: datos corregidos.
3. API de finanzas usa \`clinic_expenses\` y moneda decimal; iOS mostraba ingresos hipotéticos y “pagos sincronizados”. Sustituido por gastos auténticos y exportación.
4. Notas + medicamentos podían guardarse sólo parcialmente: ahora un único commit transaccional en backend, PDF posterior.
5. Cambios de cita y eliminación no tenían ruta específica; ruta /appointments/[id] nueva, soft-cancel seguro con auditoría.
6. El cliente trataba cualquier fallo al leer el perfil como consultorio inexistente: reparado anteriormente.
7. WhatsApp e IA mostraban resultados no verificados: se eliminaron estados simulados.
8. Falta carga de fotos/galería pública: se deshabilitaron las acciones falsas hasta disponer de storage diseñado para público.
9. Al editar horarios se escribían horas de descanso fijas y no se recargaban: persistencia corregida.
10. La web legacy y la base PostgreSQL nueva tienen modelos y proveedores diferentes: la paridad precisa converger ambos, no sólo clonar su aspecto.

## 6. Prioridades pendientes para paridad completa
**P0 / antes de producción médica:** pruebas manuales de cada módulo en iPhone, OAuth Google, control de acceso por rol, revisión de seguridad de archivos clínicos, privacidad/retención/cifrado/cumplimiento, navegación de errores, backup/restore y políticas Apple.

**P1 / operaciones esenciales:** paridad completa de Agenda (edición de hora, búsqueda, filtros), Pacientes (más campos, borrar solo con política apropiada), Inventario (editar/borrar/alertas), Reportes y Equipo (invitaciones, roles), galería pública y WhatsApp QR/Evolution con confirmación real.

**P2 / integraciones comerciales y médicas:** Stripe/MP Connect/split y webhooks reales; RevenueCat en tiendas; videollamadas y recordatorios validados; asistente clínico con privacidad, pruebas y política de uso.

## 7. Límites
- El objetivo de esta fase es paridad de operaciones que la API **sí soporta**, no habilitar cobros inexistentes, inventar diagnósticos o mover datos médicos a un sitio público.
- Un flujo web legacy basado en Supabase no se puede declarar sincronizado con PostgreSQL sin migración de API, sesiones y datos.
- Los controles y fichas que todavía requieran sistemas externos permanecerán señalizados como pendientes, no como conectados.
- No se tocaron carpetas, credenciales ni suscripciones de otros proyectos.

## 8. Auditoría adicional de código y rediseño nativo — 7 de diciembre de 2026

**Método de comprobación:** Se reabrieron los archivos del repositorio exacto \`SKRMX/Nerve_Health_Systems\` (rama \`feature/self-hosted-backend\`), incluidos los módulos web de Agenda, Pacientes, Expedientes, Inventario, Finanzas, Equipo, Reportes y Configuración, y los archivos \`native-ios/NERVE/Views/Main/*\`. La sesión remota de Mac mini y el navegador autenticado no estaban disponibles durante esta pasada. Por tanto, **la revisión adicional es de código, no un recorrido interactivo de una cuenta web nueva**, y los cambios en GitHub **todavía no equivalen a instalación ni despliegue del VPS**.

### Cambios de código en la rama de desarrollo

- **Ajustes de SwiftUI rediseñado:** se quitaron las pestañas horizontales que cortaban los títulos. Las opciones se muestran en grupos verticales de Consultorio, Recetas y documentos, Gestión del consultorio, Cuenta y facturación, y legales al final. Se conservaron las 18 rutas de configuración que sí corresponden a funciones existentes. La tarjeta de suscripción es compacta y evita presentar datos no verificados como renovaciones reales.
- **Se eliminó "Nerve AI":** no quedan tarjetas, navegación a ese módulo ni la falsa pantalla de asistente clínico en \`PerfilView.swift\`. El resto de pantallas principales tampoco contiene esa marca.
- **Vista previa real de receta:** \`PrescriptionPreviewSheet\` ahora presenta el resultado de \`PrescriptionPDFHelper.generatePrescriptionPDF\` dentro de \`PDFKit\`, no texto SwiftUI y un medicamento de ejemplo copiado. Se ofrecen imprimir, compartir PDF y actualizar. La previsualización genera un documento visiblemente marcado como muestra no válida. El generador incorporó estilos clásico, moderno y minimalista y tamaño media carta; más pruebas visuales necesarias en iPhone para recetas largas.
- **Inventario:** nueva API \`PATCH/DELETE /api/nerve/inventory/[id]\` limitada por \`clinic_id\` y roles \`admin/doctor\`, con registro en \`nerve.audit_log\`. El móvil añade edición, confirmación para eliminar, stock mínimo, precio de compra/venta, valoración y resumen de escasez. La versión web tiene estas operaciones en Supabase; la nueva API las aproxima en PostgreSQL.
- **Verificación de contratos:** \`tests/autonomous/native-settings-parity-contract.test.mjs\` comprueba que los controles de Ajustes, el visor PDF y las rutas de inventario no retrocedan a marcadores falsos. También se creó \`.github/workflows/nerve-ios-verify.yml\` para intentar compilar iOS en un runner macOS cuando la Mac mini no esté conectada.

### Paridad exacta aún pendiente

| Área web original | Operaciones web comprobadas en código | Estado nativo / nuevo backend |
|---|---|---|
| Agenda | Navegación entre periodos, alta de cita, cambio de horario, vincular paciente, registro rápido, completar/eliminar, notificaciones | Alta, listado, cambios de estado y cancelación en PostgreSQL; **reprogramar, triage y notificaciones todavía no equivalentes** |
| Pacientes | Alta, edición, búsqueda, expediente, agendar y borrar | Alta, edición y búsqueda ya presentes; borrar y navegación cruzada aún por validar |
| Expedientes | Notas, recetas, fotos clínicas, QR para subir fotos, seguimiento y costos | Notas y receta atómica, PDF nativo; **fotos/QR, seguimiento y consumos de inventario pendientes** |
| Inventario | Alta, edición, baja, filtros, valor y alertas | Código nuevo equivalente para CRUD y métricas; **sin compilar, probar en dispositivo o desplegar la API nueva aún** |
| Finanzas | Gastos, ingresos, comisiones, proyecciones, transacciones | Gastos reales y exportación; **no hay cobros verificados ni conciliación bancaria** |
| Equipo | Alta/invitación, roles, activar/desactivar | Consulta de colaboradores por clínica; **invitaciones y cambios de roles pendientes del diseño de identidad Apple/Google** |
| Reportes | Periodos y estadísticas de médicos | API y vista móvil con periodos, métricas y CSV; revisión de permisos y exactitud pendiente en dispositivo |
| Configuración | Datos profesionales, recetas, horarios, WhatsApp, imagen, mapa, galería, teleconsulta, cobros | Pantallas nativas expuestas; campos relevantes persistidos. **Integraciones WhatsApp, galería, fotos, cobros y teleconsulta requieren implementación real** |
| Suscripciones | Planes, cancelación y facturación legacy | RevenueCat/Test Store; **todavía sin reconciliar la facturación web ni producción** |

### Criterio de salida obligatorio

1. Restaurar conexión con Mac mini y recopilar build y pruebas visuales del iPhone 16 Pro Max.
2. Ejecutar pruebas autenticadas de la nueva API con cuentas y clínicas sintéticas aisladas, sin datos reales; verificar aislamiento y rollback.
3. Desplegar exclusivamente los cambios verificados de NERVE al servicio \`nerve-autonomous-staging\`, con copia previa y chequeo de salud; no tocar la web principal por accidente.
4. Instalar **sobre** \`com.nervehealth.app\`, sin borrar la sesión, y recorrer físicamente todas las opciones, con captura de PDF y de cambios persistidos.
5. Para verdadera paridad comercial, migrar los flujos web legacy de Supabase a la API PostgreSQL y resolver OAuth Google, WhatsApp Evolution, galería de archivos públicos, roles/invitaciones y cobros reales. Hasta entonces no anunciar 100% de equivalencia ni producción clínica.



## 9. Reprogramación de agenda móvil — 7 de diciembre de 2026

Se añadió edición de citas existentes desde el menú de tres puntos en la agenda nativa:
- Elegir día y hora; conservar duración de la cita; editar motivo y notas internas.
- `PATCH /api/nerve/appointments/[id]` autentica rol, clínica y médico, valida fecha futura, duración entre 5 minutos y 8 horas; no modifica pagos ni pacientes; registra la reprogramación en `nerve.audit_log`.
- El índice de exclusión `nerve_appointments_no_overlap` de PostgreSQL rechaza colisiones por médico; se verifica el rechazo de intervalos invertidos.
- No se simula el envío de WhatsApp ni la confirmación por Evolution; se informa expresamente que las notificaciones automáticas siguen pendientes.
- `oauth-onboarding-profile.test.mjs` superó la prueba de creación, lectura, reprogramación, completado, cancelación y limpieza con datos ficticios.
- El código SwiftUI compiló con Xcode 27.2, destino iPhone 16 Pro Max. La instalación final y publicación del endpoint se documentan por separado.

La paridad general todavía no es 100%: permanecen pendientes las integraciones y los módulos enumerados en las secciones anteriores.

## 10. Continuación verificada en Mac mini — 7 de diciembre de 2026

**Esta sección sustituye los estados provisionales de las secciones 8–9** respecto a compilación, instalación y despliegue.

- Se restauró la conexión remota con Mac mini y se aplicó fast-forward al código de NERVE de la rama \`feature/self-hosted-backend\`. Se copiaron los archivos SwiftUI al proyecto nativo \`~/Desktop/NERVE/nerve_ios\`, con copia anterior en \`~/Desktop/NERVE/nerve-ios-backups/20261207_0812\`. No se tocaron otros proyectos.
- Ajustes rediseñado, tarjeta de suscripción menos invasiva, Nerve AI retirado, visor PDFKit de recetas reales y edición/eliminación de inventario: **build nativo Xcode 27.2 satisfactorio**.
- La API \`PATCH/DELETE /api/nerve/inventory/[id]\` se desplegó exclusivamente en \`nerve-autonomous-staging.service\`. La petición sin sesión obtuvo \`401\`.
- El nuevo formulario de **reprogramación de Agenda** se compiló con Xcode 27.2, se subió a GitHub en el commit \`abd7543\` y se desplegó al mismo backend de NERVE. Validación \`PATCH\` sin sesión: \`401\`; salud HTTPS: \`200\`.
- Pruebas SQL y HTTP sobre el PostgreSQL **nerve_dev**: aislamiento entre clínicas, reservas públicas, rechazo de empalmes, CRUD de inventario y validación, notas/prescripciones transaccionales, agenda y reprogramación, reportes. Todas las pruebas usadas en esta tanda pasaron y limpiaron los registros sintéticos. Estado posterior: **1 clínica, 0 pacientes, 0 citas**.
- La app \`com.nervehealth.app\` se **instaló in situ** en el iPhone 16 Pro Max, finalmente usando transporte \`localNetwork\` (Wi‑Fi) en el segundo despliegue. La instalación concluyó correctamente; el lanzamiento remoto quedó esperando al teléfono y se canceló esa solicitud, por lo que **no equivale a una prueba manual de interfaz completada**. Abrir y recorrer la app manualmente cuando el teléfono esté desbloqueado.
- El servicio existente y la web principal siguieron separados; hay backups VPS de \`.next\` y commit previo en \`/opt/nerve-backups/nerve-ios-parity-20261207\` y \`/opt/nerve-backups/nerve-agenda-20261207\`.

### Pendientes que no deben marcarse como completados

1. Comparación visual real en iPhone de Ajustes, PDF (incluida media carta) y formulario de reprogramación con la web.
2. Pruebas de autenticación Google OAuth completo y notificaciones por Evolution API.
3. Fotos públicas/galería y fotografías clínicas por QR; permisos y privacidad.
4. Invitaciones de equipo con identidad Apple/Google, roles y cancelación de acceso.
5. Conciliación de ingresos, cobros de cita, reparto de comisiones, suscripción y eventos de facturación reales.
6. Migración de las páginas administrativas de web legacy desde consultas Supabase hacia la API PostgreSQL para conseguir datos sincronizados y paridad total.
7. Auditoría de seguridad clínica y cumplimiento antes de operar con información de pacientes reales.

**Estado objetivo no alcanzado:** tener cada función web operativa con la misma API en iOS y web; las capacidades enumeradas siguen siendo pendientes, aunque la actualización móvil y las operaciones esenciales de prueba estén implementadas.
