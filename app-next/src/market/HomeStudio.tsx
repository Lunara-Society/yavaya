import {useCallback, useMemo, useState} from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {filmOf, playable} from '../films/library';
import {Icon} from '../hub/icons';
import {S} from '../strings';
import {courier, sanctuaryCover} from './Light';
import {PortalFilm} from './PortalFilm';
import {showcases} from './showcase';
import {aperture, canPreview, projection, room} from './studioLayout';

const master=require('../../assets/districts/home/studio.webp');
const market=require('../../assets/districts/mercadito.jpg');
const gold='#EBC889';
type Props={id:number; active:boolean; still:boolean; busy:boolean; cine:()=>void; open:(id:number)=>void};

function cover(id:number) {
  const district=showcases[id]!;
  switch (district.key) {
    case 'santuario':return sanctuaryCover;
    case 'mercado':return market;
    case 'yavayago':return courier;
    default:return district.icon();
  }
}

// Only this window can draw inside the photograph. All labels, playback
// buttons and navigation are siblings in normal layout flow on black.
export function HomeStudio({id,active,still,busy,cine,open}:Props) {
  const [loaded,setLoaded]=useState(false);
  const [paused,pause]=useState(false);
  const district=showcases[id]!;
  const source=useMemo(()=>filmOf(district),[district,active]);
  const [error,fail]=useState<number|null>(null);
  const failed=useCallback(()=>fail(id),[id]);
  const playing=loaded && error!==id && canPreview(source,active,still);
  const name=district.key==='salud'?S.healthShort:district.title;
  return <View style={s.studio}>
    <View style={s.room}>
      <Image source={master} resizeMode="contain" fadeDuration={0} style={s.picture}
        onLoad={()=>setLoaded(true)} accessible={false}/>
      <Pressable testID="studio-screen" accessibilityRole="button" accessibilityLabel={S.studioFilm(district.title)}
        disabled={busy} onPress={cine} style={[s.glass,aperture]}>
        <View pointerEvents="none" style={[s.projection,projection(district.aspect)]}>
          {playing ? <Projection key={id} id={id} source={source} paused={paused} failed={failed}/> :
            <Still key={id} id={id}/>}
        </View>
      </Pressable>
    </View>
    {!busy && <View style={s.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel={S.openNamed(district.title)} onPress={()=>open(id)}
        style={({pressed})=>[s.entry,pressed&&s.down]}>
        <Text style={s.title} maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
        <Icon name="next" size={16} tint={gold}/>
      </Pressable>
      {playing && <Pressable accessibilityRole="button" accessibilityLabel={paused?S.studioResume:S.studioPause}
        onPress={()=>pause(value=>!value)} style={({pressed})=>[s.button,pressed&&s.down]}>
        <Icon name={paused?'play':'pause'} size={21} tint={gold}/>
      </Pressable>}
      <Pressable testID="studio-expand" accessibilityRole="button" accessibilityLabel={S.studioExpandLabel(district.title)}
        onPress={cine} style={({pressed})=>[s.button,pressed&&s.down]}>
        <View pointerEvents="none" style={s.caption}>
          <Icon name="film" size={19} tint={gold}/>
          <Text maxFontSizeMultiplier={1.25} style={s.label}>{S.enlargeFilm}</Text>
        </View>
      </Pressable>
    </View>}
  </View>;
}

function Still({id}:{id:number}) {
  return <Image source={cover(id)} fadeDuration={0} resizeMode="contain" style={s.picture} accessible={false}/>;
}

function Projection({id,source,paused,failed}:{id:number;source:number|string;paused:boolean;failed:()=>void}) {
  const [ready,show]=useState(false);
  const reveal=useCallback(()=>show(true),[]);
  const asset=useMemo(()=>playable(source),[source]);
  return <>
    <View style={[StyleSheet.absoluteFill,!ready&&s.hidden]}>
      <PortalFilm asset={asset} ready={reveal} failed={failed} paused={paused}/>
    </View>
    {!ready&&<Still id={id}/>}
  </>;
}

const s=StyleSheet.create({
  studio:{backgroundColor:'#000',flexShrink:0},
  picture:{...StyleSheet.absoluteFill,width:'100%',height:'100%'},
  room:{width:'100%',aspectRatio:room.width/room.height,overflow:'hidden'},
  glass:{position:'absolute',overflow:'hidden',borderRadius:2,alignItems:'center',justifyContent:'center',
    backgroundImage:'linear-gradient(90deg, #03020160 0%, #030201EF 36%, #030201EF 64%, #03020160 100%)'},
  projection:{overflow:'hidden',backgroundColor:'#030201'},
  hidden:{opacity:0},
  controls:{marginHorizontal:14,minHeight:58,flexDirection:'row',alignItems:'center',
    borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#553F29'},
  entry:{flex:1,minHeight:48,paddingLeft:4,gap:5,flexDirection:'row',alignItems:'center'},
  title:{fontFamily:'serif',fontSize:22,color:'#F4D8A7',flexShrink:1},
  button:{minHeight:48,minWidth:48,paddingHorizontal:6,gap:6,flexDirection:'row',alignItems:'center',justifyContent:'center'},
  caption:{flexDirection:'row',alignItems:'center',gap:6},
  label:{color:gold,fontWeight:'500',fontSize:14},
  down:{opacity:.6},
});
