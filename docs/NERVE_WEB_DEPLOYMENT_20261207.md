# NERVE · despliegue autónomo del portal web (2026-12-07)

## URL y aislamiento confirmado
- **Portal:** https://app.nervehealthsystems.com
- **Servidor:** VPS Hostinger `srv1231192`, IP publicada `69.62.87.145`.
- **Nginx:** configuración individual `/etc/nginx/sites-available/app.nervehealthsystems.com` con HTTPS, proxy a `127.0.0.1:3004`. El sitio principal `nervehealthsystems.com` no se redirige ni reemplaza.
- **Certificado TLS:** Let's Encrypt instalado; vencimiento actual 2027-03-07 y renovación automática programada.
- **Procesos:** PM2 `nerve-autonomous` (puerto 3004), junto a los anteriores `nerve-core` y `nerve-api`, que no se reiniciaron.
- **Código:** `SKRMX/Nerve_Health_Systems`, rama `feature/self-hosted-backend`, commit `04d8c71` (incluye `19e8d20` con planes y dashboard y corrección Apple de audiencia web/nativa).
- **BD nueva:** `nerve_autonomous`, usuario exclusivo `nerve_autonomous_app`; migraciones `000` a `005` aplicadas. BD históricas `nerve_prod` y `nerve_dev` preservadas.
- **Secretos:** `/var/www/nerve-autonomous/.env.production` solo en servidor con permisos 0600. El directorio privado es `/var/lib/nerve-private/production`. No hay secretos en Git.
- **Limitación deliberada:** Las variables de Supabase del portal nuevo son marcadores inoperantes usados solo para satisfacer importaciones heredadas durante la compilación; Nginx bloquea rutas /api/ no autónomas. El portal nuevo utiliza NERVE PostgreSQL para sus APIs.
- **Sin cobros:** Webhook RevenueCat no habilitado en producción, ni productos Apple comerciales o cobro de citas.

## Pruebas públicas completadas
- `GET https://app.nervehealthsystems.com/api/nerve/health` → 200 `{"service":"nerve-autonomous","status":"ok"}`
- `GET .../api/nerve/auth-capabilities` → 200 `{"google":true,"apple":true}` (verificado después del despliegue OAuth 2026-12-07).
- `GET .../api/nerve/plan` sin sesión → 401.
- `GET .../api/nerve/clinic/dashboard` sin sesión → 401.
- `GET .../autonomous-login` → 200 y `.../autonomous-clinic` → 200 (la API del dashboard requiere sesión y permisos).
- `GET https://nervehealthsystems.com/` → 200; sitio existente preservado.
- Compilación de Next.js en VPS y TypeScript → éxito.

## Pendiente importante
1. **Completado:** clientes Google y Apple exclusivos de NERVE, callbacks HTTPS, variables server-only y recompilación Next.js. Google OAuth en producción; Apple Services ID `com.nervehealth.app.web`.
2. **Pendiente de prueba humana:** completar login/registro/logout real desde Google y Apple en el navegador, incluidos primeros inicios, retornos, sesiones y usuarios recurrentes. Los flujos server-side de inicio OAuth fueron probados, pero **no** un retorno real de usuario.
3. **Sincronización iOS:** la app nativa publicada/instalada aún apunta al dominio principal cuyo `/api/nerve/` va al puerto de staging `3002`, NO a la nueva base de producción `nerve_autonomous`. No afirmar que iOS y web comparten expedientes hasta actualizar el enrutamiento y probar los dos clientes.
4. Migrar y probar los módulos web heredados restantes; el portal autónomo ya publica el dashboard individual y el panel de Clínica, pero no toda la suite antigua.
5. Habilitar RevenueCat real solo después de configurar credenciales, webhooks autenticados y productos comerciales; no desplegar reglas de pago adicionales sin pruebas.

## Recuperación
El portal se puede retirar del tráfico sin afectar el sitio principal deshabilitando solo el vhost Nginx `app.nervehealthsystems.com` y recargando Nginx. El proceso `nerve-autonomous` se puede parar con PM2 sin tocar `nerve-core` ni `nerve-api`.

## Pruebas OAuth de producción (2026-12-07)
- Google y Apple: POST `/api/nerve/auth/sign-in/social` → 200, host de autorización correcto (`accounts.google.com` / `appleid.apple.com`), OAuth client ID presente, callback exacto configurado y cookies con `Secure` + `HttpOnly`.
- `GET /autonomous-login` y `/autonomous-clinic` → 200, API clínica y de planes sin sesión → 401; sitio heredado → 200.
- `GET /api/nerve/health` → 200; `GET /api/nerve/auth-capabilities` → ambos true.
- Claves Google y Apple instaladas en `.env.production` con permisos restrictivos; copias temporales de transferencia eliminadas en VPS. La clave SSH temporal fue revocada en Hostinger y eliminada de la Mac.
- No exponer credenciales ni registrar parámetros OAuth en logs; probar únicamente cuentas reales en navegador como siguiente paso.
- No se realizaron cobros, nuevos expedientes ni pruebas de usuarios reales durante esta validación.
