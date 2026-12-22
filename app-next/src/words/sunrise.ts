import { atHour, itIs, theHour } from './hours.ts';

/**
 * Words of "Buenos días" (src/sunrise). Most of who reads or hears them is older and by themselves, or far away and
 * worried: short, warm, and never promising more than it does.
 */
export const SUNRISE = {
  title: 'Buenos días',

  // The window, before.
  hello: (name: string) => (name ? `Buenos días, ${name}` : 'Buenos días'),
  lift: 'Levantá el sol con el dedo.',
  liftSeen: (names: string) => `Levantá el sol con el dedo, y ${names} va a saber que amaneciste bien.`,
  liftSeenMany: (names: string) => `Levantá el sol con el dedo, y ${names} van a saber que amaneciste bien.`,
  iAmUp: 'Ya amanecí',
  callMe: 'Hoy quiero que me llamen',
  night: 'Todavía es de noche',
  nightLine: 'Tu sol sale desde las tres. Si no podés dormir, aquí hay con qué respirar despacio.',
  breathe: 'Un momento de calma',
  touch: 'Tu ventana. Deslizá el dedo hacia arriba para levantar el sol.',

  // The window, after.
  upAt: (hour: string) => `Tu sol salió ${atHour(hour)}`,
  knows: (names: string) => `${names} ya lo sabe.`,
  know: (names: string) => `${names} ya lo saben.`,
  waits: 'No hay señal. En cuanto vuelva, se lo digo a tu gente con la hora de ahora.',
  nobodyYet: '¿A quién le gustaría saber cada mañana que amaneciste bien?',
  choose: 'Elegir quién lo ve',
  tellFriend: (name: string) => (name ? `Avisarle a ${name} por WhatsApp` : 'Avisar por WhatsApp'),
  friendText: 'Buenos días. Ya amanecí y estoy bien.',
  asked: (names: string) => `Le pedimos a ${names} que te llame hoy.`,
  askedMany: (names: string) => `Les pedimos a ${names} que te llamen hoy.`,
  hug: (name: string) => `${name} te mandó un abrazo`,
  hugLine: 'Te lo trajo un guardabarranco.',
  yourPeople: 'Tu gente',
  othersNeed: (names: string) => `Mirá la ventana de ${names}`,
  others: 'El sol de los tuyos',
  seeSomebody: 'Quiero ver el sol de alguien',
  myWindow: 'Mi ventana',

  // When they ask to be called and there is nobody to ask.
  callTitle: '¿Con quién querés hablar?',
  callLine: 'Todavía nadie ve tu sol, así que no hay a quién avisarle. Podés llamar vos ahora mismo.',
  callFriend: (name: string) => `Llamar a ${name}`,
  callListen: 'Alguien que te escuche',
  callCompany: 'Buscar compañía cerca',

  // The day.
  day: 'Tu día',
  dayAloud: 'Escuchar mi día',
  dayHush: 'Callar la voz',
  dose: (names: string) => `Te toca ${names}`,
  visit: (what: string, place: string) => (place ? `${what}, en ${place}` : what),
  dayFree: 'No tenés medicinas ni citas anotadas para hoy.',
  dayOpen: 'Mis medicinas y citas',

  // What the voice says.
  said: {
    hello: (name: string) => (name ? `Buenos días, ${name}.` : 'Buenos días.'),
    today: (date: string) => `Hoy es ${date}.`,
    knows: (names: string) => `${names} ya sabe que amaneciste bien.`,
    know: (names: string) => `${names} ya saben que amaneciste bien.`,
    hug: (name: string) => `${name} te mandó un abrazo.`,
    dose: (hour: string, names: string) => `A ${hour} te toca ${names}.`,
    visit: (hour: string, what: string, place: string) => (place ? `A ${hour} tenés ${what}, en ${place}.` : `A ${hour} tenés ${what}.`),
    free: 'Que tengás un buen día.',
  },

  // Who sees it.
  peopleTitle: 'Quién ve tu sol',
  peopleLine: 'Ven a qué hora lo levantás, y nada más. Ni dónde estás, ni qué hacés.',
  peopleNone: 'Todavía nadie. Empezá por una persona que te quiera de verdad.',
  peopleSince: 'Ve tu sol',
  peopleHug: (when: string) => `Te mandó un abrazo ${when}`,
  remove: 'Quitar',
  removeAsk: (name: string) => `${name} va a dejar de ver tu sol, y le vamos a decir que ya no lo ve. ¿Lo quitamos?`,
  invite: 'Invitar a alguien',
  needSignIn: 'Para que tu gente vea tu sol, entrá a tu cuenta. Sin cuenta igual podés levantarlo y avisar por WhatsApp.',
  signInTheirs: 'Entrá a tu cuenta para ver el sol de los tuyos.',

  byTitle: 'Avisarles si a esta hora no ha salido',
  bySave: 'Guardar la hora',
  bySaved: 'Listo. Les avisamos si a esa hora no ha salido.',
  restTitle: 'Voy a descansar unos días',
  restLine: 'Un viaje, una visita, unos días en el hospital: mientras descansás no le avisamos a nadie, y ellos lo saben.',
  restDays: (days: number) => `${days} días`,
  resting: (date: string) => `Descansás hasta el ${date}. Hasta entonces no le avisamos a nadie.`,
  restEnd: 'Terminar el descanso',

  wake: 'Que el teléfono me dé los buenos días',
  wakeHint: 'Suena a la hora que digás, solo si tu sol no ha salido.',
  wakeHour: '¿A qué hora?',
  aloud: 'Que la voz me salude',
  aloudHint: 'Dice qué día es, qué medicinas te tocan y tus citas.',
  aloudHintShort: 'Dice qué día es y quién sabe que estás bien.',
  nameLabel: '¿Cómo te digo?',
  namePlaceholder: 'Rosa',
  friendTitle: 'Avisar por WhatsApp',
  friendLine: 'Para alguien que no tiene Yavaya. Después de levantar tu sol queda el mensaje escrito: vos lo enviás.',
  friendName: '¿Cómo se llama?',
  friendNamePlaceholder: 'Marta',
  friendPhone: 'Su número, con el código del país',
  friendPhonePlaceholder: '+505 8888 7777',
  onlyHere: 'Se queda en tu teléfono.',

  // Inviting.
  inviteTitle: { mine: 'Que alguien vea tu sol', yours: 'Ver el sol de alguien' },
  inviteLine: {
    mine: 'Mandale esto a la persona que elijás. Sirve para una sola persona, durante 7 días.',
    yours: 'Mandáselo a quien querés cuidar. No vas a ver nada hasta que te diga que sí. Sirve para una sola persona, durante 7 días.',
  },
  inviteText: {
    mine: (url: string) => `Quiero que sepás cada mañana que amanecí bien. Abrí esto y vas a ver mi sol: ${url}`,
    yours: (url: string) => `Me gustaría saber cada mañana que amaneciste bien. Abrí esto y levantá tu sol: ${url}`,
  },
  inviteScan: 'Si está con vos, que lo escanee con la cámara de su teléfono',
  inviteDictate: 'O dictale este código',
  inviteSend: 'Enviar por WhatsApp',

  // Joining.
  joinTitle: { mine: (name: string) => `${name} quiere que veas su sol`, yours: (name: string) => `${name} quiere saber que amaneciste bien` },
  joinLine: {
    mine: 'Cada mañana vas a ver a qué hora lo levantó. Si un día no sale, te avisamos para que llamés.',
    yours: (name: string) => `Cada mañana levantás tu sol, y ${name} ve a qué hora. Nada más: ni dónde estás ni qué hacés. Podés quitarlo cuando querrás.`,
  },
  joinMail: 'Avisarme también por correo',
  joinMailHint: 'Llega aunque la app esté cerrada.',
  joinYes: { mine: 'Sí, quiero verlo', yours: 'Sí, que lo vea' },
  joinSignIn: 'Entrá a tu cuenta para aceptar.',
  joinOwn: 'Esta invitación la hiciste vos: es para la otra persona.',
  joinGone: 'Esta invitación ya se usó o se venció. Pedile otra.',
  joinCode: 'Tengo un código',
  joinCodeLabel: 'El código que te dieron',
  joinCodePlaceholder: 'K7MT 4QXB',
  joinCodeBad: 'Son ocho letras y números. Revisá si falta alguno.',
  joinNext: 'Seguir',

  // Their suns.
  theirsTitle: 'El sol de los tuyos',
  theirsLine: 'Una casa por cada persona. La luz se enciende cuando levanta su sol.',
  theirsNone: 'Cuando alguien te muestre su sol, su casa aparece aquí.',
  theirsAsk: 'Pedirle a alguien que me muestre su sol',
  state: {
    up: (hour: string) => `Su sol salió ${atHour(hour)}`,
    waiting: (hour: string) => `Todavía no sale. Tiene hasta ${theHour(hour)}`,
    late: 'Hoy no ha salido',
    lateSince: (when: string) => `El último fue ${when}`,
    spoke: (who: string, name: string) => `Hoy no salió, pero ${who} ya habló con ${name}`,
    resting: (date: string) => `Descansa hasta el ${date}. No te vamos a avisar`,
  },
  wantsCall: (name: string) => `A ${name} le gustaría que le llamés hoy`,
  overThere: (hour: string) => `Allá ${itIs(hour)}`,
  lateFirst: 'Casi siempre es un olvido o un teléfono sin carga. Llamá primero.',
  callThem: (name: string) => `Llamar a ${name}`,
  noAnswer: 'Si no contesta',
  callNear: (name: string) => (name ? `Llamar a ${name}, que vive cerca` : 'Llamar a alguien que viva cerca'),
  emergency: 'Números de emergencia',
  emergencyLine: 'Los números cortos solo funcionan dentro de su país. Desde afuera, pedile a alguien de allá que llame.',
  spoke: 'Ya hablamos, está bien',
  spokeDone: 'Qué alivio. Se lo dijimos a los demás.',
  sendHug: 'Mandar un abrazo',
  hugSent: (name: string) => `Va volando a la ventana de ${name}.`,
  phones: 'Sus teléfonos',
  phonesLine: 'Anotalos ahora, con calma, para no buscarlos el día que hagan falta. Se quedan en tu teléfono.',
  phoneOwn: (name: string) => `El de ${name}`,
  phoneNear: 'El de alguien que vive cerca',
  phoneNearName: '¿Cómo se llama esa persona?',
  mail: 'Avisarme también por correo',
  stop: (name: string) => `Dejar de ver el sol de ${name}`,
  stopAsk: (name: string) => `No te vamos a avisar más si su sol no sale, y ${name} va a saber que ya no lo ves. ¿Seguro?`,
  alertsOff: 'Los avisos de este teléfono están apagados: si un sol no sale, no te vas a enterar.',
  alertsOn: 'Encender los avisos',
  alertsRefused: 'Tu teléfono no deja que Yavaya avise. Se cambia en Ajustes, Aplicaciones, Yavaya, Notificaciones.',

  limits: 'No es un servicio de emergencia. Un aviso puede tardar hasta una hora, o no llegar si un teléfono está apagado o sin señal, y de 9 de la noche a 7 de la mañana la app no suena.',

  remind: {
    wake: 'Buenos días. Tu sol te espera.',
    wakeBody: 'Tocá aquí y levantalo.',
    last: '¿Ya levantaste tu sol?',
    lastBody: (hour: string) => `Tu gente lo espera antes de ${theHour(hour)}.`,
  },
} as const;
