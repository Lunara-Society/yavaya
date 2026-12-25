import { listen } from '../guides/listen';
import { exact, says, type Exact } from './hear';

/**
 * "¿Será una estafa?": what a message that somebody was sent has in common with the ones that take people's money
 * (docs/roxi/SCAMS.md). It is read by exact words, by their sound, and each sign says why it is one. The signs are those that
 * the police of Guatemala, the FTC and the press of Honduras, El Salvador and Panama describe (`SCAM_SOURCES`).
 *
 * She never says that a message is safe: that nothing was found is not that nothing is there. And the message is read here
 * and forgotten, like everything that is written to her.
 */
export type Sign = 'code' | 'secret' | 'pay_first' | 'prize' | 'hurry' | 'new_number' | 'asks_money' | 'problem' | 'parcel' | 'job' | 'loan' | 'invest' | 'sure_gain' | 'unseen' | 'no_return' | 'secrecy' | 'threat' | 'short_link';
/** `stop`: it has what frauds have. `careful`: one thing of them. `none`: nothing of the most common. `yours`: a code that is theirs, sent by a machine. */
export type Checked = { level: 'stop' | 'careful' | 'none' | 'yours'; signs: Sign[]; /** Where the link really leads. */ site?: string };

/** The same writing as `FIRST` (intents.ts): in this order, "_" for one right after the other, "*" for any ending. */
const SAID: Record<Sign, readonly string[]> = {
  code: ['manda* el_codigo', 'mande* el_codigo', 'mande el_codigo', 'envia* el_codigo', 'envie* el_codigo', 'reenvia* el_codigo', 'reenvie* el_codigo', 'pasa* el_codigo', 'pase* el_codigo', 'dame el_codigo', 'deme el_codigo', 'dime el_codigo', 'digame el_codigo', 'comparte* el_codigo', 'comparta* el_codigo', 'dicta* el_codigo', 'codigo que_te_llego', 'codigo que_le_llego', 'codigo que_te_va_a_llegar', 'codigo que_le_va_a_llegar', 'codigo que_te_mande', 'codigo por_error', 'codigo por_equivocacion', 'codigo me_lo', 'codigo que_recibio', 'codigo que_recibiste', 'codigo del_token', 'codigo de_su_token', 'numero del_token', 'codigo de_seis', 'pide* el_codigo', 'pide* un_codigo', 'piden mi_codigo', 'send_me_the_code', 'forward_the_code', 'the_code_you received', 'tell_me_the_code', 'asking_for_a_code', 'asks_for_the_code'],
  secret: ['dame tu_clave', 'deme su_clave', 'tu_clave y', 'su_clave y', 'confirma* tu_clave', 'confirme su_clave', 'clave de_tu', 'clave de_su', 'clave de_la_banca', 'clave de_mi', 'piden mi_clave', 'pide* la_clave', 'pide* mi_clave', 'tu_pin', 'su_pin', 'piden mi_pin', 'pide* el_pin', 'numero de_tu_tarjeta', 'numero de_su_tarjeta', 'numero de_mi_tarjeta', 'datos de_tu_tarjeta', 'datos de_su_tarjeta', 'datos de_mi_tarjeta', 'foto de_tu_tarjeta', 'foto de_su_tarjeta', 'foto de_mi_tarjeta', 'cvv', 'usuario y_contrasena', 'usuario y_clave', 'contrasena de_la_banca', 'datos bancarios', 'datos de_tu_banco', 'datos de_su_banco', 'datos de_mi_banco', 'datos del_banco', 'foto de_tu_cedula', 'foto de_su_cedula', 'foto de_mi_cedula', 'your_password', 'your_pin', 'card_number', 'bank_details'],
  pay_first: ['anticipo', 'adelanto para', 'pagar por_adelantado', 'pago por_adelantado', 'cobros por_adelantado', 'para_apartar*', 'para_separar*', 'para_reservar*', 'deposita* antes', 'deposite antes', 'pagar antes', 'pague antes', 'pago antes', 'pagar primero', 'paga* primero', 'pago de_inscripcion', 'pagar la_inscripcion', 'pagar inscripcion', 'de_inscripcion', 'pago_unico', 'para_liberar*', 'liberar el', 'gastos_de_envio', 'costo_de_envio', 'pagar el_envio', 'pago_de_aduana', 'pagar aduana', 'pagar los_impuestos', 'pagar un_impuesto', 'pago_de_impuestos', 'pagar la_capacitacion', 'pagar el_curso', 'pagar la_visa', 'pagar el_seguro', 'seguro del_prestamo', 'para_desembolsar*', 'para_recibir* deposit*', 'deposit* para_recibir', 'comision para', 'pay_first', 'upfront', 'processing_fee', 'pay_a_fee', 'to_release'],
  prize: ['ganaste', 'has_ganado', 'ha_ganado', 'usted_gano', 'gano_un', 'gano_una', 'ganador*', 'felicidades su_numero', 'felicidades tu_numero', 'fue_seleccionad*', 'fuiste_seleccionad*', 'sido_seleccionad*', 'su_premio', 'tu_premio', 'un_premio', 'el_premio', 'premio de', 'gane_un_premio', 'del_sorteo', 'un_sorteo', 'loteria', 'bono_gratis', 'bono del_gobierno', 'you_won', 'you_have_won', 'winner', 'your_prize'],
  hurry: ['urgente*', 'urge*', 'hoy_mismo', 'ahora_mismo', 'de_inmediato', 'inmediatamente', 'lo_antes_posible', 'cuanto_antes', 'en_las_proximas', 'ultima_oportunidad', 'ultimo_aviso', 'ultimo_dia', 'ultimos_cupos', 'solo_por_hoy', 'solo_hoy', 'vence_hoy', 'antes_de_que venza', 'sera_bloquead*', 'sera_suspendid*', 'sera_cancelad*', 'sera_desactivad*', 'en_24_horas', 'en_una_hora', 'en_dos_horas', 'en_2_horas', 'me_apuran', 'me_presion*', 'no_hay_tiempo', 'rapido_por_favor', 'urgent*', 'immediately', 'act_now', 'within_24_hours', 'right_now'],
  new_number: ['mi_nuevo_numero', 'mi_numero_nuevo', 'numero_nuevo', 'nuevo_numero', 'este_es_mi numero', 'cambie_de_numero', 'cambie_mi_numero', 'cambio_de_numero', 'de_otro_numero', 'otro_numero', 'numero_desconocido', 'numero_raro', 'guarda_este_numero', 'guarda_mi_numero', 'se_me_dano el_telefono', 'se_me_cayo el_telefono', 'se_me_perdio el_telefono', 'perdi_mi_telefono', 'me_robaron_el_telefono', 'my_new_number', 'new_number', 'changed_my_number'],
  asks_money: ['prestame', 'preste*_me', 'me_prest*', 'me_pued*_prestar', 'me_pod*_prestar', 'me_pued*_mandar', 'me_pod*_mandar', 'me_pued*_depositar', 'me_pued*_ayudar_con', 'se_los_pago', 'se_lo_pago', 'te_los_devuelvo', 'se_los_devuelvo', 'pidiendo dinero', 'pide_dinero', 'piden_dinero', 'pidio_dinero', 'pidiendo plata', 'piden_plata', 'pide_plata', 'mandame dinero', 'manda* plata', 'envia* dinero', 'enviame', 'necesito_dinero', 'necesito_plata', 'necesito un_favor', 'hacer_una_transferencia', 'hace* una_transferencia', 'haga* una_transferencia', 'transfiere*', 'transferi*', 'transfiera*', 'depositame', 'deposita* a_esta', 'deposite a_esta', 'deposites a', 'deposite en', 'deposito a_esta', 'sinpe a', 'yappy a', 'te_los_pago manana', 'te_lo_pago manana', 'te_pago manana', 'send_money', 'lend_me', 'asking_for_money', 'transfer_the_money'],
  problem: ['cuenta sera_bloquead*', 'cuenta bloquead*', 'cuenta suspendid*', 'cuenta ha_sido', 'tarjeta bloquead*', 'tarjeta ha_sido', 'bloquear tu_cuenta', 'bloquear su_cuenta', 'desbloquear*', 'actividad_sospechosa', 'actividad_inusual', 'movimiento_sospechoso', 'compra_no_reconocida', 'cargo_no_reconocido', 'verifica* tu_cuenta', 'verifique su_cuenta', 'verificar tu_cuenta', 'verificar su_cuenta', 'actualiza* tus_datos', 'actualice sus_datos', 'actualizar tus_datos', 'actualizar sus_datos', 'confirma* tus_datos', 'confirme sus_datos', 'dicen que_son_del_banco', 'llamaron del_banco', 'llamo del_banco', 'del_banco y_me', 'soporte_tecnico', 'tuvo_un_accidente', 'tuve_un_accidente', 'tuve_un_problema', 'esta_detenid*', 'esta_en_el_hospital', 'account_suspended', 'account_will_be', 'verify_your_account', 'verify_your_details', 'verify_your_identity', 'has_been_suspended', 'has_been_locked', 'has_been_blocked', 'has_been_compromised', 'suspicious_activity', 'unusual_activity'],
  parcel: ['paquete retenid*', 'paquete detenid*', 'paquete en_aduana', 'paquete en_la_aduana', 'su_paquete', 'tu_paquete', 'aduana', 'encomienda retenid*', 'encomienda en_aduana', 'encomienda del_extranjero', 'encomienda de_mi', 'no_pudimos_entregar*', 'intento_de_entrega', 'your_package', 'your_parcel', 'held_at_customs'],
  job: ['trabaja* desde_casa', 'trabajo desde_casa', 'desde_tu_casa', 'desde_mi_casa gan*', 'gana* desde', 'gane desde', 'ganar hasta', 'gana_dinero', 'gane_dinero', 'dolares_al_dia', 'dolares_diarios', 'dolares_por_dia', 'dando_like*', 'dar_like*', 'dale_like*', 'me_gusta a_videos', 'tareas_sencillas', 'tareas_simples', 'sin_experiencia gan*', 'trabajo en_canada', 'empleo en_canada', 'trabajar en_canada', 'trabajo en_estados_unidos', 'trabajar en_estados_unidos', 'trabajo en_el_extranjero', 'visa_de_trabajo', 'reclutador*', 'work_from_home', 'working_from_home', 'dollars_a_day', 'earn_up_to', 'easy_money'],
  loan: ['prestamo* aprobad*', 'credito aprobad*', 'prestamo* sin_fiador', 'prestamo* sin_requisitos', 'prestamo* inmediato*', 'prestamo* al_instante', 'prestamo* en_minutos', 'le_doy el_prestamo', 'le_damos el_prestamo', 'aprobaron un_prestamo', 'aprobado un_prestamo', 'loan_approved', 'approved_for_a_loan'],
  sure_gain: ['duplic*', 'triplic*', 'multiplic* tu', 'multiplic* su', 'ganancia* garantizad*', 'ganancias_seguras', 'ganancia_segura', 'sin_riesgo', 'cien_por_ciento_seguro', '100_seguro', 'double_your', 'guaranteed_profit*', 'risk_free'],
  unseen: ['estoy_fuera_del_pais', 'fuera_del_pais', 'no_estoy_en_el_pais', 'vivo_en_el_extranjero', 'mi_primo se_la', 'mi_primo se_lo', 'se_la_mando por', 'se_lo_mando por', 'no_se_puede_ver antes', 'i_am_abroad', 'out_of_the_country'],
  invest: ['invierte*', 'invertir', 'inversion*', 'cripto', 'criptomoneda*', 'bitcoin*', 'usdt', 'trading', 'dolares_baratos', 'dolares_a_buen', 'vendo_dolares', 'vende_dolares', 'vendiendo_dolares', 'invest', 'crypto'],
  no_return: ['tarjeta_de_regalo', 'tarjetas_de_regalo', 'gift_card*', 'western_union', 'moneygram', 'money_gram', 'codigo_de_recarga', 'manda* una_recarga', 'mand* recargas', 'hace* una_recarga', 'recargas de', 'recargas a_este', 'pago en_cripto*', 'pagar con_cripto*', 'cryptocurrency'],
  secrecy: ['no_le_digas', 'no_le_diga', 'no_le_cuentes', 'no_le_cuente', 'no_se_lo_digas', 'no_digas_nada', 'no_diga_nada', 'es_un_secreto', 'entre_nosotros', 'que_no_le_diga', 'que_no_le_cuente', 'que_no_diga', 'que_nadie_sepa', 'no_cuelgue*', 'no_cuelgues', 'do_not_tell', 'don_t_tell', 'keep_this_secret', 'do_not_hang_up'],
  threat: ['orden_de_captura', 'orden_de_arresto', 'sera_demandad*', 'seras_demandad*', 'sera_arrestad*', 'sera_denunciad*', 'tenemos_a_tu', 'tenemos_a_su', 'tenemos secuestrad*', 'secuestrad*', 'sabemos_donde vive*', 'te_vamos_a', 'lo_vamos_a matar', 'publicar tus_fotos', 'publicar mis_fotos', 'tus_fotos intimas', 'mis_fotos intimas', 'fotos_intimas', 'videos_intimos', 'video_intimo', 'sera_deportad*', 'embargar*', 'lo_deportan', 'arrest_warrant', 'warrant_for_your', 'you_will_be_deported', 'you_will_be_sued', 'legal_action_against_you', 'will_be_arrested', 'be_deported', 'legal_action'],
  short_link: [],
};
/** The code, when it is far from who asks for it: "te mandé un código de 6 dígitos por SMS, ¿me lo podés reenviar?" */
const [A_CODE, HAND_IT_OVER] = [['codigo de', 'codigo por', 'codigo que', 'un_codigo', 'numeros que', 'a_code', 'the_code'], ['me_lo pod*', 'me_lo pued*', 'me_lo reenvi*', 'me_lo mand*', 'me_lo dict*', 'me_lo pas*', 'me_lo dig*', 'me_lo di', 'me_diga', 'me_digas', 'que_me_de', 'me_los dict*', 'me_los pas*', 'reenvia*', 'reenvie*', 'dictame*', 'dicteme*', 'decime*', 'digame*', 'dime_el', 'send_it', 'forward_it']].map((lines) => lines.map(exact));
/** Money that has to go from them to somebody. It is every day's business by itself; next to one of the others, it is a second sign. */
const HAND_OVER_MONEY = ['deposit*', 'transfer*', 'transfi*', 'pagar*', 'pague*', 'paga', 'pagas', 'mand* dinero', 'envi* dinero', 'mand* dolares', 'envi* dolares', 'send_me money', 'send me_money', 'pay'].map(exact);
/** With these it says nothing new: a bill that is due today is a bill. */
const ALREADY: readonly Sign[] = ['hurry', 'pay_first', 'asks_money'];
const LINES = Object.entries(SAID).map(([sign, lines]) => [sign as Sign, lines.map(exact)] as const);
export const SIGNS = Object.keys(SAID) as Sign[];
/** One of these alone is enough. */
const ENOUGH: readonly Sign[] = ['code', 'secret', 'no_return'];
/** They look like a sign, and say the opposite: "nunca compartas tu clave", "tu código es 4821, no lo compartas". */
const WARNED = ['nunca compart*', 'nunca te_pedi*', 'nunca le_pedi*', 'nunca pedimos', 'nunca solicit*', 'no_lo_compart*', 'no_compart*', 'no_la_compart*', 'do_not_share', 'never_share', 'never_ask'].map(exact);
const OWN = ['tu_codigo', 'su_codigo', 'codigo_de_verificacion', 'codigo_de_whatsapp', 'codigo_es', 'your_code', 'verification_code', 'whatsapp_code', 'es_tu_codigo', 'es_su_codigo'].map(exact);
/** Four to eight digits together. Matches "482-193" and "4821"; rejects "50588887777". Tester: https://regex101.com/?flavor=javascript&regex=%28%3F%3C%21%5Cd%29%28%3F%3A%5Cd%7B4%2C8%7D%7C%5Cd%7B3%7D%5B-+%5D%5Cd%7B3%7D%29%28%3F%21%5Cd%29 */
const DIGITS = /(?<!\d)(?:\d{4,8}|\d{3}[- ]\d{3})(?!\d)/;

