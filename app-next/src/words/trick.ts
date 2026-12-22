/** "¿Será verdad?": what the screen says, and what gives a trick away. The signs come from docs/barrio/SCAM-SIGNS.md. */

export type SignId = 'threat' | 'code' | 'payFirst' | 'install' | 'prize' | 'blocked' | 'newNumber' | 'secret' | 'job' | 'loan' | 'invest' | 'parcel' | 'documents' | 'link' | 'needsMoney' | 'receipt' | 'hurry';
export type StepId = 'wait' | 'ownCall' | 'bank' | 'keepCode' | 'family' | 'noFee' | 'account' | 'noInstall' | 'keepProof' | 'noPay' | 'tell';

export const TRICK = {
  title: '¿Será verdad?',
  line: 'Pegá el mensaje que te llegó y te muestro en qué fijarte. No sale de tu teléfono.',
  message: 'El mensaje',
  placeholder: 'Mantené el dedo aquí y tocá «Pegar»',
  pick: 'Es una foto o captura',
  reading: 'Leyendo la foto…',
  noLetters: 'No encontré letras en esa foto. Probá con otra, o copiá el mensaje.',
  clear: 'Probar con otro',
  calm: 'Tranquilo',
  trick: 'Engaño',
  gauge: (level: string) => `Medidor de engaño. ${level}`,
  levels: {
    threat: { title: 'Esto es una amenaza', line: 'Casi siempre es alguien que no te conoce y prueba con muchas personas. No estás sola ni solo: hay quien te ayude.' },
    many: { title: 'Tiene muchas señales de engaño', line: 'Así escriben quienes quieren tu dinero o tu cuenta. No hagás nada de lo que pide.' },
    some: { title: 'Tiene señales de engaño', line: 'Puede que sea verdad, pero comprobalo antes de responder.' },
    key: { title: 'Ese número es una llave tuya', line: 'El mensaje puede ser de verdad. Pero si alguien te pide ese código, te quiere quitar la cuenta. No se lo des a nadie.' },
    none: { title: 'No le encontré señales de engaño', line: 'Eso no prueba que sea verdad. Si te piden dinero, un código o un documento, comprobalo primero.' },
  },
  whyTitle: 'En qué fijarte',
  stepsTitle: 'Qué hacer',
  late: '¿Ya respondiste, pagaste o diste el código?',
  lateSteps: [
    'Llamá ya a tu banco, al número que está detrás de tu tarjeta, y pedí que bloqueen la cuenta.',
    'Si fue el código de WhatsApp, volvé a entrar con tu número en tu propio teléfono: eso saca al otro. Después activá la verificación en dos pasos.',
    'Avisales a tus contactos que no le crean a quien escriba con tu nombre.',
    'Guardá los mensajes y denuncialo. No es tu culpa: engañan a miles de personas cada día.',
  ],
  police: (who: string) => `Llamar: ${who}`,
  tellSomebody: 'Enviárselo a alguien de confianza',
  shared: (text: string) => `Me llegó este mensaje y no sé si es verdad. ¿Vos qué pensás?\n\n«${text}»`,
  limits: 'Mira las palabras del mensaje, no puede saber quién lo escribió. Un engaño nuevo puede no tener ninguna de estas señales.',
} as const;

