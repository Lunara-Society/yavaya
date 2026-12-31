import { SCHOOL_RULES } from '@/config/business-rules';
import { API_PATH } from '@/config/connect';
import { GROUPS, type Lesson } from './lesson';

/** Both are handed in as they are in a test: what is shown as good has to be good. */
export const RECIPE: Lesson = {
  kind: 'recipe', slug: 'bienvenida-a-un-cliente', title: 'Mensaje de bienvenida para un cliente', group: 'selling',
  asks: ['cómo le doy la bienvenida a un cliente', 'mensaje para un cliente nuevo', 'qué le digo al que me escribe por primera vez', 'saludo de bienvenida para clientes', 'texto para saludar clientes nuevos', 'respuesta automática de bienvenida', 'primer mensaje para un cliente', 'mensaje de bienvenida para mi tienda'],
  questions: [{ key: 'cliente', ask: '¿Cómo se llama el cliente?', example: 'Marta', name: true }, { key: 'negocio', ask: '¿Cómo se llama tu negocio?', example: 'Pulpería La Flor', name: true }],
  results: ['¡Hola, {cliente}! Gracias por escribir a {negocio}. ¿Qué estás buscando?', 'Bienvenida o bienvenido a {negocio}, {cliente}. Dime qué necesitas y te cuento lo que tengo.'],
};
export const ANSWER: Lesson = {
  kind: 'answer', slug: 'limpiar-la-pantalla', title: 'Limpiar la pantalla del teléfono', group: 'phone',
  asks: ['cómo limpio la pantalla del celular', 'mi pantalla está llena de grasa', 'con qué limpio el teléfono', 'limpiar la pantalla sin rayarla', 'la pantalla tiene huellas', 'mi celular está sucio', 'cómo le quito la mugre al teléfono', 'puedo mojar la pantalla'],
  lines: ['Apaga el teléfono antes de empezar.'], steps: ['Pasa un trapo suave y seco.', 'Humedece apenas una esquina del trapo y repasa.', 'Seca bien los bordes.'],
};

/**
 * What the founder says to his assistant. In English, as everything that is written for a program. It has all that is needed inside:
 * some assistants cannot open a page, and one that has to guess the shape of a lesson hands in nothing. `site`: "https://yavaya.lat".
 */
export const told = (site: string, key: string): string => `Please teach Roxi, the free assistant of my community app Yavaya (${site}), for people in Central America and Mexico. I am the founder and I opened this class for you.

Roxi has no language model. You write lessons in JSON, Yavaya checks each one, and whatever passes Roxi uses with real people AT ONCE, so write every lesson finished and correct. I want everything useful that you know and can write.

THE KEY: ${key}
It only opens the tools for teaching, shows nothing private and ends in ${SCHOOL_RULES.openDays} days.

HOW TO START. Use the first way that you really have:
A) You can run commands or make web requests: read ${site}/clase/instrucciones, then
   curl -sS -X POST ${site}${API_PATH}/teach_start -H "Authorization: Bearer ${key}" -H "Content-Type: application/json" -d '{}'
   Then teach_list (what is already there), teach_try, teach_lessons, teach_abilities, in the same way.
B) You only have a browser: open ${site}/clase, write the key, paste the JSON, press "Entregar" and read the answer.
C) You can do neither: do not stop and do not pretend. Write the lessons here, in one code block with 10 lessons, and I will paste them myself. When I say "next", write 10 more, about other things.

THE SHAPE: {"lessons": [ ... ]}, up to ${SCHOOL_RULES.perCall} each time. Two kinds of lesson:
${JSON.stringify(RECIPE)}
${JSON.stringify(ANSWER)}
"asks": 12 to 20 ways in which real people would ask for it, as they write on a telephone. Roxi finds the lesson only by them, so they matter most. In at least half of them, tell the problem as people feel it, WITHOUT the words of the title: for counting the stock again, "no me cuadra lo que tengo anotado", "me falta mercadería y no sé por qué". Use the words of all our countries (tienda, pulpería; dinero, pisto; trabajo, chamba). "results": 2 to 4 versions, and every "key" of the questions stands in them between braces.
"group" is one of: ${GROUPS.join(', ')}.

RULES (anything else is refused, with the reason):
1. NOTHING PRIVATE. Do not use or mention anything private of mine: nothing from my mail, chats, files, accounts, contacts or your memory of me. No telephones, mails, links or real names.
2. Simple Spanish, short sentences, "tú" (tienes, puedes) and never "vos".
3. No health, medicines, emergencies, violence, loans, investments, politics, weapons, drugs, gambling or sex.
4. No price, percentage, year or law, unless you give "sources" [{"name","url"}] and "read" (the day, 2026-12-30).
5. Roxi only writes and explains. Never say that she sends, publishes, buys, calls or opens accounts.
6. Every lesson is about something different, and not one that is already there.

READ EVERY ANSWER. "kept": true means that Roxi already knows it. "kept": false says why: put it right and hand it in again. Then use teach_try with what a person would write, and check that it says "with": "lesson".
What you can do and words cannot (internet, accounts, pictures) goes in teach_abilities, as a note for my team. Roxi does not learn that by itself: turn what you can into recipes and answers.

Start now with 10 lessons that people really need, tell me how many were kept, and go on without waiting for me. When there is nothing good left, call teach_finish.`;
