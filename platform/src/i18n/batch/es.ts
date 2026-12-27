import type { BatchWords } from './index';

export const batchEs: BatchWords = {
  units: { lb: ['libra', 'libras'], oz: ['onza', 'onzas'], kg: ['kilo', 'kilos'], g: ['gramo', 'gramos'], arroba: ['arroba', 'arrobas'], qq: ['quintal', 'quintales'], l: ['litro', 'litros'], ml: ['mililitro', 'mililitros'], cup: ['taza', 'tazas'], tbsp: ['cucharada', 'cucharadas'], tsp: ['cucharadita', 'cucharaditas'], gal: ['galón', 'galones'], one: ['unidad', 'unidades'], dozen: ['docena', 'docenas'] },
  kinds: { weight: 'Peso', liquid: 'Tazas y litros', count: 'Contado' },
  page: {
    title: '¿Para cuántos me alcanza? Cuántos salen y qué comprar', description: 'Dile a Roxi qué lleva lo que haces y qué tienes: te dice cuántos te salen, qué se acaba primero y qué comprar para hacer más. Gratis y sin cuenta.',
    h1: '¿Para cuántos me alcanza?', lead: 'Di qué lleva lo que haces y cuánto tienes. Te digo cuántos te salen, qué se acaba primero y qué comprar para hacer más.', example: 'Esto es un ejemplo: cámbialo por lo tuyo.',
    what: '¿Qué haces?', makes: '¿Cuántos salen de una vez?', parts: 'Lo que lleva', name: 'Qué es', use: 'Lleva', have: 'Tienes', unit: 'Medida', add: 'Otra cosa que lleva', remove: 'Quitar', want: '¿Cuántos quieres hacer?',
    each: 'da para {n}', left: 'sobra {left}', lefts: 'sobran {left}', send: 'Mandar por WhatsApp', list: 'Ponerlo en mi lista', listAsk: 'Apunta {things} en mi lista', missing: 'Escribe cuántos salen de una vez y cuánto lleva de una cosa, por lo menos.',
    private: 'Esto se calcula en tu teléfono. A Yavaya no llega nada.',
  },
  reach: 'Te alcanza para {n}{what}', reachOne: 'Te alcanza para uno solo', none: 'No te alcanza ni para uno',
  first: 'Lo primero que se acaba: {names}.', firsts: 'Se acaban a la vez: {names}.', unknown: 'No conté {names}, porque no sé cuánto tienes.',
  want: 'Para {n}{what} te falta:', needs: 'Para {n}{what} necesitas:', enough: 'Para {n}{what} ya tienes todo.',
  of: '{n} {unit} de {name}', pieces: 'unidades',
  chat: { button: 'Ver la cuenta', ask: 'Dime cuántos salen, qué llevan y cuánto tienes. Por ejemplo: «para 20 nacatamales uso 10 libras de masa y 5 de cerdo; tengo 25 de masa y 8 de cerdo».' },
  door: 'Con lo que tienes: cuántos te salen y qué comprar para hacer más',
  first_batch: { what: 'nacatamales', parts: ['masa', 'cerdo', 'hojas'] },
};
