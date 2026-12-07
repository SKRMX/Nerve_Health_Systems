import { LegalLayout } from "@/components/layout/LegalLayout";

export default function TerminosPage() {
  return (
    <LegalLayout title="Términos de Servicio" lastUpdated="7 de diciembre de 2026">
      <section>
        <h2>1. Aceptación de los Términos</h2>
        <p>
          Al acceder o utilizar la plataforma <strong>NERVE Health Systems</strong> (en adelante, &quot;el Software&quot;), usted (&quot;el Usuario&quot; o &quot;el Suscriptor&quot;) acepta estar legalmente vinculado por los presentes Términos de Servicio. Si no está de acuerdo con alguna de las cláusulas aquí establecidas, debe cesar inmediatamente el uso del Software.
        </p>
      </section>

      <section>
        <h2>2. Naturaleza del Servicio: Exención Médica</h2>
        <p>
          <strong>IMPORTANTE:</strong> NERVE Health Systems es exclusivamente una herramienta de software diseñada para la gestión administrativa y clínica de consultorios. 
          <strong>NERVE no es un dispositivo médico, no proporciona diagnósticos y no ofrece asesoramiento médico profesional.</strong>
        </p>
        <p>
          El uso del Software no sustituye el juicio clínico independiente del profesional de la salud. Todas las decisiones médicas, prescripciones de medicamentos, diagnósticos realizados y tratamientos sugeridos a través del uso de la herramienta son responsabilidad <strong>absoluta y exclusiva</strong> del médico tratante que utiliza la plataforma.
        </p>
      </section>

      <section>
        <h2>3. Responsabilidad por Recetas y Diagnósticos</h2>
        <p>
          NERVE facilita la generación de formatos de recetas y el almacenamiento de notas clínicas, pero no valida la corrección médica de la información introducida por el Usuario. 
          <strong>En ningún caso NERVE Health Systems, sus desarrolladores, directivos o proveedores serán responsables por:</strong>
        </p>
        <ul>
          <li>Errores en la dosificación, elección de fármacos o omisiones en las recetas generadas.</li>
          <li>Reacciones adversas en pacientes derivadas de tratamientos gestionados mediante el Software.</li>
          <li>Cualquier daño, lesión o fatalidad derivada de la práctica médica del Usuario.</li>
        </ul>
      </section>

      <section>
        <h2>4. Seguridad y Aislamiento de Datos (Multi-Tenancy)</h2>
        <p>
          NERVE utiliza arquitectura de múltiples consultorios, identificaciones de usuario, permisos por rol y verificaciones de pertenencia a clínica en el servidor. El Usuario también es responsable de mantener la confidencialidad de sus credenciales de acceso. Cualquier acción realizada bajo su cuenta será atribuida legalmente al Usuario.
        </p>
      </section>

      <section>
        <h2>5. Limitación de Responsabilidad</h2>
        <p>
          En la medida máxima permitida por la ley aplicable, el Software se proporciona &quot;tal cual&quot; y &quot;según disponibilidad&quot;. NERVE no garantiza que el acceso sea ininterrumpido o esté libre de errores.
        </p>
        <p>
          La responsabilidad total de NERVE ante cualquier reclamo derivado del uso del servicio se limitará estrictamente al monto total pagado por el Usuario por el servicio durante los últimos tres (3) meses anteriores al evento que dio origen al reclamo. 
        </p>
        <p>
          <strong>No seremos responsables por:</strong> lucro cesante, pérdida de datos, interrupción de negocio o cualquier daño indirecto, incidental o consecuente.
        </p>
      </section>

      <section>
        <h2>6. Plan gratuito y suscripciones premium</h2>
        <p>
          NERVE Inicio permite utilizar las funciones clínicas básicas sin una suscripción de pago. La publicación de páginas públicas, las reservas externas, las videollamadas, las automatizaciones, el inventario y otras funciones avanzadas pueden requerir una suscripción Profesional o Clínica vigente.
        </p>
        <p>
          Las suscripciones de pago se habilitarán a través de los canales y proveedores señalados expresamente en el momento de contratar. Los importes, impuestos, renovación y condiciones de cancelación aparecerán antes de confirmar cualquier compra. No se realizará un cargo sin una contratación explícita.
        </p>
        <p>
          NERVE no recauda anticipos, comisiones por reservas ni pagos por consulta en nombre de los médicos. Las condiciones y el cobro de los servicios médicos se acuerdan directamente entre el paciente y el profesional.
        </p>
      </section>
      <section>
        <h2>7. Reservas públicas y límites de uso</h2>
        <p>
          Las páginas de reserva son una función premium opcional del profesional. El paciente debe proporcionar nombre, correo electrónico y teléfono, sin crear necesariamente una cuenta ni pagar para reservar. Para proteger el servicio se admite un máximo de dos reservas por día por correo o teléfono, sujeto a controles adicionales contra abuso y disponibilidad del profesional.
        </p>
        <p>
          Las cancelaciones, cambios de horario y posibles cargos por atención médica dependen de las políticas informadas por la clínica y no constituyen pagos procesados por NERVE.
        </p>
      </section>
      <section>
        <h2>8. Razón Social, Dirección y Contacto Comercial</h2>
        <p>
          De conformidad con los requisitos legales internacionales y de nuestros proveedores de servicios financieros, los detalles de operación de la plataforma son:
        </p>
        <ul>
          <li><strong>Nombre Comercial:</strong> NERVE Health Systems</li>
          <li><strong>Dirección Fiscal / Operativa:</strong> Jose Maria Morelos y Pavon #1306, Colonia Independencia, Coatzacoalcos, Veracruz, C.P. 96556, México.</li>
          <li><strong>Correo Electrónico de Soporte:</strong> soporte@nervehealthsystems.com</li>
          <li><strong>Teléfono de Atención al Cliente:</strong> +52 446 479 6116</li>
        </ul>
      </section>

      <section>
        <h2>9. Jurisdicción</h2>
        <p>
          Cualquier controversia derivada de este acuerdo se regirá por las leyes de los Estados Unidos Mexicanos y será sometida a la jurisdicción de los tribunales competentes en Coatzacoalcos, Veracruz, renunciando expresamente a cualquier otro fuero que pudiera corresponderles.
        </p>
      </section>
    </LegalLayout>
  );
}
