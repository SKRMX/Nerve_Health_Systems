# NERVE · RevenueCat (revisión 2026-12-06)

## Proyecto operativo exclusivo de NERVE

- Proyecto: `proj8c8e2742` — NERVE Health Systems.
- iOS: `app5e82bd8e82` — Bundle `com.nervehealth.app`.
- Android: `app808202f625` — Package `com.nervehealth.app`.
- Test Store: `app329d410795`.
- Oferta actual: `ofrng2fda758c48`, identificador `default`, nombre «Planes NERVE».

## Entitlements
- Médico independiente: `nerve_solo` — `entl75364f5ee0`.
- Clínica: `nerve_clinic` — `entl254a539097`.

## Productos de prueba
- `nerve_solo_test_monthly` — `prodc28f79ad38` — Test Store, mensual.
- `nerve_clinic_test_monthly` — `prod01f4c892b3` — Test Store, mensual.

Ambos productos fueron asociados al entitlement correspondiente.

## Paquetes de oferta
- `$rc_custom_nerve_solo_monthly` — `pkgec314815dbd`.
- `$rc_custom_nerve_clinic_monthly` — `pkge4c64464446`.

Se enviaron asociaciones de cada producto de prueba a su paquete. Revalidar su estado desde RevenueCat antes de conectar una pantalla de compras.

## Estado de integración

RevenueCat indicó que las credenciales App Store Connect y suscripción de la app iOS no estaban configuradas y que faltaban las credenciales de la cuenta de servicio Google Play de la app Android. Esos registros no se crean por añadir una app en RevenueCat.

No hay precios de producción, productos de suscripción reales de Apple/Google, ni confirmación de Stripe enlazado al proyecto. El intento de crear una app Stripe con la cuenta NERVE `acct_1Tqfb9BnpE2pMVZa` falló: RevenueCat informó que esa cuenta no estaba vinculada a su propietario. No crear cobros reales ni configurar webhooks activos hasta contar con destino HTTPS autenticado.

**Duplicado detectado:** `proj30391b55` también se llama NERVE Health Systems y contiene únicamente un Test Store observado. No tocar proyectos Apordia, RoadFlow o Rewindrive. No utilizar ese duplicado como identificador principal; verificar antes de cualquier eliminación.

## Próximo tramo

1. Crear/vincular App ID explícito de NERVE y app de App Store Connect, y asociar credenciales RevenueCat exclusivas de NERVE.
2. Crear ficha Play de NERVE y la cuenta de servicio, y vincularla a RevenueCat.
3. Configurar los dos planes con precios explícitos aprobados, probar la restauración de compras y sincronizar el estado con Better Auth por un webhook verificado.
4. Para pagos de reservas, mantener Stripe Connect/Mercado Pago aparte de RevenueCat, usando infraestructura exclusiva de NERVE.
5. Verificar login, suscripciones y acceso en iPhone 16 Pro Max por Wi-Fi.

## Integración funcional adicional (6 de diciembre de 2026, 22 h CDMX aprox.)

- App nativa SwiftUI en Mac mini: dependencia oficial RevenueCat SDK 5.107.0 (SPM), configuración en `NERVE/Core/StoreKitManager.swift`. En Debug se usa únicamente Test Store, mientras Release usa la clave pública iOS. El App User ID es el ID de Better Auth, no el correo ni el slug.
- Las compras, la restauración y la consulta de plan pasan por el SDK RevenueCat y solo se consideran activas cuando devuelve un entitlement `nerve_solo` o `nerve_clinic`. Ya no existe prueba de 14 días concedida automáticamente ni precio ficticio visible.
- Compilación simulador y compilación física de NERVE pasaron con Xcode 27.2. La nueva app fue instalada y lanzada en iPhone 16 Pro Max. En esa ejecución devicectl reportó transporte `wired`, aunque la preferencia es instalar por Wi-Fi (`localNetwork`).
- Backend `nerve-core-autonomous`: migración `db/migrations/005_revenuecat_event_ledger.sql` aplicada exclusivamente a `nerve_dev`; receptor `/api/nerve/integrations/revenuecat` con autorización, firma HMAC, ID de aplicación permitido, deduplicación, controles de orden temporal y estado de clínica; los tests `tests/autonomous/revenuecat-webhook.test.mjs` pasaron y limpiaron datos sintéticos. Pasaron también los tests de seguridad y reservas públicas.
- Se creó en RevenueCat un webhook **DESACTIVADO** llamado `NERVE · Backend suscripciones (pendiente de activar)` con ID `whintgrbc8ccf0919ea4f3a9e17e6fd07366532` apuntando a `https://nervehealthsystems.com/api/nerve/integrations/revenuecat`. **No activarlo** hasta que esa ruta responda en HTTPS y se instale la cabecera `Authorization: Bearer ...` en Dashboard, se active HMAC y se copie el secreto **real** de RevenueCat al backend. El secreto HMAC temporal creado para pruebas locales NO corresponde a la firma de RevenueCat en el dashboard.
- La configuración para producción queda en `.env.production.example` sin secretos. Nunca almacenar secretos en Git o en el cliente iOS.
- Las apps RevenueCat iOS y Android existen, pero todavía no tienen conectadas las credenciales de App Store Connect / Google Play. Los dos productos de prueba NO representan productos comerciales ni precios reales.
- Existe además un proyecto RevenueCat vacío duplicado `proj30391b55` (solo Test Store). No modificar ni confundir con el operativo `proj8c8e2742`. No se ha eliminado por no haber opción de borrado segura disponible.
- El sitio de producción aún no expone la nueva API Better Auth ni el webhook. No publicar ni cobrar hasta completar despliegue HTTPS, OAuth real, validación de políticas y pruebas finales.

### Pruebas de repetición

```bash
cd ~/Desktop/NERVE/nerve-core-autonomous
node --env-file=.env.autonomous.local tests/autonomous/revenuecat-webhook.test.mjs
node --env-file=.env.autonomous.local --test tests/autonomous/db-security.test.mjs tests/autonomous/public-booking.test.mjs
./node_modules/.bin/tsc --noEmit
```