/** A link, with its protocol or without. Matches "http://bit.ly/x" and "banco-seguro.xyz/entrar"; rejects "3.50" and "a.m". Tester: https://regex101.com/?flavor=javascript&flags=i&regex=%28%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7C%5Cb%29%28%28%3F%3A%5Ba-z0-9-%5D%2B%5C.%29%2B%5Ba-z%5D%7B2%2C%7D%29%28%3F%3D%5B%5C%2F%3F%23%3A%5Cs%2C%3B%21%29%5D%7C%5C.%3F%24%7C%5C.%5Cs%29 */
const LINK = /(?:https?:\/\/|\b)((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/?#:\s,;!)]|\.?$|\.\s)/i;
/** They hide where a link leads. */
const SHORT = ['bit.ly', 'tinyurl.com', 't.ly', 'cutt.ly', 'is.gd', 'rebrand.ly', 'shorturl.at', 'acortar.link', 'goo.su', 'ow.ly', 'rb.gy', 'n9.cl', 'tiny.cc', 'v.gd', 'surl.li'];
/** What people write between two sentences without a space, and is no address: "hola.como", "gracias.te". */
const REAL_ENDINGS = new Set('com net org info biz xyz top site online shop store club live vip icu win app link click me ly gl gd cc tk ml ga cf gq io co us eu es mx gt hn sv ni cr pa bz ar cl pe ec bo do ve br uk ru cn lat pro page web dev ai tv to su li cl at gob edu gov bank money loan work world today space fun'.split(' '));

export function siteIn(message: string): string | null {
  const host = message.match(LINK)?.[1]?.toLowerCase() ?? null;
  return host && REAL_ENDINGS.has(host.slice(host.lastIndexOf('.') + 1)) ? host : null;
}

export function check(message: string): Checked {
  const said = listen(message);
  const host = siteIn(message);
  const site = host && !SHORT.includes(host) ? { site: host } : {};
  const warned = WARNED.some((line) => says(said, line));
  const signs = LINES.filter(([, lines]) => lines.some((line) => says(said, line))).map(([sign]) => sign).filter((sign) => !(warned && (sign === 'code' || sign === 'secret')));
  if (!warned && !signs.includes('code') && [A_CODE, HAND_IT_OVER].every((lines) => lines!.some((line) => says(said, line)))) signs.push('code');
  if (host && SHORT.includes(host)) signs.push('short_link');
  if (signs.length && !signs.includes('asks_money') && !signs.includes('pay_first') && signs.some((sign) => !ALREADY.includes(sign)) && HAND_OVER_MONEY.some((line) => says(said, line))) signs.push('asks_money');
  // The message of a machine with their own code: nobody has asked for it yet, and that is what comes next.
  if (!signs.includes('code') && DIGITS.test(message) && OWN.some((line) => says(said, line)) && said.length <= 40) return { level: 'yours', signs: [], ...site };
  const level = signs.some((sign) => ENOUGH.includes(sign)) || signs.length >= 2 ? 'stop' : signs.length ? 'careful' : 'none';
  return { level, signs, ...site };
}

/** It says that somebody is in danger. It is nearly always a lie, and the police is who can tell. */
const HARM = ['secuestr*', 'tenemos_a_tu*', 'tenemos_a_su*', 'vamos_a_matar', 'lo_mata*', 'la_mata*', 'sabemos_donde vive*', 'kidnap*', 'we_have_your'].map(exact);
export const speaksOfHarm = (message: string): boolean => { const said = listen(message); return HARM.some((line) => says(said, line)); };

/** How people say that what follows was sent to them. */
const FRAMES = ['me_mandaron este_mensaje', 'me_llego este_mensaje', 'me_escribieron esto', 'me_escribio esto', 'me_mandaron esto', 'me_llego esto', 'recibi este_mensaje', 'recibi esto', 'me_dice esto', 'dice_asi', 'este_mensaje es_verdad', 'este_mensaje es_real', 'este_mensaje es_estafa', 'este_mensaje es_una_estafa', 'es_estafa este_mensaje', 'es_verdad este_mensaje', 'es_real este_mensaje', 'es_una_estafa esto', 'es_estafa esto', 'sera_estafa esto', 'sera_una_estafa esto', 'revisa* este_mensaje', 'revisame este', 'mira este_mensaje', 'este_mensaje dice', 'el_mensaje dice', 'i_was_sent this_message', 'is_this_a_scam', 'got_this_message', 'received_this_message', 'check_this_message'].map(exact);
/** What is inside of these. Matches "«hola»" and "“hola”"; rejects "hola". Tester: https://regex101.com/?flavor=javascript&flags=s&regex=%5B%C2%AB%E2%80%9C%22%5D%28.%2B%29%5B%C2%BB%E2%80%9D%22%5D */
const QUOTED = /[«“"](.+)[»”"]/s;
/** Between what they say and what they were sent. Matches the ":" of "me llegó esto: hola"; rejects "hola". Tester: https://regex101.com/?flavor=javascript&regex=%5B%3A%5Cn%5D */
const APART = /[:\n]/;
const [FEW_WORDS, MANY_WORDS] = [4, 9];

/**
 * The message they were sent, when that is what they wrote; null when they talk of something else. `asked`: she had just
 * asked for it. Without a frame it has to be long and have two signs: whoever tells her something of theirs is not a message.
 */
export function messageIn(text: string, asked: boolean): string | null {
  const said = listen(text);
  if (asked) return said.length >= FEW_WORDS || siteIn(text) ? text : null;
  if (FRAMES.some((line: Exact) => says(said.slice(0, 14), line))) {
    // Said out loud there is no colon, and then it has to be longer than the question itself.
    const at = text.search(APART);
    const inside = text.match(QUOTED)?.[1] ?? text.slice(at + 1);
    return listen(inside).length >= (at < 0 && inside === text ? MANY_WORDS + 3 : FEW_WORDS) ? inside : null;
  }
  if (said.length < MANY_WORDS) return null;
  const { signs, level } = check(text);
  return level === 'stop' && signs.length >= 2 && (siteIn(text) !== null || signs.includes('prize') || signs.includes('problem') || signs.includes('new_number')) ? text : null;
}
