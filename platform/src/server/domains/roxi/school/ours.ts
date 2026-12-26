import type { Lesson } from './lesson';

/**
 * The first recipes, written by the team: she begins with these, and a teacher sees in them what a good one is like. They pass
 * the same checks as any other (tests/unit/roxi-school.test.ts).
 *
 * The texts are for the person to send or publish as theirs, so they speak as people speak here, and they say nothing that the
 * person did not: no "the best", no price and no promise that is not an answer.
 */
export const OURS: readonly Lesson[] = [
  {
    kind: 'recipe', slug: 'publicacion-para-facebook', title: 'Publicación de Facebook para vender', group: 'selling',
    asks: ['hazme una publicación para facebook', 'escríbeme un post para vender en facebook', 'qué pongo en facebook para vender', 'texto para publicar en marketplace', 'cómo escribo una publicación para vender', 'ayúdame con un post de mi producto', 'necesito una publicación bonita para mi negocio', 'post para facebook de lo que vendo', 'publicación para grupos de facebook', 'una publicación que llame la atención', 'texto para anunciar mi comida en facebook', 'qué escribo en el post de facebook'],
    questions: [
      { key: 'producto', ask: '¿Qué vendes?', example: 'nacatamales de cerdo' },
      { key: 'detalle', ask: '¿Qué tiene de bueno? Dilo como se lo dirías a un vecino.', example: 'los hago con leña, el mismo día' },
      { key: 'precio', ask: '¿Cuánto cuesta?', example: '80 córdobas cada uno', optional: true },
      { key: 'lugar', ask: '¿Dónde estás, o hasta dónde llevas?', example: 'Ciudad Sandino, y llevo a Managua' },
    ],
    results: [
      '¡Hoy hay {producto}! 🙌\n\n{detalle}.\n\n💵 {precio}\n📍 {lugar}\n\nEscríbeme por aquí y te aparto lo tuyo.',
      '¿Buscabas {producto}?\n\n{detalle}.\n\nPrecio: {precio}\nLugar: {lugar}\n\nMándame un mensaje y te cuento. Si conoces a alguien que le sirva, compártelo, ¡gracias!',
      '{producto} en {lugar}.\n\n{detalle}.\nCuesta {precio}.\n\nPregunta sin pena: contesto todos los mensajes.',
    ],
    tip: 'Pon una foto con luz de día, de cerca y con el fondo limpio. Las publicaciones con foto propia dan más confianza.',
  },
  {
    kind: 'recipe', slug: 'guion-de-video-para-vender', title: 'Guion de un video corto para vender', group: 'social',
    asks: ['hazme un guion para un video de tiktok', 'qué digo en un video para vender', 'cómo hago un reel de mi negocio', 'ideas para un tiktok de mi producto', 'guion para reel de instagram', 'quiero grabar un video de lo que vendo', 'qué grabo para tiktok', 'video corto para promocionar mi producto', 'escríbeme lo que tengo que decir en el video', 'guion de 30 segundos para vender', 'cómo hago videos para vender por tiktok', 'video para mis redes'],
    questions: [
      { key: 'producto', ask: '¿Qué vendes?', example: 'pan casero' },
      { key: 'problema', ask: '¿Qué le resuelve a la gente?', example: 'tener pan caliente sin salir de la casa' },
      { key: 'prueba', ask: '¿Qué puedes enseñar en el video?', example: 'cómo sale del horno' },
      { key: 'pedido', ask: '¿Cómo te piden?', example: 'por mensaje, antes de las 4' },
    ],
    results: [
      'VIDEO DE 30 SEGUNDOS\n\n1. (3 segundos) De cerca: {prueba}.\nDi: «Mira esto».\n\n2. (7 segundos) Tú, mirando a la cámara.\nDi: «Si quieres {problema}, esto es para ti».\n\n3. (12 segundos) Enseña el producto: {producto}. Muévelo, ábrelo, que se vea bien.\nDi qué es y cómo lo haces, con tus palabras.\n\n4. (8 segundos) Tú otra vez.\nDi: «Pídeme {pedido}. Escríbeme y te lo aparto».',
      'VIDEO DE 20 SEGUNDOS, SIN SALIR TÚ\n\n1. Pon este texto en grande: «¿{problema}?»\n\n2. Graba de cerca, con luz de día: {prueba}. Tres tomas cortas, de 4 segundos cada una.\n\n3. Mientras se ve, di con tu voz: «Esto es {producto}. Lo hago yo, y te lo tengo listo».\n\n4. Termina con el producto quieto y este texto: «Pídelo {pedido}».',
    ],
    tip: 'Graba con el teléfono parado, cerca de una ventana y sin música fuerte. Si te equivocas, sigue: se ve más natural.',
  },
  {
    kind: 'recipe', slug: 'estados-de-whatsapp', title: 'Estados de WhatsApp para toda la semana', group: 'selling',
    asks: ['estados de whatsapp para vender', 'qué pongo en mis estados de whatsapp', 'ideas para estados de mi negocio', 'textos para estados de la semana', 'qué publico cada día en whatsapp', 'plan de publicaciones para la semana', 'calendario de publicaciones para mi negocio', 'no sé qué publicar esta semana', 'historias para vender en whatsapp', 'qué subo a mis estados para vender más', 'ideas para publicar todos los días'],
    questions: [
      { key: 'negocio', ask: '¿Cómo se llama tu negocio?', example: 'Pulpería Doña Rosa', name: true },
      { key: 'producto', ask: '¿Qué es lo que más quieres vender esta semana?', example: 'sopa de res los sábados' },
      { key: 'horario', ask: '¿A qué hora atiendes?', example: 'de 7 de la mañana a 6 de la tarde' },
    ],
    results: [
      'LUNES\n¡Buenos días! Ya abrimos en {negocio}. Atendemos {horario}.\n\nMARTES\nFoto de cerca, con este texto: «Esta semana tenemos {producto}».\n\nMIÉRCOLES\nPregunta: «¿Qué les gustaría encontrar en {negocio}? Los leo».\n\nJUEVES\nVideo de 10 segundos preparando: {producto}.\n\nVIERNES\n«¿Ya apartaste lo tuyo? {producto}. Escríbeme y te lo guardo».\n\nSÁBADO\nFoto de un cliente contento, si te da permiso: «Gracias por venir a {negocio}».\n\nDOMINGO\n«Descansen. Mañana los esperamos, {horario}».',
    ],
    tip: 'Sube cada uno entre las 6 y las 8 de la mañana o de la noche: es cuando más gente los mira. Prueba y quédate con la hora que mejor te funcione.',
  },
  {
    kind: 'recipe', slug: 'descripcion-de-mi-negocio', title: 'Descripción de tu negocio para el perfil', group: 'selling',
    asks: ['escríbeme la descripción de mi negocio', 'qué pongo en el perfil de mi negocio', 'biografía para instagram de mi negocio', 'descripción para la página de facebook', 'presentación de mi emprendimiento', 'cómo describo mi negocio', 'texto de presentación para mi tienda', 'información para el perfil de whatsapp business', 'bio para mi emprendimiento', 'qué escribo en acerca de mi negocio'],
    questions: [
      { key: 'negocio', ask: '¿Cómo se llama tu negocio?', example: 'Taller Los Primos', name: true },
      { key: 'hace', ask: '¿Qué haces o qué vendes?', example: 'arreglamos motos y vendemos repuestos' },
      { key: 'lugar', ask: '¿Dónde está?', example: 'del mercado, una cuadra al lago' },
      { key: 'distinto', ask: '¿Por qué te buscan a ti y no a otro?', example: 'explicamos qué tiene la moto antes de cobrar', optional: true },
    ],
    results: [
      'CORTA, para Instagram o WhatsApp:\n{negocio}: {hace}.\n📍 {lugar}\n\nLARGA, para la página:\nSomos {negocio}. {hace}.\n{distinto}.\nNos encuentras aquí: {lugar}. Escríbenos y con gusto te atendemos.',
      'CORTA:\n{hace}. {negocio}.\n📍 {lugar}\n\nLARGA:\n¡Bienvenidos a {negocio}!\nLo que hacemos: {hace}.\nPor qué nos buscan: {distinto}.\nDónde estamos: {lugar}.\nPregunta lo que quieras, sin compromiso.',
    ],
  },
  {
    kind: 'recipe', slug: 'cliente-que-no-contesto', title: 'Mensaje para un cliente que no volvió a contestar', group: 'selling',
    asks: ['un cliente me dejó en visto', 'qué le escribo a un cliente que no contesta', 'el cliente preguntó y ya no respondió', 'cómo le recuerdo a un cliente sin molestar', 'mensaje para retomar una venta', 'preguntó el precio y desapareció', 'seguimiento a un cliente por whatsapp', 'el cliente dijo que me avisaba y nada', 'cómo insisto sin ser pesado con un cliente', 'mensaje de seguimiento para vender'],
    questions: [
      { key: 'cliente', ask: '¿Cómo se llama el cliente?', example: 'Marta', name: true },
      { key: 'producto', ask: '¿Por cuál producto te preguntó?', example: 'la cama matrimonial' },
      { key: 'novedad', ask: '¿Hay algo nuevo que decirle?', example: 'todavía la tengo y se la puedo llevar', optional: true },
    ],
    results: [
      'Hola, {cliente}, ¿cómo está? Le escribo por {producto}.\n{novedad}.\n¿Todavía le interesa? Si ya no, no hay ningún problema, solo me avisa.',
      'Buenas, {cliente}. Me quedé pendiente con usted por {producto}.\nLe cuento: {novedad}.\nSi tiene alguna duda, con gusto se la aclaro. Y si ya lo resolvió, gracias por preguntar.',
    ],
    tip: 'Mándalo una sola vez, unos dos días después. Si no contesta, déjalo ahí: quizá vuelva por otra cosa.',
  },
  {
    kind: 'recipe', slug: 'pedir-permiso-en-el-trabajo', title: 'Pedir permiso en el trabajo', group: 'work',
    asks: ['cómo pido permiso en el trabajo', 'mensaje para mi jefe pidiendo permiso', 'necesito faltar mañana al trabajo', 'escríbele a mi jefa que no puedo llegar', 'pedir el día libre', 'mensaje para pedir salir temprano', 'cómo le digo a mi jefe que voy a faltar', 'carta para pedir permiso laboral', 'quiero pedir unas horas en el trabajo', 'permiso para faltar por un asunto familiar'],
    questions: [
      { key: 'jefe', ask: '¿A quién se lo mandas?', example: 'don Carlos', name: true },
      { key: 'cuando', ask: '¿Qué día y qué horas necesitas?', example: 'el viernes por la mañana' },
      { key: 'motivo', ask: '¿Por qué? Di solo lo que quieras contar.', example: 'tengo una reunión en la escuela de mi hija' },
      { key: 'arreglo', ask: '¿Cómo vas a dejar cubierto tu trabajo?', example: 'dejo listo el pedido el jueves', optional: true },
    ],
    results: [
      'Buenos días, {jefe}. Le escribo para pedirle permiso {cuando}, porque {motivo}.\nPara no atrasar el trabajo, {arreglo}.\n¿Le parece bien? Quedo atento a su respuesta. Muchas gracias.',
      'Buenas, {jefe}. ¿Será posible que me dé permiso {cuando}?\nEl motivo es este: {motivo}.\nMi trabajo queda así: {arreglo}.\nLe agradezco mucho, y me confirma cuando pueda.',
    ],
    tip: 'Pídelo con tiempo y por escrito, y guarda la respuesta.',
  },
  {
    kind: 'recipe', slug: 'mensaje-para-pedir-trabajo', title: 'Mensaje para pedir trabajo por WhatsApp', group: 'work',
    asks: ['qué escribo para pedir trabajo por whatsapp', 'mensaje para aplicar a un trabajo', 'cómo me presento para un empleo', 'mensaje para mandar mi currículum', 'texto para enviar el cv', 'cómo escribo a una empresa pidiendo trabajo', 'presentarme para una vacante', 'qué pongo cuando mando mi hoja de vida', 'correo para solicitar empleo', 'mensaje para preguntar si están contratando'],
    questions: [
      { key: 'nombre', ask: '¿Cómo te llamas?', example: 'Ana López', name: true },
      { key: 'puesto', ask: '¿Qué trabajo buscas?', example: 'cajera' },
      { key: 'experiencia', ask: '¿Qué has hecho que te sirva para eso?', example: 'dos años en una tienda, con caja y atención a clientes' },
      { key: 'horario', ask: '¿Cuándo puedes empezar o qué horario tienes?', example: 'desde el lunes, todo el día', optional: true },
    ],
    results: [
      'Buenos días. Me llamo {nombre} y me interesa el puesto de {puesto}.\nMi experiencia: {experiencia}.\nDisponibilidad: {horario}.\nLe puedo mandar mi hoja de vida por este medio. Muchas gracias por su tiempo.',
      'Buenas tardes. Soy {nombre}. Quisiera saber si están buscando a alguien para {puesto}.\nLo que sé hacer: {experiencia}.\nPuedo trabajar {horario}.\nSi me da la oportunidad de una entrevista, con gusto llego. Gracias.',
    ],
    tip: 'Mándalo entre 8 y 10 de la mañana, sin audios. Si te piden dinero para darte el trabajo, es una estafa.',
  },
  {
    kind: 'recipe', slug: 'pedir-disculpas', title: 'Pedir disculpas de verdad', group: 'messages',
    asks: ['cómo pido disculpas', 'escríbeme un mensaje para pedir perdón', 'quiero disculparme con una amiga', 'mensaje para reconciliarme', 'la regué y quiero pedir perdón', 'cómo le digo que lo siento', 'carta para pedir perdón a mi hermano', 'me equivoqué y no sé cómo disculparme', 'mensaje de disculpa para mi pareja', 'pedir perdón sin excusas'],
    questions: [
      { key: 'persona', ask: '¿A quién le escribes?', example: 'Lucía', name: true },
      { key: 'hice', ask: '¿Qué hiciste? Dilo en primera persona.', example: 'te grité delante de todos' },
      { key: 'cambio', ask: '¿Qué vas a hacer distinto?', example: 'la próxima vez salgo a respirar antes de hablar' },
    ],
    results: [
      '{persona}, quiero pedirte perdón. {hice}, y estuvo mal. No tengo excusa.\nEntiendo que te doliera. De aquí en adelante, {cambio}.\nNo tienes que contestarme ya. Aquí estoy cuando quieras hablar.',
      'Hola, {persona}. He pensado mucho en lo que pasó. {hice}, y lo siento de verdad.\n{cambio}.\nMe importas, y me gustaría arreglarlo cuando tú estés lista o listo.',
    ],
    tip: 'No agregues un «pero». Una disculpa con explicaciones suena a excusa.',
  },
  {
    kind: 'recipe', slug: 'dar-las-gracias', title: 'Dar las gracias con palabras bonitas', group: 'messages',
    asks: ['mensaje de agradecimiento', 'cómo doy las gracias a alguien que me ayudó', 'escríbeme unas palabras de agradecimiento', 'carta de agradecimiento para una maestra', 'quiero agradecer a mi jefe', 'mensaje para dar las gracias a un amigo', 'palabras para agradecer un favor', 'texto de agradecimiento a mis padres', 'cómo agradezco un regalo', 'nota de gracias para un doctor'],
    questions: [
      { key: 'persona', ask: '¿A quién le das las gracias?', example: 'maestra Elena', name: true },
      { key: 'hizo', ask: '¿Qué hizo por ti? Empieza con «por».', example: 'por quedarse a explicarle a mi hijo' },
      { key: 'cambio', ask: '¿Qué cambió gracias a eso?', example: 'pasó matemáticas y volvió a creer en él', optional: true },
    ],
    results: [
      '{persona}, no quiero dejar pasar esto sin decírselo: gracias {hizo}.\nNo todo el mundo lo hace, y yo sí me di cuenta.\nGracias a usted, {cambio}.\nQue la vida se lo devuelva multiplicado.',
      'Querida persona que siempre está: gracias, {persona}. Gracias {hizo}.\nQuiero que sepa lo que logró: {cambio}.\nCon mucho cariño, y con la puerta de mi casa siempre abierta.',
    ],
  },
  {
    kind: 'recipe', slug: 'guion-para-exponer', title: 'Guion para exponer en clase', group: 'study',
    asks: ['tengo que exponer en clase', 'ayúdame con una exposición', 'cómo empiezo mi exposición', 'guion para exponer un tema', 'qué digo al exponer', 'mañana expongo y no sé qué decir', 'cómo hago una presentación oral', 'palabras para iniciar y terminar una exposición', 'guion para mi presentación de la universidad', 'cómo presento un tema frente a todos'],
    questions: [
      { key: 'nombre', ask: '¿Cómo te llamas?', example: 'Kevin', name: true },
      { key: 'tema', ask: '¿De qué tema vas a hablar?', example: 'los volcanes de Nicaragua' },
      { key: 'uno', ask: '¿Cuál es la idea más importante?', example: 'hay varios activos y se vigilan todo el año' },
      { key: 'dos', ask: '¿Y la segunda?', example: 'la ceniza hace fértil la tierra' },
      { key: 'tres', ask: '¿Quieres agregar una tercera?', example: 'cada volcán tiene su historia', optional: true },
    ],
    results: [
      'PARA EMPEZAR (di esto mirando a tus compañeros)\n«Buenos días. Soy {nombre} y les voy a hablar de un tema que nos toca de cerca: {tema}».\n\nPRIMERA IDEA\n«Lo más importante es esto: {uno}».\nPon un ejemplo tuyo, de algo que hayas visto.\n\nSEGUNDA IDEA\n«Además, {dos}».\nEnseña una foto o un dibujo y explícalo sin leer.\n\nTERCERA IDEA\n«Y hay algo más: {tres}».\n\nPARA TERMINAR\n«Si se van a acordar de una sola cosa sobre {tema}, que sea esta: {uno}. Gracias. ¿Alguien tiene una pregunta?»',
    ],
    tip: 'Practícalo dos veces en voz alta y con reloj. Escribe solo una palabra por idea en un papelito, y no lo leas todo.',
  },
  {
    kind: 'recipe', slug: 'palabras-para-una-fiesta', title: 'Palabras para una boda, unos quince o un cumpleaños', group: 'family',
    asks: ['palabras para un brindis', 'discurso para unos quince años', 'qué digo en la boda de mi hermano', 'palabras del papá para la quinceañera', 'discurso corto para un cumpleaños', 'me toca hablar en una fiesta', 'escríbeme un brindis', 'unas palabras para la graduación de mi hija', 'discurso de padrino', 'qué digo cuando me pidan unas palabras'],
    questions: [
      { key: 'quien', ask: '¿Para quién es la fiesta?', example: 'Sofía', name: true },
      { key: 'fiesta', ask: '¿Qué celebran? Dilo con «sus», «su» o «el».', example: 'sus quince años' },
      { key: 'soy', ask: '¿Quién eres tú de esa persona?', example: 'su tía' },
      { key: 'recuerdo', ask: '¿Qué recuerdo tienes con ella o con él?', example: 'cuando aprendió a andar en bicicleta y no quiso que la soltara' },
      { key: 'deseo', ask: '¿Qué le deseas?', example: 'que nunca pierda esa alegría' },
    ],
    results: [
      'Buenas noches a todos. Para quien no me conoce, soy {soy}.\n\nHoy celebramos {fiesta}, y yo no puedo evitar acordarme de un momento: {recuerdo}.\n\n{quien}, mirándote hoy pienso en todo lo que has caminado, y en toda la gente que te quiere y está aquí.\n\nTe deseo una cosa: {deseo}.\n\nLevantemos todos la copa. ¡Por {quien}!',
      'Prometo ser breve, porque sé que todos quieren bailar.\n\n{quien}: soy {soy}, y guardo un recuerdo que hoy quiero regalarte. {recuerdo}.\n\nDesde entonces supe quién eras. Hoy, en {fiesta}, solo te pido y te deseo {deseo}.\n\n¡Salud, y que viva {quien}!',
    ],
    tip: 'Léelo despacio y mira a la persona al decir su nombre. Dos minutos son suficientes.',
  },
  {
    kind: 'recipe', slug: 'aviso-para-los-vecinos', title: 'Aviso para el grupo de los vecinos', group: 'home',
    asks: ['aviso para los vecinos', 'mensaje para el grupo del barrio', 'cómo convoco una reunión de vecinos', 'texto para avisar a la comunidad', 'escríbeme un aviso para el grupo de la cuadra', 'convocatoria para limpiar el barrio', 'mensaje para organizar a los vecinos', 'aviso de reunión de la comunidad', 'invitar a los vecinos a una actividad', 'comunicado para la colonia'],
    questions: [
      { key: 'asunto', ask: '¿Qué quieres avisar?', example: 'vamos a limpiar el cauce antes de las lluvias' },
      { key: 'cuando', ask: '¿Qué día y a qué hora?', example: 'sábado a las 7 de la mañana' },
      { key: 'donde', ask: '¿Dónde?', example: 'frente a la escuela' },
      { key: 'traer', ask: '¿Qué tienen que llevar o hacer?', example: 'llevar guantes y un saco', optional: true },
      { key: 'firma', ask: '¿Quién avisa?', example: 'Rosa, de la casa verde', name: true },
    ],
    results: [
      '📢 AVISO PARA TODOS\n\n{asunto}.\n\n🗓 {cuando}\n📍 {donde}\n👉 {traer}\n\nEntre todos se hace rápido. Confirmen aquí con un 👍 quién llega.\n\n{firma}',
      'Buenas, vecinos y vecinas.\n\nLes cuento: {asunto}.\nCuándo: {cuando}.\nDónde: {donde}.\nQué hace falta: {traer}.\n\nSi alguien no puede ese día pero quiere ayudar, que me escriba.\nGracias a todos.\n{firma}',
    ],
  },
];
