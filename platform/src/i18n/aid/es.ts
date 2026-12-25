import type { AidWords } from './index';

export const aidEs: AidWords = {
  aids: {
    ni_pension: {
      name: 'Pensión reducida del INSS', what: 'Para quien ya cumplió 60 años y pagó el seguro al menos 250 semanas, pero no llegó a las 750 de la pensión completa.',
      take: 'La cédula y una copia. Si todavía trabajas, la carta de cesantía.', where: 'En la oficina del INSS más cercana.', know: 'Depende de las semanas que pagaste. Son los montos del decreto de 2015: pregunta el de hoy.',
    },
    ni_fares: { name: 'Pasajes más baratos', what: 'Por la Ley del Adulto Mayor, el bus urbano es gratis y el interurbano cuesta por lo menos 30 % menos. A los lugares turísticos y deportivos del Estado se entra por la mitad.', take: 'La cédula.' },
    ni_school: { name: 'Merienda y paquete escolar', what: 'Las escuelas públicas dan la merienda y entregan paquetes escolares a sus estudiantes.', where: 'Pregunta en la escuela cuándo los entregan.' },
    ni_home: {
      name: 'Bono para la prima de tu casa', what: 'Para comprar una casa de interés social: 3,500 dólares si cuesta hasta 30,000, y 2,000 si cuesta hasta 40,000. Para mayores de 21 años que no tienen casa y no han recibido otra ayuda de vivienda.',
      take: 'La cédula vigente y los documentos de tu familia.', where: 'En el INVUR.', know: 'El resto se paga con un préstamo del banco. Saca primero la cuenta de la cuota.',
    },
    ni_home_town: { name: 'Bono de vivienda de la alcaldía', what: 'Para familias en extrema pobreza: 2,500 dólares para una casa nueva o 1,500 para arreglar la que tienen.', where: 'En la alcaldía de tu municipio.' },

    gt_old: {
      name: 'Aporte del Adulto Mayor', what: 'Para personas de 65 años o más en extrema pobreza, que no reciben pensión y no trabajan para el Estado ni para una empresa.',
      take: 'El DPI, una copia y el certificado de nacimiento.', where: 'En la sede del Ministerio de Trabajo de tu departamento.', know: 'Hacen un estudio de tu casa antes de aprobarlo.',
    },
    gt_baby: { name: 'Bono Social, por la salud', what: 'Para familias en pobreza con niños menores de 6 años o una mujer embarazada. A cambio, hay que llevarlos a sus controles de salud.', take: 'El DPI de una persona adulta de la casa.', know: 'Eligen con el Registro Social de Hogares: pregunta si tu casa ya está.' },
    gt_school: { name: 'Bono Social, por la escuela', what: 'Para familias en pobreza con niños de 6 a 14 años en preprimaria o primaria. A cambio, tienen que ir a clases.', take: 'El DPI de una persona adulta de la casa.', know: 'Eligen con el Registro Social de Hogares: pregunta si tu casa ya está.' },
    gt_food: { name: 'Bolsa Social', what: 'Una tarjeta para comprar comida. Es para familias en pobreza de los municipios del departamento de Guatemala. Primero van las casas con niños, personas mayores o personas con discapacidad.', know: 'Eligen con el Registro Social de Hogares: pregunta si tu casa ya está.' },

    sv_old: { name: 'Pensión Básica Universal', what: 'Para personas de 70 años o más en extrema pobreza que no reciben otra pensión.', where: 'En tu alcaldía o en el INABVE.', know: 'En 2026 la alcaldía de Santa Ana hizo una lista nueva de personas mayores. Pregunta si en la tuya también.' },
    sv_school: { name: 'Paquete escolar', what: 'Dos uniformes, zapatos, libros, útiles y una tableta o una computadora, según el grado. Para los estudiantes de las escuelas públicas, hasta bachillerato.', where: 'En su escuela.', know: 'Las clases de 2027 empiezan el 25 de enero.' },
    sv_gas: {
      name: 'Subsidio al gas', what: 'Cada mes ayudan a la casa a pagar el tambo de gas. También lo pueden pedir los negocios pequeños que preparan comida.',
      take: 'El DUI, un recibo de luz y el DUI de quienes viven en la casa.', where: 'En las ventanillas de la Dirección General de Subsidios, del Ministerio de Hacienda.', know: 'Pueden tardar hasta nueve meses en contestar.',
    },

    hn_old: { name: 'Bono del Adulto Mayor', what: 'Para personas mayores con pocos recursos. Solo le pagan a quien le avisaron antes.', take: 'Si te avisan: el DNI, tres copias y un número de teléfono.', know: 'El mensaje de un bono navideño de L2,000 para todos es falso.' },
    hn_home: { name: 'Bono Honduras Nos Une', what: 'Para hogares con pocos recursos. Van primero los municipios golpeados por la sequía.', know: 'Llama y pregunta si tu casa está en los registros, y actualiza tus datos.' },
    hn_school: { name: 'Merienda escolar', what: 'La dan en las escuelas públicas, en prebásica y básica.', where: 'Pregunta en la escuela.' },
    hn_study: { name: 'Beca nacional de SEDESOL', what: 'Para quien ya estudia en la universidad, tiene de 17 a 40 años y un índice de más de 80 %.', where: 'En la página de SEDESOL, con un formulario.', know: 'La de 2026 ya cerró. Mira la página en enero y febrero.' },

    cr_old: {
      name: 'Pensión del Régimen No Contributivo', what: 'Para personas de 65 años o más en pobreza, que no tienen otra pensión.', take: 'La cédula y papeles de lo que gana la casa.', where: 'En la sucursal de la CCSS más cercana.',
      know: 'Hay miles de personas esperando. Aunque digan que no hay presupuesto, tienen que estudiar tu caso y contestarte: lo ordenó la Sala Constitucional en 2026.',
    },
    cr_disability: {
      name: 'Pensión del Régimen No Contributivo', what: 'Para personas en pobreza con una discapacidad que no les permite trabajar.', take: 'La cédula, papeles de lo que gana la casa y el dictamen médico.', where: 'En la sucursal de la CCSS más cercana.',
      know: 'Hay miles de personas esperando. Aunque digan que no hay presupuesto, tienen que estudiar tu caso y contestarte: lo ordenó la Sala Constitucional en 2026.',
    },
    cr_school: { name: 'Avancemos', what: 'Para estudiantes de familias en pobreza: 18.000 colones en primaria, 30.000 de sétimo a noveno y 40.000 de décimo a duodécimo.', take: 'La cédula vigente y una declaración de lo que gana la casa.', where: 'Llama al IMAS y pide una cita.' },
    cr_home: {
      name: 'Bono familiar de vivienda', what: 'Es gratis y se da una sola vez, para comprar, construir o arreglar tu casa. Para familias que ganan menos de 1.940.076 colones al mes entre todos y no tienen otra casa.',
      where: 'En un banco, mutual o cooperativa que trabaje con el BANHVI.', know: 'Cuanto menos gana la familia, más alto es el bono.',
    },
    cr_family: { name: 'Ayuda del IMAS', what: 'Para familias en pobreza. Estudian tu caso y te dicen qué ayuda hay para tu casa.', take: 'La cédula vigente y una declaración de lo que gana la casa.', where: 'Llama y pide una cita.' },

    pa_old: {
      name: '120 a los 65', what: 'Para panameños de 65 años o más, en pobreza, que no tienen jubilación ni pensión.', take: 'Copia de la cédula de todos los de la casa, un recibo de luz o agua, el certificado de residencia y un dibujo de cómo llegar.',
      where: 'En la oficina del MIDES de tu provincia o en la junta comunal.', know: 'Pueden tardar: en 2026 revisaban solicitudes de años atrás. Pide un comprobante.',
    },
    pa_family: { name: 'Red de Oportunidades', what: 'Para hogares en extrema pobreza con hijos en la escuela, una mujer embarazada o niños menores de 5 años.', take: 'Copia de la cédula, la matrícula y el último boletín, la tarjeta de vacunas y un recibo de luz o agua.', where: 'En la oficina del MIDES de tu provincia.' },
    pa_disability: { name: 'Ángel Guardián', what: 'Para personas con una discapacidad severa que dependen de otra persona, en extrema pobreza.', take: 'Copia de su cédula y de quien la representa, el diagnóstico y un recibo de luz o agua.', where: 'En la oficina del MIDES de tu provincia.' },
    pa_food: { name: 'Bono alimenticio, SENAPAN', what: 'Para hogares en pobreza a los que no les alcanza la comida, con hijos en la escuela, una mujer embarazada o niños menores de 5 años.', take: 'Copia de la cédula, la matrícula o la tarjeta de vacunas y un recibo de luz o agua.', where: 'En la oficina del MIDES de tu provincia.' },

    mx_old: { name: 'Pensión para Adultos Mayores', what: 'Para todas las personas mexicanas de 65 años o más que viven en México. No importa si tienen otra pensión.', take: 'Acta de nacimiento, identificación, CURP reciente y comprobante de domicilio.', where: 'En el Módulo de Bienestar de tu comunidad.' },
    mx_women: { name: 'Pensión Mujeres Bienestar', what: 'Para mujeres mexicanas de 60 a 64 años que viven en México.', take: 'Acta de nacimiento, identificación, CURP reciente y comprobante de domicilio.', where: 'En el Módulo de Bienestar de tu comunidad.' },
    mx_disability: { name: 'Pensión para Personas con Discapacidad', what: 'Para personas mexicanas con una discapacidad permanente. En 24 estados, hasta los 64 años; en los demás, hasta los 29, y más en algunas comunidades.', take: 'Acta de nacimiento, identificación, CURP reciente, comprobante de domicilio y el certificado médico.', where: 'En el Módulo de Bienestar de tu comunidad.' },
    mx_baby: { name: 'Apoyo para hijos de madres trabajadoras', what: 'Para madres, padres solos o tutores de un niño menor de 4 años.', where: 'En el Módulo de Bienestar de tu comunidad.', know: 'El monto es por cada niño.' },
    mx_primary: { name: 'Beca Rita Cetina, primaria', what: 'Para cada estudiante de una primaria pública. No importa cuánto gane la familia.', take: 'CURP, identificación, comprobante de domicilio y una cuenta Llave MX.', where: 'En su página, por internet.' },
    mx_secondary: { name: 'Beca Rita Cetina, secundaria', what: 'Para familias con hijos en una secundaria pública. Dan 700 pesos más por cada hijo adicional en secundaria.', take: 'CURP, identificación, comprobante de domicilio y una cuenta Llave MX.', where: 'En su página, por internet.' },
    mx_study: { name: 'Becas para prepa y universidad', what: 'Benito Juárez, 1,900 pesos en bachillerato público. Jóvenes Escribiendo el Futuro, 5,800 en universidades públicas prioritarias.', where: 'Por internet, con Llave MX.' },
    mx_work: { name: 'Jóvenes Construyendo el Futuro', what: 'Para jóvenes de 18 a 29 años que no estudian ni trabajan. Aprenden en un negocio hasta 12 meses y les pagan cada mes.', where: 'En su página, por internet.', know: 'La Secretaría del Trabajo prevé abrir otra vez en enero de 2027.' },
  },
  who: { old: 'Una persona mayor', baby: 'Un bebé o una embarazada', school: 'Un niño que va a la escuela', study: 'Un joven', disability: 'Una persona con discapacidad', home: 'Necesitamos casa', food: 'No nos alcanza el dinero' },
  door: {
    always: 'Se puede pedir cualquier día.', dates: 'Solo inscriben en ciertas fechas. Pregunta cuándo es la próxima.', chosen: 'No hay formulario: ellos eligen los hogares. Llama y pregunta cómo entrar en la lista.',
    ask: 'No encontré si reciben personas nuevas. Pregunta antes de ir.', given: 'No hay que hacer trámite.',
  },
  each: { month: 'al mes', two_months: 'cada dos meses', year: 'al año', once: 'una sola vez', time: 'en cada entrega' },
  range: (from, to) => `${from} a ${to}`,
  fits: 'La edad alcanza.', early: (years, from) => `Es desde los ${from} años: ${years === 1 ? 'falta 1' : `faltan ${years}`}.`, late: (to) => `Es hasta los ${to} años.`,
  askWho: 'Te busco qué ayuda del Gobierno puede haber. ¿Para quién es?', askCountry: '¿En qué país están?', again: 'No te entendí bien.',
  none: (country) => `No encontré en ${country} una ayuda del Gobierno para esto que pueda confirmar, y no te voy a inventar una.`,
  care: 'Pedirla es gratis: si alguien te cobra por inscribirte, es una estafa. Quien decide es la oficina, no yo.', read: (day) => `Lo leí el ${day}. Los montos pueden cambiar cada año.`,
  extension: (number) => `extensión ${number}`,
  all: (country) => `Ver todas las ayudas de ${country}`, near: 'Comida y chambas de hoy', people: 'Pedir ayuda a la comunidad',
  page: {
    title: '¿Qué ayuda me toca?', lead: 'Lo que el Gobierno da a quien lo pide: quién puede, cuánto es, qué llevar y dónde. Leído en las páginas oficiales y en la prensa.',
    description: 'Ayudas del Gobierno en Nicaragua, Guatemala, El Salvador, Honduras, Costa Rica, Panamá y México: pensiones, bonos y becas. Quién puede pedirlas, cuánto dan y dónde se piden, gratis.',
    country: 'País', who: '¿Para quién es?', everything: 'Todas', gives: 'Dan', notMoney: 'No es dinero', take: 'Qué llevar', where: 'Dónde se pide', know: 'Antes de ir', sources: 'De dónde sale', free: 'Pedirla es gratis',
    freeText: 'Nadie tiene que cobrarte por inscribirte ni pedirte la clave del banco. Si lo hacen, es una estafa.', decide: 'Decide la oficina', decideText: 'Roxi te dice lo que existe y lo que piden. No puede prometerte que te la den.',
    talk: 'Preguntarle a Roxi', call: 'Llamar', web: 'Abrir su página', link: '¿Qué ayuda me toca?', pick: '¿En qué país estás?', turn: 'Ayudas', send: 'Mandarlo por WhatsApp', sendText: (name) => `Mira si esto te sirve: ${name}. Aquí dice quién puede pedirla, qué llevar y dónde. Es gratis.`, counted: (many, country) => `${many} ${many === 1 ? 'ayuda' : 'ayudas'} en ${country}`,
  },
};
