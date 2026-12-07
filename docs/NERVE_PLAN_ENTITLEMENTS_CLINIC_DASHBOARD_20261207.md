# NERVE · Planes, permisos y Dashboard Clínica (7 de diciembre de 2026)

## Estado verificado: implementación en rama de desarrollo, NO desplegada
Implementado en `feature/self-hosted-backend` (Mac mini) y la app nativa local `~/Desktop/NERVE/nerve_ios`. **NO se ha activado cobro, webhook de producción ni se ha hecho despliegue a la web pública.**

La propuesta comercial más reciente sigue SIN aprobar: Inicio gratis, Profesional $249 MXN/mes, Clínica $1,999 MXN/mes hasta 10 médicos; la posible promoción fundacional $149 es tentativa. Ninguna de esas cifras está fijada en el código o presentada como oferta vigente. App Store Connect carece de productos reales, así que RevenueCat hoy solo tiene productos Test Store.

## Política técnica implementada
- `src/lib/autonomous/plans.ts`: el servidor calcula **free | professional | clinic** desde `nerve.revenuecat_clinic_state`, exigiendo `subscription_status='active'`, `period_end` válido y no vencido y `entitlement_key` reconocido.
- No confía en el campo heredado `public.clinics.subscription_tier` ni en preferencias de cliente para autorizar funciones.
- Inicio (gratis): agenda, pacientes, expedientes clínicos, recetas básicas, página de reservas, consulta de inventario. Nunca retirar lectura de registros médicos por falta de pago.
- Profesional: CRUD de inventario, gastos/finanzas, reportes avanzados de **su propio médico**, personalización de galería, redes, recetas y perfil.
- Clínica: lo anterior, sumado a reportes consolidados entre médicos, administración de personal y Dashboard de Clínica. El acceso a panel multi-médico exige **rol admin y plan clinic verificado**.
- `GET /api/nerve/plan`: devuelve plan verificado, límites, capacidades y rol del usuario autenticado, con `Cache-Control: private, no-store`.
- Rutas protegidas en el backend: inventario POST/PATCH/DELETE, gastos GET/POST, reportes, equipo GET/PATCH, personalización de perfil y dashboard.
- `PATCH /api/nerve/team/[id]` activa/desactiva solamente médicos y recepción de la propia clínica; utiliza bloqueo de fila de clínica para limitar **10 médicos activos** incluso con solicitudes concurrentes; no permite desactivar administradores ni auto-desactivación.
- El límite de 3 corresponde a la **propuesta comercial actual**; aún no hay soporte de cobro por asientos extras. No permite invitar personal nuevo porque falta completar el onboarding autenticado y la vinculación segura.
- Los médicos normales no reciben reportes multi-médico ni listado administrativo por pertenecer a la misma clínica.

## Dashboard de Clínica
- API `GET /api/nerve/clinic/dashboard?from=AAAA-MM-DD&to=AAAA-MM-DD`; `to` es exclusiva, periodo máximo 190 días.
- KPIs: consultas, atendidas/canceladas, médicos y recepcionistas activos, pacientes, gastos y pagos **registrados** (no conciliados).
- Desglose por médico: especialidad/estado, citas, consultas completadas y canceladas, pacientes únicos, pagos registrados y tasa de atención.
- Vista web privada `/autonomous-clinic` con tabla, filtros de fechas y activación/suspensión de personal.
- App iOS SwiftUI: `MainTabView` muestra `ClinicAdministrationView` como pestaña de Inicio solo a administradores con plan clinic verificado; resto ve dashboard individual. Pantalla nativa con indicadores, desglose y periodos 7/30/90 días.
- Perfil iOS muestra acceso informado por servidor y dirige a Planes desde herramientas restringidas. RevenueCat sigue gestionando compras y restauración desde su SDK.

## Pruebas
- `./node_modules/.bin/tsc --noEmit` ✅
- `node tests/autonomous/plan-policy.test.mjs` ✅ (free, solo, clinic, vencimiento, feature flags y límites).
- `node --env-file=.env.autonomous.local tests/autonomous/subscription-clinic-integration.test.mjs` ✅: simulación real de dos clínicas, free/pro/clinic, privacidad de reportes, personal, caducidad y acceso a expedientes; datos sintéticos limpiados.
- `node --env-file=.env.autonomous.local tests/autonomous/revenuecat-webhook.test.mjs` ✅ antes de los últimos cambios de UI.
- `node --env-file=.env.autonomous.local --test tests/autonomous/db-security.test.mjs tests/autonomous/public-booking.test.mjs` ✅ antes de los últimos cambios de UI.
- `xcodebuild ... -configuration Debug -sdk iphonesimulator ... CODE_SIGNING_ALLOWED=NO build` ✅ después de los cambios nativos.
- `npm run build` ✅ build completo (59 páginas generadas), usando el entorno PostgreSQL de desarrollo NERVE más variables Supabase **sintéticas exclusivamente para compilar** la capa heredada. No equivale a despliegue ni prueba de producción.

## Pendiente para comercialización y despliegue
1. Aprobar oferta, disponibilidad y precios; configurar productos y credenciales reales en App Store Connect y RevenueCat sin tocar las apps ajenas a NERVE.
2. Preparar backend HTTPS final, verificación real de webhook RevenueCat, asociación de compras a Better Auth, entornos separados, restauración, renovación, caducidad y reconciliación. El webhook configurado continúa DESACTIVADO.
3. Completar invitaciones de personal con Better Auth y controles de autorización por usuario para clínicos; pruebas con múltiples cuentas, clínicas y roles.
4. Terminar integración de cobro de consultas médicas por medios externos compatibles (RevenueCat gestiona el SaaS, no transfiere pagos a médicos).
5. Verificar compilación de producción completa, migración del frontend heredado al backend autónomo, despliegue gradual y pruebas en iPhone físico.

**No activar controles nuevos ni el webhook en producción antes de estas comprobaciones.**
