// A compact video occupies the room even when autoplay was never touched.
// Keep loading distinct from actual watching. Only a painted video cues her gaze.
export type Viewing = 'off'|'loading'|'playing'|'stopped';
export function viewing(active:boolean,ready:boolean,activeClip:boolean,running:boolean,manual:boolean):Viewing{
  if(!active)return 'off';
  if(!ready||manual)return 'loading';
  if(running)return 'playing';
  return activeClip?'loading':'stopped';
}
export function protectedPlayback(state:Viewing,visible:boolean,full:boolean){
  return full||visible&&(state==='playing'||state==='loading');
}
// Choose her reaction at a neutral wrist pose. A video can keep running forever
// without another knock, a second soundtrack, or a rapid succession of gestures.
export function companion(){
  let since:number|null=null;
  let next=0;
  return {
    observe(active:boolean,now:number){
      if(!active)since=null;
      else if(since===null)since=now;
    },
    glance(now:number){
      if(since===null||now-since<2300||now<next)return false;
      next=now+31000;
      return true;
    },
  };
}
