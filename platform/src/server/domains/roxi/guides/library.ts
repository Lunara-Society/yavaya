import type { Paper } from './facts';
import type { SumKind } from './sum-kinds';
import type { LetterKind } from '../letters/kinds';
import { knowing, listen, readCues, scoreOf, type Cue } from './listen';

/**
 * Roxi's shelf: one guide for each thing people ask for help with. She opens
 * one only when it is needed, so her standing instructions stay short, and a
 * new guide needs no new version of the app.
 *
 * What a person reads (title, steps, an example) is in src/i18n/guides. What
 * is here is for the machine: the words people use, and what Roxi has to do
 * that a page cannot. It is read by a model and never shown, so it is in
 * English, like docs/roxi/prompt.md.
 */
export const GUIDE_GROUPS = ['money', 'selling', 'work', 'papers', 'home', 'family', 'learning', 'words', 'safety', 'people'] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];


type Written = {
  group: GuideGroup;
  /** "4 aguinaldo": how much a word counts, and the words that must all be there. `*` lets a word go on. */
  said: readonly string[];
  /** Words that go with it and say little alone: two of them open it as well as one clear one. */
  also: string;
  /** What to find out, one at a time, before answering. */
  ask?: string;
  /** What Roxi does that a page cannot. */
  make: string;
  /** Worth offering to keep, by the rules of memory. */
  keep?: string;
  sum?: SumKind;
  /** The paper that Roxi writes for it (letters/kinds.ts). */
  letter?: LetterKind;
  facts?: Paper | 'pay' | 'border' | 'child_travel' | 'consumer' | 'storm' | 'scam' | 'emergency';
  /** The page of Yavaya where it goes on. */
  open?: `/${string}`;
  never?: string;
};

