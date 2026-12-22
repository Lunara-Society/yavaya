/** "Hablá inglés": what the screen says. The phrases are the study cards' own (src/learn/english.ts). */
export const SPEAK_ENGLISH = {
  title: 'Hablá inglés',
  line: 'Oí la frase, repetila, y mirá qué palabras se te entendieron.',
  string: 'Una cuerda que vibra con la voz',
  hear: 'Oírla',
  hush: 'Callar',
  slowly: 'Oírla despacio',
  say: 'Decila vos',
  enough: 'Ya la dije',
  next: 'La que sigue',
  listening: 'Te escucho…',
  result(said: number, of: number): string {
    if (said === of) return '¡Se te entendió todo!';
    if (said === 0) return 'Todavía no se te entendió. Oíla despacio y probá otra vez.';
    const left = of - said === 1 ? 'Tocá la que falta para oírla sola.' : 'Tocá las que faltan para oírlas solas.';
    return `Se te ${said === 1 ? 'entendió' : 'entendieron'} ${said} de ${of} palabras. ${left}`;
  },
  heard: (text: string) => `Se oyó: «${text}»`,
  missed: (word: string) => `${word}, no se entendió. Tocá para oírla`,
  good: (n: number, of: number) => `${n} de ${of} frases bien dichas`,
  deck: '¿Para qué?',
  cannot: 'Este teléfono no puede escribir lo que decís. Igual podés oír cada frase y repetirla en voz alta.',
  fair: 'Te escucha un teléfono y a veces se equivoca. Lo que vale es que cada día te entienda más.',
  yours: 'Tu voz la pasa a letras el servicio de voz de tu teléfono. Yavaya no la oye ni la guarda.',
} as const;
