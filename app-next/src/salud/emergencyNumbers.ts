/**
 * Emergency and support numbers, by country. Every one comes from a source read on 21 December 2026:
 * docs/salud/EMERGENCY-NUMBERS.md says which, and what to do before changing one. They live in the
 * app so they are there without signal.
 */
export type Line = { number: string; who: string; hint?: string };
export type Country = {
  /** As Yavaya's towns write it: "ni" in "ca.ni.mn.managua". */
  code: string;
  name: string;
  urgent: readonly Line[];
  /** Somebody to talk to, and help against violence. Empty when no line could be confirmed. */
  support: readonly Line[];
  /** Where threats and extortion are reported, when the country has a line of its own. */
  extortion?: Line;
  /** Who tells what to do when somebody took poison. Without one, the ambulance. */
  poison?: Line;
};

const poison = (number: string, hint = 'Las 24 horas'): Line => ({ number, who: 'Centro de intoxicaciones', hint });
const women = (number: string, hint = 'Las 24 horas'): Line => ({ number, who: 'Violencia contra la mujer', hint });

export const COUNTRIES: readonly Country[] = [
  {
    code: 'ni', name: 'Nicaragua',
    urgent: [
      { number: '102', who: 'Ambulancia', hint: 'Ministerio de Salud, gratis' },
      { number: '128', who: 'Ambulancia', hint: 'Si el 102 no contesta' },
      { number: '118', who: 'Policía' },
      { number: '115', who: 'Bomberos' },
    ],
    poison: poison('8755-0983'),
    support: [],
  },
  {
    code: 'gt', name: 'Guatemala',
    urgent: [
      { number: '122', who: 'Bomberos Voluntarios', hint: 'También es la ambulancia' },
      { number: '123', who: 'Bomberos Municipales', hint: 'También es la ambulancia' },
      { number: '110', who: 'Policía' },
    ],
    extortion: { number: '1574', who: 'Antiextorsión', hint: 'Policía Nacional Civil' },
    poison: poison('1-801-0029832', 'Gratis, las 24 horas'),
    support: [women('1572'), { number: '1582', who: 'Alguien que te escuche', hint: 'Lunes a viernes, de 7 de la mañana a 7 de la noche' }],
  },
  {
    code: 'sv', name: 'El Salvador',
    urgent: [{ number: '132', who: 'Ambulancia' }, { number: '911', who: 'Policía' }, { number: '913', who: 'Bomberos' }],
    poison: poison('6027-1459'),
    support: [women('126')],
  },
  {
    code: 'hn', name: 'Honduras',
    extortion: { number: '143', who: 'Denuncia de extorsión', hint: 'Gratis, y no te piden tu nombre' },
    poison: poison('3392-4403'),
    urgent: [{ number: '911', who: 'Ambulancia, policía y bomberos' }],
    support: [{ number: '150', who: 'Alguien que te escuche', hint: 'Teléfono de la Esperanza' }, women('114')],
  },
  {
    code: 'cr', name: 'Costa Rica',
    extortion: { number: '800-8000645', who: 'Línea confidencial del OIJ', hint: 'Si estás en peligro ahora mismo, el 911' },
    poison: poison('800-4686-9422', 'Gratis, las 24 horas'),
    urgent: [{ number: '911', who: 'Ambulancia, policía y bomberos' }],
    support: [{ number: '800-2737869', who: 'Alguien que te escuche', hint: 'Aquí Estoy. El horario puede cambiar' }, { number: '1147', who: 'Niñez en peligro', hint: 'PANI' }],
  },
  {
    code: 'pa', name: 'Panamá',
    urgent: [{ number: '911', who: 'Ambulancia' }, { number: '104', who: 'Policía' }, { number: '103', who: 'Bomberos' }],
    poison: poison('523-4948', 'De 8 de la mañana a 5 de la tarde'),
    support: [{ number: '147', who: 'Alguien que te escuche', hint: 'Las 24 horas' }, women('182')],
  },
  { code: 'bz', name: 'Belice', urgent: [{ number: '911', who: 'Ambulancia, policía y bomberos' }], support: [] },
  { code: 'mx', name: 'México', urgent: [{ number: '911', who: 'Ambulancia, policía y bomberos' }], support: [{ number: '800 911 2000', who: 'Alguien que te escuche', hint: 'Línea de la Vida, las 24 horas' }] },
  { code: 'us', name: 'Estados Unidos', poison: poison('1-800-222-1222', 'Gratis, las 24 horas. Decí «español»'), urgent: [{ number: '911', who: 'Ambulancia, policía y bomberos' }], support: [{ number: '988', who: 'Alguien que te escuche', hint: 'Marcá 2 para español. Las 24 horas' }] },
  { code: 'es', name: 'España', poison: poison('915 620 420'), urgent: [{ number: '112', who: 'Ambulancia, policía y bomberos' }], support: [{ number: '024', who: 'Alguien que te escuche', hint: 'Las 24 horas' }] },
];

/** The country of a Yavaya town ("ca.ni.mn.managua" is "ni"), or the first when it is not on the list. */
export const countryOf = (placeCode: string | undefined): Country => COUNTRIES.find((country) => country.code === placeCode?.split('.')[1]) ?? COUNTRIES[0]!;
