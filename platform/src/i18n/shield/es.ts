import type { ShieldWords } from './index';

export const shieldEs: ShieldWords = {
  title: 'El escudo de todos',
  lead: '¿Te llegó un mensaje raro? Pégalo aquí. Roxi te dice qué señales de estafa tiene y, si ya le llegó a otros, también.',
  description: 'Pega un mensaje sospechoso y Roxi te dice si parece estafa y si le está llegando a más gente. Gratis y sin cuenta.',
  paste: 'El mensaje que te mandaron', placeholder: 'Pégalo aquí, tal como te llegó. No toques el enlace.', send: 'Que lo lea Roxi', free: 'Gratis y sin cuenta.',
  drawn: 'Un escudo con diez placas: una por cada trampa de esta página. Brillan en dorado las que andan esta semana.',
  around: 'Lo que anda esta semana', quiet: 'Esta semana Roxi no ha visto el mismo mensaje en manos de varias personas. Entre más gente se los enseñe, antes puede avisar.',
  looks: 'Diez trampas, y en qué se notan', looksLead: 'Son ejemplos escritos por nosotros. Los de verdad cambian el nombre y el monto, pero se notan en lo mismo.',
  example: 'Ejemplo', why: 'En qué se nota', what: 'Qué hacer', goes: 'Anda esta semana',
  tell: 'Avisar a mi familia', tellText: 'Antes de contestar un mensaje raro, revísenlo aquí. Es gratis y dice si parece estafa:',
  how: 'Roxi no guarda tu mensaje', howText: 'Guarda una marca que no se puede leer, para reconocerlo si le llega a otra persona, y otra para contarte una sola vez sin saber quién eres. A los 30 días borra todo.',
  never: 'Nunca dice que un mensaje es seguro', neverText: 'Si no le ve señales, te lo dice y te pregunta qué te piden. Dinero, un código o tus datos: ahí está casi siempre la trampa.',
  sources: 'De dónde salen las señales',
  news: (about) => `Ojo: esta semana anda circulando ${about}. Si te llega, enséñamelo antes de contestar.`,
  kinds: {
    code: { name: 'El código que «te mandaron por error»', about: 'un mensaje que pide un código', message: ['Hola, disculpe. Por error ', ['le mandé un código de 6 números por mensaje. ¿Me lo puede reenviar?', 'code'], ' ', ['Es urgente', 'hurry'], ', por favor.'] },
    new_number: { name: 'El familiar con número nuevo', about: 'un mensaje de un familiar que «cambió de número»', message: ['Hola tía, ', ['este es mi nuevo número', 'new_number'], ', se me cayó el teléfono al agua. ', ['¿Me puede prestar 3,000?', 'asks_money'], ' Mañana se los pago.'] },
    prize: { name: 'El premio que hay que pagar', about: 'un mensaje de un premio', message: ['¡Felicidades! ', ['Usted ha ganado un carro en el sorteo', 'prize'], '. ', ['Para liberar su premio deposite los gastos de envío', 'pay_first'], ' ', ['hoy mismo', 'hurry'], '.'] },
    parcel: { name: 'El paquete detenido', about: 'un mensaje de un paquete detenido', message: [['Su paquete está retenido en la aduana', 'parcel'], '. Debe ', ['pagar los impuestos', 'pay_first'], ' en este enlace para recibirlo.'] },
    problem: { name: 'La cuenta que «van a bloquear»', about: 'un mensaje que dice que te van a bloquear la cuenta', message: ['BANCO: ', ['su cuenta será bloqueada', 'problem'], ' ', ['en 24 horas', 'hurry'], '. Verifique sus datos en este enlace.'] },
    job: { name: 'El trabajo demasiado fácil', about: 'un mensaje de un trabajo demasiado fácil', message: ['Gana 50 ', ['dólares diarios desde tu casa dando like a videos', 'job'], ', sin experiencia. ', ['Últimos cupos', 'hurry'], '.'] },
    loan: { name: 'El préstamo que se aprueba solo', about: 'un mensaje de un préstamo aprobado', message: [['Préstamo aprobado sin fiador', 'loan'], '. ', ['Solo tiene que depositar el seguro antes', 'pay_first'], ' y se lo mandamos.'] },
    unseen: { name: 'La ganga que no puedes ver', about: 'un mensaje de algo muy barato que no se puede ver', message: ['Le dejo la moto en 8,000 nada más, ', ['estoy fuera del país', 'unseen'], '. ', ['Deposite un anticipo para apartarla', 'pay_first'], ' y mi primo se la entrega.'] },
    sure_gain: { name: 'La ganancia segura', about: 'un mensaje que promete ganancias seguras', message: [['Invierte', 'invest'], ' 1,000 y en una semana ', ['lo duplicamos. Ganancias garantizadas', 'sure_gain'], '.'] },
    threat: { name: 'La amenaza', about: 'un mensaje que amenaza', message: [['Tiene una orden de captura', 'threat'], '. Pague la multa ', ['ahora mismo', 'hurry'], ' para evitar el arresto.'] },
  },
};
