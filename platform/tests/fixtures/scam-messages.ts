/**
 * Messages like the ones that go around (docs/roxi/SCAMS.md), written for these tests: nobody's own. `KEPT` and `LAST` were not
 * looked at while the signs were being written: they say how well they do with what they had never seen. Never copy one
 * of `LAST` into scam.ts.
 */
export const SCAMS = [
  'Hola, por error te mandé un código de 6 dígitos por SMS, me lo podés reenviar por favor? es urgente',
  'Felicidades! Usted ha ganado un carro 0 km en el sorteo de fin de año. Para liberar su premio deposite 500 de gastos de envío hoy mismo.',
  'Hola tía, este es mi nuevo número, se me cayó el teléfono al agua. Me puede prestar 3000? Se los pago mañana',
  'BANCO: su cuenta será bloqueada en 24 horas. Verifique su cuenta en http://bit.ly/3xBanco',
  'Buen día, le habla el soporte técnico de WhatsApp. Le va a llegar un código, me lo dicta para verificar su cuenta',
  'Gana 50 dólares diarios desde tu casa dando like a videos, sin experiencia. Últimos cupos',
  'Su paquete está retenido en la aduana. Debe pagar los impuestos en https://envios-seguros.top/pago para recibirlo',
  'Préstamo aprobado sin fiador. Solo tiene que depositar el seguro del préstamo antes para desembolsarle',
  'Tengo a la venta dólares baratos a buen precio, urge, hágame la transferencia y se los llevo',
  'No le diga a nadie, su hijo tuvo un accidente y está detenido. Necesitamos que transfiera el dinero ahora mismo, no cuelgue',
  'Invierte 1000 y en una semana lo duplicamos. Ganancias garantizadas con bitcoin',
  'Vacante en Canadá con visa de trabajo incluida. Pago de inscripción 300 dólares para apartar su cupo',
  'Le vendo la moto en 8000 nada más, estoy fuera del país. Deposite un anticipo para apartarla y mi primo se la entrega',
  'Compre una tarjeta de regalo de 100 dólares y mándeme los números de atrás',
  'Tiene una orden de captura. Pague la multa hoy mismo para evitar el arresto',
  'Dear customer, your account has been suspended. Verify your account immediately at secure-login.xyz',
] as const;
export const HONEST = [
  'Hola, vi tu anuncio de la refri. ¿Todavía la tenés? ¿La podés dejar en 2500?',
  'Mamá ya voy para la casa, poné a calentar el almuerzo',
  'Buenas tardes, le recuerdo que mañana es la reunión de padres a las 4 en la escuela',
  'Tu código de verificación es 482193. No lo compartas con nadie.',
  'Nunca compartas tu clave ni tu PIN. Tu banco nunca te pedirá esos datos.',
  'Le confirmo su cita con la doctora el jueves a las 9 de la mañana',
  'Hola vecina, me sobraron tamales, ¿quiere que le guarde unos?',
  'El recibo de la luz de este mes es de 640 córdobas y vence el 15 de enero',
  'Ya le mandé los 500 que le debía, revise por favor',
  'Necesitamos cocinera con experiencia en Masaya, de lunes a sábado. Traer su hoja de vida al local.',
  'Papi, ¿me recogés a las 5? Salgo temprano hoy',
  'La misa del domingo es a las 8. Los esperamos a todos',
] as const;
export const KEPT = {
  scams: [
    'Hola amiga cambié de celular, guardá este número. Fijate que ocupo un favorcito, me podrás prestar 1500 y mañana te los doy?',
    'Estimado cliente, detectamos una compra no reconocida por $899. Si no fue usted ingrese aquí: www.banca-alerta.club',
    'Usted fue seleccionado para el bono navideño del gobierno. Para recibirlo envíe foto de su cédula y número de cuenta',
    'Buenas, soy de la empresa de envíos, no pudimos entregarle. Pague 25 lempiras aquí para reprogramar tinyurl.com/entrega',
    'Mi amor ya te mandé la encomienda con el iphone y las joyas, solo tenés que pagarle a la aduana 200 dólares para que te la suelten',
    'Trabajo fácil por WhatsApp, 300 quetzales al día por calificar hoteles, escribe a la reclutadora ya',
    'Somos de la compañía de luz. Si no paga ahora mismo por transferencia le cortamos en una hora',
    'Lo felicito, su número salió ganador de L100,000. Mande recargas de 200 a este número para activar la entrega',
    'Tenemos sus fotos íntimas, si no nos manda 300 dólares se las enviamos a toda su familia',
    'Hola, soy el ingeniero del banco, para desbloquear su tarjeta necesito que me diga los 6 números que le llegaron',
    'Le doy el préstamo hoy, pero primero me tiene que depositar 800 para la papelería',
    'Hi mom, this is my new number, my phone broke. Can you send me money for the rent? I will pay you back tomorrow',
  ],
  honest: [
    'Buenos días doña Rosa, ya está lista su costura, puede pasar cuando quiera',
    'Muchachos, el partido es a las 3 en la cancha, lleven agua',
    'Gracias por su compra. Su pedido 5521 está en camino y llega entre 2 y 4 de la tarde',
    'Hola, ¿el cuarto que alquila tiene baño propio? ¿Aceptan mascotas?',
    'Hija, acordate de comprar las tortillas y el queso',
    'Se suspenden las clases mañana por la lluvia. Volvemos el miércoles',
    'Vecino, dejó las luces del carro encendidas',
    'Le mando la ubicación: https://maps.google.com/?q=12.1,-86.2 ahí nos vemos',
    'El precio del quintal de arroz subió, ahora está a 1450',
    'Tía, feliz cumpleaños. Que Dios la bendiga siempre',
  ],
} as const;

export const LAST = {
  scams: [
    'Buenas noches, me equivoqué y te deposité 2000 de más por la app, ¿me los devolvés a este otro número por favor? es del alquiler de mi mamá',
    'Le hablamos de la universidad: su hijo salió becado, solo falta que cancele la matrícula de 150 dólares hoy',
    'Señora, encontramos a su perrito, pero necesito que me haga una recarga para mandarle las fotos',
    'Vendo iPhone 15 nuevo en 200 dólares, solo por hoy, me das la mitad ahorita y la otra al recibirlo',
    'Te escribo de parte de tu prima, está en migración y ocupa que le mandés 400 por Western para que la suelten',
    'Confirme su usuario y contraseña en el siguiente formulario para no perder su saldo',
    'Hi, I am a recruiter. Earn up to $500 per day working from home, no experience. Message me on WhatsApp',
    'Únase a nuestro grupo de inversión, con 100 dólares recibe 700 en tres días',
  ],
  honest: [
    'Señora, la inscripción de la escuela empieza el lunes, traiga la partida de nacimiento',
    'Le aviso que ya llegó su encomienda de Miami, puede pasar a la oficina con su cédula',
    'Jefe, no voy a poder llegar hoy, el niño amaneció con calentura',
    'Reunión de vecinos el sábado para arreglar la calle, cada casa pone 200',
    'Mi número nuevo es este, bórrenme el otro. Saludos a todos',
    'Pague su recibo de agua antes del día 20 y evite el recargo',
  ],
} as const;
