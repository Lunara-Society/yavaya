import type { LettersContent } from './type';
import type { Pen, Sheet } from '@/server/domains/roxi/letters/write';

/** The letters and receipts that Roxi writes, in English. No law is cited here: that is in the guides, with its source. */
const LINE = '____________________';
const ID = `ID no. ${LINE}`;
const sheet = (pen: Pen, rest: Partial<Sheet> & Pick<Sheet, 'body' | 'signs'>): Sheet => ({ title: '', dateline: pen.dateline(), to: [], after: [], ...rest });
const received = { name: 'Received by', under: [`Name ${LINE}`, `Date ${LINE}`] };
const phone = (pen: Pen): string => `My telephone is **${pen.v('phone')}**.`;
const letter = (pen: Pen, to: string[], body: string[], signs: Sheet['signs'] = [{ name: pen.v('me'), under: [] }]): Sheet => sheet(pen, { to, body, close: 'Sincerely,', signs });

export const lettersEn: LettersContent = {
  ui: {
    title: 'Letters and receipts',
    heading: 'Roxi writes it for you',
    lead: 'Say what is missing and the paper fills itself in, with the amount in words and the dates worked out. Sign it with your finger and send it. Free, no account.',
    back: 'All letters and receipts',
    optional: '(if you like)',
    choose: 'Choose',
    private: 'What you write does not leave your phone. Nobody else sees it, not even Yavaya.',
    remember: 'Remember my name, my place and my telephone on this phone',
    forget: 'Forget them',
    send: 'Send',
    save: 'Save as PDF',
    copy: 'Copy the text',
    copied: 'Copied',
    sign: 'Sign',
    signAs: 'Signature of',
    signHere: 'Sign here with your finger',
    clear: 'Clear',
    done: 'Done',
    cancel: 'Close',
    preview: 'This is your paper',
    addItem: 'Add another thing',
    removeItem: 'Remove',
    itemWhat: 'What it is',
    itemMany: 'How many',
    itemEach: 'Price of each',
    notary: 'For a bank, a large sale or taking a child out of the country, ask first: sometimes they want a power of attorney made by a notary, and this paper does not replace it.',
    finger: 'A signature with the finger is fine between people. For an office, print it and sign it by hand.',
    idByHand: 'The number of an identity document is written on the paper by hand. We never ask for it here.',
    failed: 'The PDF could not be made on this phone. Copy the text.',
    making: 'Making your PDF…',
    more: 'This may help too',
    guide: "See Roxi's guide",
    shelf: 'Roxi writes it for you',
    shelfLead: 'Receipts, agreements, quotes and letters, ready to sign and send.',
    shelfAll: 'See all of them',
    date: 'Date of the paper',
    file: (title) => title,
    page: (n, of) => `${n} of ${of}`,
  },
  kinds: {
    receipt: { title: 'Receipt for money', line: 'So that who paid, how much and why is written down.' },
    debt_deal: { title: 'Payment agreement', line: 'A debt in parts, with the date of each payment.' },
    quote: { title: 'Quote', line: 'What you charge for a job, already added up.' },
    resignation: { title: 'Resignation letter', line: 'To leave well and ask for what you are owed.' },
    job_letter: { title: 'Letter to ask for work', line: 'Short, with what you know how to do.' },
    recommendation: { title: 'Letter of recommendation', line: 'For somebody you know and trust.' },
    work_proof: { title: 'Proof of employment', line: 'If somebody works with you and is asked for it.' },
    pay_claim: { title: 'Ask for what work owes me', line: 'Calmly, in writing and with a date.' },
    leave_home: { title: 'Notice that I am moving out', line: 'For whoever rents and leaves.' },
    repair_home: { title: 'Ask the owner for a repair', line: 'What is broken and by when.' },
    complaint: { title: 'Complaint to a company', line: 'What you bought, what happened and what you ask for.' },
    authorise: { title: 'Authorisation', line: 'So that somebody collects or does something for you.' },
    school: { title: 'Note for the school', line: 'To say that your child will miss some days.' },
    invitation: { title: 'Invitation', line: 'What is celebrated, when and where.' },
  },
  fields: {
    me: { label: 'Your full name' },
    other: { label: 'Name of the other person' },
    company: { label: 'The company' },
    role: { label: 'The position', hint: 'cashier' },
    place: { label: 'Your town', hint: 'Estelí' },
    phone: { label: 'Your telephone' },
    date: { label: 'Date of the paper' },
    money: { label: 'How much', hint: '8,500' },
    currency: { label: 'Currency' },
    what: { label: 'What it is for' },
    items: { label: 'What you charge for' },
    valid: { label: 'Valid until' },
    note: { label: 'Anything else', hint: 'Materials included. Half when we start.' },
    last: { label: 'Your last day' },
    can: { label: 'What you know how to do', hint: 'I serve customers, run a till and prepare orders.' },
    known: { label: 'How long you have known each other', hint: 'for 5 years' },
    as: { label: 'How you know each other', hint: 'we worked together at the bakery' },
    good: { label: 'What they do well', hint: 'Always on time, careful with things and good with people.' },
    start: { label: 'Works there since' },
    times: { label: 'In how many payments', hint: '6' },
    every: { label: 'One every' },
    first: { label: 'The first payment' },
    interest: { label: 'Interest' },
    since: { label: 'Since when', hint: 'for two weeks' },
    until: { label: 'By when you ask for it' },
    address: { label: 'Which house or room', hint: 'the house in El Calvario, no. 12' },
    bought: { label: 'What you bought', hint: 'a blender' },
    boughtOn: { label: 'Which day' },
    want: { label: 'What you ask for', hint: 'my money back' },
    child: { label: "Your child's name" },
    grade: { label: 'The grade', hint: 'fourth grade' },
    school: { label: 'The school' },
    from: { label: 'From' },
    to: { label: 'To' },
    reason: { label: 'The reason', hint: 'a family trip' },
    occasion: { label: 'What is celebrated', hint: "Daniela's fifteenth birthday" },
    time: { label: 'What time' },
    where: { label: 'Where' },
  },
  named: {
    receipt: { me: { label: 'Who receives the money' }, other: { label: 'Who pays' }, what: { label: 'What it is for', hint: 'the sale of a bicycle' } },
    debt_deal: { me: { label: 'Who owes' }, other: { label: 'Who is owed' }, money: { label: 'How much in all', hint: '12,000' } },
    quote: { me: { label: 'Your name or your business' }, other: { label: 'Who it is for' } },
    work_proof: { other: { label: 'Who works there' }, money: { label: 'Monthly salary', hint: '9,000' } },
    recommendation: { other: { label: 'Whom you recommend' } },
    pay_claim: { what: { label: 'What they owe you', hint: 'my pay for 1 to 15 December' }, money: { label: 'How much it is', hint: '4,500' } },
    leave_home: { other: { label: "The owner's name" } },
    repair_home: { other: { label: "The owner's name" }, what: { label: 'What is broken', hint: 'The bedroom roof leaks when it rains.' } },
    complaint: { what: { label: 'What happened', hint: 'It stopped working after three days and the shop did not want to change it.' } },
    authorise: { other: { label: 'Whom you authorise' }, what: { label: 'What they may do for you', hint: 'collect my parcel' }, where: { label: 'Where', hint: 'the post office' }, until: { label: 'Valid until' } },
    job_letter: { company: { label: 'Where you want to work' }, role: { label: 'As what', hint: 'cashier' } },
    invitation: { me: { label: 'Who invites', hint: 'The Rivas family' }, from: { label: 'Which day' }, where: { label: 'Where', hint: "grandma's house, by the park" }, note: { label: 'Anything else', hint: 'There will be food and music.' } },
  },
  currencies: { NIO: 'Córdobas (C$)', GTQ: 'Quetzales (Q)', HNL: 'Lempiras (L)', CRC: 'Colones (₡)', USD: 'Dollars (US$)', PAB: 'Balboas (B/.)', MXN: 'Mexican pesos ($)', BZD: 'Belize dollars (BZ$)', EUR: 'Euros (€)' },
  every: { week: 'Week', fortnight: 'Two weeks', month: 'Month' },
  interest: { none: 'No interest', included: 'Already included in the total' },
  write: {
    receipt: (pen) => sheet(pen, {
      title: 'Receipt', stamp: pen.money(),
      body: [`I received from **${pen.v('other')}** the amount of **${pen.money()}** ${pen.words()}, for ${pen.v('what')}.`],
      signs: [{ name: pen.v('me'), under: ['Received by', ID] }],
    }),
    debt_deal: (pen) => {
      const [times, plan] = [pen.times(), pen.schedule()];
      const every = { week: 'every week', fortnight: 'every 15 days', month: 'every month' }[pen.every()];
      const interest = { none: 'No interest is charged.', included: 'Interest is already included in that total.' }[pen.interest()];
      return sheet(pen, {
        title: 'Payment agreement',
        body: [
          `I, **${pen.v('me')}**, acknowledge that I owe **${pen.v('other')}** the amount of **${pen.money()}** ${pen.words()}.`,
          times === 1 ? `I undertake to pay it in **one payment**, on **${pen.day('first')}**. ${interest}` : `I undertake to pay it in **${times ?? LINE} payments**, one ${every}, starting on **${pen.day('first')}**. ${interest}`,
        ],
        ...(plan ? { table: { shape: 'plan', head: ['No.', 'Date', 'Amount', 'Signed by who receives'], rows: plan.rows.map((row, i) => [String(i + 1), row.day, row.amount, '']), total: `Total: ${plan.total}` } } : {}),
        after: ['Each payment is noted on this sheet and signed by who receives it. With the last payment the debt is settled.', 'If a date cannot be met, we talk before it comes.'],
        signs: [{ name: pen.v('me'), under: ['Who owes', ID] }, { name: pen.v('other'), under: ['Who is owed', ID] }],
      });
    },
    quote: (pen) => {
      const items = pen.items();
      const head = ['Description', 'Quantity', 'Price', 'Total'];
      return sheet(pen, {
        title: 'Quote', stamp: items?.total, to: [`For: **${pen.v('other')}**`],
        body: ['Here is the price of what you asked me for:'],
        table: items ? { shape: 'items', head, rows: items.rows.map((row) => [row.what, row.many, row.each, row.total]), total: `Total: ${items.total}` } : { shape: 'items', head, rows: [['', '', '', ''], ['', '', '', ''], ['', '', '', '']], total: `Total: ${LINE}` },
        after: [...(pen.has('note') ? [pen.v('note')] : []), `These prices are valid until **${pen.day('valid')}**.`, ...(pen.has('phone') ? [`To confirm or ask: **${pen.v('phone')}**.`] : [])],
        signs: [{ name: pen.v('me'), under: [] }],
      });
    },
    resignation: (pen) => letter(pen, [`To **${pen.v('company')}**:`], [
      `I hereby resign from the position of **${pen.v('role')}**. My last day of work will be **${pen.day('last')}**.`,
      'Thank you for the opportunity and for what I learned in this time. I am at your disposal to hand over my work in good order.',
      'Please pay me by that date what the law owes me, and return a copy of this letter signed as received.',
    ], [{ name: pen.v('me'), under: [] }, received]),
    job_letter: (pen) => letter(pen, [`To **${pen.v('company')}**:`], [
      `I would like to work with you as **${pen.v('role')}**.`,
      `This is what I know how to do: ${pen.v('can')}`,
      `I will gladly come to an interview on the day you tell me. ${phone(pen)}`,
      'Thank you for your time.',
    ]),
    recommendation: (pen) => letter(pen, ['To whom it may concern:'], [
      `I have known **${pen.v('other')}** ${pen.v('known')}: ${pen.v('as')}.`,
      pen.v('good'),
      `That is why I fully recommend **${pen.v('other')}**. If you need to know more, my telephone is **${pen.v('phone')}**.`,
    ], [{ name: pen.v('me'), under: [ID] }]),
    work_proof: (pen) => ({ ...letter(pen, ['To whom it may concern:'], [
      `I certify that **${pen.v('other')}** works at **${pen.v('company')}** as **${pen.v('role')}** since **${pen.day('start')}**.`,
      ...(pen.has('money') ? [`The monthly salary is **${pen.money()}** ${pen.words()}.`] : []),
      `This is given at the request of the person concerned. To confirm it, my telephone is **${pen.v('phone')}**.`,
    ], [{ name: pen.v('me'), under: [pen.v('company')] }]), title: 'Proof of employment' }),
    pay_claim: (pen) => letter(pen, [`To **${pen.v('company')}**:`], [
      `I am writing because I am owed ${pen.v('what')}: **${pen.money()}** ${pen.words()}.`,
      `Please pay me by **${pen.day('until')}** at the latest. If anything needs clearing up, I will gladly go over it with the pay slips.`,
      `${phone(pen)} Please also return a copy of this note signed as received.`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    leave_home: (pen) => letter(pen, [`**${pen.v('other')}**:`], [
      `This is to let you know that I am leaving ${pen.v('address')}, which I rent from you. My last day will be **${pen.day('last')}**, and that day I will give you the keys.`,
      'I suggest that we look over the place before then, and agree on the deposit and any bills still open.',
      `${phone(pen)} Thank you for this time.`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    repair_home: (pen) => letter(pen, [`**${pen.v('other')}**:`], [
      `I am writing about ${pen.v('address')}, which I rent from you. Something has been broken${pen.has('since') ? ` ${pen.v('since')}` : ''}:`,
      pen.v('what'),
      `Please have it repaired by **${pen.day('until')}** at the latest. Tell me which day somebody can come and I will be there to open. ${phone(pen)}`,
    ], [{ name: pen.v('me'), under: [] }, received]),
    complaint: (pen) => ({ ...letter(pen, [`To **${pen.v('company')}**:`], [
      `On **${pen.day('boughtOn')}** I bought ${pen.v('bought')} from you.`,
      `This is what happened: ${pen.v('what')}`,
      `That is why I ask for **${pen.v('want')}**.`,
      `I look forward to your answer in writing. ${phone(pen)}`,
    ], [{ name: pen.v('me'), under: [] }, received]), title: 'Complaint' }),
    authorise: (pen) => sheet(pen, {
      title: 'Authorisation',
      body: [
        `I, **${pen.v('me')}**, authorise **${pen.v('other')}** to ${pen.v('what')} on my behalf, at ${pen.v('where')}.`,
        `This authorisation is valid until **${pen.day('until')}** and only for that. To confirm it, my telephone is **${pen.v('phone')}**.`,
      ],
      signs: [{ name: pen.v('me'), under: ['Who authorises', ID] }, { name: pen.v('other'), under: ['Who goes on my behalf', ID] }],
    }),
    school: (pen) => {
      const [from, to] = [pen.day('from'), pen.day('to')];
      return letter(pen, [`To **${pen.v('school')}**:`], [
        `I look after **${pen.v('child')}**, in ${pen.v('grade')}.`,
        `This is to let you know of an absence ${from === to && pen.has('from') ? `on **${from}**` : `from **${from}** to **${to}**`}, because of ${pen.v('reason')}.`,
        'Please tell me which homework has to be made up.',
      ]);
    },
    invitation: (pen) => ({
      title: 'You are invited', stamp: '', dateline: '', to: [], centred: true,
      body: [`to celebrate ${pen.v('occasion')}`, `**${pen.day('from')}**`, `Time: **${pen.v('time')}**`, pen.v('where'), ...(pen.has('note') ? [pen.v('note')] : []), ...(pen.has('phone') ? [`Please confirm: **${pen.v('phone')}**`] : [])],
      after: [], signs: [{ name: pen.v('me'), under: [] }],
    }),
  },
};
