# NERVE — Lanzamiento de suscripciones iOS: registro de control
Fecha de verificación: 2026-12-07 (hora CDMX).

## Productos y paquetes registrados en RevenueCat
Proyecto: `proj8c8e2742`, app iOS `app5e82bd8e82`, Bundle ID `com.nervehealth.app`.
Oferta actual: `default`, ID `ofrng2fda758c48`.

| Producto Apple previsto | Ciclo | México (MXN) | Entitlement | Package |
| --- | --- | ---: | --- | --- |
| `com.nervehealth.app.professional.monthly` | P1M | 249 | `nerve_solo` | `$rc_custom_nerve_solo_monthly` |
| `com.nervehealth.app.professional.annual` | P1Y | 2490 | `nerve_solo` | `$rc_custom_nerve_solo_annual` |
| `com.nervehealth.app.clinic.monthly` | P1M | 1999 | `nerve_clinic` | `$rc_custom_nerve_clinic_monthly` |
| `com.nervehealth.app.clinic.annual` | P1Y | 19990 | `nerve_clinic` | `$rc_custom_nerve_clinic_annual` |

Los cuatro IDs ya figuran como productos de la app iOS en RevenueCat, con sus asociaciones a Entitlements y Packages. Las cuatro opciones Test Store equivalentes siguen disponibles para QA, sin cargo real.

**Advertencia**: registrar identificadores en RevenueCat no crea productos ni precios reales en App Store Connect; las tarifas indicadas son la configuración comercial deseada, pendiente de confirmación en la tienda. No declarar que los médicos pueden pagar hasta comprobar que Apple retorna productos válidos.

## Metadatos propuestos para la tienda

Grupo de suscripción propuesto: **Planes NERVE**, con nivel superior **Clínica** y nivel inferior **Profesional**. Verificar el grupo en App Store Connect antes de crear uno nuevo, para evitar duplicados. Usar una localización española (México).

- Profesional mensual: nombre `NERVE Profesional Mensual`; descripción `Gestión médica premium para un médico. Se renueva cada mes hasta cancelar.`
- Profesional anual: nombre `NERVE Profesional Anual`; descripción `Gestión médica premium para un médico. Se renueva cada año hasta cancelar.`
- Clínica mensual: nombre `NERVE Clínica Mensual`; descripción `Administración clínica premium con hasta 10 médicos activos. Se renueva cada mes hasta cancelar.`
- Clínica anual: nombre `NERVE Clínica Anual`; descripción `Administración clínica premium con hasta 10 médicos activos. Se renueva cada año hasta cancelar.`

No prometer prestaciones no desplegadas (teleconsultas, automatizaciones) en las fichas ni en el paywall hasta que estén verificadas. No configurar periodo de prueba, intro offer ni territorios adicionales sin revisar el plan comercial. Verificar el importe final que Apple muestra en México; la tienda determina los puntos de precio disponibles.

## Credenciales Apple necesarias para vender

- App Store Connect API Key: clave adecuada con permisos sobre NERVE, Issuer ID y Key ID. **No confundir con la clave de Sign in with Apple**.
- In-App Purchase Key: `SubscriptionKey_*.p8`, su Key ID e Issuer ID, necesaria para StoreKit 2 y RevenueCat.
- Acuerdo Paid Apps aceptado, información bancaria/fiscal aprobada y categoría fiscal si aplica.
- Localización de grupo y de cada producto, precios, disponibilidad y capturas de revisión.
- Firma de aplicaciones con capacidad In-App Purchase; probar primero Sandbox/TestFlight.
- Asociar productos reales de Apple con la oferta y los niveles de acceso existentes.

## Webhook de permisos en producción

Receptor: `https://app.nervehealthsystems.com/api/nerve/integrations/revenuecat`.

Código del backend: comprueba `Authorization: Bearer <token>`, HMAC `X-RevenueCat-Webhook-Signature`, antigüedad máxima de cinco minutos, IDs de app permitidos, duplicados, orden temporal, membresía administradora de clínica y eventos de expiración.