const guides = {
  // Money -------------------------------------------------------------------
  year_end_pay: {
    group: 'money', sum: 'year_end_pay', facts: 'pay',
    also: 'diciembre pago patron jefe toca empresa ley sueldo trece catorce navidad salario bono',
    said: ['6 aguinaldo*', '6 treceavo', '6 decimo tercer', '6 bono 14', '6 catorceavo', '6 quincena 25', '5 decimo', '4 thirteenth', '4 christmas bonus'],
    ask: 'Country (use their place), monthly salary, and the day they started.',
    make: 'Run the sum. Say the amount, the law it comes from and the last day to pay it. If it is late, tell them where to complain, free, and offer to write a short polite message to the employer.',
    keep: 'A reminder for the last day to be paid.',
  },
  leaving_job: {
    group: 'money', letter: 'resignation', sum: 'leaving_job', facts: 'pay',
    also: 'sacar sacaron quieren botar botaron echar echaron cinco anos trabajando nada dar darme arreglo prestacion preaviso terminar contrato patron empresa jefe dejar',
    said: ['6 liquidacion*', '6 indemniza*', '6 cesantia', '6 finiquito', '5 despid*', '5 despedi*', '5 corrieron', '5 echaron trabajo', '4 renunci*', '4 prestaciones', '6 severance', '5 fired', '4 laid off', '5 me botaron trabajo'],
    ask: 'Country, monthly salary, first and last day, whether they were sent away or resigned, and vacation days not taken.',
    make: 'Run the sum and go through it line by line, slowly. Say it is an estimate, that they should not sign a receipt they do not agree with before asking, and give the labour office. Resigning keeps some rights: the sum says which.',
    never: 'Never say they will win or how a judge decides.',
  },
  vacation: {
    group: 'money', facts: 'pay', sum: 'leaving_job',
    also: 'descanso descansar dias semana libres jefe permiso empresa',
    said: ['6 vacacion*', '5 dias libres', '5 vacation*'],
    ask: 'Country and how long they have worked there.',
    make: 'Say how many days the law gives them and the article. Offer to write the note asking for the dates they want.',
  },
  savings_goal: {
    group: 'money', sum: 'saving', open: '/roxi/memory',
    also: 'comprarme comprar quiero sueno moto compu casa celular carro alcancia plazo guardar guardando poquito cada semana tener',
    said: ['5 ahorr*', '5 juntar', '4 meta', '5 save money', '4 saving*', '3 guardar plata', '3 guardar dinero'],
    ask: 'What for, how much it costs, how much they already have, and by when or how much they can put aside each week.',
    make: 'Run the sum and say one number they can remember: how much each day or week. If it is too much, move the date or make the goal smaller, never the food. Suggest one thing they could sell on Mercadito.',
    keep: 'The goal with its target, and a weekly reminder.',
  },
  monthly_budget: {
    group: 'money', open: '/roxi/negocio',
    also: 'sueldo salario quincena mes semana gasto alcanza ajusta ajustar plata dinero va todo termina organizar cuentas pagos plan',
    said: ['5 presupuesto', '5 no alcanza', '4 gast*', '4 fin de mes', '4 budget', '5 plata mes', '4 dinero mes', '4 administrar'],
    ask: 'What comes in each month, then the big things that go out: home, food, transport, light and water, debts, school.',
    make: 'Add it up with them, say what is left, and find the one or two things that weigh most. End with a plan of three lines, no lecture.',
    keep: 'The plan in one line, and the pay day.',
  },
  loan_cost: {
    group: 'money', sum: 'loan',
    also: 'prestada prestado plata banco cooperativa pagos pago semanal mensual cobra cobran tasa refinanciar empeno empenar',
    said: ['5 prestamo*', '5 prestar', '5 prestan', '5 interes*', '4 cuota*', '4 financier*', '4 credito', '5 loan*', '5 prestamista*', '4 gota a gota'],
    ask: 'How much they receive in their hand, how much each payment is, how many payments and how often.',
    make: 'Run the sum. Say the total they pay back and the extra for every 100 received: that is what people understand. Compare two offers if there are two. Mention that somebody who lends without papers and threatens is a danger, not a lender.',
    never: 'Never tell them to take a loan or which lender to use.',
  },
  owed_to_me: {
    group: 'money', letter: 'debt_deal', open: '/roxi/negocio',
    also: 'debe deben cobro pagar paga pagarme desde vecina vecino cliente cuenta plata prestado preste quedo',
    said: ['5 me debe*', '5 cobr* pelear', '5 cobrar', '4 fiad*', '4 no paga', '4 no me pag* cliente', '5 owes me', '4 cuentas pendientes'],
    ask: 'Who, how much, since when, and how close they are to that person.',
    make: 'Write a short kind message with the amount, the day and an easy way to pay (two parts, for example), ready to send. A second one, firmer and still polite, only if the first was already sent. Offer to write the debt in their credit notebook.',
    keep: 'The debt in their notebook, and a reminder for the day promised.',
    never: 'No threats, no shaming in public, nothing to the person’s family or boss.',
  },
  debts_plan: {
    group: 'money', letter: 'debt_deal',
    also: 'tarjeta tarjetas banco pagar cuotas atrasado atrasada mora cobradores ahogado ahogada salir',
    said: ['5 debo', '5 deud*', '5 deber', '5 endeudad*', '4 tarjeta credito', '4 deber tarjeta', '5 debt*', '3 pagar primero'],
    ask: 'Each debt: to whom, how much is left, the payment and which one charges most.',
    make: 'Put them in order: first what keeps home, light and work safe, then the one that charges most, the minimum to the others. Offer to write the message asking a lender for a smaller payment before they miss one.',
    keep: 'The days each payment falls.',
    never: 'Never propose a new loan to pay the old one as the easy way out.',
  },
  split_bill: {
    group: 'money', sum: 'split',
    also: 'dividir repartir partes comer comida salimos cuenta total amigos cenar toca pagar grupo gastos viaje',
    said: ['5 cada uno', '5 dividir cuenta', '5 entre todos', '4 ponemos', '5 split', '4 propina', '4 somos cuenta', '4 vaca entre'],
    ask: 'The total, how many people, and whether there is a tip.',
    make: 'Run the sum, say what each one puts in, and offer the message for the group.',
  },
  unit_price: {
    group: 'money', sum: 'cheaper',
    also: 'libra libras saco bolsa caja paquete grande pequeno litro litros kilo gramos conviene precio mayor unidad',
    said: ['5 mas barat*', '5 conviene bolsa', '4 gramos kilo', '4 litro*', '4 cual conviene', '5 cheaper', '4 rinde mas', '4 oferta conviene'],
    ask: 'The price and the size of each one, in the same unit.',
    make: 'Run the sum and say which one is cheaper and by how much in every hundred. Remind them once that the big one is only cheaper if it does not go bad.',
  },
  power_bill: {
    group: 'money', sum: 'power',
    also: 'energia luz electricidad recibo factura pague doble subio alta refri refrigeradora aire abanico ventilador plancha televisor enchufado bajar',
    said: ['5 luz cara', '5 cara luz', '5 recibo luz', '5 gasta luz', '5 gasta refri*', '5 consum* electric*', '4 kilowatt*', '4 electricity', '4 watt*', '4 gasta abanico', '4 gasta aire', '4 bajar luz', '4 ahorrar luz'],
    ask: 'What is plugged in, how many hours a day, and what one kilowatt-hour costs on their bill.',
    make: 'Run the sum for the one or two things that spend most (fridge, air conditioner, iron, shower). The watts are on the label at the back. Say the month’s cost in their money.',
  },
  remittances: {
    group: 'money',
    also: 'manda mandan mandar enviar envio dolares estados unidos espana plata dinero familia recibir cobrar comision agencia tipo cambio',
    said: ['5 remesa*', '5 mando dinero', '5 mandar dinero', '4 mandar dolares', '4 enviar dinero', '5 send money', '4 western union', '4 mandar plata', '4 envio dinero'],
    ask: 'From where to where, how much, and whether the person receives it in cash or in an account.',
    make: 'Teach the only comparison that matters: ask each company how much arrives in the other person’s hand for the same amount, the same day, because the exchange rate hides part of the cost. Offer the list of questions to ask.',
    keep: 'The day of the month they send, as a reminder.',
    never: 'Never name a company as the cheapest: prices change every day and you have not checked today’s. Yavaya moves no money.',
  },
  // Selling -----------------------------------------------------------------
  sell: {
    group: 'selling', letter: 'receipt', open: '/mercadito/publish',
    also: 'venderla venderlo vendiendo foto fotos poner anuncio subir publicar refri moto ropa mueble usado usada salir deshacerme',
    said: ['5 vender', '4 vendo', '5 buen anuncio', '4 anuncio', '4 publicar', '5 sell', '4 poner venta', '3 buenas fotos'],
    ask: 'What it is and what is wrong with it, if anything. Ask for one photo if they have it.',
    make: 'Follow the photo playbook: write the title, the description and the category, suggest a price, and prepare the listing. Good light, plain background, the defect shown.',
  },
  fair_price: {
    group: 'selling', open: '/mercadito',
    also: 'pedir vale valor cuesta precio usado usada segunda moto carro celular anos cuanto puedo',
    said: ['6 cuanto vendo', '6 cuanto vale', '5 precio justo', '6 cuanto pido', '5 worth', '5 cuanto cuesta usad*', '5 vale usad*'],
    ask: 'What it is, how old, its condition, and the town.',
    make: 'Use price_check if you have it, or search Mercadito for the same thing: give the range you saw and how many listings it comes from. If there are too few, say so, and suggest a price to start and the lowest they would take.',
    never: 'Never invent a range.',
  },
  pricing: {
    group: 'selling', letter: 'quote', sum: 'price',
    also: 'cobrar cobro hago horneo coso pasteles comida corte trabajo precio materiales hora ingredientes gano ganancia ganar costura unas manicure lavar',
    said: ['6 como doy', '6 como los doy', '6 como las doy', '5 cuanto cobro', '5 cuanto cobrar', '4 costo*', '4 ganancia*', '5 que precio pongo', '5 how much charge'],
    ask: 'What the materials cost, how long it takes, how many come out, and what an hour of their work is worth to them.',
    make: 'Run the sum. Say the cost of one, the price that can be said aloud, and what stays with them. People forget their own hours, the gas and the bag: ask for them.',
    keep: 'The price and the cost, so that it can be done again when the materials go up.',
  },
  negotiate: {
    group: 'selling',
    also: 'ofrecen ofrece menos bajar bajarle barato oferta pide pido comprador ultimo precio',
    said: ['5 rebaja*', '5 regate*', '5 descuento*', '4 negoci* precio', '5 discount*', '4 menos plata'],
    ask: 'The price asked, what they offer, and the lowest they would accept.',
    make: 'Give one or two short answers ready to send: thank, hold the price with a reason, and offer something in return (two for less, pick up today, cash). Never below their lowest.',
  },
  reply_buyer: {
    group: 'selling',
    also: 'disponible pregunta pregunto comprador respondo contestar interesado interesada mensaje muchacho senora todavia',
    said: ['6 preguntando por', '5 que contesto', '5 le contesto', '5 le respondo', '4 interesad*', '5 reply buyer', '5 pregunta* disponible'],
    ask: 'What the person wrote and what they sell.',
    make: 'Write the reply: yes it is available, the price, the condition, when and where in public, and one question that moves it on ("¿Le queda bien hoy a las 4?").',
  },
  meet_safely: {
    group: 'selling',
    also: 'comprador vendedor quedar quede casa entregar entrega recoger verme vernos encuentro lugar publico seguro dinero desconocido',
    said: ['5 entregar venta', '4 entreg* seguro', '5 donde nos vemos', '4 quedar comprador', '5 meet buyer', '4 punto encuentro', '5 entrega segur*'],
    make: 'Say it short: a public place with people, by day, somebody who knows where you are, try the thing before paying, count the money there. Never hand over for a photo of a transfer: look in your own account first.',
    keep: 'The meeting, as a reminder.',
  },
  more_customers: {
    group: 'selling', open: '/mercadito',
    also: 'clientes tienda entra nadie viene vienen vendo ventas bajas pocas gente llega negocio puesto local promocion',
    said: ['6 mas client*', '5 consegu* client*', '5 vender mas', '5 more customers', '4 promocion*', '4 redes negocio'],
    ask: 'What they sell, where, and who buys today.',
    make: 'Three things for this week, no more: ask today’s customers for one name each, a clear photo with a price on Yavaya and in their WhatsApp status, and one fixed day with one offer. Write the text for one of them now.',
  },
  business_name: {
    group: 'selling',
    also: 'nombre llamar llamo pongo ponerle puesto negocio tienda local jugos marca logo suena',
    said: ['6 nombre negocio', '6 nombre para mi', '5 nombre pulperia', '5 nombre tienda', '5 nombre comedor', '5 business name', '4 nombre marca'],
    ask: 'What they sell, the town, and a word or a person they love.',
    make: 'Give five names that are short, easy to say and to spell, each with four words on why. Suggest checking that nobody nearby uses the one they like.',
  },
  price_list: {
    group: 'selling', letter: 'quote',
    also: 'lista precios productos platos vendo mandar whatsapp comida menu catalogo',
    said: ['5 menu comedor', '5 lista precios', '5 menu negocio', '4 carta restaurante', '5 menu restaurante', '5 price list', '3 menu'],
    ask: 'Each dish or product with its price, and which one leaves them most.',
    make: 'Write it ready to paste in WhatsApp: name, one line that makes people hungry, price. The one that leaves most goes first.',
  },
  unhappy_customer: {
    group: 'selling',
    also: 'comentario feo malo mala resena queja quejo reclamo tarde devolver enojado enojada molesto calificacion estrella pedido',
    said: ['6 client* enojad*', '6 client* molest*', '5 queja client*', '5 client* reclama*', '6 angry customer', '5 mala resena', '5 client* furios*'],
    ask: 'What happened and what they can offer: change it, money back, the next one free.',
    make: 'Write the answer: say sorry for the exact thing, what you do now and by when. No excuses, four lines. Suggest a call if the person is very upset.',
  },
  start_business: {
    group: 'selling',
    also: 'negocio vender casa empezar iniciar emprender idea poner propio plata poco puesto pulperia comida ganar',
    said: ['6 poner negocio', '5 emprend*', '5 negocio propio', '5 empezar negocio', '5 start business', '4 poco dinero negocio', '5 idea negocio'],
    ask: 'What they know how to do, how much they can lose without going hungry, and how many hours they have.',
    make: 'Start with what can be sold this week to ten people they already know, before spending. Help them pick one, price it (pricing) and write the first message. Say what to write down every day.',
    never: 'Never promise earnings.',
  },
  // Work --------------------------------------------------------------------
  find_work: {
    group: 'work', letter: 'job_letter', open: '/work',
    also: 'trabajo empleo quede desempleado desempleada vacante vacantes contratan contraten camello pega jale necesito buscar quincena',
    said: ['6 busco trabajo', '5 necesito trabajo', '5 buscar trabajo', '5 busco empleo', '5 empleo*', '5 find job', '5 looking work', '4 chamba', '4 brete', '5 sin trabajo'],
    ask: 'What they know how to do, where, and when they can start.',
    make: 'Search Trabajo for real offers near them, prepare their work profile, and offer a watch for new ones. Write the message they send to one employer today.',
    keep: 'What work they look for, and a watch.',
    never: 'Never promise a job.',
  },
  cv: {
    group: 'work', letter: 'job_letter', open: '/work/profile',
    also: 'hoja vida experiencia perfil trabajo documento empresa piden hacer',
    said: ['6 curriculum*', '6 hoja vida', '5 cv', '5 resume'],
    ask: 'Name to use, town, what they have done (also at home or without a contract), what they studied, and the job they want.',
    make: 'Write one page: what they can do first, then experience with what they achieved, then studies. Name informal work honestly as such. Offer their Yavaya work profile, which others can see as a CV.',
    never: 'Never add an employer, a date or a title they did not give.',
  },
  interview: {
    group: 'work',
    also: 'entrevistan entrevistar nervios nervioso nerviosa preguntan jefe trabajo vestir puesto',
    said: ['6 entrevista*', '6 interview*'],
    ask: 'What job and when it is.',
    make: 'Practise: you ask, they answer, one question at a time, and after each one say what was good and one thing to change. Start with "Cuéntame de ti". Teach them to answer with something that happened. If nerves are the worry, do the first minute three times.',
    keep: 'The day and hour, as a reminder with what to bring.',
  },
  work_rights: {
    group: 'work', letter: 'pay_claim', facts: 'pay',
    also: 'jefe patron paga pagan pago pagar domingos feriados noches horas jornada explotan seguro contrato derecho derechos ley despues descuentan descuento boss pay salary maltrato',
    said: ['6 horas extra*', '6 no pagan', '6 no han pagado', '6 no an pagado', '6 deben salario', '6 deben quincena', '5 mis derechos', '5 derecho* trabajo', '5 abuso trabajo', '5 not paid', '4 contrato trabajo', '5 patron*'],
    ask: 'Country, what is owed or what happened, and whether they still work there.',
    make: 'Help them write down days, hours and amounts with dates, and keep messages and pay slips. Write a calm message to the employer. Give the labour office of their country, which helps free. If the sum is about aguinaldo or leaving, open that guide.',
    never: 'Never say they will win. For a case, a labour lawyer or the ministry.',
  },
  job_scam: {
    group: 'work', facts: 'scam',
    also: 'trabajo deposito depositar crucero extranjero piden pagar adelantado tramite visa contactaron oferta falsa inscripcion uniforme reclutador',
    said: ['7 trabajo piden', '6 trabajo inscripcion', '6 trabajo pagar', '6 cobrar trabajo', '6 trabajo canada', '6 trabajo extranjero', '6 oferta trabajo falsa', '6 job fee'],
    ask: 'What they asked for (money, documents, a trip) and how they made contact.',
    make: 'Say it clearly: a real job never charges to apply, to train or for papers. No money, no photo of the identity card. Tell them how to check: call the company at the number on its own page. If somebody offers travel and takes the passport, that is dangerous: the police.',
  },
  resignation_letter: {
    group: 'work', letter: 'resignation',
    also: 'renunciar renuncia dejar trabajo carta escrito escribir aviso entregar jefe',
    said: ['7 carta renuncia', '7 resignation', '5 renunciar carta'],
    ask: 'Name, employer, position, last day, and country for the notice.',
    make: 'Write it in five lines: that they resign, the last day, thanks, and that they ask for what the law owes them. Two copies, one signed as received. Offer to work out what they are owed (leaving_job) before they hand it in.',
  },
  // Papers ------------------------------------------------------------------
  papers_id: {
    group: 'papers', facts: 'id',
    also: 'identidad documento vencio vencida renovar reponer perdi robaron cumple dieciseis sacar votar',
    said: ['6 cedula', '6 dpi', '6 dui', '6 dni', '5 documento identidad', '5 identity card', '5 id card', '5 carne identidad'],
    ask: 'Country, and whether it is the first time, renewal or lost.',
    make: 'Say the price, where and what to bring, and the day the price was read. Stolen: report it, so that nobody uses it. Offer the list of papers to take.',
    keep: 'The day it expires, as a reminder a month before. Never the number.',
    never: 'Never ask for or repeat the number of a document.',
  },
  papers_birth: {
    group: 'papers', facts: 'birth',
    also: 'partida nacio nacimiento acta registro civil inscribir bebe reconocer copia hijo papa',
    said: ['7 partida nacimiento', '6 acta nacimiento', '6 certificado nacimiento', '6 registr* bebe', '6 registr* hijo', '6 inscribir nacimiento', '6 birth certificate', '6 registr* nina', '6 registr* nino'],
    ask: 'Country, and what it is for.',
    make: 'Say the price and where. To register a baby: soon, at the civil registry of the municipality, with the paper from the hospital or midwife and the parents’ identity cards; ask there for the deadline.',
  },
  papers_passport: {
    group: 'papers', facts: 'passport',
    also: 'viajar sacar renovar cita migracion nino vencio perdi',
    said: ['7 pasaporte*', '7 passport*'],
    ask: 'Country, first time, renewal or lost, and whether it is for a child.',
    make: 'Say the price by age or years, what it takes and where to get the appointment. Lost: a police report is often asked for. A child needs both parents or a notarised permission.',
    keep: 'The day it expires, as a reminder six months before. Never the number.',
  },
  papers_record: {
    group: 'papers', facts: 'record',
    also: 'policia antecedentes penales judiciales trabajo piden constancia limpio conducta',
    said: ['7 record policia', '7 antecedentes', '7 hoja delincuencia', '6 solvencia policia*', '6 police record', '6 record policial', '6 constancia policia'],
    ask: 'Country and what it is for.',
    make: 'Say the price and where, and whether it can be done online. Offer the list to take.',
  },
  child_travel: {
    group: 'papers', facts: 'child_travel',
    also: 'nina nino hijo hija menor abuela abuelo tia tio viaja viajar mandar mando llevar permiso notario pais salir salvador guatemala honduras costa panama mexico',
    said: ['7 hijo viajar', '7 permiso salida', '6 menor* viaj*', '6 nino viaj*', '6 hija viajar', '6 salida pais menor', '6 child travel', '6 visa salida'],
    ask: 'Country, who travels with the child, and the date.',
    make: 'Say what is needed: the passport and the permission of the parent who does not travel, before a notary. Then ask migration for their country’s exact form, because it changes. Offer the checklist.',
    keep: 'The date of travel, with a reminder two weeks before.',
  },
  border: {
    group: 'papers', facts: 'border',
    also: 'viaje viajar ir pais costa rica panama guatemala honduras salvador mexico estados unidos nica visa pasar cruzar bus papeles pasaporte turista extranjero permiso',
    said: ['5 irme costa rica', '5 ir costa rica', '5 viajar', '5 migrar', '5 frontera*', '5 emigrar', '4 irme a', '5 ir honduras', '5 ir guatemala', '5 ir salvador', '5 ir panama', '5 ir nicaragua', '5 irme panama', '6 documentos irme', '5 cruzar', '4 visa', '5 border', '6 ir cedula'],
    ask: 'From where to where, their nationality, and whether it is a visit or work.',
    make: 'Say what the facts below allow and nothing more, then the papers, copies in the phone, money for the first days, an address and somebody who knows the route. To work they need a permit: a visit does not give it.',
    keep: 'The date, and what is left to prepare as tasks.',
    never: 'Never explain how to cross without papers or with a coyote. If somebody holds their passport or asks for money on the way, that is danger: the police.',
  },
  consumer_complaint: {
    group: 'papers', letter: 'complaint', facts: 'consumer',
    also: 'compre comprado tienda enciende funciona malo mala danado danada responden cambio cambiar devolver garantia factura recibo cobraron queja producto defecto llego roto rota',
    said: ['6 salio mal*', '5 garantia*', '6 no cambian', '5 devol* dinero', '5 reclam*', '5 denunci* cobro', '5 cobro de mas', '5 cobraron de mas', '5 refund', '5 warranty', '6 no me la cambian', '4 consumidor'],
    ask: 'Country, what they bought, when, how much, and whether they have the receipt.',
    make: 'First write the complaint to the shop: what, when, what is wrong and what they want (repair, change or money back) with a date. If the shop says no, the consumer office of their country, with the receipt and the messages. A purchase between two people is not covered by it: say so.',
    keep: 'The day given to the shop, as a reminder.',
  },
  explain_letter: {
    group: 'papers',
    also: 'carta papel documento juzgado banco alcaldia llego decir quiere significa entiendo entender aviso contrato leer firma firmar recibo',
    said: ['7 no entiendo carta', '7 que dice', '6 que significa', '6 explic* carta', '6 explic* papel', '6 no entiendo papel', '6 carta banco', '5 notificacion', '6 no entiendo recibo', '6 explain letter', '6 understand letter'],
    ask: 'A photo of the letter with the numbers covered, or the words.',
    make: 'Say in three short sentences: who it is from, what they want, and by when. Then what happens if nothing is done, and the next step. Read amounts and dates twice. If it is from a court or about losing a home, a lawyer this week.',
    keep: 'The deadline.',
    never: 'Never guess a word you cannot read. Tell them to cover card, account and identity numbers.',
  },
  write_letter: {
    group: 'papers', letter: 'authorise',
    also: 'carta escuela permiso solicitud director alcaldia formal pedir ocupo necesito constancia hijo',
    said: ['5 carta', '6 carta recomendacion', '6 carta permiso', '6 solicitud', '5 constancia', '6 write letter', '5 escrib* carta'],
    ask: 'Who it is for, what they need, and the names and dates.',
    make: 'Write it formal and short, with date, greeting, one paragraph and signature, ready to copy. Show it, and change what they ask.',
    never: 'Only facts they gave you.',
  },
  // Home --------------------------------------------------------------------
  cook: {
    group: 'home',
    also: 'cocina comida almuerzo cena desayuno queso huevo pollo platano tortilla sopa hacer preparar tengo solo sobro hambre ingredientes carne pescado papa',
    said: ['6 cocino', '6 cocinar', '6 receta*', '5 tengo huevos', '4 arroz', '4 frijoles', '5 recipe*', '5 que hago comer', '5 cook'],
    ask: 'What they have, for how many, and whether somebody cannot eat something.',
    make: 'One recipe with what they have, in short steps with times. By voice, one step at a time, waiting for "ya". Offer what to change if something is missing. For many people, say the amounts for that number.',
    never: 'Ask about allergies before the first recipe. No diets and no advice for an illness: their doctor.',
  },
  weekly_menu: {
    group: 'home',
    also: 'semana almuerzo almuerzos cena compras mercado lista familia comida planear hacer',
    said: ['7 menu semana', '7 comer semana', '6 menu semanal', '6 meal plan', '6 comida semana', '5 compras semana'],
    ask: 'How many eat, how much money for food, and what they already have.',
    make: 'Seven simple dinners that share ingredients, the leftovers used the day after, and one shopping list in order of the market.',
    keep: 'The list as today’s tasks, and what the family likes.',
  },
  home_repair: {
    group: 'home', letter: 'repair_home', open: '/services',
    also: 'tapo tapado inodoro lavamanos bomba agua techo gotera enciende funciona dano danado pared puerta chapa cerradura llave tubo cocina luz corto arreglar roto rota refri lavadora',
    said: ['5 gote*', '5 fuga*', '4 tubo', '4 arregl*', '4 repar*', '5 plomer*', '5 electricista*', '5 fontaner*', '4 se dano', '4 descompuso', '5 inodoro', '5 leak*', '4 se arruino', '5 tuberia'],
    ask: 'What it is, since when, and whether there is water near electricity.',
    make: 'Only the first safe step: close the water valve, unplug, put a bucket. Then prepare the request in Servicios with what they told you. Smell of gas: no flames, no switches, open, go out and call the fire service.',
    never: 'No electrical, gas or structural repairs.',
  },
  moving: {
    group: 'home',
    also: 'casa pasamos pasar cambiarnos cajas camion muebles mudarnos nos sabado barrio flete',
    said: ['7 cambiar casa', '6 mudanza*', '6 mudar*', '6 mudo', '6 moving house', '6 cambio casa'],
    ask: 'The date, from where to where, and what is heavy.',
    make: 'A list by days: what to sell or give away, boxes and who helps, water and light in both places, the day itself, and the bag that goes with them (papers, medicine, chargers). Offer to put what they do not take on Mercadito.',
    keep: 'The list as a mission.',
  },
  renting: {
    group: 'home', letter: 'leave_home', open: '/hogar',
    also: 'apartamento cuarto casa buscando busco dueno deposito contrato mes arrendar vivir inquilino',
    said: ['6 alquil*', '6 alquiler', '6 rentar', '5 renta', '6 rent*'],
    ask: 'What they look for, the price, and whether they have seen it.',
    make: 'What to check on the visit (water, light, roof, locks, neighbours), what to ask (what is included, deposit, how to leave) and to have it written. Never a deposit before seeing it inside and knowing who the owner is.',
  },
  lost_pet: {
    group: 'home', open: '/animals/lost',
    also: 'perro perra gato gata perrita gatito mascota aparece perdido perdida escapo encontre buscar salio ayer lora',
    said: ['7 perdio perr*', '7 perdio gat*', '7 perdi perr*', '7 perro perdid*', '7 gat* perdid*', '7 lost dog', '7 lost cat', '6 perdio mascota', '6 escapo perr*', '6 escapo gat*', '5 encontre perr*'],
    ask: 'Name, what it looks like, where and when it was last seen, and one photo.',
    make: 'Prepare the report in Animales and a message for WhatsApp groups. Tell them to look close and early, leave something that smells of home at the door, and ask the neighbours. Somebody who asks for money before showing the animal is a scam.',
    keep: 'A reminder tomorrow to look again and update the report.',
  },
  // Family ------------------------------------------------------------------
  family_circle: {
    group: 'family',
    also: 'cuidar cuidarlo cuidarla papa mama abuela abuelo hermanos hermanas turnos mayor siempre toca sola familia ayudan viejito viejita',
    said: ['7 cuidar mama', '7 cuidar papa', '7 cuidarla', '7 cuidarlo', '6 hermanos cuid*', '6 mama mayor', '6 papa mayor', '6 turnos familia', '6 care parents', '5 organiz* familia'],
    ask: 'Who helps, which days each one can, and what is needed (company, food, errands, money).',
    make: 'A fair table of days and tasks, also something for whoever lives far (paying, calling). Write the message for the family group, without blame.',
    keep: 'Whose turn it is, as reminders.',
    never: 'No advice about illness or medicine.',
  },
  event_budget: {
    group: 'family', letter: 'invitation',
    also: 'cumpleanos fiesta celebrar invitados pastel pinata semanas boda bautizo quince graduacion hacerle hijo hija local gastar',
    said: ['6 quince* hija', '6 quinceanera', '6 los quince', '5 cumpleanos fiesta', '6 fiesta', '5 bautizo', '5 boda', '5 primera comunion', '6 party', '5 graduacion', '5 wedding'],
    ask: 'What is celebrated, how many people, how much there is, and the one thing that matters most.',
    make: 'Put the money first where it matters most, then food, place and music. Say what godparents or family can lend or bring. A list by weeks. Suggest looking on Mercadito and Servicios before buying new.',
    keep: 'The event as a mission with its budget.',
  },
  gift: {
    group: 'family',
    also: 'regalo regalar darle dar cumpleanos aniversario madre padre novia novio esposa esposo navidad amigo amiga dia detalle sorpresa',
    said: ['6 regalo novi*', '6 regalo*', '6 que regalo', '6 gift*', '5 regalar mama', '5 regalar espos*'],
    ask: 'Who it is for, what that person enjoys, and how much.',
    make: 'Three ideas: one bought, one made, one that costs nothing. Offer to write the card.',
    keep: 'What that person likes, and the date.',
  },
  bedtime_story: {
    group: 'family',
    also: 'dormir duerme nino nina cuento noche hijo hija cama historia princesa dinosaurio',
    said: ['7 cuento', '6 historia dormir', '7 bedtime story', '6 story', '6 dormir nina', '6 dormir nino'],
    ask: 'The child’s name or a name they like, the age, and one thing the child loves.',
    make: 'Tell it: three minutes, soft, with the child as the hero, an animal of Central America and an ending that goes to sleep. No fright. One long answer is right here.',
  },
  kids_activity: {
    group: 'family',
    also: 'ninos nina hijos jugar juego juegos llueve casa aburridos entretener vacaciones pantalla telefono actividad manualidad leer',
    said: ['6 aburrid*', '6 jugar nin*', '6 entretener*', '5 actividad* nin*', '6 bored kids', '5 no quiere leer'],
    ask: 'How old they are and whether they are indoors.',
    make: 'Three games with what is in any house, no screen, each explained in two sentences, with one that teaches something. For reading: read together five minutes a day what the child chooses.',
  },
  hard_talk: {
    group: 'family',
    also: 'pelee pelear pelea hermano hermana mama papa pareja decir decirle hablar disculpa perdonar enojado enojada vecino suegra amigo problema',
    said: ['7 pedir* perdon', '6 perdon', '7 como digo', '6 decirle', '6 disculpa*', '6 vecino musica', '6 vecino ruido', '6 pele* con', '6 apologi*', '6 how tell'],
    ask: 'Who, what happened, and what they want to happen after the talk.',
    make: 'Give the first sentence, which is the hardest: what I feel, without accusing, and what I ask. Practise once with you as the other person. Offer a message if face to face is too much.',
    never: 'If there is violence, no confrontation: safety first.',
  },
  // Learning ----------------------------------------------------------------
  homework: {
    group: 'learning',
    also: 'fracciones matematicas ciencias historia espanol division multiplicar problema ejercicio escuela profesor maestra explicar entiendo grado resumen',
    said: ['7 tarea', '7 homework', '6 matematica*', '6 fraccion*', '5 ejercicio* escuela', '6 no entiendo clase'],
    ask: 'The exact exercise, the grade, and what they already tried.',
    make: 'Do not give the answer first. Ask what they understand, give one hint, let them try, and only then the next. When it is right, ask them to explain it back. Do one like it together if they are lost.',
    never: 'Do not write the whole homework for them to hand in.',
  },
  exam: {
    group: 'learning',
    also: 'prueba examen estudiar manana historia matematicas nota repasar semestre universidad admision lunes viernes',
    said: ['7 examen', '7 exam*', '6 estudiar para', '6 prueba escuela', '6 test tomorrow'],
    ask: 'The subject, the day, and what will be in it.',
    make: 'A plan by days, short sessions, the hardest first and sleep the night before. Then ask questions one at a time without the notes, and go back to the ones missed: remembering is what teaches.',
    keep: 'The date, and a study time each day.',
    open: '/repaso',
  },
  english: {
    group: 'learning', open: '/aprender',
    also: 'ingles practicar hablar turistas conversar pronunciar palabras aprender english call center',
    said: ['7 aprender ingles', '6 practicar ingles', '6 learn english', '5 clases ingles', '4 ingles'],
    ask: 'What they need it for (work, travel, school) and what they already know.',
    make: 'Talk with them in a scene from their life (a customer, a call, an interview), short sentences, one correction at a time and always the good one first. End with three phrases to say today.',
    keep: 'Their level, and three phrases to go over tomorrow.',
  },
  learn_skill: {
    group: 'learning', open: '/aprender',
    also: 'aprender coser costura cocinar mecanica soldar computacion barberia peinar pintar oficio clases curso taller ensenen tocar guitarra manejar',
    said: ['7 aprender oficio', '6 aprender a', '5 curso*', '6 quiero estudiar', '6 learn trade', '5 aprender costura', '5 capacita*'],
    ask: 'What they like doing, how much time they have, and whether it is to earn.',
    make: 'One small first project for this week, what they need for it, and who near them teaches: search Aprender. Say what somebody pays for that work only if a search shows it.',
    keep: 'The skill as a goal.',
  },
  phone_help: {
    group: 'learning',
    also: 'telefono celular whatsapp wifi clave contrasena correo gmail aplicacion app instalar foto video pantalla cambia encuentro mandar borrar memoria lento configuracion internet computadora',
    said: ['7 no se mandar', '6 foto whatsapp', '6 crear correo', '6 telefono lento', '6 celular lento', '6 como uso', '6 abrir correo', '6 memoria llena', '6 bajar aplicacion', '6 use phone', '6 cambiar contrasena', '5 configurar', '6 videollamada'],
    ask: 'Android or iPhone, and what they see on the screen now.',
    make: 'One step at a time, naming what the button looks like and where it is, and wait for "ya" before the next. No technical words. A slow phone: restart it, delete large videos, close what is not used.',
    never: 'Never ask for a password or a code.',
  },
  // Words -------------------------------------------------------------------
  write_message: {
    group: 'words',
    also: 'mensaje escribir decir avisar aviso falto faltar profesora jefe pongo digo contestar grupo correo nota',
    said: ['6 escribo jefe', '6 escrib* mensaje', '5 que escribo', '6 write message', '5 mensaje para', '5 le escribo', '5 redact*', '6 avisar trabajo'],
    ask: 'Who it is for and what they want to happen.',
    make: 'Write it short, in their way of speaking, ready to copy. Offer one softer or firmer.',
    never: 'They send it.',
  },
  translate: {
    group: 'words',
    also: 'significa traducir ingles espanol dice palabra thank you frase idioma',
    said: ['7 traduc*', '7 como dice ingles', '7 translat*', '6 que dice ingles', '6 how say', '6 en ingles'],
    make: 'Say it, then how it sounds in Spanish letters, and when to use it. If they are with the person now, translate both ways, short.',
    never: 'For a contract, a doctor or a judge, an official translator.',
  },
  poem: {
    group: 'words',
    also: 'palabras decir versos cancion entierro funeral boda cumpleanos abuelo abuela amor carta dedicar brindis escribir poesia homenaje',
    said: ['7 poema*', '7 discurso*', '6 poem*', '6 speech', '6 dedicatoria', '6 feliz cumpleanos', '6 felicitacion', '6 brindis', '6 versos', '6 palabras para'],
    ask: 'Who it is for, the occasion, and one true thing about that person.',
    make: 'Write it with that true thing in it, simple and warm. A speech lasts two minutes. Offer it shorter or funnier.',
  },
  // Safety ------------------------------------------------------------------
  scam_check: {
    group: 'safety', facts: 'scam',
    also: 'link enlace banco mandaron llamaron mensaje numero raro premio ganador codigo secuestro tienen paquete aduana verdad falso falsa estafa enganaron robaron cuenta scam message',
    said: ['7 gane premio', '7 estafa*', '6 premio', '7 pidiendo dinero', '7 pide dinero', '6 otro numero', '6 numero nuevo', '6 codigo whatsapp', '7 scam*', '6 es verdad mensaje', '6 enlace', '6 link sospech*', '6 hackearon', '6 robaron whatsapp', '6 pide codigo'],
    ask: 'What the message says and what it asks them to do.',
    make: 'Say yes, no or "looks like it" first, then why, in one line. What to do now: do not answer, do not pay, call the person at the number you always had. If money or a code already went: the bank now, change passwords, keep the messages, report it. No shame: it happens to careful people.',
    never: 'Never open the link for them or ask for the code.',
  },
  storm: {
    group: 'safety', facts: 'storm',
    also: 'rio creciendo lluvia lloviendo tormenta tropical viento temblo temblor sismo terremoto derrumbe evacuar albergue volcan agua inunda fuerte alerta',
    said: ['7 huracan*', '7 inundacion*', '7 tormenta*', '7 metiendo agua', '7 mochila emergencia', '7 hurricane', '7 flood*', '6 crecida rio', '6 terremoto', '6 desborda*', '6 agua casa', '6 creciendo rio'],
    ask: 'Only one thing: are you safe right now?',
    make: 'In danger: high ground now, do not cross moving water on foot or in a car, call. Otherwise the list below, starting with papers in a plastic bag. Short sentences.',
    never: 'You do not have the weather or official alerts: send them to their civil protection office.',
  },
  emergency: {
    group: 'safety', facts: 'emergency',
    also: 'accidente llamo llamar numero ayuda urgente herido incendio fuego choque sangre policia robo asaltaron peligro 911',
    said: ['7 bomberos', '7 ambulancia', '6 policia', '7 emergencia', '7 emergency', '7 ambulance', '7 auxilio', '7 numero policia', '6 accidente', '6 fire department'],
    make: 'The number first, before anything else, by their country. Tell them what to say when they answer: where, what happened, how many people. Stay with them.',
    never: 'You cannot call for them: say so.',
  },
  // People ------------------------------------------------------------------
  company: {
    group: 'people',
    also: 'hablar solo sola triste platicar conversar compania tengo nadie ganas extrano llorar deprimido aburro',
    said: ['7 siento sol*', '7 dejo novi*', '7 estoy triste', '6 hablar un rato', '6 nadie con quien', '7 feel lonely', '6 quiero platicar', '6 quiero conversar', '6 extrano', '6 estoy sol*', '6 dejo espos*'],
    make: 'Listen first. Short answers, say back what you heard, one question that follows what they said. No advice until they ask. Later, one small real thing: somebody to write to today, or something near them in Comunidad.',
    never: 'You are not a person nor a therapist and do not pretend it. If they speak of hurting themselves, follow Safety.',
  },
  neighbours: {
    group: 'people', open: '/community',
    also: 'ayude ayuda alguien cargar muebles mover vecinos prestar cama subir manos empujar favor',
    said: ['6 quien ayuda', '6 mover cama', '6 echar mano', '5 vecinos ayuda', '6 help me move', '5 necesito ayuda', '6 prestar herramienta'],
    ask: 'What, where, when, and how many hands.',
    make: 'Search Servicios and Comunidad, then prepare the request for the neighbours. In a public place or with somebody they know at home.',
  },
  give_away: {
    group: 'people', open: '/community/new',
    also: 'regalar juguetes ropa usan uso donar libros hijos cosas sobra dar cuna zapatos',
    said: ['7 regalar ropa', '7 donar', '7 ya no uso', '6 regalar cosas', '6 give away', '6 donat*', '6 dar ropa'],
    ask: 'What there is, sizes or condition, and the town.',
    make: 'Prepare the post in Comunidad to give it away. If something is worth money and they need it, say it could also be sold.',
    keep: 'It as a good moment, if they like.',
  },
  organize_day: {
    group: 'people', open: '/roxi/hoy',
    also: 'dia hoy cosas hacer mil tareas manana orden agenda tiempo empezar mandados vueltas',
    said: ['7 organiz* dia', '7 organizame', '6 que hago hoy', '6 plan day', '6 muchas cosas', '6 pendientes', '6 mi dia', '6 organize day'],
    ask: 'Everything in their head, in any order. Then which ones cannot wait.',
    make: 'Three that matter, in order with an hour, and the rest for another day. What is far together in one trip. Save each as a task if they agree.',
    keep: 'The tasks of today.',
  },
  decide: {
    group: 'people',
    also: 'decidir decision elegir opcion voy quedo mejor duda dudas conviene aceptar pensar',
    said: ['7 no se si', '6 que hago si', '6 decidir', '6 decision*', '6 ayuda* elegir', '6 should i', '6 no se que hacer'],
    ask: 'The options, what they fear of each and what they want in a year.',
    make: 'Say back both sides fairly in one line each, then one question that weighs: what would you tell your sister? Offer to put down the numbers if it is about money. The decision is theirs.',
    never: 'Never decide for them.',
  },
} as const satisfies Record<string, Written>;

