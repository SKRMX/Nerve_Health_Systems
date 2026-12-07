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
