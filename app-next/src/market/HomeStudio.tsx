import {useCallback, useLayoutEffect, useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {filmOf, playable} from '../films/library';
import {Icon} from '../hub/icons';
import {S} from '../strings';
import {finishFor} from './interiors';
import {courier, sanctuaryCover} from './Light';
import {PortalFilm} from './PortalFilm';
import {Sculpture} from './Sculpture';
import {showcases} from './showcase';
import {aperture, canPreview, plate, projection, spill, studioAspect, wallAudio} from './studioLayout';

const master=require('../../assets/districts/home/studio.webp');
const market=require('../../assets/districts/mercadito.jpg');
const gold='#EBC889';
type Props={
  id:number; active:boolean; warm:boolean; still:boolean; busy:boolean;
  sound:boolean; speaking:boolean; listen:boolean; mute:()=>void; enableSound:()=>void;
  cine:()=>void; open:(id:number)=>void;
};

// Only the projection is replaced on selection. Keep the photo and the
// controls mounted so loading a film cannot move the rail or the touch targets.
export function HomeStudio({id,active,warm,still,busy,sound,speaking,listen,mute,enableSound,cine,open}:Props) {
  const [loaded,setLoaded]=useState(false);
  const [paused,pause]=useState(false);
  const {width,fontScale}=useWindowDimensions();
  const district=showcases[id]!;
  const source=useMemo(()=>filmOf(district),[district,active]);
  const [error,fail]=useState(false);
  const failed=useCallback(()=>fail(true),[]);
  const playing=loaded && !error && canPreview(source,active||warm,still);
  const audio=wallAudio(active&&playing,sound,speaking,listen,paused);
  const name=district.key==='salud'?S.healthShort:district.title;
  const compact=width<360 || fontScale>1.2;
  // An opt-in belongs to this film on this visit only, even if a swipe
  // stops short or a long press in the grid bypasses the rail.
  useLayoutEffect(()=>mute,[id,mute]);
  useLayoutEffect(()=>{
    if (listen && (!playing || !active || !sound)) mute();
  },[playing,active,sound,listen,mute]);
  useLayoutEffect(()=>{
    fail(false);
  },[id,active]);

  return <View style={s.studio}>
    <View style={s.room}>
      <View style={[s.plate,plate]}>
        <Image source={master} resizeMode="contain" fadeDuration={0} style={s.picture}
          onLoad={()=>setLoaded(true)} accessible={false}/>
        <Pressable testID="studio-screen" accessibilityRole="button" accessibilityLabel={S.studioFilm(district.title)}
          disabled={busy} onPress={cine} style={[s.glass,aperture,
            {backgroundImage:spill(district.aspect,finishFor(district.key).edge)}]}>
          <View pointerEvents="none" style={[s.projection,projection(district.aspect)]}>
            {playing ? <Projection key={id} id={id} source={source} paused={paused||!active}
              audible={audio} failed={failed}/> : <Still key={id} id={id}/>}
          </View>
        </Pressable>
      </View>
    </View>
    {!busy && <View style={s.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel={S.openNamed(district.title)} onPress={()=>open(id)}
        style={({pressed})=>[s.entry,pressed&&s.down]}>
        <Text style={s.title} maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
        <Icon name="next" size={16} tint={gold}/>
      </Pressable>
      {playing && <>
        <Pressable testID="studio-sound" accessibilityRole="switch" accessibilityState={{checked:listen}}
          accessibilityLabel={listen?S.studioMute:S.studioListen}
          onPress={()=>{
            if (listen) mute();
            else {enableSound();pause(false);}
          }} style={({pressed})=>[s.button,pressed&&s.down]}>
          <Icon name={listen?'hear':'silent'} size={23} tint={listen?'#FFE0A2':gold}/>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={paused?S.studioResume:S.studioPause}
          onPress={()=>pause(value=>!value)} style={({pressed})=>[s.button,pressed&&s.down]}>
          <Icon name={paused?'play':'pause'} size={21} tint={gold}/>
        </Pressable>
      </>}
      <Pressable testID="studio-expand" accessibilityRole="button" accessibilityLabel={S.studioExpandLabel(district.title)}
        onPress={cine} style={({pressed})=>[s.button,pressed&&s.down]}>
        <View pointerEvents="none" style={s.caption}>
          <Icon name="film" size={compact?22:19} tint={gold}/>
          {!compact && <Text maxFontSizeMultiplier={1.2} style={s.label}>{S.enlargeFilm}</Text>}
        </View>
      </Pressable>
    </View>}
  </View>;
}

// An icon() is a 4×4 turntable. Use a single cropped sculpture for all
// districts without a dedicated poster, including offline and Directo.
function Still({id}:{id:number}) {
  const [size,measure]=useState(0);
  const key=showcases[id]!.key;
  const photo=key==='santuario'?sanctuaryCover:key==='mercado'?market:key==='yavayago'?courier:null;
  if (photo) return <Image source={photo} fadeDuration={0} resizeMode="contain" style={s.picture} accessible={false}/>;
  return <View style={s.still} onLayout={({nativeEvent:{layout}})=>measure(Math.floor(Math.min(layout.width,layout.height)))}>
    {size>0 && <Sculpture id={id} size={size}/>}
  </View>;
}

function Projection({id,source,paused,audible,failed}:{
  id:number;source:number|string;paused:boolean;audible:boolean;failed:()=>void;
}) {
  const [ready,show]=useState(false);
  const reveal=useCallback(()=>show(true),[]);
  const asset=useMemo(()=>playable(source),[source]);
  // The full cinema still starts at zero. The wall opens on the lit bag.
  const start=showcases[id]!.key==='mercado'?1.12:0;
  return <>
    <View style={[StyleSheet.absoluteFill,!ready&&s.hidden]}>
      <PortalFilm asset={asset} ready={reveal} failed={failed} paused={paused} start={start} audible={ready&&audible}/>
    </View>
    {!ready&&<Still id={id}/>}
  </>;
}

const s=StyleSheet.create({
  studio:{backgroundColor:'#000',flexShrink:0},
  picture:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  room:{width:'100%',aspectRatio:studioAspect,overflow:'hidden'},
  plate:{position:'absolute',height:'100%',top:0},
  glass:{position:'absolute',overflow:'hidden',borderRadius:2,alignItems:'center',justifyContent:'center',backgroundColor:'#0705048C'},
  projection:{overflow:'hidden',backgroundColor:'#030201'},
  still:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center',backgroundColor:'#030201'},
  hidden:{opacity:0},
  controls:{marginHorizontal:14,minHeight:48,flexDirection:'row',alignItems:'center',
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#553F29'},
  entry:{flex:1,minHeight:48,paddingLeft:4,gap:5,flexDirection:'row',alignItems:'center'},
  title:{fontFamily:'serif',fontSize:22,color:'#F4D8A7',flexShrink:1},
  button:{minHeight:48,minWidth:48,paddingHorizontal:6,flexDirection:'row',alignItems:'center',justifyContent:'center'},
  caption:{flexDirection:'row',alignItems:'center',gap:6},
  label:{color:gold,fontWeight:'500',fontSize:14},
  down:{opacity:.6},
});