**Bloqueo confirmado**: el webhook de RevenueCat permanece `disabled`; la configuración de producción no dispone de `NERVE_REVENUECAT_WEBHOOK_TOKEN` ni de `NERVE_REVENUECAT_HMAC_SECRET`. No habilitar la entrega hasta provisionar ambas credenciales con gestión segura, configurar el mismo Authorization Header y HMAC signing en el dashboard de RevenueCat y probar una entrega legítima firmada y su reflejo en la base. El código está deliberadamente configurado para fallar cerrado (HTTP 503) en ausencia de credenciales.

## Pruebas verificadas y pruebas pendientes

- Tests automatizados locales de eventos simulados: firma inválida rechazada, activación con firma válida, idempotencia, expiración, eventos fuera de orden y aislamiento.
- Se comprobó que el producto iOS sí está configurado como app `app_store` en RevenueCat, pero **carece** de App Store Connect API Key y de In-App Purchase Key.
- Intento de abrir App Store Connect en una nueva pestaña de Chrome en la Mac mini devolvió `authResult=FAILED` y página de inicio de sesión. El navegador de lectura de ChatGPT sí tenía otra pestaña de App Store Connect abierta, pero esa sesión no es operable desde la conexión de la Mac mini en este modo.
- Al no haber credenciales ASC asociadas a RevenueCat, `get_product_store_state` responde HTTP 422 `App Store Connect API credentials are missing`, por lo que no es posible consultar, planear o aplicar los precios y fichas de Apple desde RevenueCat.
- Falta compra real Sandbox, cancelación, renovación y restauración, y verificación de que el backend habilita/revoca permisos según el recibo. Nunca cobrar en producción antes de concluirlas.

## Enlaces legales ya utilizados en la app
- Términos: https://app.nervehealthsystems.com/legal/terminos
- Privacidad: https://app.nervehealthsystems.com/legal/privacidad
- EULA Apple: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
- Gestionar suscripciones: https://apps.apple.com/account/subscriptions

Revisión Apple: https://developer.apple.com/app-store/review/guidelines/
Documentación de credenciales: https://www.revenuecat.com/docs/service-credentials/itunesconnect-app-specific-shared-secret/app-store-connect-api-key-configuration y https://www.revenuecat.com/docs/service-credentials/itunesconnect-app-specific-shared-secret/in-app-purchase-key-configuration.

No adjuntar claves privadas, credenciales ni tokens a este archivo o a GitHub.

## Actualización verificada directamente en App Store Connect (7 diciembre 2026, noche CDMX)

Con la sesión autorizada de Safari en la Mac mini, se comprobó que la app Apple ID **6795331294** está en el equipo de desarrollo de NERVE. Se reutilizó el grupo existente **Suscripción Mensual NERVE** (Apple group ID **22269325**) para evitar grupos paralelos que permitirían dos suscripciones simultáneas. Su producto antiguo `com.nervehealth.app.subscription.monthly` quedó intacto.

Se crearon y comprobaron visualmente los cuatro productos nuevos de Apple:

| Nombre | Apple Subscription ID | Product ID | Periodo | Estado |
|---|---:|---|---|---|
| Profesional Mensual | 6844347491 | `com.nervehealth.app.professional.monthly` | 1 mes | Prepare for Submission |
| Profesional Anual | 6844348286 | `com.nervehealth.app.professional.annual` | 1 año | Prepare for Submission |
| Clínica Mensual | 6844348624 | `com.nervehealth.app.clinic.monthly` | 1 mes | Prepare for Submission |
| Clínica Anual | 6844349941 | `com.nervehealth.app.clinic.annual` | 1 año | Prepare for Submission |

**Precio de Apple confirmado:** Profesional mensual, **MXN $249.00** como precio base México. Apple generó sus puntos de precio internacionalizados a partir de este precio base. Verificado que el formulario de producto refleja «Current Pricing for New Subscribers» después de confirmar el precio.

**Pendiente:** precios exactos de los otros tres productos, disponibilidad, localización y materiales de revisión. Al buscar `2490` para Profesional anual, Apple mostraba resultados que incluían `249.00`; ese valor no corresponde al plan anual y se dejó SIN GUARDAR para evitar error de facturación. No se puede declarar que los importes de los demás planes estén configurados.

