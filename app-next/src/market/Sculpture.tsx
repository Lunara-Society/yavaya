import {memo} from 'react';
import {Image, View} from 'react-native';
import {sculpture} from './home';
import {Miniature} from './Light';

const first=require('../../assets/districts/home/first.webp');
const towns=require('../../assets/districts/home/towns.webp');

// Crop in layout space so that all the tiles share two decoded textures.
// Leave the tracked, turning palm worlds and their alpha channels untouched.
export const Sculpture=memo(function Sculpture({id,size}:{id:number;size:number}){
  const cell=sculpture(id);
  if (!cell) return <Miniature id={id} size={size}/>;
  const {col,row,columns,rows}=cell;
  const step=Math.round(size*1.04);
  const dy=columns===3 && row===1 ? .078 : rows===3 && row===2 ? .044 : 0;
  return <View accessible={false} pointerEvents="none" style={{width:size,height:size,overflow:'hidden',borderRadius:size*.15}}>
    <Image source={columns===3?first:towns} resizeMode="stretch" fadeDuration={0}
      style={{position:'absolute',width:step*columns,height:step*rows,
        left:-step*col+(size-step)/2,top:-step*row+(size-step)/2+dy*step}}/>
  </View>;
});
