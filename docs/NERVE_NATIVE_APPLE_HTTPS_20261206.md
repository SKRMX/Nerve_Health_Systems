# NERVE iOS: autenticación real y HTTPS — diagnóstico del video

- El video muestra Apple autorizando correctamente la cuenta, pero NERVE acaba con error de red y posteriormente `Provider not found`.
- La instancia Better Auth de NERVE no tenía credenciales ni proveedores Apple/Google declarados.
- Para la app iOS se habilitó el **proveedor Apple exclusivamente para ID tokens nativos**, validando firma JWKS, issuer, audiencia `com.nervehealth.app`, expiración y nonce en Better Auth. No es una simulación ni se aceptan tokens fabricados. El flujo OAuth web de Apple permanece deshabilitado hasta añadir un Services ID y una clave propios.
- Un token falso Apple se probó contra `/api/nerve/auth/sign-in/social`: error HTTP 401 `INVALID_TOKEN`, no `Provider not found`.
- El iPhone físico ahora usa la API HTTPS del dominio NERVE. El simulador sigue apuntando a `localhost:3001` exclusivamente para pruebas de desarrollo.
- El endpoint HTTPS de NERVE usa backend dedicado y base `nerve_dev` de staging, no Supabase. No cargar datos clínicos reales hasta completar controles y auditorías.
- Google sigue requiriendo clientes OAuth de NERVE propios (web y iOS) creados en Google Auth Platform. Nunca reutilizar clientes de otras apps.
- No se han tocado Stripe, Mercado Pago, RevenueCat ni proyectos ajenos a NERVE.
