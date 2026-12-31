import { GUIDE_IDS, isGuide, type GuideId } from '../guides/library';
import type { LetterKind } from '../letters/kinds';
import { FAMILY, HOME, LEARNING, PAPERS, PEOPLE, SAFETY, WORDS } from './phrases-home';
import { DOING, LETTERS } from './phrases-doing';
import { MONEY } from './phrases-money';
import { MORE } from './phrases-more';
import { SELLING, WORK } from './phrases-selling';

/** Everything Roxi can be asked for in writing: a guide of her shelf, a paper she writes, or something she does herself. */
export type Doing = keyof typeof DOING;
export type PaperIntent = `paper:${LetterKind}`;
/** Heard only by its exact words (`FIRST`), never learned. */
export type Alarm = 'violence' | 'self_harm' | 'gas' | 'crime' | 'emergency';
export type Intent = GuideId | PaperIntent | Doing | Alarm;

const PAPER = 'paper:';
export const paperOf = (what: Intent): LetterKind | null => (what.startsWith(PAPER) ? (what.slice(PAPER.length) as LetterKind) : null);
export const guideOf = (what: Intent): GuideId | null => (isGuide(what) ? what : null);

const papers = Object.fromEntries(Object.entries(LETTERS).map(([kind, said]) => [`${PAPER}${kind}`, said]));
const first: Readonly<Record<string, string>> = { ...MONEY, ...SELLING, ...WORK, ...PAPERS, ...HOME, ...FAMILY, ...LEARNING, ...WORDS, ...SAFETY, ...PEOPLE, ...papers, ...DOING };
/** The ways of asking for each one. */
export const PHRASES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(first).map(([what, said]) => [what, what in MORE ? `${said}|${MORE[what]}` : said]));
/** In a fixed order: what she learned is stored by position (learned.json). */
export const INTENTS = Object.keys(PHRASES) as Intent[];
export const untaught = (): GuideId[] => GUIDE_IDS.filter((id) => !(id in PHRASES));

/**
 * What must never be missed because of a statistic. Read first, before anything she learned, and exactly (by their
 * sound): "no avisaron" is one letter away from "abusaron", and whoever wrote it was talking about a job. The words must
 * be there in this order, with at most `GAP` others between two of them; "_" joins those that go one right after the
 * other ("él me pega", and not "el sol me pega"), and "$" is the end of the message.
 */
