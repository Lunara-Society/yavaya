import type { BatchWords } from './index';

export const batchEn: BatchWords = {
  units: { lb: ['pound', 'pounds'], oz: ['ounce', 'ounces'], kg: ['kilo', 'kilos'], g: ['gram', 'grams'], arroba: ['arroba', 'arrobas'], qq: ['quintal', 'quintales'], l: ['litre', 'litres'], ml: ['millilitre', 'millilitres'], cup: ['cup', 'cups'], tbsp: ['tablespoon', 'tablespoons'], tsp: ['teaspoon', 'teaspoons'], gal: ['gallon', 'gallons'], one: ['unit', 'units'], dozen: ['dozen', 'dozen'] },
  kinds: { weight: 'Weight', liquid: 'Cups and litres', count: 'Counted' },
  page: {
    title: 'How many can I make? What comes out and what to buy', description: 'Tell Roxi what goes into what you make and what you have: she says how many come out, what runs out first and what to buy to make more. Free, no account.',
    h1: 'How many can I make?', lead: 'Say what goes into what you make and how much you have. I tell you how many come out, what runs out first and what to buy to make more.', example: 'This is an example: change it for yours.',
    what: 'What do you make?', makes: 'How many come out at a time?', parts: 'What goes into it', name: 'What it is', use: 'It takes', have: 'You have', unit: 'Measure', add: 'Something else', remove: 'Remove', want: 'How many do you want to make?',
    each: 'enough for {n}', left: '{left} left over', lefts: '{left} left over', send: 'Send on WhatsApp', list: 'Put it on my list', listAsk: 'Add {things} to my list', missing: 'Write how many come out at a time and how much it takes of one thing at least.',
    private: 'This is worked out on your phone. Nothing reaches Yavaya.',
  },
  reach: 'You have enough for {n}{what}', reachOne: 'You have enough for just one', none: 'There is not enough even for one',
  first: 'What runs out first: {names}.', firsts: 'These run out together: {names}.', unknown: 'I did not count {names}, because I do not know how much you have.',
  want: 'For {n}{what} you still need:', needs: 'For {n}{what} you need:', enough: 'For {n}{what} you already have everything.',
  of: '{n} {unit} of {name}', pieces: 'units',
  chat: { button: 'See the sum', ask: 'Tell me how many come out, what goes into them and how much you have. For example: “for 20 tamales I use 10 pounds of dough and 5 of pork; I have 25 of dough and 8 of pork”.' },
  door: 'With what you have: how many come out and what to buy to make more',
  first_batch: { what: 'tamales', parts: ['dough', 'pork', 'leaves'] },
};
