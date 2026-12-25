import type { PriceWords } from './index';

export const pricesEn: PriceWords = {
  food: {
    rice: ['rice'], rice_second: ['regular rice'], rice_first: ['top quality rice'], beans_red: ['red beans', true], beans_black: ['black beans', true], beans_silk: ['silk red beans', true], beans_poroto: ['poroto beans', true], lentils: ['lentils', true],
    maize: ['white corn'], maize_yellow: ['yellow corn'], sorghum: ['sorghum'], sugar: ['sugar'], oil: ['cooking oil'], beef: ['beef'], pork: ['pork'], chicken: ['chicken'], fish: ['fish'],
    milk: ['milk'], eggs: ['eggs', true], cheese: ['dry cheese'], tortillas: ['tortillas', true], pinolillo: ['pinolillo'], pasta: ['pasta'], bread: ['bread'], tomato: ['tomatoes', true], onion: ['onions', true], potato: ['potatoes', true], squash: ['squash'],
    pepper: ['sweet peppers', true], plantain: ['green plantains', true], orange: ['oranges', true], cabbage: ['cabbage'], laundry_soap: ['laundry soap'], detergent: ['detergent'], bath_soap: ['bath soap'], toothpaste: ['toothpaste'], toothbrush: ['a toothbrush'],
    toilet_paper: ['toilet paper'], pads: ['sanitary pads', true], deodorant: ['deodorant'], matches: ['matches', true], broom: ['a broom'], gas: ['cooking gas'],
  },
  unit: { lb: 'a pound', kg: 'a kilo', g900: 'for 900 grams', g500: 'for 500 grams', l: 'a litre', dozen: 'a dozen', each: 'each', roll: 'a roll', sachet: 'for a 40 gram bag', tube: 'for a 115 gram tube', matchbox: 'a box', pads: 'for a bag of 10', cylinder: 'for the 25 pound tank', quintal: 'a quintal (46 kilos)' },
  place: {},
  is: (the, many, amount, unit) => `${the} ${many ? 'are' : 'is'} ${amount} ${unit}`,
  row: (name, amount, unit) => `${name}: ${amount} ${unit}`,
  basket: (amount, of) => `The basic basket costs ${amount} a month${of}.`,
  basketWhat: 'It is 53 things for a family: food, things for the home and clothes. The country uses it to measure what it costs to live.',
  from: (month, origin, fao) => `It is the price of ${month}, according to ${origin}${fao ? ', gathered by FAO' : ''}`,
  where: { country: 'the average of the whole country', cities: 'the average of each city', shop: (city) => `in the shops of ${city}`, wholesale: (city) => `wholesale in ${city}: it costs more in a shop` },
  varies: 'In your market it may be a little more or a little less.',
  up: (month, amount) => `Up. In ${month}: ${amount}.`, down: (month, amount) => `Down. In ${month}: ${amount}.`, same: (month) => `About the same as in ${month}.`, year: (amount) => `A year ago: ${amount}.`,
  which: 'Which country do you want the price for?', ask: (the, many, country) => `How much ${many ? 'are' : 'is'} ${the} in ${country}?`, askBasket: (country) => `How much is the canasta básica in ${country}?`,
  none: (the, country) => `I have no recent official price for ${the} in ${country}, and I will not make one up.`, noBasket: (country) => `I do not have the official price of the basic basket of ${country}, and I will not make one up.`,
  all: 'See all the prices', put: (name) => `Add ${name} to my list`,
  list: {
    about: (amount, month) => `With the official prices of ${month}, what you still need costs about ${amount}.`, some: (counted, all) => `That counts ${counted} of ${all} things: I have no price for the others.`, one: 'Where you did not say how much, I counted a pound or one.',
    page: 'Still to spend, about', of: 'It counts {counted} of {all} things.', official: 'With the official prices of {month}. Write yours and I use that one.', near: 'about', country: 'Prices of',
  },
  page: {
    title: 'How much is it?', lead: 'What food and things for the home cost, with the official price of each country. It reads itself every day.', description: 'Official price of rice, beans, cheese, eggs and more in Nicaragua, Guatemala, El Salvador, Costa Rica, Panama and Mexico, and how much it went up or down.',
    country: 'Country', basket: 'Basic basket', month: 'a month', highest: (months) => `The highest in ${months} months.`, lowest: (months) => `The lowest in ${months} months.`, yearLine: 'The last months', most: 'What went up most', least: 'What went down most', shop: 'In shops and markets', wholesale: 'Wholesale, by the quintal', wholesaleLead: 'What small shops and stalls pay. Good to know if you are being sold at a fair price.',
    sources: 'Where it comes from', inide: 'Nicaragua: INIDE, monthly basic basket.', fao: 'The others: the institute or ministry of each country, gathered by FAO (GIEWS FPMA), under CC BY 4.0.', care: 'They are averages of the month, not the price of one shop. In your market it may be a little more or a little less.', empty: 'This country has no recent official prices that we can read now. We would rather leave it empty than make it up.',
    list: 'Make my list with these prices', ask: 'Ask Roxi', then: (amount) => `was ${amount}`,
  },
};
