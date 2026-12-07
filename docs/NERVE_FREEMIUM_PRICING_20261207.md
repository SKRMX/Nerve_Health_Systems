# NERVE Freemium — propuesta comercial y política técnica (2026-12-07)

## Precios propuestos, sujetos a validación con las tiendas
- NERVE Inicio: $0 MXN. Un médico: agenda interna, pacientes, expedientes, notas clínicas y recetas básicas. Sin reservas públicas, video, recordatorios automáticos, inventario editable, finanzas ni reportes premium.
- NERVE Profesional: $249 MXN/mes o $2,490 MXN/año (equivalente $207.50/mes), un médico. Reservas públicas sin cobro a pacientes, teleconsulta, recordatorios cuando se configure el proveedor, inventario editable, finanzas y reportes.
- NERVE Clínica: $699 MXN/mes o $6,990 MXN/año (equivalente $582.50/mes). Hasta tres médicos, administración de equipo y Dashboard Clínica, con funciones de Profesional.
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