/** Why each one gives a trick away, said to somebody who is worried. */
export const SIGNS: Record<SignId, string> = {
  threat: 'Mete miedo para que pagués rápido y sin contarle a nadie.',
  code: 'Te pide un código, una clave o los datos de la tarjeta. Nadie de verdad los pide: ni tu banco, ni WhatsApp.',
  payFirst: 'Tenés que pagar primero para recibir algo. Quien de verdad te debe algo no te cobra por dártelo.',
  install: 'Quiere que bajés una aplicación o un archivo. Con eso pueden ver y usar tu teléfono.',
  prize: 'Ganaste algo en lo que no participaste.',
  blocked: 'Dice que tu cuenta tiene un problema, para que corrás a dar tus datos.',
  newNumber: 'Escribe de un número nuevo y dice que es alguien que conocés.',
  secret: 'Te pide que no le contés a nadie. Quien dice la verdad no necesita eso.',
  job: 'Un trabajo que paga mucho por casi nada.',
  loan: 'Un préstamo ya aprobado que no pediste.',
  invest: 'Promete que tu dinero va a crecer seguro. Nadie puede prometer eso.',
  parcel: 'Un paquete detenido que quizás no esperabas.',
  documents: 'Pide fotos de tu cédula o de tu tarjeta. Con ellas pueden sacar préstamos a tu nombre.',
  link: 'El enlace esconde a dónde lleva, o no es de quien dice ser.',
  needsMoney: 'Te pide dinero.',
  receipt: 'Dice que ya te pagó. Una captura se hace en un minuto: no es un pago.',
  hurry: 'Te apura, para que no tengás tiempo de pensar ni de preguntar.',
};

export const STEPS: Record<StepId, string> = {
  wait: 'No respondás, no toqués el enlace y no mandés dinero mientras no lo hayás comprobado.',
  ownCall: 'Buscá vos el número de esa empresa y llamá. No usés el que viene en el mensaje.',
  bank: 'Llamá a tu banco al número que está detrás de tu tarjeta y preguntá si es verdad.',
  keepCode: 'El código que te llega por mensaje es la llave de tu cuenta. No se lo des a nadie, aunque diga que fue por error.',
  family: 'Llamá a esa persona al número de siempre. Si no contesta, preguntale algo que solo ella sepa.',
  noFee: 'No pagués por adelantado: ni un premio, ni un trabajo, ni un préstamo de verdad te cobran para dártelo.',
  account: 'Entrá vos a tu cuenta y mirá si el dinero ya llegó. Entregá solo cuando lo veás ahí.',
  noInstall: 'No bajés nada. Las aplicaciones de tu banco se bajan solo de Google Play.',
  noPay: 'No pagués y no sigás hablando. Pagar una vez hace que vuelvan.',
  keepProof: 'No borrés nada: guardá los mensajes, el número y la hora. Le sirven a la policía.',
  tell: 'Contale a alguien de confianza ahora mismo, y llamá a la policía.',
};

/**
 * What gives each one away, as people write it: words that must all be near each other in one sentence, in any order. `*` lets
 * a word go on ("deposit*" is deposite, deposito, depositar). Spelling does not matter: words are compared by their sound.
 */
