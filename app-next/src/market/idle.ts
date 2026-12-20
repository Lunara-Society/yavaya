import type { Cue } from './performance';

import type { Reply } from './echo';
export type Performance = Cue | Reply;
export type IdleState = Performance | 'check' | 'quiet' | 'sleep' | null;
export function performanceFor(state: IdleState): Performance | null {
  return state === 'quiet' || state === 'sleep' || state === 'check' ? null : state;
}

// A finite programme. Each row starts only after a real 30-second absence.
// Rotate on the next absence, never on incidental taps, blurs or screen changes.
export const programmes = [
  ['hombro','temporal','fuga','foto','noche'],
  ['luz','vaho','hurto','bota','quill'],
  ['butterfly','bond','seat','orbit','rain'],
  ['stars','world','touch','breeze','smile'],
  ['quill','clock','guardian','eclipse','thanks'],
  ['heart','listen','jewel','reach','welcome'],
  ['rain','spark','explain','attention','rest'],
] as const satisfies readonly (readonly Cue[])[];

export type Eligibility = {
  home:boolean; opening:boolean; expanded:boolean; calling:boolean; speaking:boolean;
  notice:boolean; watching:boolean; still:boolean; reader:boolean;
};
export function mayIdle(s:Eligibility) {
  return s.home && !s.opening && !s.expanded && !s.calling && !s.speaking &&
    !s.notice && !s.watching && !s.still && !s.reader;
}

// Use a single cancellable clock. No simultaneous callbacks or catch-up burst
// after Android suspends the JS thread. Film completion never starts a new clock.
export function quietPeriod(notify:(value:IdleState)=>void) {
  let generation=0;
  let turn=0;
  let timer:ReturnType<typeof setTimeout>|undefined;
  function stop() {
    ++generation;
    clearTimeout(timer);
    timer=undefined;
  }
  function reset(eligible:boolean) {
    stop();
    const token=generation;
    notify(null);
    if(!eligible || token!==generation)return;
    const series=programmes[turn];
    const timeline:readonly (readonly [number,IdleState])[]=[
      [20000,'check'],[23600,'quiet'],
      ...series.map((cue,index)=>[30000*(index+1),cue] as const),
      [180000,'sleep'],
    ];
    const start=Date.now();
    function schedule(index:number) {
      const [due,state]=timeline[index];
      const elapsed=Math.max(0,Date.now()-start);
      const previous=index ? timeline[index-1][0] : 0;
      // Accommodate modest timer drift. Preserve spacing after a long stall.
      const delay=Math.max(due-previous-150,due-Math.max(previous,elapsed));
      timer=setTimeout(()=>{
        if(generation!==token)return;
        if(index===2)turn=(turn+1)%programmes.length;
        notify(state);
        if(generation===token && index+1<timeline.length)schedule(index+1);
      },delay);
    }
    schedule(0);
  }
  return {reset,stop};
}
