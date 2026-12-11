# Demo: de la obra descrita a la visita agendada

Página sin servidor ni instalación. Para abrirla, doble clic en `index.html` (mejor en Chrome o Safari). Se ve bien en el móvil y en el portátil.

## Qué enseña

Arriba hay dos pestañas: **Lo que ve el cliente** y **Lo que recibe la empresa**.

1. **Cliente:** elige qué quiere reformar, los metros, la calidad, el municipio, cuándo quiere empezar y cuánto piensa gastar. Deja nombre y teléfono, y acepta el aviso de privacidad.
2. **Horquilla:** ve al momento un precio orientativo calculado con la tabla de precios de la empresa, y puede abrir «Cómo se calcula».
3. **Filtro:** cada contacto acaba en uno de cuatro estados:
   - **Encaja:** se le ofrece la visita.
   - **Revisar:** su presupuesto se queda corto. Puede cambiar la calidad o reservar igualmente.
   - **Solo mirando:** se guarda la estimación y puede pedir que le llamen.
   - **No encaja:** está fuera de zona o la obra es demasiado pequeña. Se le despide con educación.
4. **Visita:** elige día y hora entre los huecos libres y escribe la dirección. Puede descargar la cita para su calendario.
5. **Empresa:** recibe la ficha completa (obra, horquilla, presupuesto, plazo, dirección) con el motivo del estado y botones para llamar o escribir por WhatsApp. Además tiene la agenda, la tabla de precios editable y los ajustes de zona, obra mínima y horas de visita.

Para enseñarla a una empresa concreta: en **Filtro y horarios**, escribe su nombre y marca sus municipios. Si te da sus precios, ponlos en **Tabla de precios**.

## Qué es de ejemplo o simulado

- La empresa «Reformas Ejemplo», los precios y los cuatro contactos marcados «Ejemplo» son inventados. El aviso amarillo de arriba lo dice siempre.
- No se envía nada: ni WhatsApp, ni correo, ni recordatorio. Todo se guarda en el navegador donde se abre. «Reiniciar demo» lo borra.
- La agenda es interna. En la versión real se leería y escribiría en el calendario de la empresa.
- El aviso de privacidad es un borrador. Antes de usar el formulario con clientes reales hace falta la revisión legal (ver `CLAUDE.md`).

## Archivos

- `data.js`: precios, zonas, horarios y opciones de ejemplo. Es lo que cambia de una empresa a otra.
- `app.js`: cálculo de la horquilla, filtro, reserva y panel.
- `styles.css`, `index.html`: aspecto y estructura.

La horquilla es la estimación central −10 % / +15 %, redondeada a centenas. A esa estimación se le suman recargos por vivienda antigua (+5 % o +12 %) y por piso sin ascensor (+5 %), y nunca baja del mínimo de cada tipo de obra.

## Enlaces de prueba para una empresa

`crear.html` hace un enlace de la demo con el nombre y la zona de una empresa, válido 7, 14 o 30 días, y un mensaje listo para mandar por WhatsApp.

- Con el enlace, la demo sale con el nombre de esa empresa y guarda sus datos aparte de la demo general.
- Al pasar la fecha, o si alguien cambia el enlace a mano, sale una pantalla de «prueba terminada» con el nombre y teléfono de quien la envió.
- Sigue sin haber servidor: cada empresa prueba en su propio móvil, con datos de ejemplo, y no se envía nada a nadie. No sirve todavía para recibir clientes reales (falta la revisión legal del aviso de privacidad).
- La fecha se comprueba en el propio móvil, así que no es una protección fuerte: sirve para que la prueba tenga un final claro.
- Los enlaces solo funcionan con la demo publicada en una web normal (por ejemplo GitHub Pages). En claude.ai no se pasan los datos del enlace.

### Direcciones cortas

`crear.html` da direcciones del tipo `dominio.com/reformas-tamaran/3g1au0sibdq`. El código del final guarda la fecha de fin, los municipios y una firma. `404.html` recoge esas direcciones y abre la demo con esos datos. El nombre se saca de la dirección, sin tildes. Los enlaces largos de antes (`?empresa=…`) siguen funcionando.
