import type { ReturnWords } from './index';

export const returningEs: ReturnWords = {
  steps: {
    gt_centre: { name: 'Al bajar del avión', what: 'Te reciben en el Centro de Recepción de Retornados, en la zona 13 de la capital: médico, comida, internet y llamadas. Pide entrar al Plan Retorno al Hogar, que es gratis y voluntario, y te llevan al centro de la zona 1 (FEGUA). Si entraste por tierra, llama o escribe a estos números.' },
    gt_dpi: { name: 'Tu DPI, gratis y con prioridad', what: 'Con la contraseña que te da Migración al llegar, el RENAP te lo hace sin cobrarte.' },
    gt_papers: { name: 'Antecedentes y licencia', what: 'En el centro de la zona 1 te ayudan a sacar gratis los antecedentes penales y policíacos y la licencia de conducir. Te los van a pedir para trabajar.' },
    gt_work: { name: 'Que valga lo que aprendiste allá', what: 'El mismo plan te certifica lo que sabes hacer, te conecta con empresas y te orienta sobre el trabajo temporal en otro país, con papeles.' },
    gt_school: { name: 'Tus hijos, a la escuela', what: 'La escuela los tiene que inscribir aunque falten papeles, mientras los completas. Si nacieron allá, inscríbelos también en el RENAP.' },

    hn_centre: { name: 'Al llegar', what: 'Te reciben en el Centro de Atención al Migrante Retornado: en el aeropuerto de San Pedro Sula o en Omoa, y a las familias en Belén. Por ley te dan comida, atención de salud, una llamada y transporte, y hasta dos noches de techo si te hacen falta. Deja bien escritos tu teléfono y tu dirección: sirven para el bono.' },
    hn_bonus: { name: 'El bono de L 2,500', what: 'Está aprobado para quien regresó desde el 27 de enero de 2026 y quedó registrado en Migración. Se entrega en una tarjeta, y nadie te puede cobrar por tramitarlo: quien te cobre te está estafando.', know: 'El 15 de diciembre de 2026 todavía no lo entregaban, ni habían dicho en qué banco ni cuándo.' },
    hn_dni: { name: 'Tu DNI', what: 'Sin él no firmas contrato ni cobras. La primera vez es gratis; si lo perdiste, reponerlo cuesta L 200. Se saca en el Registro Nacional de las Personas.' },
    hn_work: { name: 'Buscar trabajo', what: 'Inscríbete gratis en Empléate, la bolsa de trabajo del Gobierno, o ve a una oficina del Servicio Nacional de Empleo.' },
    hn_school: { name: 'Tus hijos', what: 'Inscríbelos en el Registro Civil y en la escuela cuanto antes.' },
    hn_things: { name: 'Traer tus cosas sin impuestos', what: 'Una ley de 2026 deja entrar sin impuestos las herramientas, lo de la casa y los carros de quien regresa, con una constancia de Migración. Pregunta cómo antes de mandar nada.' },

    sv_centre: { name: 'Al llegar', what: 'Te recibe la Gerencia de Atención al Migrante. Te dan comida, llamadas y dinero para el pasaje, y te llevan a una de las cuatro terminales de buses. Si ese día no alcanzas a llegar a tu casa, hay dónde dormir. A ese teléfono puede llamar tu familia para saber qué día y a qué hora llegas.' },
    sv_dui: { name: 'Tu DUI', what: 'La primera vez es gratis; renovarlo o reponerlo cuesta $10.31. Se hace con cita en un DUICentro.' },
    sv_start: { name: 'Volver a empezar', what: 'La Cancillería tiene ventanillas para quien regresó, en todo el país: certifican lo que sabes hacer, dan cursos, ayudan a buscar trabajo y apoyan negocios con capital semilla.' },
    sv_records: { name: 'Antecedentes penales', what: 'Te los van a pedir para trabajar. Se sacan en línea y cuestan $3.' },

    mx_letter: { name: 'Tu constancia de repatriación', what: 'Te la da Migración en la frontera o en el aeropuerto, gratis. Con ella se pide todo lo demás: tómale fotos y no se la dejes a nadie.' },
    mx_centre: { name: 'México te abraza', what: 'En el centro de atención te dan comida, hasta tres días de techo, el viaje a tu estado y la tarjeta Bienestar Paisano, con 2,000 pesos por una sola vez. La tarjeta se entrega ahí: pídela antes de irte. El 079 contesta las 24 horas.' },
    mx_late: { name: 'Si ya te fuiste a tu casa', what: 'Si regresaste después del 20 de enero de 2025 y no te registraste, ve a una oficina de repatriación de Migración con algo que pruebe la fecha y una carta que diga para qué pides la constancia.' },
    mx_health: { name: 'Médico', what: 'Hasta tres meses de atención en el IMSS para ti y tu familia. Así lo dice el decreto de 2026, que llega hasta el 31 de diciembre: pregunta si ya salió el que sigue.' },
    mx_curp: { name: 'CURP y acta de nacimiento', what: 'Te imprimen la CURP y te ayudan con el acta. Si nunca te registraron, te dan una CURP temporal por un año: regístrate antes de que se venza.' },
    mx_work: { name: 'Buscar trabajo', what: 'El Servicio Nacional de Empleo tiene su bolsa de trabajo en línea y en el 079.' },
    mx_school: { name: 'Tus hijos, a la escuela', what: 'La escuela los recibe de inmediato, en cualquier época del año, aunque no traigan papeles.' },

    us_find: { name: 'Encontrar a alguien detenido', what: 'Se busca con su nombre y apellidos, escritos igual que allá, y el país donde nació; o con su número A. No sirve para menores de 18.' },
    us_wages: { name: 'El trabajo que no te pagaron', what: 'Si trabajaste en Estados Unidos, lo que ya trabajaste te lo deben, con papeles o sin ellos. Se reclama a la División de Horas y Salarios, que atiende en español. En su página puedes ver si ya cobraron por ti: guardan ese dinero tres años. Desde otro país, ese teléfono puede no entrar.' },
    us_things: { name: 'La bolsa y los papeles que te quitaron', what: 'Pídelos primero en el centro donde te reciben. Si se quedaron allá, escribe a la oficina de ICE que llevaba ese centro de detención, con tu nombre, tu número A y una copia del recibo de tus cosas.' },
    us_children: { name: 'Los hijos que nacieron allá', what: 'Trae su acta de nacimiento de allá, y pregunta en el registro civil de tu país cómo inscribirlos.' },
    us_back: { name: 'Volver a irte', what: 'Después de una deportación de Estados Unidos, la ley pone 5, 10 o 20 años antes de poder entrar, y a veces es para siempre. Entrar antes sin permiso lo empeora. El permiso se pide con el formulario I-212: habla antes con un abogado de inmigración. Quien te ofrezca papeles rápidos te quiere estafar.' },
  },
  when: { today: 'Hoy', week: 'Esta semana', month: 'Este mes', there: 'Lo que dejaste en Estados Unidos' },
  welcome: 'Aquí estoy contigo. Vamos paso a paso.', waits: 'Esto es lo que va a necesitar al llegar.', askCountry: '¿A qué país?',
  none: (country) => `Busqué y no encontré ningún programa ni teléfono del Gobierno para quien regresa a ${country}. Esto sí te sirve:`,
  unread: (country) => `Todavía no he leído qué hay para quien regresa a ${country}, y no quiero inventarlo. Esto sí te sirve:`,
  notThis: (country) => `De eso no encontré nada de ${country}. Esto sí te sirve:`,
  care: 'No le cuentes a cualquiera que acabas de llegar, y no uses el teléfono de un desconocido.', careMore: 'Hay quien busca a los que regresan para robarles o estafarlos. Lleva encima, y no en la bolsa, el dinero, los papeles y los números de tu gente.',
  free: 'Nada de esto se paga, menos los documentos que dicen su precio. Si alguien te cobra por tramitarte una ayuda, es una estafa.', read: (day) => `Lo leí el ${day}. Llama antes de ir: esto cambia.`,
  all: (country) => `Todo lo de ${country}, paso a paso`,
  ask: { papers: 'Mis papeles', work: 'Buscar trabajo', wages: 'No me pagaron allá', things: 'Mis cosas se quedaron allá', find: 'Tengo a alguien detenido' },
  page: {
    title: 'Volví a mi país', lead: 'Te deportaron o regresaste. Aquí está qué hacer hoy, esta semana y este mes, y cómo recuperar lo que dejaste en Estados Unidos.', description: 'Qué hacer al regresar deportado o por tu cuenta a Guatemala, Honduras, El Salvador, México o Nicaragua: quién te recibe, tus papeles, trabajo, y el pago y las cosas que dejaste allá.',
    country: '¿A qué país volviste?', call: 'Llamar', web: 'Abrir la página', done: 'Ya lo hice', kept: 'Lo que marcas se queda en este teléfono. Yavaya no lo recibe.', sources: 'De dónde sale', papers: 'Cómo sacar tu cédula o documento', work: 'Trabajos para hoy cerca de ti', tell: 'Avisar que ya llegué', talk: 'Preguntarle a Roxi', careTitle: 'Cuídate al llegar', freeTitle: 'Es gratis',
    drawn: 'Una calle al anochecer. Una mochila en el suelo, junto a la puerta abierta de una casa con luz.', changed: 'Ojo', lights: 'Cada paso que haces enciende una luz en la calle.', finished: 'Hiciste todos los pasos. La calle entera tiene luz.',
    here: (country) => `Ya estoy en ${country}. Llegué bien. Estos son los pasos que voy a seguir:`, count: (done, all) => (done ? `Llevas ${done} de ${all}` : `${all} pasos, uno a la vez`),
  },
};