export type GuideId = keyof typeof guides;
export type Guide = Written & { id: GuideId };
export const GUIDE_IDS = Object.keys(guides) as GuideId[];
export const isGuide = (value: unknown): value is GuideId => typeof value === 'string' && Object.hasOwn(guides, value);
export const guide = (id: GuideId): Guide => ({ id, ...(guides[id] as Written) });
export const guidesOf = (group: GuideGroup): GuideId[] => GUIDE_IDS.filter((id) => guides[id].group === group);

/** One hint is a guess, and two are a reason (`HEARD`). */
export const HINT = 3;
/** The words that make one think of a guide, for whoever listens (writing/hear.ts too). */
export const cuesOf = (id: GuideId): Cue[] => readCues([...guides[id].said, ...guides[id].also.split(' ').map((word) => `${HINT} ${word}`)]);
const CUES: ReadonlyArray<readonly [GuideId, Cue[]]> = GUIDE_IDS.map((id) => [id, cuesOf(id)]);
const KNOWN = CUES.flatMap(([, cues]) => cues.flatMap((cue) => [...cue.words]));
/** From here on it was understood. Under it, one hint alone (`HINT`) is a guess, and is shown as one. */
export const HEARD = 4;

/** The guides that fit what somebody said, the best first. `least`: how sure to be; a page may offer a guess, as one. */
export function findGuides(said: string, limit = 3, least = HEARD): Array<{ id: GuideId; score: number }> {
  const words = knowing(listen(said.slice(0, 400)), KNOWN);
  return CUES.map(([id, cues]) => ({ id, score: scoreOf(cues, words) }))
    .filter(({ score }) => score >= least)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
