import type { CutsWords } from './index';

export const cutsEn: CutsWords = {
  things: { rod: ['rod', 'rods'], tube: ['pipe', 'pipes'], board: ['board', 'boards'], other: ['long piece', 'long pieces'] },
  units: { m: { name: 'Metres', short: 'm' }, cm: { name: 'Centimetres', short: 'cm' }, in: { name: 'Inches', short: 'in' }, ft: { name: 'Feet', short: 'ft' } },
  blades: { shears: 'Shears (nothing)', hacksaw: 'Hacksaw (1.5 mm)', disc: 'Disc (3 mm)', saw: 'Wood saw (3.5 mm)' },
  page: {
    title: 'How do I cut it? Rods, pipes and wood without waste', description: 'Tell Roxi how long the ones you buy are and which pieces you need: she tells you how many to buy and where to cut, so that as little as possible is left over. Free, no account.',
    h1: 'How do I cut it?', lead: 'Tell me how long the ones you buy are and which pieces you need. I tell you how many to buy and where to cut, so that as little as possible is left over.',
    what: 'What are you cutting?', bar: 'How long is the one you buy?', unit: 'Unit', pieces: 'The pieces you need', count: 'How many', length: 'How long', add: 'Another length', remove: 'Take this length off',
    more: 'What you cut with, and the price', blade: 'What do you cut with?', bladeHint: 'Each cut takes a little. I already count it.', price: 'Price of each one (if you like)', send: 'Send on WhatsApp', print: 'Print', check: 'Measure again before you cut. Here I only count lengths: I do not know how much weight it holds.',
    private: 'This is worked out on your phone. Nothing reaches Yavaya.',
  },
  buy: 'Buy {n} {things} of {bar}', surely: 'Fewer are not enough.', perhaps: 'I did not find a way with fewer.',
  apart: 'If you cut each length by itself, you use {n}.', costs: 'It costs you {total}.', saves: 'This way you save {total}.',
  one: '1 {thing} like this', several: '{n} {things} like this',
  left: '{left} left', nothingLeft: 'nothing left', longest: 'The longest piece you have left is {left}.',
  tooLong: 'A piece of {length} does not come out of one of {bar}.', tooMany: 'Those are too many pieces for one sum: up to {n}.', missing: 'Write how long the one you buy is and at least one piece.',
  chat: { button: 'See it drawn', blade: 'I already counted {mm} mm that the disc takes in each cut.', outOf: 'Out of {bar} come {n} of {length}, and {left} is left.', askPieces: 'Tell me how many pieces you need and how long. For example: “I have 6 metre rods and I need 8 of 1.20 and 5 of 85 cm”.' },
  door: 'Rods, pipes or boards: how many to buy and where to cut',
};
