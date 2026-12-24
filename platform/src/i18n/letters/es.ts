import type { LettersContent } from './type';
import type { Pen, Sheet } from '@/server/domains/roxi/letters/write';

/**
 * Las cartas y los recibos que Roxi escribe, en español. Al lector se le habla
 * de tú, como en todo el sitio; las cartas tratan de usted a quien las recibe.
 * Aquí no se cita ninguna ley: eso está en las guías, con su fuente.
 */
const LINE = '____________________';
const ID = `Documento n.º ${LINE}`;
const sheet = (pen: Pen, rest: Partial<Sheet> & Pick<Sheet, 'body' | 'signs'>): Sheet => ({ title: '', dateline: pen.dateline(), to: [], after: [], ...rest });
const received = { name: 'Recibido por', under: [`Nombre ${LINE}`, `Fecha ${LINE}`] };
const phone = (pen: Pen): string => `Mi teléfono es **${pen.v('phone')}**.`;
/** Una carta: a quién, lo que dice y quién firma. */
const carta = (pen: Pen, to: string[], body: string[], signs: Sheet['signs'] = [{ name: pen.v('me'), under: [] }]): Sheet => sheet(pen, { to, body, close: 'Atentamente,', signs });

export const lettersEs: LettersContent = {
  ui: {
    title: 'Cartas y recibos',
    heading: 'Roxi te lo escribe',
    lead: 'Dile lo que falta y el papel se llena solo, con el monto en letras y las fechas ya sacadas. Lo firmas con el dedo y lo mandas. Gratis y sin cuenta.',
    back: 'Todas las cartas y recibos',
    optional: '(si quieres)',
    choose: 'Elige',
    private: 'Lo que escribes no sale de tu teléfono. Nadie más lo ve, ni Yavaya.',
    remember: 'Recordar en este teléfono mi nombre, mi lugar y mi teléfono',
    forget: 'Olvidarlos',
    send: 'Mandar',
    save: 'Guardar en PDF',
    copy: 'Copiar el texto',
    copied: 'Copiado',
    sign: 'Firmar',
    signAs: 'Firma de',
    signHere: 'Firma aquí con el dedo',
    clear: 'Borrar',
    done: 'Listo',
    cancel: 'Cerrar',
    preview: 'Así queda tu papel',
    addItem: 'Agregar otra cosa',
    removeItem: 'Quitar',
    itemWhat: 'Qué es',
    itemMany: 'Cuántos',
    itemEach: 'Precio de cada uno',
    notary: 'Para un banco, una venta grande o sacar a un niño del país, pregunta antes: a veces piden un poder hecho por un notario, y este papel no lo reemplaza.',
    finger: 'La firma con el dedo sirve entre personas. Para un trámite, imprímelo y fírmalo a mano.',
    idByHand: 'El número de documento se escribe a mano en el papel. Aquí nunca lo pedimos.',
    failed: 'No se pudo hacer el PDF en este teléfono. Copia el texto.',
    making: 'Haciendo tu PDF…',
    more: 'También te puede servir',
    guide: 'Ver la guía de Roxi',
    shelf: 'Roxi te lo escribe',
    shelfLead: 'Recibos, acuerdos, cotizaciones y cartas, listos para firmar y mandar.',
    shelfAll: 'Ver todos',
    date: 'Fecha del papel',
    file: (title) => title,
    page: (n, of) => `${n} de ${of}`,
  },
  kinds: {
    receipt: { title: 'Recibo de dinero', line: 'Para que quede escrito quién pagó, cuánto y por qué.' },
    debt_deal: { title: 'Acuerdo de pago', line: 'Una deuda en partes, con la fecha de cada pago.' },
    quote: { title: 'Cotización', line: 'Lo que cobras por un trabajo, con el total ya sumado.' },
    resignation: { title: 'Carta de renuncia', line: 'Para irte bien y pedir lo que te toca.' },
    job_letter: { title: 'Carta para pedir trabajo', line: 'Corta, con lo que sabes hacer.' },
    recommendation: { title: 'Carta de recomendación', line: 'Para alguien que conoces y en quien confías.' },
    work_proof: { title: 'Constancia de trabajo', line: 'Si alguien trabaja contigo y se la piden.' },
    pay_claim: { title: 'Pedir lo que me deben en el trabajo', line: 'Con calma, por escrito y con fecha.' },
    leave_home: { title: 'Aviso de que dejo la casa', line: 'Para quien alquila y se va.' },
    repair_home: { title: 'Pedir un arreglo al dueño', line: 'Lo que está dañado y para cuándo.' },
    complaint: { title: 'Reclamo a una empresa', line: 'Qué compraste, qué pasó y qué pides.' },
    authorise: { title: 'Autorización', line: 'Para que alguien recoja o haga algo por ti.' },
    school: { title: 'Permiso para la escuela', line: 'Avisar que tu hija o tu hijo no irá unos días.' },
    invitation: { title: 'Invitación', line: 'Qué se celebra, cuándo y dónde.' },
  },
  fields: {
    me: { label: 'Tu nombre completo' },
    other: { label: 'El nombre de la otra persona' },
    company: { label: 'La empresa' },
    role: { label: 'El puesto', hint: 'cajera' },
    place: { label: 'Tu ciudad o pueblo', hint: 'Estelí' },
    phone: { label: 'Tu teléfono' },
    date: { label: 'Fecha del papel' },
    money: { label: 'Cuánto', hint: '8,500' },
    currency: { label: 'Moneda' },
    what: { label: 'Por qué es' },
    items: { label: 'Lo que cobras' },
    valid: { label: 'Vale hasta' },
    note: { label: 'Algo más', hint: 'Incluye los materiales. La mitad al empezar.' },
    last: { label: 'Tu último día' },
    can: { label: 'Lo que sabes hacer', hint: 'Atiendo clientes, manejo caja y sé preparar pedidos.' },
    known: { label: 'Desde cuándo se conocen', hint: 'desde hace 5 años' },
    as: { label: 'De qué se conocen', hint: 'trabajó conmigo en la panadería' },
    good: { label: 'Qué hace bien', hint: 'Llega a tiempo, cuida las cosas y trata bien a la gente.' },
    start: { label: 'Trabaja ahí desde' },
    times: { label: 'En cuántos pagos', hint: '6' },
    every: { label: 'Uno cada' },
    first: { label: 'El primer pago' },
    interest: { label: 'Intereses' },
    since: { label: 'Desde cuándo está así', hint: 'desde hace dos semanas' },
    until: { label: 'Para cuándo lo pides' },
    address: { label: 'Qué casa o cuarto es', hint: 'la casa del barrio El Calvario, n.º 12' },
    bought: { label: 'Qué compraste', hint: 'una licuadora' },
    boughtOn: { label: 'Qué día' },
    want: { label: 'Qué pides', hint: 'que me devuelvan el dinero' },
    child: { label: 'El nombre de tu hija o tu hijo' },
    grade: { label: 'El grado', hint: 'cuarto grado' },
    school: { label: 'La escuela' },
    from: { label: 'Desde el' },
    to: { label: 'Hasta el' },
    reason: { label: 'El motivo', hint: 'un viaje familiar' },
    occasion: { label: 'Qué se celebra', hint: 'los quince años de Daniela' },
    time: { label: 'A qué hora' },
    where: { label: 'Dónde' },
  },
  named: {
    receipt: { me: { label: 'Quién recibe el dinero' }, other: { label: 'Quién paga' }, what: { label: 'Por qué es', hint: 'la venta de una bicicleta' } },
    debt_deal: { me: { label: 'Quién debe' }, other: { label: 'A quién se le debe' }, money: { label: 'Cuánto es en total', hint: '12,000' } },
    quote: { me: { label: 'Tu nombre o el de tu negocio' }, other: { label: 'Para quién es' } },
    work_proof: { me: { label: 'Tu nombre completo' }, other: { label: 'Quién trabaja ahí' }, money: { label: 'Salario al mes', hint: '9,000' } },
    recommendation: { other: { label: 'A quién recomiendas' } },
    pay_claim: { what: { label: 'Qué te deben', hint: 'la quincena del 1 al 15 de diciembre' }, money: { label: 'Cuánto es', hint: '4,500' } },
    leave_home: { other: { label: 'El nombre del dueño o la dueña' } },
    repair_home: { other: { label: 'El nombre del dueño o la dueña' }, what: { label: 'Qué está dañado', hint: 'El techo del cuarto gotea cuando llueve.' } },
    complaint: { what: { label: 'Qué pasó', hint: 'Dejó de funcionar a los tres días y en la tienda no la quisieron cambiar.' } },
    authorise: { other: { label: 'A quién autorizas' }, what: { label: 'Qué puede hacer por ti', hint: 'recoger mi paquete' }, where: { label: 'Dónde', hint: 'la oficina de correos' }, until: { label: 'Vale hasta' } },
    job_letter: { company: { label: 'Dónde quieres trabajar' }, role: { label: 'De qué', hint: 'cajera' } },
    invitation: { me: { label: 'Quién invita', hint: 'La familia Rivas' }, from: { label: 'Qué día' }, where: { label: 'Dónde', hint: 'casa de la abuela, frente al parque' }, note: { label: 'Algo más', hint: 'Habrá comida y música.' } },
  },
  currencies: { NIO: 'Córdobas (C$)', GTQ: 'Quetzales (Q)', HNL: 'Lempiras (L)', CRC: 'Colones (₡)', USD: 'Dólares (US$)', PAB: 'Balboas (B/.)', MXN: 'Pesos mexicanos ($)', BZD: 'Dólares beliceños (BZ$)', EUR: 'Euros (€)' },
  every: { week: 'Semana', fortnight: 'Quincena', month: 'Mes' },
  interest: { none: 'Sin intereses', included: 'Ya van incluidos en el total' },
  write: {
    receipt: (pen) => sheet(pen, {
      title: 'Recibo', stamp: pen.money(),
      body: [`Recibí de **${pen.v('other')}** la cantidad de **${pen.money()}** ${pen.words()}, en concepto de ${pen.v('what')}.`],
      signs: [{ name: pen.v('me'), under: ['Recibí conforme', ID] }],
    }),
    debt_deal: (pen) => {
      const [times, plan] = [pen.times(), pen.schedule()];
      const every = { week: 'cada semana', fortnight: 'cada quincena', month: 'cada mes' }[pen.every()];
      const interest = { none: 'No se cobran intereses.', included: 'Los intereses ya van incluidos en ese total.' }[pen.interest()];
      return sheet(pen, {
        title: 'Acuerdo de pago',
        body: [
          `Yo, **${pen.v('me')}**, reconozco que le debo a **${pen.v('other')}** la cantidad de **${pen.money()}** ${pen.words()}.`,
          times === 1 ? `Me comprometo a pagarla en **un solo pago**, el **${pen.day('first')}**. ${interest}` : `Me comprometo a pagarla en **${times ?? LINE} pagos**, uno ${every}, empezando el **${pen.day('first')}**. ${interest}`,
        ],
        ...(plan ? { table: { shape: 'plan', head: ['N.º', 'Fecha', 'Monto', 'Firma de quien recibe'], rows: plan.rows.map((row, i) => [String(i + 1), row.day, row.amount, '']), total: `Total: ${plan.total}` } } : {}),
        after: ['Cada pago se anota en esta hoja y lo firma quien lo recibe. Con el último pago, la deuda queda saldada.', 'Si una fecha no se puede cumplir, se habla antes de que llegue.'],
        signs: [{ name: pen.v('me'), under: ['Quien debe', ID] }, { name: pen.v('other'), under: ['A quien se le debe', ID] }],
      });
    },
    quote: (pen) => {
      const items = pen.items();
      return sheet(pen, {
        title: 'Cotización', stamp: items?.total, to: [`Para: **${pen.v('other')}**`],
        body: ['Con gusto le comparto el precio de lo que me pidió:'],
        table: items ? { shape: 'items', head: ['Descripción', 'Cantidad', 'Precio', 'Total'], rows: items.rows.map((row) => [row.what, row.many, row.each, row.total]), total: `Total: ${items.total}` } : { shape: 'items', head: ['Descripción', 'Cantidad', 'Precio', 'Total'], rows: [['', '', '', ''], ['', '', '', ''], ['', '', '', '']], total: `Total: ${LINE}` },
        after: [...(pen.has('note') ? [pen.v('note')] : []), `Estos precios valen hasta el **${pen.day('valid')}**.`, ...(pen.has('phone') ? [`Para confirmar o preguntar: **${pen.v('phone')}**.`] : [])],
        signs: [{ name: pen.v('me'), under: [] }],
      });
    },
    resignation: (pen) => carta(pen, [`Señores de **${pen.v('company')}**:`], [
      `Por este medio presento mi renuncia al puesto de **${pen.v('role')}**. Mi último día de trabajo será el **${pen.day('last')}**.`,
      'Agradezco la oportunidad y lo aprendido en este tiempo. Estoy a la orden para entregar mis pendientes de forma ordenada.',
      'Solicito que para esa fecha se me pague lo que me corresponde por ley, y que se me devuelva una copia de esta carta firmada como recibida.',
    ], [{ name: pen.v('me'), under: [] }, received]),
    job_letter: (pen) => carta(pen, [`Señores de **${pen.v('company')}**:`], [
      `Me interesa trabajar con ustedes como **${pen.v('role')}**.`,
      `Esto es lo que sé hacer: ${pen.v('can')}`,
      `Con gusto voy a una entrevista el día que me digan. ${phone(pen)}`,
      'Gracias por su tiempo.',
    ]),
    recommendation: (pen) => carta(pen, ['A quien corresponda:'], [
      `Conozco a **${pen.v('other')}** ${pen.v('known')}: ${pen.v('as')}.`,
      pen.v('good'),
      `Por eso recomiendo a **${pen.v('other')}** con toda confianza. Si necesitan saber algo más, mi teléfono es **${pen.v('phone')}**.`,
    ], [{ name: pen.v('me'), under: [ID] }]),
    work_proof: (pen) => ({ ...carta(pen, ['A quien corresponda:'], [
      `Hago constar que **${pen.v('other')}** trabaja en **${pen.v('company')}** como **${pen.v('role')}** desde el **${pen.day('start')}**.`,
      ...(pen.has('money') ? [`Su salario al mes es de **${pen.money()}** ${pen.words()}.`] : []),
      `Esta constancia se entrega a solicitud de la persona interesada. Para confirmarla, mi teléfono es **${pen.v('phone')}**.`,
    ], [{ name: pen.v('me'), under: [pen.v('company')] }]), title: 'Constancia de trabajo' }),
    pay_claim: (pen) => carta(pen, [`Señores de **${pen.v('company')}**:`], [
      `Les escribo porque se me debe ${pen.v('what')}: **${pen.money()}** ${pen.words()}.`,
      `Pido que se me pague a más tardar el **${pen.day('until')}**. Si hay algo que aclarar, con gusto lo revisamos con los comprobantes.`,
      `${phone(pen)} Pido también una copia de esta nota firmada como recibida.`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    leave_home: (pen) => carta(pen, [`**${pen.v('other')}**:`], [
      `Le aviso que voy a dejar ${pen.v('address')}, que le alquilo. El último día será el **${pen.day('last')}**, y ese día le entrego las llaves.`,
      'Le propongo que revisemos el lugar antes de esa fecha y que nos pongamos de acuerdo sobre el depósito y los recibos pendientes.',
      `${phone(pen)} Gracias por este tiempo.`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    repair_home: (pen) => carta(pen, [`**${pen.v('other')}**:`], [
      `Le escribo por ${pen.v('address')}, que le alquilo. Hay algo dañado${pen.has('since') ? ` ${pen.v('since')}` : ''}:`,
      pen.v('what'),
      `Le pido que se arregle a más tardar el **${pen.day('until')}**. Dígame qué día puede venir alguien y ahí estaré para abrir. ${phone(pen)}`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    complaint: (pen) => ({ ...carta(pen, [`Señores de **${pen.v('company')}**:`], [
      `El **${pen.day('boughtOn')}** les compré ${pen.v('bought')}.`,
      `Esto fue lo que pasó: ${pen.v('what')}`,
      `Por eso pido **${pen.v('want')}**.`,
      `Espero su respuesta por escrito. ${phone(pen)}`,
    ], [{ name: pen.v('me'), under: [] }, received]), title: 'Reclamo' }),
    authorise: (pen) => sheet(pen, {
      title: 'Autorización',
      body: [
        `Yo, **${pen.v('me')}**, autorizo a **${pen.v('other')}** a ${pen.v('what')} en mi nombre, en ${pen.v('where')}.`,
        `Esta autorización vale hasta el **${pen.day('until')}** y solo para eso. Para confirmarla, mi teléfono es **${pen.v('phone')}**.`,
      ],
      signs: [{ name: pen.v('me'), under: ['Quien autoriza', ID] }, { name: pen.v('other'), under: ['Quien va en mi nombre', ID] }],
    }),
    school: (pen) => {
      const [from, to] = [pen.day('from'), pen.day('to')];
      return carta(pen, [`A la dirección de **${pen.v('school')}**:`], [
        `Estoy a cargo de **${pen.v('child')}**, de ${pen.v('grade')}.`,
        `Les aviso que ${from === to && pen.has('from') ? `el **${from}** no irá a clases` : `no irá a clases del **${from}** al **${to}**`}, por ${pen.v('reason')}.`,
        'Les agradezco que me digan qué tareas debe reponer.',
      ]);
    },
    invitation: (pen) => ({
      title: 'Te invitamos', stamp: '', dateline: '', to: [], centred: true,
      body: [`a celebrar ${pen.v('occasion')}`, `**${pen.day('from')}**`, `Hora: **${pen.v('time')}**`, pen.v('where'), ...(pen.has('note') ? [pen.v('note')] : []), ...(pen.has('phone') ? [`Confirma al **${pen.v('phone')}**`] : [])],
      after: [], signs: [{ name: pen.v('me'), under: [] }],
    }),
  },
};
