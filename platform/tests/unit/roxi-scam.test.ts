import { describe, expect, it } from 'vitest';
import { writingWords } from '@/i18n/writing';
import { HONEST, KEPT, LAST, SCAMS } from '../fixtures/scam-messages';
import { PHRASES } from '@/server/domains/roxi/writing/intents';
import { check, messageIn, SIGNS, siteIn } from '@/server/domains/roxi/writing/scam';
import { answerScam } from '@/server/domains/roxi/writing/reply-scam';
import { asText, type Who } from '@/server/domains/roxi/writing/reply';
import { talk, type Say } from '@/server/domains/roxi/writing/talk';
import { toSay } from '@/ui/roxi/aloud';

const today = new Date('2026-12-28T00:00:00Z');
const says = (messages: string[], more: Partial<Parameters<typeof talk>[1]> = {}) => talk(messages, { locale: 'es', today, place: 'web', country: 'ni', ...more });
const who: Who = { locale: 'es', place: 'web', now: today, timeZone: 'America/Managua' };
const answer = (messages: string[], more: Partial<Who> = {}) => answerScam(says(messages) as Extract<Say, { do: 'scam' }>, { ...who, ...more });

describe('the signs of a scam', () => {
  it('sees them in the messages that go around', () => {
    for (const message of SCAMS) expect(check(message).level, message).toBe('stop');
    for (const message of KEPT.scams) expect(['stop', 'careful'], message).toContain(check(message).level);
  });
  it('leaves in peace what a neighbour, a school or a shop writes', () => {
    for (const message of [...HONEST, ...KEPT.honest]) expect(['none', 'yours'], message).toContain(check(message).level);
  });
  it('with what it had never seen: warns of more than half, and is wrong about one honest message at most', () => {
    expect(LAST.scams.filter((message) => check(message).level !== 'none').length).toBeGreaterThanOrEqual(5);
    expect(LAST.honest.filter((message) => check(message).level === 'stop')).toEqual([]);
    expect(LAST.honest.filter((message) => check(message).level === 'careful').length).toBeLessThanOrEqual(1);
  });
  it('knows a code that is theirs from somebody who asks for it', () => {
    expect(check('Tu código de WhatsApp es 482-193. No lo compartas').level).toBe('yours');
    expect(check('Te mandé un código por error, ¿me lo pasás?')).toMatchObject({ level: 'stop', signs: ['code'] });
    expect(check('Tu banco nunca te pedirá tu clave ni tu PIN. No los compartas con nadie').level).toBe('none');
  });
  it('says where a link leads, and does not take every full stop for one', () => {
    expect(siteIn('entra a https://www.mi-banco.seguro-ya.xyz/login?x=1 ya')).toBe('www.mi-banco.seguro-ya.xyz');
    expect(siteIn('mirá bit.ly/abc')).toBe('bit.ly');
    expect(check('mirá bit.ly/abc').signs).toEqual(['short_link']);
    for (const none of ['cuesta 3.50 y ya', 'a las 5 p.m. te veo', 'hola.como estas', 'gracias.te veo']) expect(siteIn(none), none).toBeNull();
  });
});

describe('a message that they were sent, in the conversation', () => {
  it('asks to see it, and reads it', () => {
    expect(says(['creo que me quieren estafar'])).toMatchObject({ do: 'ask_scam' });
    expect(says(['¿Será una estafa?', SCAMS[1]])).toMatchObject({ do: 'scam', checked: { level: 'stop' } });
    expect(says(['me llegó este mensaje: «hola, vi tu anuncio, ¿todavía la tenés?»'])).toMatchObject({ do: 'scam', checked: { level: 'none' } });
    expect(says([`¿es estafa este mensaje? ${SCAMS[3]}`])).toMatchObject({ do: 'scam' });
    expect(says(['es verdad este mensaje'])).toMatchObject({ do: 'ask_scam' });
    // Pasted without a word.
    expect(says([SCAMS[2]])).toMatchObject({ do: 'scam' });
    // Told, and not pasted.
    expect(says(['me escribió mi primo de otro número pidiendo dinero'])).toMatchObject({ do: 'scam', checked: { level: 'stop' } });
  });
  it('what the message says is not what happens to them, and still gives the number', () => {
    const said = says(['me mandaron este mensaje: tenemos secuestrado a tu hijo, deposita 5000 ahora mismo']);
    expect(said).toMatchObject({ do: 'scam', alarm: true });
    expect(answer(['me mandaron este mensaje: tenemos secuestrado a tu hijo, deposita 5000 ahora mismo']).phones).toEqual([{ label: 'Policía', number: '118' }]);
    // The same as theirs is an alarm.
    expect(says(['secuestraron a mi hijo'])).toMatchObject({ do: 'danger' });
  });
  it('when she is not sure she asks what they want, and that decides', () => {
    const doubtful = 'me mandaron este mensaje: Señora, encontramos a su perrito, escríbame para mandarle las fotos';
    const { scam } = writingWords('es');
    expect(answer([doubtful])).toMatchObject({ asks: scam.question, chips: [scam.told.money, scam.told.code, scam.told.nothing] });
    expect(says([doubtful, scam.told.money])).toMatchObject({ do: 'scam', told: 'money' });
    expect(says([doubtful, 'me piden una recarga'])).toMatchObject({ told: 'money' });
    expect(says([doubtful, 'no'])).toMatchObject({ told: 'nothing' });
    expect(answer([doubtful, scam.told.code]).lines[0]).toMatch(/casi seguro/);
    expect(says([SCAMS[1], scam.paid])).toMatchObject({ do: 'guide', id: 'scam_check' });
    // And afterwards they go on to something else.
    expect(says([doubtful, 'cuánto es el 15% de 800'])).toMatchObject({ do: 'math' });
    expect(says([doubtful, 'quiero vender mi moto'])).toMatchObject({ do: 'ask_ad' });
  });
  it('takes nothing that she was taught for a message', () => {
    const taken = Object.entries(PHRASES).filter(([what]) => !['scam_check', 'job_scam'].includes(what)).flatMap(([, lines]) => lines.split('|')).filter((line) => messageIn(line, false) !== null);
    expect(taken).toEqual([]);
  });
  it('never says that something is safe, in either language, and gives a reason for each sign', () => {
    for (const locale of ['es', 'en'] as const) {
      const { scam } = writingWords(locale);
      for (const sign of SIGNS) expect(scam.sign[sign].length, sign).toBeGreaterThan(5);
      const all = JSON.stringify([scam.says, scam.then]).toLowerCase();
      for (const word of ['es seguro que es verdad', 'es confiable', 'puedes confiar', 'is safe', 'you can trust']) expect(all).not.toContain(word);
    }
  });
  it('says it on WhatsApp and out loud, question last', () => {
    const doubtful = answer(['me mandaron este mensaje: Señora, encontramos a su perrito, escríbame'], { place: 'whatsapp' });
    expect(asText(doubtful, 'https://yavaya.lat')).toMatch(/¿te piden dinero[^]*Sí, dinero/);
    expect(toSay(doubtful, { locale: 'es' }).slice(-2)[0]).toMatch(/te piden dinero/);
    expect(asText(answer([SCAMS[3]], { place: 'whatsapp' }), 'https://yavaya.lat')).not.toContain('wa.me');
  });
});
