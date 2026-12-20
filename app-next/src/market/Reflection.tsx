import {forwardRef,memo,useImperativeHandle,useRef,useState} from 'react';
import {Image,View} from 'react-native';

type Sheet={hz:number;rows:number;clips:Record<string,[number,number]>};
type Layer='soles'|'escena'|'cine';
const maps:Record<Layer,Sheet>=require('./mirror.json');
const sheets={
  soles:require('../../assets/districts/eco/soles.webp'),
  escena:require('../../assets/districts/eco/escena.webp'),
  cine:require('../../assets/districts/eco/cine.webp'),
};
export type Mirror={time:(seconds:number)=>void};
type Props={layer:Layer;clip:string;width:number;top:number;left?:number;height?:number};
// The clock is the already-playing decoder. Draw a softened, prefiltered
// reflection without binding the Android player to a second video surface.
export const Reflection=memo(forwardRef<Mirror,Props>(function Reflection(
  {layer,clip,width,top,left=0,height=width*.161},ref){
  const {clips,rows,hz}=maps[layer];
  const run=clips[clip];
  const [index,set]=useState(0);
  const prev=useRef(-1);
  useImperativeHandle(ref,()=>({time(seconds){
    if(!run||!Number.isFinite(seconds))return;
    const n=Math.min(run[1]-1,Math.max(0,Math.floor(seconds*hz)));
    if(n===prev.current)return;
    prev.current=n;set(n);
  }}),[run,hz]);
  if(!run||width<=0||height<=0)return null;
  const frame=run[0]+Math.min(index,run[1]-1);
  return <View pointerEvents="none" style={{position:'absolute',left,top,width,height,
    overflow:'hidden',opacity:layer==='cine'?.42:.52}}>
    <Image source={sheets[layer]} resizeMode="stretch" fadeDuration={0}
      style={{position:'absolute',width:16*width,height:rows*height,
        left:-(frame%16)*width,top:-Math.floor(frame/16)*height}}/>
  </View>;
}));
