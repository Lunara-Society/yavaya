import type { CutsWords } from './index';

export const cutsEs: CutsWords = {
  things: { rod: ['varilla', 'varillas'], tube: ['tubo', 'tubos'], board: ['tabla', 'tablas'], other: ['pieza larga', 'piezas largas'] },
  units: { m: { name: 'Metros', short: 'm' }, cm: { name: 'Centímetros', short: 'cm' }, in: { name: 'Pulgadas', short: 'pulg' }, ft: { name: 'Pies', short: 'pies' } },
  blades: { shears: 'Cizalla (nada)', hacksaw: 'Segueta (1.5 mm)', disc: 'Disco (3 mm)', saw: 'Sierra de madera (3.5 mm)' },
  page: {
    title: '¿Cómo lo corto? Varillas, tubos y madera sin desperdiciar', description: 'Dile a Roxi cuánto mide lo que compras y qué piezas necesitas: te dice cuántas comprar y dónde cortar para que sobre lo menos posible. Gratis y sin cuenta.',
    h1: '¿Cómo lo corto?', lead: 'Dime cuánto mide lo que compras y qué piezas necesitas. Te digo cuántas comprar y dónde cortar, para que sobre lo menos posible.',
    what: '¿Qué vas a cortar?', bar: '¿Cuánto mide la que compras?', unit: 'Medida', pieces: 'Las piezas que necesitas', count: 'Cuántas', length: 'De cuánto', add: 'Otra medida', remove: 'Quitar esta medida',
    more: 'Con qué cortas, y el precio', blade: '¿Con qué cortas?', bladeHint: 'Cada corte se come un poco. Ya lo cuento.', price: 'Precio de cada una (si quieres)', send: 'Mandar por WhatsApp', print: 'Imprimir', check: 'Mide otra vez antes de cortar. Aquí solo cuento medidas: no sé cuánto peso aguanta.',
    private: 'Esto se calcula en tu teléfono. A Yavaya no llega nada.',
  },
  buy: 'Compra {n} {things} de {bar}', surely: 'Con menos no alcanza.', perhaps: 'No encontré cómo hacerlo con menos.',
  apart: 'Si cortas cada medida por separado, gastas {n}.', costs: 'Te cuesta {total}.', saves: 'Así te ahorras {total}.',
  one: '1 {thing} así', several: '{n} {things} así',
  left: 'sobra {left}', nothingLeft: 'no sobra nada', longest: 'El pedazo más largo que te queda mide {left}.',
  tooLong: 'Una pieza de {length} no sale de una de {bar}.', tooMany: 'Son demasiadas piezas para una sola cuenta: hasta {n}.', missing: 'Escribe cuánto mide la que compras y al menos una pieza.',
  chat: { button: 'Verlo dibujado', blade: 'Ya conté {mm} mm que se come el disco en cada corte.', outOf: 'De {bar} salen {n} de {length}, y sobra {left}.', askPieces: 'Dime cuántas piezas necesitas y de cuánto. Por ejemplo: «tengo varillas de 6 metros y necesito 8 de 1.20 y 5 de 85 cm».' },
  door: 'Varillas, tubos o tablas: cuántas comprar y dónde cortar',
};
