import type { PriceWords } from './index';

export const pricesEs: PriceWords = {
  food: {
    rice: ['el arroz'], rice_second: ['el arroz corriente'], rice_first: ['el arroz de primera'], beans_red: ['el frijol rojo'], beans_black: ['el frijol negro'], beans_silk: ['el frijol rojo de seda'], beans_poroto: ['los porotos', true], lentils: ['las lentejas', true],
    maize: ['el maíz blanco'], maize_yellow: ['el maíz amarillo'], sorghum: ['el maicillo'], sugar: ['el azúcar'], oil: ['el aceite'], beef: ['la posta de res'], pork: ['la posta de cerdo'], chicken: ['el pollo'], fish: ['la chuleta de pescado'],
    milk: ['la leche'], eggs: ['los huevos', true], cheese: ['el queso seco'], tortillas: ['las tortillas', true], pinolillo: ['el pinolillo'], pasta: ['la pasta'], bread: ['el pan'], tomato: ['el tomate'], onion: ['la cebolla'], potato: ['las papas', true], squash: ['el ayote'],
    pepper: ['la chiltoma'], plantain: ['el plátano verde'], orange: ['la naranja'], cabbage: ['el repollo'], laundry_soap: ['el jabón de lavar'], detergent: ['el detergente'], bath_soap: ['el jabón de baño'], toothpaste: ['la pasta dental'], toothbrush: ['el cepillo de dientes'],
    toilet_paper: ['el papel higiénico'], pads: ['las toallas sanitarias', true], deodorant: ['el desodorante'], matches: ['los fósforos', true], broom: ['la escoba'], gas: ['el gas de cocina'],
  },
  unit: { lb: 'la libra', kg: 'el kilo', g900: 'la bolsa de 900 gramos', g500: 'los 500 gramos', l: 'el litro', dozen: 'la docena', each: 'la unidad', roll: 'el rollo', sachet: 'la bolsita de 40 gramos', tube: 'el tubo de 115 gramos', matchbox: 'la cajita', pads: 'la bolsa de 10', cylinder: 'el tanque de 25 libras', quintal: 'el quintal' },
  place: { 'Guatemala City': 'Ciudad de Guatemala', 'Mexico City': 'Ciudad de México', 'Panama City': 'Ciudad de Panamá' },
  is: (the, many, amount, unit) => `${the} ${many ? 'están' : 'está'} a ${amount} ${unit}`,
  row: (name, amount, unit) => `${name}: ${amount} ${unit}`,
  basket: (amount, of) => `La canasta básica cuesta ${amount} al mes${of}.`,
  basketWhat: 'Son 53 cosas para una familia: comida, lo de la casa y ropa. Es la que usa el país para medir lo que cuesta vivir.',
  from: (month, origin, fao) => `Es el precio de ${month}, según ${origin}${fao ? ', reunido por la FAO' : ''}`,
  where: { country: 'el promedio de todo el país', cities: 'el promedio de cada ciudad', shop: (city) => `en las ventas de ${city}`, wholesale: (city) => `al por mayor en ${city}: en la pulpería cuesta más` },
  varies: 'En tu mercado puede ser un poco más o un poco menos.',
  up: (month, amount) => `Subió. En ${month}: ${amount}.`, down: (month, amount) => `Bajó. En ${month}: ${amount}.`, same: (month) => `Casi igual que en ${month}.`, year: (amount) => `Hace un año: ${amount}.`,
  which: '¿De qué país quieres el precio?', ask: (the, many, country) => `¿A cuánto ${many ? 'están' : 'está'} ${the} en ${country}?`, askBasket: (country) => `¿Cuánto cuesta la canasta básica en ${country}?`,
  none: (the, country) => `No tengo un precio oficial y reciente para ${the} en ${country}, y no te lo voy a inventar.`, noBasket: (country) => `No tengo el precio oficial de la canasta básica de ${country}, y no te lo voy a inventar.`,
  all: 'Ver todos los precios', put: (name) => `Apunta ${name}`,
  list: {
    about: (amount, month) => `Con los precios oficiales de ${month}, lo que te falta cuesta unos ${amount}.`, some: (counted, all) => `Es la cuenta de ${counted} de ${all} cosas: de las otras no tengo precio.`, one: 'Donde no dijiste cuánto, conté una libra o una unidad.',
    page: 'Te falta gastar unos', of: 'Es la cuenta de {counted} de {all} cosas.', official: 'Con los precios oficiales de {month}. Escribe el tuyo y uso ese.', near: 'más o menos', country: 'Precios de',
  },
  page: {
    title: '¿A cuánto está?', lead: 'Lo que cuesta la comida y lo de la casa, con el precio oficial de cada país. Se lee solo todos los días.', description: 'Precio oficial del arroz, los frijoles, el queso, los huevos y más en Nicaragua, Guatemala, El Salvador, Costa Rica, Panamá y México, y cuánto subió o bajó.',
    country: 'País', basket: 'Canasta básica', month: 'al mes', highest: (months) => `Es lo más cara que ha estado en ${months} meses.`, lowest: (months) => `Es lo más barata que ha estado en ${months} meses.`, yearLine: 'Los últimos meses', most: 'Lo que más subió', least: 'Lo que más bajó', shop: 'En las ventas y mercados', wholesale: 'Al por mayor, por quintal', wholesaleLead: 'Lo que pagan las pulperías y los puestos. Sirve para saber si te están vendiendo bien.',
    sources: 'De dónde sale', inide: 'Nicaragua: INIDE, canasta básica mensual.', fao: 'Los demás: el instituto o ministerio de cada país, reunido por la FAO (GIEWS FPMA), con licencia CC BY 4.0.', care: 'Son promedios del mes, no el precio de una venta. En tu mercado puede ser un poco más o un poco menos.', empty: 'Este país no tiene ahora precios oficiales recientes que podamos leer. Preferimos dejarlo vacío antes que inventarlo.',
    list: 'Hacer mi lista con estos precios', ask: 'Preguntarle a Roxi', then: (amount) => `antes ${amount}`,
  },
};
