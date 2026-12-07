# NERVE — Página pública de reserva con API autónoma

**Fecha:** 2026-12-06. **Dominio:** `https://nervehealthsystems.com`

## Enrutamiento aplicado

Se mantiene el sitio web tradicional sin modificaciones a sus componentes. El servidor Nginx de NERVE envía únicamente `/api/nerve/*` al backend aislado `127.0.0.1:3002`. Se añadió una ruta adicional para las páginas públicas de médicos:

```nginx
location ~ ^/autonomous-doctor/(?<nerve_slug>[a-z0-9-]+)$ {
    rewrite ^ /api/nerve/public/booking-page?slug=$nerve_slug break;
    proxy_pass http://127.0.0.1:3002;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

La ruta devuelve un formulario HTML autosuficiente para evitar conflictos entre los manifiestos JavaScript/CSS de las dos versiones de Next.js. Usa el mismo backend PostgreSQL que iOS para `/api/nerve/public/availability` y `/api/nerve/public/book`.

**Importante:** Nginx no valida longitud de slug; lo hace el endpoint, con expresión regular `^[a-z0-9-]{3,100}$`. El formulario sólo expone datos de un médico publicado mediante su API de disponibilidad, y se niega a reservar si el backend exige un pago todavía no integrado.

## Requisitos de publicación

La acción `booking_enabled: true` del perfil valida que se hayan completado nombre, especialidad, cédula, enlace y al menos un día activo de atención. La clínica permanece privada si el médico no activa esa opción. Sin cuenta para pacientes, no se exponen expedientes ni datos de trabajadores.

## Estado verificado

- `GET /` -> HTTP 200: web principal sigue en servicio.
- `GET /api/nerve/health` -> HTTP 200.
- `GET /autonomous-doctor/nerve-test-qa` -> HTTP 200 y formulario independiente.
- `GET /api/nerve/public/availability?slug=nerve-test-qa` -> HTTP 404: médico inexistente no expuesto.
- Tests automatizados de reservas: validación de disponibilidad, rechazo de superposición, acceso de clínica y protección de datos.

## Restauración de infraestructura

Archivo Nginx: `/etc/nginx/sites-enabled/nervehealthsystems.com` del VPS de NERVE. Copia previa en `/opt/nerve-backups/nerve-parity-20261206/nginx-nervehealthsystems.com`. Para revertir, restaurar exclusivamente ese archivo y ejecutar `nginx -t` antes de `systemctl reload nginx`.

El backend usa la instancia `nerve-autonomous-staging.service`; otras apps y otros sitios del VPS no fueron modificados. No habilitar pagos ni datos de pacientes reales sin revisión integral de privacidad y seguridad.
