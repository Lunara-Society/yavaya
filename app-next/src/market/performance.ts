export const cues = ['bond','heart','world','thanks','guardian','welcome','jewel','breeze','smile','listen','quill','clock','attention','stars','spark','explain','reach','touch','eclipse','rest','butterfly','orbit','rain','seat','vaho','bota','hurto','hombro','temporal','fuga','foto','noche','luz'] as const;
export type Cue = typeof cues[number];
// The tracked palm take starts at 1.8s. Let her fingers settle before the light appears.
export function palmProgress(seconds:number){return Math.min(1,Math.max(0,(seconds*60-116)/177));}
export function stageMode(panel:'atlas'|'options'|'presencia'|'vitrina'|'exhibit'|null,foreground:boolean,blocked:boolean){
  return {home:foreground&&!blocked&&!panel,hidden:blocked||!!panel};
}

export function voiceIntent(input:string) {
  const text=input.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/[¡!¿?,.]/g,'').trim().replace(/^roxi +/,'').replace(/ +por favor$/,'');
  if (/^(abre|ver|muestra|mostrame) (la )?(presencia|alma)$/.test(text))return 'presencia';
  if (/^(ver|muestra|mostrame|abre) (el )?(vinculo|guardian con roxi)$/.test(text)) return 'roxi';
  if (/^(abre|abrir|muestra|mostrame) (el )?atlas$/.test(text)) return 'atlas';
  if (/^(abre|abrir|muestra|mostrame|enciende) (el mirador|mirador|la pantalla)$/.test(text)) return 'mirador';
  if (/^(enfoca a roxi|solo roxi|abre las animaciones de roxi)$/.test(text)) return 'roxi';
  return null;
}