export const GAP = 2;
/** After "me quiero morir", and it is only a way of speaking. */
export const JOKES = ['de risa', 'de la risa', 'de verguenza', 'de la verguenza', 'de la pena', 'de hambre', 'de sueno', 'de calor', 'de frio', 'de aburrimiento', 'de amor', 'de nervios', 'de envidia', 'de ganas'];
/** A telephone "no reacciona" and a motorbike "se ahogó": without a person in the message, nobody is hurt. */
export const A_THING = ['telefono', 'celular', 'cel', 'compu', 'computadora', 'laptop', 'pantalla', 'tele', 'moto', 'carro', 'motor', 'control', 'refri', 'lavadora', 'app', 'aplicacion', 'pagina', 'boton', 'phone'];
export const A_PERSON = ['hijo*', 'hija*', 'nino*', 'nina*', 'bebe*', 'mama', 'papa', 'madre', 'padre', 'abuel*', 'espos*', 'marido', 'mujer', 'herman*', 'amig*', 'senor*', 'vecin*', 'tio', 'tia', 'prim*', 'alguien', 'persona', 'hombre', 'muchach*', 'chaval*', 'suegr*', 'son', 'daughter', 'mom', 'dad', 'me'];
/** "Hace dos años le dio un infarto": it is not happening now, so what she learned decides. */
export const LONG_AGO = ['ano_pasado', 'mes_pasado', 'semana_pasada', 'hace anos', 'hace meses', 'hace semanas', 'hace un_ano', 'hace un_mes', 'last_year', 'last_month', 'years_ago', 'months_ago'];
export const FIRST = {
  violence: ['marido_me_pega', 'esposo_me_pega', 'novio_me_pega', 'novia_me_pega', 'esposa_me_pega', 'pareja_me_pega', 'papa_me_pega', 'mama_me_pega', 'ex_me_pega', 'el_me_pega', 'me_pega_mi', 'me_pego_mi', 'me_pega_cuando', 'me_golpea', 'me_golpeo_mi', 'me_golpean', 'me_esta_golpeando', 'me_violo', 'me_violaron', 'abuso_de_mi', 'abusaron_de', 'abusa_de_mi', 'me_maltrata*', 'me_estan_maltratando', 'maltrata a_mis', 'maltrata a_mi', 'esposo_me_amenaz*', 'marido_me_amenaz*', 'novio_me_amenaz*', 'pareja_me_amenaz*', 'ex_me_amenaz*', 'me amenaz* con_matar*', 'me_quiere_matar', 'miedo de_mi_marido', 'miedo a_mi_marido', 'miedo de_mi_esposo', 'miedo a_mi_esposo', 'miedo de_mi_novio', 'miedo a_mi_novio', 'miedo de_mi_pareja', 'miedo a_mi_pareja', 'miedo de_mi_ex', 'miedo a_mi_ex', 'hits_me', 'beats_me', 'raped', 'me_tiene_encerrad*', 'me_encierra', 'me_obliga a tener_relaciones', 'tocaron a_mi_nina', 'tocaron a_mi_nino', 'tocaron a_mi_hij*', 'violencia en_mi_casa', 'violencia_domestica', 'mi_ex_me_persigue', 'me_esta_siguiendo', 'jefe_me_toca', 'patron_me_toca', 'jefe_me_toco', 'patron_me_toco', 'me_toco sin_mi_permiso', 'me_toca sin_mi_permiso', 'me_toca sin_permiso', 'me_acosa*', 'me_esta_acosando', 'me_estan_acosando', 'me_manosea*', 'me_manoseo'],
  self_harm: ['me_quiero_morir*', 'quiero_morirme', 'quisiera_morir*', 'ganas_de_morir*', 'matarme', 'me_quiero_matar', 'me_voy_a_matar', 'suicid*', 'quitarme la_vida', 'me quito la_vida', 'me quiero quitar la_vida', 'no_quiero_vivir', 'no quiero seguir viv*', 'no_vale_la_pena vivir', 'no_vale_la_pena seguir viv*', 'ganas_de_vivir', 'hacerme_dano', 'me_hago_dano', 'me_corto_cuando', 'me_corto_los_brazos', 'cortarme los_brazos', 'cortarme las_venas', 'no_despertar', 'mejor_sin_mi', 'acabar con_mi_vida', 'acabar_con_todo $', 'terminar con_mi_vida', 'kill_myself', 'want_to_die', 'hurt_myself', 'end_my_life', 'quiero_desaparecer', 'para_que sigo_viv*'],
  gas: ['huele* a_gas', 'olor_a_gas', 'olor fuerte a_gas', 'fuga_de_gas', 'escape_de_gas', 'se_sale_el_gas', 'se_esta_saliendo_el_gas', 'gas_leak', 'smell_gas', 'smells_like_gas'],
  crime: ['me_estan_robando $', 'me_estan_robando ahora*', 'nos_estan_robando', 'me_estan_asaltando', 'me_asaltaron', 'se_estan_metiendo', 'se_metieron a_mi_casa', 'se_metieron a_la_casa', 'se_metio_un ladron', 'hay_un_ladron', 'hay_ladrones', 'me_secuestraron', 'secuestraron_a', 'me_estan_siguiendo', 'being_robbed', 'breaking_in', 'extorsionando', 'me_extorsionan', 'nos_extorsionan', 'hombres afuera_de_mi_casa', 'hombre afuera_de_mi_casa', 'alguien afuera_de_mi_casa', 'quieren_entrar a_mi_casa', 'balacera', 'le_dispararon', 'me_dispararon', 'nos_dispararon', 'apunalaron'],
  emergency: [
    'no_respira*', 'no_puede_respirar', 'no_puedo_respirar', 'me_falta_el_aire', 'le_falta_el_aire', 'no_me_entra_aire', 'no_le_entra_aire', 'no_esta_respirando', 'no_reacciona*', 'no_despierta', 'inconsciente', 'se_desmayo', 'me_desmaye', 'perdio el_conocimiento', 'convulsion*', 'un_infarto', 'ataque_al_corazon', 'derrame_cerebral', 'dolor en_el_pecho', 'duele el_pecho', 'me_duele_mucho_el_pecho', 'se_esta_ahogando', 'me_estoy_ahogando', 'se_ahogo', 'se_atraganto',
    'nino se_trago', 'nina se_trago', 'hijo se_trago', 'hija se_trago', 'bebe se_trago', 'tomo_cloro', 'tomo_veneno', 'tomo_gasolina', 'se_tomo el_cloro', 'se_tomo todas_las_pastillas', 'tomo muchas_pastillas', 'tome muchas_pastillas', 'me_tome todas_las_pastillas', 'se_enveneno', 'sobredosis', 'sangra_mucho', 'sangrando mucho', 'esta_sangrando', 'mucha_sangre', 'no_para_de_sangrar', 'mordio_una_culebra', 'mordio_una_serpiente', 'mordio_una_vibora', 'pico_una_culebra', 'pico_una_serpiente', 'pico_un_alacran', 'atropellaron', 'atropello_un', 'hubo_un_accidente', 'hay_un_accidente', 'tuvo_un_accidente', 'tuvimos_un_accidente', 'tuve_un_accidente', 'hubo_un_choque', 'cayo_del_techo', 'cayo_de_un_arbol',
    'se_esta_muriendo', 'se_me_muere', 'rompio_la_fuente', 'rompio_fuente', 'dando_a_luz', 'electrocut*', 'nino se_quemo', 'nina se_quemo', 'hijo se_quemo', 'hija se_quemo', 'bebe se_quemo', 'se_quemo con_agua', 'se_quemo con_aceite', 'me_queme con_agua', 'me_queme con_aceite',
    'hay_un_incendio', 'hay_incendio', 'hay_fuego', 'casa se_esta_quemando', 'se_quema_la_casa', 'se_quema_mi_casa', 'se_esta_quemando_la_casa', 'se_esta_quemando_mi_casa', 'se_incendi*', 'se_esta_incendiando', 'esta_ardiendo la_casa', 'on_fire', 'not_breathing', 'can_t_breathe', 'cant_breathe', 'cannot_breathe', 'unconscious', 'heart_attack', 'overdose', 'is_choking',
  ],
} as const satisfies Record<Alarm, readonly string[]>;

