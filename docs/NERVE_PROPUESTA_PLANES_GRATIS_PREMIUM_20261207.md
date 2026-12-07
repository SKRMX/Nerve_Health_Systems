# NERVE · Propuesta de modelo gratuito y de suscripción
**7 de diciembre de 2026 · Propuesta comercial para validar; NO es política de cobros implementada.**

## Objetivo

NERVE es un sistema de **gestión del médico**, no una app de pacientes. Los pacientes reservan sin iniciar sesión en las páginas públicas de los médicos. El plan gratuito debe conseguir que los médicos confíen en NERVE y mantengan su consulta operativa; se cobra por ahorro de tiempo, automatizaciones, presentación premium y coordinación de equipos.

**Decisión de experiencia ya implementada**: retirar del dashboard iOS la tarjeta insistente de suscripción y la mención de $149/mes no verificada. La sección "Planes" permanece en Perfil → Cuenta y facturación. Se retiran también las alertas ficticias de suscripción, pagos bancarios y WhatsApp. No se ha activado ningún bloqueo de funciones ni cobro nuevo.

## Niveles sugeridos (precios tentativos MXN)

| Función | NERVE Inicio · Gratis | NERVE Profesional · **$249/mes** | NERVE Clínica · **$1,999/mes** |
|---|---|---|---|
| Profesionales | 1 | 1 | Hasta 10, extra por definir |
| Agenda manual | Ilimitada | Ilimitada | Compartida por equipo |
| Pacientes, notas y lectura de expedientes | Incluidos | Incluidos | Incluidos |
| Generación de recetas PDF básicas | Incluida | Incluida | Incluida |
| Página pública de reservas sin cuenta de paciente | Plantilla NERVE estándar | Personalización completa | Identidad de clínica, varios médicos |
| Reservas online | Sin límite inicial mientras validamos costos | Sin límite de reservas (uso razonable) | Varios médicos |
| Imagen del doctor/galería pública | Básica | Galería, branding y flyers | Galerías por profesional |
| Plantillas de receta | Básica | Estilos, membrete, media carta, firma | Igual, por médico |
| Inventario | Consulta simple | CRUD, alertas, métricas | Compartido, permisos |
| Finanzas | Resumen manual básico | Gastos y reportes avanzados | Indicadores por médico y clínica |
| Reportes | Contadores del día | Periodos, exportación y métricas | Comparativos multi-médico |
| Equipo/roles | — | — | Recepción, roles y accesos |
| Notificaciones por WhatsApp | — | Complemento por volumen | Complemento por volumen |
| Cobro de citas en línea | — | Integración de pagos, tarifas transaccionales aparte | Integración de pagos, tarifas aparte |
| Teleconsulta | — | Cuando haya integración funcional y permisos | Cuando haya integración funcional y permisos |

**IMPORTANTE**: los nombres, importes y beneficios arriba son **propuesta, no productos activos**. No deben mostrarse como cargos disponibles ni prometerse en la App Store hasta completar las funciones, aprobación comercial y configuración en RevenueCat / App Store Connect. En particular, Google OAuth, Evolution API, fotos, equipo multiusuario, conciliación bancaria y teleconsulta todavía tienen pendientes de implementación.

**Precio de entrada propuesto**: primeros 100 médicos, Profesional a **$149 MXN/mes durante los primeros 12 meses**; precio de lista **$249 MXN/mes** desde el lanzamiento validado. Se requiere decidir cómo representar la oferta en App Store Connect/RevenueCat y sus condiciones antes de publicarla. No fijar $149 como precio en código: leerlo de los productos reales de la tienda.

## Por qué estos beneficios pueden generar ingresos recurrentes

