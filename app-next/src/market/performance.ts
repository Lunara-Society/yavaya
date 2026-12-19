export const cues = ['bond','heart','world','thanks','guardian','welcome','jewel','breeze','smile','listen','quill','clock','attention','stars','spark','explain','reach','touch','eclipse','rest'] as const;
export type Cue = typeof cues[number];
export type Sequence = {cue:Cue; auto:boolean; paused:boolean; take:number};
export type Command = {type:'select';cue:Cue} | {type:'end';take:number} | {type:'auto'|'pause'|'next'|'retry'};

export function sequence(s:Sequence,cmd:Command):Sequence {
  const next=cues[(cues.indexOf(s.cue)+1)%cues.length];
  switch(cmd.type){
    case 'select': return {cue:cmd.cue,auto:false,paused:false,take:s.take+1};
    case 'pause': return {...s,paused:!s.paused};
    case 'retry': return {...s,paused:false,take:s.take+1};
    case 'auto': return {...s,auto:!s.auto,paused:false};
    case 'end':
      if(cmd.take!==s.take)return s;
      return s.auto ? {...s,cue:next,take:s.take+1} : {...s,paused:true};
    case 'next': return {...s,cue:next,paused:false,take:s.take+1};
  }
}
// The tracked palm take starts at 1.8s. Let her fingers settle before the light appears.
export function palmProgress(seconds:number){return Math.min(1,Math.max(0,(seconds*60-116)/177));}
export function stageMode(panel:'roxi'|'atlas'|'options'|'presencia'|'vitrina'|null,foreground:boolean,blocked:boolean){
  return {home:foreground&&!blocked&&!panel,focus:foreground&&!blocked&&panel==='roxi',hidden:blocked||!!panel};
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
