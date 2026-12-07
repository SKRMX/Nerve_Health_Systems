# Política de borrado de datos de prueba — NERVE

**Solicitud del propietario:** el sistema NERVE sigue en desarrollo; no es necesario conservar identidades ni datos actuales creados para pruebas. Se autoriza un **arranque limpio** en el nuevo backend.

### Incluido en el descarte de NERVE

- Usuarios de autenticación y sesiones de prueba.
- Clínicas, membresías y perfiles de usuarios.
- Pacientes y registros clínicos de prueba.
- Citas, expedientes, recetas, reportes e inventario de prueba.
- Fotografías, adjuntos, galerías, archivos de recetas y PDFs de prueba.
- Datos de facturación de desarrollo y configuraciones de prueba.
- Respaldos/volúmenes/objetos que pertenezcan **exclusivamente a NERVE**, una vez identificados.

### Excluido del descarte

- Cualquier dato o recurso de RoadFlow, Apordia, Rewindrive y otras apps.
- PostgreSQL de sistema y roles compartidos, configuraciones de Hostinger, snapshots globales del VPS o backups que incluyan otras aplicaciones.
- Datos con obligaciones legales de conservación o de personas reales, si la revisión demuestra que no eran sintéticos.
- Claves, productos y registros de proveedores externos (Google, Apple, Stripe, Mercado Pago) no específicos de la instancia de pruebas.

### Orden correcto

1. Censar los recursos NERVE por nombre, ID y dependencia; comprobar si contienen exclusivamente pruebas.
2. Crear y probar backend autónomo con una base limpia.
3. Desacoplar las pantallas y procesos de producción de Supabase.
4. Probar alta y login, permisos por clínica, expedientes, adjuntos y restauración del nuevo sistema.
5. Realizar cambio de tráfico y monitorizar.
6. Retirar secrets/variables de Supabase de NERVE (sin exponer valores).
7. Eliminar únicamente los objetos de prueba de NERVE en Supabase y, si procede, el proyecto exclusivo de NERVE.
8. Revisar retenciones/snapshots administrados por el proveedor y confirmar los borrados que la plataforma permita.
9. Documentar fecha y alcance del retiro sin registrar información clínica.

**Estado actual:** Descarte permitido, **no ejecutado**. Supabase sigue siendo dependencia del código desplegado y no se debe borrar antes del reemplazo.