export const CUES: Record<Exclude<SignId, 'link'>, { weight: number; said: readonly string[] }> = {
  threat: { weight: 9, said: ['sabemos donde viv*', 'se donde viv*', 'sabemos donde trabaj*', 'sabemos donde estudi*', 'conocemos familia', 'tenemos vigilad*', 'vamos matar*', 'voy matar*', 'mandar matar*', 'va pasar familia', 'puede pasar familia', 'pasar algo familia', 'pasar algo hij*', 'cuota mara', 'cuota pandilla', 'renta pandilla', 'renta mara', 'mara salvatrucha', 'barrio 18', 'no avis* policia', 'no llam* policia', 'llama policia hij*', 'atenga* consecuencias', 'atente consecuencias', 'colabor* muchachos', 'tenemos hij*', 'tenemos familiar', 'tenemos secuestrad*'] },
  code: { weight: 4, said: ['mand* codigo', 'mandame codigo', 'envi* codigo', 'reenvi* codigo', 'pas* codigo', 'pasame codigo', 'dime codigo', 'decime codigo', 'digame codigo', 'dame codigo', 'deme codigo', 'dar* codigo', 'das codigo', 'compart* codigo', 'confirm* codigo', 'necesito codigo', 'ocupo codigo', 'codigo error', 'codigo equivocacion', 'mand* clave', 'envi* clave', 'dame clave', 'deme clave', 'compart* clave', 'ingres* clave', 'confirm* clave', 'mand* pin', 'envi* pin', 'dame pin', 'deme pin', 'ingres* pin', 'confirm* pin', 'mand* contrasena', 'envi* contrasena', 'ingres* contrasena', 'confirm* contrasena', 'cvv', 'envi* numero tarjeta', 'mand* numero tarjeta', 'confirm* numero tarjeta', 'ingres* numero tarjeta', 'ingres* datos tarjeta', 'confirm* datos tarjeta', 'datos bancarios'] },
  payFirst: { weight: 4, said: ['deposit* antes', 'deposit* liberar*', 'deposit* retirar*', 'deposit* reclamar*', 'deposit* activar*', 'deposit* premio', 'deposit* garantia', 'pag* liberar*', 'pag* reclamar*', 'pag* premio', 'pag* impuesto*', 'pag* aduana', 'pag* desbloque*', 'transfier* liberar*', 'transfier* reclamar*', 'gasto* administrativo*', 'gasto* tramite', 'gasto* envio premio', 'pag* inscripcion', 'cuota inscripcion', 'pag* capacitacion', 'pag* uniforme', 'recarg* numero', 'recarg* saldo premio', 'seguro vida prestamo', 'deposit* prestamo', 'tarjeta* regalo', 'google play codigo*'] },
  install: { weight: 4, said: ['instal* aplicacion', 'instal* app', 'instal* archivo', 'descarg* aplicacion', 'descarg* app', 'descarg* archivo', 'anydesk', 'teamviewer', 'quicksupport', 'apk', 'acceso remoto'] },
  prize: { weight: 3, said: ['felicidades gan*', 'felicidades seleccionad*', 'felicidades premio', 'felicidades ganador*', 'felicitaciones gan*', 'felicitaciones seleccionad*', 'felicitaciones premio', 'gan* premio', 'gano premio', 'gan* sorteo', 'gano sorteo', 'ganaste iphone', 'ganaste carro', 'ganaste dolares', 'ganaste bono', 'gano carro', 'gano dolares', 'ganador* sorteo', 'ganador* premio', 'numero ganador', 'seleccionad* ganador*', 'seleccionad* premio', 'reclam* premio', 'cobrar premio', 'regalo* gratis aniversario', 'bono gratis', 'iphone gratis', 'favorecid* sorteo', 'favorecid* premio', 'herencia millones', 'herencia abogado'] },
  blocked: { weight: 3, said: ['cuenta bloquead*', 'cuenta suspend*', 'cuenta cancelad*', 'cuenta desactivad*', 'cuenta inhabilitad*', 'cuenta cerrada', 'bloquear* cuenta', 'suspender* cuenta', 'tarjeta bloquead*', 'tarjeta suspendid*', 'linea suspendid*', 'linea cancelad*', 'servicio suspendid*', 'usuario bloquead*', 'movimiento sospechoso', 'movimiento* inusual*', 'actividad sospechosa', 'actividad inusual', 'compra no reconocid*', 'actualic* datos', 'actualiz* datos', 'verific* cuenta', 'verifiq* cuenta', 'verific* identidad', 'verifiq* identidad', 'confirm* identidad', 'confirm* datos', 'perder* acceso'] },
  newNumber: { weight: 3, said: ['cambie numero', 'cambie telefono', 'cambie celular', 'mi nuevo numero', 'mi numero nuevo', 'este nuevo numero', 'guard* numero nuevo', 'guard* nuevo numero', 'se dano telefono', 'se dano celular', 'se arruino telefono', 'se arruino celular', 'perdi telefono', 'perdi celular', 'robaron telefono', 'robaron celular', 'escribo otro numero', 'numero temporal'] },
  secret: { weight: 3, said: ['no diga* nadie', 'no digas nadie', 'no decir nadie', 'no cuente* nadie', 'no cuentes nadie', 'no comente* nadie', 'no comentes nadie', 'no cuelgue', 'no cuelgues', 'no corte llamada', 'mantenga secreto', 'manten secreto', 'confidencial nadie'] },
  job: { weight: 3, said: ['trabaj* casa gan*', 'gan* casa dolares', 'gan* desde casa', 'gan* diarios', 'gan* dolares dia', 'gan* dolares semana', 'trabajo sin experiencia whatsapp', 'empleo sin experiencia whatsapp', 'dar likes', 'dar me gusta videos', 'gusta youtube gan*', 'medio tiempo dolares', 'trabajo telegram', 'empleo telegram', 'pago diario casa', 'comision diaria', 'tareas sencillas'] },
  loan: { weight: 3, said: ['prestamo preaprobado', 'credito preaprobado', 'prestamo aprobado', 'credito aprobado', 'prestamo inmediato', 'credito inmediato', 'prestamo* sin requisitos', 'credito* sin requisitos', 'prestamo* sin fiador', 'desembolso inmediato'] },
  invest: { weight: 3, said: ['inver* ganancia*', 'inver* duplic*', 'inver* rendimiento*', 'duplic* dinero', 'multiplic* dinero', 'ganancia* garantizad*', 'ganancia* segura*', 'rendimiento* garantizad*', 'bitcoin inver*', 'cripto* inver*', 'binance inver*'] },
  parcel: { weight: 3, said: ['paquete retenido', 'paquete detenido', 'paquete aduana', 'paquete direccion', 'paquete no pudo', 'paquete pendiente', 'encomienda retenida', 'encomienda detenida', 'encomienda aduana', 'envio retenido', 'reprogram* entrega'] },
  documents: { weight: 3, said: ['foto* cedula', 'foto* dpi', 'foto* dui', 'foto* identidad', 'foto* documento*', 'foto* pasaporte', 'foto* tarjeta', 'selfie cedula', 'selfie dpi', 'selfie documento*'] },
  needsMoney: { weight: 2, said: ['mandame dinero', 'mandeme dinero', 'enviame dinero', 'envieme dinero', 'prestame', 'me prestas', 'me presta', 'me podes prestar', 'me puedes prestar', 'prestar dinero', 'necesito dinero', 'necesito plata', 'necesito pisto', 'necesito reales', 'ocupo dinero', 'ocupo plata', 'ocupo pisto', 'ocupo reales', 'me depositas', 'me transfieres', 'me podes depositar', 'me puedes depositar', 'necesito deposit*', 'necesito transfer*', 'ayuda* dinero urgente'] },
  receipt: { weight: 2, said: ['ya deposite', 'ya transferi', 'ya hice deposito', 'ya hice transferencia', 'ya realice pago', 'comprobante deposito', 'comprobante transferencia', 'comprobante pago', 'captura pago', 'captura deposito', 'captura transferencia', 'pago retenido', 'dinero retenido'] },
  hurry: { weight: 1, said: ['urgente', 'urge', 'inmediat*', 'hoy mismo', 'ahora mismo', 'ya mismo', 'ultim* hora*', 'ultim* oportunidad', 'ultimo aviso', '24 horas', '48 horas', '30 minutos', 'antes medianoche', 'caduca', 'expira', 'vence hoy', 'solo hoy'] },
};

/** What to do about each sign, besides waiting. */
export const STEPS_FOR: Partial<Record<SignId, readonly StepId[]>> = {
  code: ['keepCode'], blocked: ['bank'], newNumber: ['family'], needsMoney: ['family'], payFirst: ['noFee'], prize: ['noFee'], job: ['noFee'], loan: ['noFee'], invest: ['noFee'], parcel: ['ownCall'], install: ['noInstall'], receipt: ['account'], documents: ['ownCall'],
};

/** Addresses that hide where they lead, and endings anybody buys for a few cents. */
export const HIDING_LINKS: readonly string[] = ['bit.ly', 'tinyurl.com', 'cutt.ly', 't.ly', 'is.gd', 'rb.gy', 'shorturl.at', 'acortar.link', 'n9.cl', 'goo.su', 'tiny.cc', 'ow.ly', 's.id', 'shorten.ly', 'u.to'];
export const CHEAP_ENDINGS: readonly string[] = ['xyz', 'top', 'click', 'online', 'site', 'club', 'icu', 'live', 'vip', 'buzz', 'cam', 'rest', 'link', 'lol', 'win', 'bid', 'loan', 'monster', 'cyou', 'sbs', 'cfd', 'store', 'fun', 'space', 'website'];