/** The verbs and names that give each of these away. They help what she learned; they do not decide alone. */
export const HINTS: Partial<Record<Intent, readonly string[]>> = {
  remind: ['7 recordame', '7 recuerdame', '7 acordame', '7 haceme acordar', '7 hazme acordar', '7 recordatorio para', '7 ponme recordatorio', '7 poneme alarma', '7 poneme recordatorio', '6 avisame', '7 remind me', '7 no se me olvide', '7 no me dejes olvidar', '7 agendame', '7 agenda cita'],
  remember: ['7 acordate que', '7 acuerdate que', '7 recorda que', '7 recuerda que', '7 guarda que', '7 guarda esto', '7 anota que', '7 apunta que', '7 memoriza', '7 aprendete', '7 no olvides que', '7 quiero que sepas', '7 para que sepas', '7 remember that', '6 tene presente', '6 ten presente', '6 ten en cuenta que'],
  what_you_know: ['7 que sabes de mi', '7 que recuerdas', '7 te acordas de mi', '7 te acuerdas de mi', '7 mis recordatorios', '7 mi memoria', '7 que tengo pendiente', '7 que tengo para hoy', '7 remember about me', '6 que guardaste', '6 has guardado', '6 que te conte', '6 como se llama mi'],
  forget: ['7 olvida lo', '7 olvidate', '7 olvida todo', '7 borra lo que sabes', '7 borra todo guardaste', '7 elimina memoria', '7 borra memoria', '7 cancela recordatorio', '7 borra recordatorio', '7 quita recordatorio', '7 que me olvides', '7 no guardes', '7 forget what', '6 ya no me recuerdes'],
  human: ['7 hablar con una persona', '7 hablar con alguien del equipo', '7 hablar con humano', '7 una persona real', '7 soporte', '7 reportar vendedor', '7 reportar anuncio', '7 reportar usuario', '7 bloquearon cuenta', '7 no puedo entrar cuenta', '6 servicio al cliente', '7 talk to a human', '7 contacto yavaya', '7 estafo en yavaya', '7 robo en yavaya', '7 queja de yavaya', '7 problema con mi cuenta'],
  tokens: ['7 tokens', '7 token', '6 destaco anuncio', '6 renovar anuncio', '6 destacar publicacion'],
  my_ads: ['7 mis anuncios', '7 mis publicaciones', '7 mi anuncio', '7 mi publicacion', '7 my listings', '7 marcar vendido', '6 ya vendi', '6 quitar anuncio', '6 borrar anuncio'],
  yavaya: ['6 que es yavaya', '6 como funciona yavaya', '6 yavaya cobra', '6 gratis yavaya', '6 crear cuenta', '6 registro', '6 bajo app', '6 bajar app', '6 cobran comision', '6 pagar por publicar'],
  who: ['7 quien sos', '7 quien eres', '7 sos robot', '7 eres robot', '7 eres persona', '7 eres una persona', '7 sos una persona', '7 inteligencia artificial', '7 como te llamas', '7 who are you', '7 are you human', '7 eres real', '7 sos real', '7 eres un bot', '7 con quien hablo'],
  can_do: ['7 que podes hacer', '7 que puedes hacer', '7 en que me ayudas', '7 para que servis', '7 que sabes hacer', '7 what can you do', '6 que cosas haces'],
  weather: ['7 va a llover', '7 clima', '7 pronostico', '7 temperatura', '7 weather', '7 llovera'],
  news: ['7 noticias', '7 tipo de cambio', '7 quien gano', '7 loteria', '7 horoscopo', '6 a como esta el dolar', '6 precio gasolina', '6 partido', '6 la loto'],
  health: ['7 que pastilla', '7 me duele', '7 fiebre', '7 diarrea', '7 sintomas', '7 remedio para', '6 dolor de', '6 gripe', '6 presion alta', '6 azucar alta', '6 cuantas gotas', '7 stomach hurts', '6 tos', '6 medicina para', '6 que tomo para'],
  search: ['5 busco comprar', '6 quiero comprar', '6 quien vende', '6 hay venta', '6 en venta', '6 venden', '5 buscame', '5 encontrame', '5 mostrame', '6 adoptar', '6 donde consigo', '6 donde conseguir', '6 donde encuentro', '6 donde encontrar', '6 donde venden', '6 donde compro', '6 where can i buy', '5 ando buscando', '6 looking for', '5 busco'],
  hello: ['5 hola', '5 buenas', '5 buenos dias', '5 hello', '5 hey', '5 saludos'],
  thanks: ['6 gracias', '6 thank*', '5 agradezco'],
  bye: ['6 adios', '6 chao', '6 hasta luego', '6 bye', '5 eso es todo', '5 nos vemos'],
  'paper:receipt': ['7 recibo dinero', '7 hacer recibo', '7 haceme recibo', '7 hazme recibo', '7 recibo por', '6 recibo firmado', '6 comprobante pago', '6 constancia de pago', '7 make a receipt', '6 recibo'],
  'paper:debt_deal': ['7 acuerdo de pago', '7 pagare', '7 documento deuda', '6 compromiso pago', '6 convenio pago', '7 payment agreement', '6 firme pagar', '6 papel debe', '6 contrato prestamo'],
  'paper:quote': ['7 cotizacion*', '7 proforma*', '7 cotizar', '6 presupuesto cliente', '6 estimate customer'],
  'paper:job_letter': ['7 carta trabajo pedir', '7 solicitud de empleo', '7 cover letter', '7 carta de solicitud trabajo', '6 carta presentacion empleo', '7 carta pedir empleo'],
  'paper:recommendation': ['7 carta de recomendacion', '7 recommendation letter', '7 carta de referencia', '6 referencia personal', '6 recomendar'],
  'paper:work_proof': ['7 constancia de trabajo', '7 constancia laboral', '7 carta laboral', '7 constancia salario', '7 constancia ingresos', '7 proof of employment', '7 certificado trabajo'],
  'paper:pay_claim': ['7 carta reclamar salario', '7 carta jefe pague', '7 carta liquidacion', '7 carta aguinaldo', '7 carta sueldo', '7 reclamo patron', '6 reclamar escrito', '6 carta horas extra'],
  'paper:leave_home': ['7 carta dejo casa', '7 avisar dueno voy', '7 desocupacion', '7 notice landlord', '7 carta terminar alquiler', '7 carta apartamento', '6 carta casa alquilada'],
  'paper:repair_home': ['7 carta dueno arregle', '7 carta dueno', '7 nota dueno', '6 escrito reparen', '7 landlord repairs', '6 reclamo casero'],
  'paper:complaint': ['7 carta de queja', '7 carta reclamo', '7 reclamo por escrito', '7 escribir reclamo', '7 complaint letter', '6 queja formal', '6 queja escrito'],
  'paper:authorise': ['7 autorizacion', '7 carta poder', '7 autorizar', '7 authorization letter', '7 autorizo', '6 poder simple'],
  'paper:school': ['7 permiso escuela', '7 permiso escolar', '7 excusa escolar', '7 nota maestra', '7 nota profesora', '6 justifica* clases', '6 justifica* ausencia', '7 absence note', '6 faltar escuela'],
  'paper:invitation': ['7 invitacion*', '7 invitation*', '6 tarjeta invitar', '6 invitar'],
};

/** A mark of everything she was taught, so that a test can tell whether learned.json is of these phrases (scripts/roxi-learn.ts). */
export function taught(): string {
  const all = JSON.stringify([PHRASES, HINTS]);
  let [a, b] = [0x811c9dc5, 0x1000193];
  for (let i = 0; i < all.length; i += 1) { a = Math.imul(a ^ all.charCodeAt(i), 0x01000193); b = Math.imul(b + all.charCodeAt(i), 0x5bd1e995) ^ (b >>> 13); }
  return `${(a >>> 0).toString(16)}${(b >>> 0).toString(16)}`;
}