- **Gratis, sin trucos**: un médico puede usar Agenda, pacientes, notas y recetas básicas para confiar en NERVE. No penalizar una urgencia clínica limitando el acceso a un expediente o receta existentes.
- **Profesional**: cobra por página más útil para captar pacientes, branding profesional, menores tareas administrativas, herramientas financieras, inventario y reportes.
- **Clínica**: cobra por colaboración con permisos; quien administra una clínica tiene un beneficio medible de coordinación.
- **WhatsApp separado**: Evolution API y el número del doctor pueden generar costos de infraestructura, proveedor y mensajería. No prometer mensajes "ilimitados" ni QR/recordatorios hasta validar la integración y las políticas aplicables.
- **Pagos de consulta separados**: el cobro al paciente por un servicio médico, con comisiones/procesamiento, no equivale a la suscripción al software. RevenueCat no reemplaza la división de pagos al médico; evaluar Stripe Connect/Mercado Pago Split cuando estén funcionales.

## Referencias públicas a diciembre de 2026

1. AgendaPro Individual: **$299 MXN/mes + IVA**, con agenda online, sitio de citas, recordatorios, cobro de citas, ingresos/gastos. WhatsApp desde **$100 MXN/mes + IVA** por 50 mensajes. https://agendapro.com/mx/planes
2. Doctoralia Practice: **$720 MXN/mes + IVA, facturado anualmente**; otros planes superiores según funcionalidades. https://pro.doctoralia.com.mx/precios/medicos-y-especialistas
3. Nimbo estructura la oferta mediante módulos de CRM, Clinical y ERP, sin precios fijos públicos. https://www.nimbo-x.com/precios?lang=MX
4. Apple exige revelar los beneficios de una suscripción; SaaS y otras funcionalidades digitales de iOS pueden requerir In-App Purchase. Consultas médicas interpersonales en tiempo real pueden usar otros medios de pago bajo la sección 3.1.3(d), pero eso **no implica** una exención general para el SaaS del doctor. https://developer.apple.com/app-store/review/guidelines/

## Política de datos y cobros

- Nunca bloquear la **lectura y exportación de expedientes ya registrados** por una suscripción caducada.
- Separar perfiles gratuitos de privilegios de equipo en el backend; no basta ocultar botones de SwiftUI.
- Antes de activar restricciones: hacer pruebas con cuentas de distintos planes y diferentes clínicas, probar restaurar compras, caducidad, cancelación y reconciliación RevenueCat↔PostgreSQL↔web.
- Ningún porcentaje de "ahorro de citas" o "ingresos" se promete sin datos reales de NERVE. El dashboard no debe sumar automáticamente consultas a una tarifa ficticia.
- La experiencia pública del paciente no debe mostrar la suscripción del médico.

## Implementación en iOS de esta fase

- Se quita por completo la tarjeta de suscripción del dashboard.
- En el centro de notificaciones no se muestran falsos pagos ni recordatorios de WhatsApp.
- Se cancela la notificación local genérica de "prueba terminada; paga para acceder a expedientes".
- Se conserva Planes dentro de Perfil; las prestaciones y los precios todavía **no se imponen como política de producto**.
- Se elimina el ingreso estimado de $600 por cita del dashboard; solo se suman importes marcados como "pagado", identificados como registros, **no conciliación bancaria**.

## Decisiones comerciales por cerrar

1. Precio Profesional de lista y promoción fundacional ($249 / $149, sugeridos).
2. Plan Clínica acordado: hasta 10 médicos por $1,999 MXN/mes. Anual propuesto: $19,990 MXN.
3. Qué nivel de galería, branding, soporte e indicadores estará realmente listo al lanzar.
4. WhatsApp: proveedor, costo real por evento, opt-in y precios por paquete; evitar costos variables ilimitados.
5. Cómo sincronizar derechos de acceso desde compras App Store a web, respetando las pautas de Apple.
6. Cómo garantizar custodia/seguridad/retención y portabilidad de datos clínicos conforme al ámbito legal mexicano.

**Estado**: propuesta para discusión. No hay clientes o cobros comerciales existentes que deban migrarse; NERVE está todavía en pruebas.