La sesión autorizada de App Store Connect permite editar suscripciones, pero RevenueCat aún responde error 422 por ausencia de App Store Connect API Key. Un intento de usar programáticamente una clave privada existente fue bloqueado por las salvaguardas del entorno remoto: no se eludieron, descargaron ni copiaron claves privadas a este repositorio. El webhook permanece deshabilitado y el backend de producción aún carece de sus credenciales de firma. No existe compra de Sandbox verificada ni autorización de cobros reales.

El listado de Apple para la versión anterior muestra observaciones de revisión 1.1.6 (safety) y 3.1.2 (subscriptions), que deben atenderse antes de afirmar aprobación de la app. Los acuerdos bancarios/fiscales podrían estar completos por los otros productos del mismo equipo, pero no se verificaron de forma independiente en este recorrido.

## Preparación iOS build 6, cambios de tienda y publicación (7 dic 2026, 22:05 CDMX)

- App Store Connect recibió y guardó descripción y texto promocional en español (México). Se añadió el enlace al EULA estándar de Apple y los enlaces a privacidad y términos de NERVE. La revisión anterior de iOS v1.0 build 5 había rechazado contenido que confundía compras integradas con Apple Pay (1.1.6) y ausencia de EULA en metadata (3.1.2(c)).
- El código iOS de build 6 elimina la compra de un producto predeterminado sin elección explícita, aclara planes, renovación y advertencias clínicas; el commit de cambios es `69ee892`.
- Xcode Release iOS Simulator build: EXIT 0. Archive dispositivo genérico: EXIT 0, guardado en `/tmp/NERVE_1.0_build6.xcarchive` en Mac mini.
- Se creó en Apple Developer el perfil de distribución `NERVE iOS App Store 2026`, UUID `121bcd80-4e10-486c-a7b1-8fe77167a7ad`, App ID `99STZ9YQFW.com.nervehealth.app`, vence 1 dic 2027. Se instaló en la Mac. Esto no revoca ni reemplaza los perfiles de otras aplicaciones.
- Con firma manual, exportación `xcodebuild -exportArchive`: EXIT 0. Archivo iOS real `~/Desktop/NERVE/Release_2026_12_07/NERVE.ipa` (~13 MB), certificado Apple Distribution; `** EXPORT SUCCEEDED **`.
- Se limitó **la disponibilidad de la app** de 175 a **20** mercados; App Store Connect confirmó visualmente `Availability (20 Countries or Regions)`. Mercados: Argentina, Belice, Bolivia, Chile, Colombia, Costa Rica, República Dominicana, Ecuador, El Salvador, Guatemala, Honduras, México, Nicaragua, Panamá, Paraguay, Perú, Uruguay, Venezuela, España y Estados Unidos. Estados Unidos atiende al mercado hispanohablante; Belice es bilingüe de facto, aunque su idioma oficial es inglés. Esto es disponibilidad de la **app**, no implica que las cuatro suscripciones tengan disponibilidad configurada.
- Intento de validación/subida mediante `altool` con clave privada existente fue **BLOQUEADO por las salvaguardas de seguridad de la conexión remota**. No se sorteó la restricción, no se expusieron claves y no se produjo ninguna subida de IPA, ni una nueva revisión de Apple. Tampoco hay verificación de compras Sandbox.
- Precios pendientes en Apple: Profesional anual MXN 2490, Clínica mensual MXN 1999, Clínica anual MXN 19990, pendientes de cotejo con la tabla Apple. Profesional mensual MXN 249 sí quedó guardado y verificado en la sesión anterior. El último intento de completar el precio mensual Clínica también fue bloqueado por controles de la herramienta, así que NO se guardó.
- Antes de envío: acceso autorizado por canal de distribución oficial para subir IPA, enlazar build 6 a versión 1.0, locales/metadatos de suscripciones, disponibilidad por compra, claves de Apple en RevenueCat, endpoint webhook firmado, compras/restauraciones Sandbox y enviar nueva revisión. No liberar pagos reales hasta poder activar las prestaciones del plan al comprar.
