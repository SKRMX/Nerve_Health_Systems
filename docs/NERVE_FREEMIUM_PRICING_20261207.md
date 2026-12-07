# NERVE Freemium — propuesta comercial y política técnica (2026-12-07)

## Precios propuestos, sujetos a validación con las tiendas
- NERVE Inicio: $0 MXN. Un médico: agenda interna, pacientes, expedientes, notas clínicas y recetas básicas. Sin reservas públicas, video, recordatorios automáticos, inventario editable, finanzas ni reportes premium.
- NERVE Profesional: $249 MXN/mes o $2,490 MXN/año (equivalente $207.50/mes), un médico. Reservas públicas sin cobro a pacientes, teleconsulta, recordatorios cuando se configure el proveedor, inventario editable, finanzas y reportes.
- NERVE Clínica: $1,999 MXN/mes o $19,990 MXN/año (equivalente $1,665.83/mes, propuesta de dos mensualidades gratis). Hasta diez médicos, administración de equipo y Dashboard Clínica, con funciones de Profesional.
- Son precios de propuesta, no facturación vigente; requieren productos reales, impuestos, políticas de cancelación y pruebas. NERVE no cobra por cada reserva de paciente.

## Reservas públicas
- Reservas web solo con plan Profesional o Clínica verificado y perfil médico habilitado.
- Nombre, correo válido y teléfono mexicano de 10 dígitos (o +52) obligatorios.
- Máximo dos reservas completadas por día calendario de México por correo O por teléfono en toda NERVE, y máximo dos para el mismo día de atención.
- Máximo cinco intentos por 15 minutos por IP, email O teléfono; hashes HMAC y bloqueos de PostgreSQL en orden estable para evitar concurrencia.
- No guardar los identificadores en claro en el registro antiabuso; el expediente clínico conserva los datos de contacto legítimos.
- No cobrar consultas, anticipos, comisiones de plataforma ni procesar pagos de pacientes.
- La cuota no prueba la propiedad del email o teléfono; más adelante se requiere verificación OTP/CAPTCHA y política de conservación de los fingerprints.

## RevenueCat
- Entitlements previstos: `nerve_solo` para Profesional, `nerve_clinic` para Clínica.
- SKUs propuestos: `com.nervehealth.professional.monthly`, `com.nervehealth.professional.annual`, `com.nervehealth.clinic.monthly`, `com.nervehealth.clinic.annual`.
- No activar cobros ni webhook hasta configurar productos reales, suscripción web, compras iOS, pruebas de restauración/renovación y firma/identidad.

## Costos de almacenamiento controlados
- Plan gratuito: lectura de archivos clínicos ya existentes; sin nuevas cargas de archivos para no generar costos inesperados. El expediente y las recetas de texto continúan disponibles.
- Profesional: archivos de hasta 10 MiB, máximo acumulado por clínica 1 GiB.
- Clínica: archivos de hasta 10 MiB, máximo acumulado por clínica 5 GiB.
- Las cuotas se comprueban en el backend bajo bloqueo transaccional de la clínica para resistir cargas paralelas.


## Publicación del backend — 7 de diciembre de 2026
- Código publicado desde commit `9832beb` en el proceso `nerve-autonomous-freemium`, puerto loopback 3006, Nginx `app.nervehealthsystems.com` apunta a 3006.
- Compilación Next.js de producción y TypeScript correctos. Verificadas rutas de salud, planes, agenda y textos legales (HTTP 200), API clínica sin sesión (401), OAuth Google y Apple activo, sitio principal operativo.
- Base `nerve_autonomous`: nueva migración `006_public_booking_quota.sql`, respaldo `/root/nerve-backups/nerve_autonomous_before_freemium_20261207.dump`. Los conteos después del despliegue permanecieron en 2 pacientes, 2 usuarios, 0 citas y 0 expedientes.
- Copia del vhost anterior: `/root/nerve-backups/app.nervehealthsystems.com.before-freemium.20261207.conf`; portal previo en el puerto 3005 para rollback solo del frontend.
- **Importante:** la web heredada `nervehealthsystems.com` aún tiene antiguas rutas de checkout/Stripe/Mercado Pago ajenas al portal autónomo. No usar ni anunciar esos flujos; deben retirarse de la web principal antes de comercializar suscripciones. La configuración de Nginx de la web principal no se confirmó bloqueada y no debe asumirse que lo esté.
- RevenueCat: no se pudo crear `NERVE Web` con RevenueCat Billing porque la cuenta RevenueCat no tiene una cuenta Stripe vinculada. Solo existen productos Test Store; iOS carece de credenciales App Store Connect y clave IAP. NO hay cobros comerciales activos.
- Notificaciones automáticas y videollamadas requieren integración del proveedor. La mera pertenencia a un plan premium no las hace disponibles sin el servicio externo.
- Falta validar una compra de prueba, restauración/cancelación, webhooks autenticados, OTP o prueba de control de los medios de contacto y limpieza de hashes de cuota.

## Revisión del plan Clínica y actualización de iOS (2026-12-07)
- Cambio confirmado de la oferta Clínica: **10 médicos activos como máximo** (incluido el médico administrador si corresponde), **$1,999 MXN/mes**. Anual propuesto: **$19,990 MXN/año**, con dos mensualidades de descuento. Profesional e Inicio permanecen sin cambios.
- Regla implementada en `src/lib/autonomous/plans.ts` y exigida por `PATCH /api/nerve/team/[id]` con bloqueo transaccional. UI y pruebas de políticas actualizadas.
- Deploy realizado con código `1509ef8` en `/var/www/nerve-autonomous-clinic10`, PM2 `nerve-autonomous-clinic10`, loopback 3007. Se conmutó exclusivamente el vhost `app.nervehealthsystems.com` del puerto 3006 al 3007 tras build y comprobaciones HTTP. Backup del vhost: `/root/nerve-backups/app.nervehealthsystems.com.before-clinic10.20261207.conf`; el servicio anterior del puerto 3006 sigue disponible para reversión.
- La aplicación SwiftUI en `native-ios` y la copia de trabajo `~/Desktop/NERVE/nerve_ios` usan el portal HTTPS de producción en iPhone físico y Release; el simulador Debug mantiene un endpoint local para pruebas. Se corrigió el enlace de reservas, términos y privacidad y la periodicidad mensual/anual del paywall. Se incorporó enlace a administrar/cancelar suscripciones y EULA de Apple.
- La compilación iOS para simulador y dispositivo físico se completó, y NERVE build 5 se instaló e inició en iPhone 16 Pro Max. **No se ha certificado todavía inicio de sesión, sincronía de datos clínicos o compras end-to-end en el teléfono.**
- El precio de $1,999 no es aún un producto comercial vendible: faltan los productos y precios reales de App Store Connect, credenciales RevenueCat de Apple, flujo de compras/restauraciones/renovaciones validado y webhook seguro habilitado. No declarar facturación activa.
