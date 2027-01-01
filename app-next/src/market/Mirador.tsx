import { useEffect, useRef } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { Icon, type IconName } from '../hub/icons';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import type { FilmExit } from './useFilmBack';
import { Film } from './Film';
import { reelFooter } from './glass';
import { STUDIO as W } from '../words/studio';
import { previewListing } from './miradorFacts';
import { clipMark } from './home';
import type { Exhibit } from './roomLogic';
import type { useReel } from './useReel';
import { SaveMark, type useBookmarks } from './SavedPins';
import { Sculpture } from './Sculpture';

type Pins=ReturnType<typeof useBookmarks>;
type Reel=ReturnType<typeof useReel>;
type Action=()=>void;
const noop=()=>{};
const gold='#EBC889';

export function MiradorPreview({reel,id,open,interrupt}:{reel:Reel;id:number;open:Action;interrupt:Action}) {
  const {clip,loading,offline}=reel;
  const target=previewListing(clip);
  const title=loading?'Mirador':clip.title||'Mirador';
  const byline=loading?'Buscando publicaciones…':offline?(reel.unreachable?W.offline:W.cinema):clip.byline || (clip.id?'Ver publicación':'Cine');
  return <><Pressable accessibilityRole="button" accessibilityLabel={['Abrir Mirador',title,byline].join(', ')}
    onPress={open} style={({pressed})=>[s.preview,pressed&&s.down]}>
    <View style={s.art}>
      {clip.id?<Icon name="play" size={20} tint={gold}/>:<Sculpture id={id} size={46}/>}
      {clip.poster && <Image key={clip.poster} source={{uri:SERVER_URL+clip.poster}} resizeMode="cover"
        style={s.poster} fadeDuration={0}/>}
    </View>
    <View style={s.copy}>
      <Text maxFontSizeMultiplier={1.3} style={s.title} numberOfLines={1}>{title}</Text>
      <Text maxFontSizeMultiplier={1.25} style={s.soft} numberOfLines={1}>{byline}</Text>
    </View>
    {!loading&&<Text style={s.more} maxFontSizeMultiplier={1.2}>Mirador</Text>}
    <Icon name="next" size={15} tint={gold}/>
  </Pressable>
    {!!target && !loading && <Pressable accessibilityRole="button" accessibilityLabel={W.listing+', '+title}
      onPress={()=>{interrupt();driver.show({kind:'listing',id:target});}}
      style={({pressed})=>[s.shortcut,pressed&&s.down]}>
      <Icon name="tag" size={18}/><Text style={s.more}>{W.listing}</Text><Icon name="next" size={15}/>
    </Pressable>}
  </>;
}

type Props={
  reel:Reel; id:number; pins:Pins; active:boolean; reduced:boolean; sound:boolean;
  muted:boolean;setMuted:(value:boolean)=>void; toggleSound:Action; interrupt:Action; speaking:boolean;
  exit:Action; fadeExit:FilmExit; ask:Action; saved:Action; districts:Action; cine:Action; exhibit:(request:Exhibit)=>void;
};

// The compact row never mounts a video. The expanded player keeps the same reel,
// seller, captions and signed-in action while the site or listing covers it.
export function Mirador(p:Props) {
  const {reel,id,pins}=p;
  const {clip}=reel;
  const appear=useRef(new Animated.Value(p.reduced?1:0)).current;
  useEffect(()=>{
    const a=Animated.timing(appear,{toValue:1,duration:p.reduced?0:210,useNativeDriver:true});
    a.start();return ()=>a.stop();
  },[appear,p.reduced]);
  const choices:[IconName,string,Action][]=[
    ['search','Buscar',p.ask],['square',S.districts,p.districts],['heart','Guardados',p.saved],['back','Roxi',p.exit],
  ];
  return <Animated.View style={[s.page,{opacity:appear}]} accessibilityViewIsModal>
    <View style={s.top}>
      <Text accessibilityRole="header" style={s.head} numberOfLines={1} adjustsFontSizeToFit>Mirador</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={S.cinema} onPress={p.cine} style={s.cine}>
        <Icon name="film" size={19} tint={gold}/><Text style={s.more}>Cine</Text>
      </Pressable>
    </View>
    <View style={s.media}>
      {reel.loading?<View style={s.wait}>
        <Sculpture id={id} size={90}/><Text accessibilityLiveRegion="polite" style={s.soft}>Buscando publicaciones…</Text>
      </View>:
      <Film key={JSON.stringify([reel.scope,clip.id,clip.src,reel.cycle])} clip={clip} district={id} resume={reel.resume}
        active={p.active} reduced={p.reduced} sound={p.sound} muted={p.muted} setMuted={p.setMuted}
        quiet={p.toggleSound} interrupt={p.interrupt} speaking={p.speaking} full expand={p.exit} fadeExit={p.fadeExit}
        count={reel.count} index={reel.index} step={reel.step} failed={reel.failed} offline={reel.offline}
        retry={reel.retry} exhibit={p.exhibit} playing={noop} manual={noop}
        leaving={false} dock={false} undock={noop} footer={reelFooter(0,false)} narrow={false}/>}
      {!reel.loading && <View style={s.pin} pointerEvents="box-none">
        <SaveMark mark={clipMark(clip)} pins={pins}/>
      </View>}
    </View>
    {!!pins.error&&<Text accessibilityLiveRegion="polite" style={s.more}>{pins.error}</Text>}
    <View style={s.nav}>
      {choices.map(([icon,label,go])=><Pressable key={label} accessibilityRole="button" onPress={go}
        style={({pressed})=>[s.tab,pressed&&s.down]}>
        <Icon name={icon} size={21} tint={gold}/>
        <Text style={s.navLabel} maxFontSizeMultiplier={1.3} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
      </Pressable>)}
    </View>
  </Animated.View>;
}

export function SavedHome({pins,exit}:{pins:Pins;exit:Action}) {
  return <View style={[s.page,{zIndex:21}]} accessibilityViewIsModal>
    <View style={s.top}>
      <Text style={s.head} accessibilityRole="header">Guardados</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={S.close} onPress={exit} style={s.cine}><Icon name="close"/></Pressable>
    </View>
    <ScrollView contentContainerStyle={{padding:18,gap:12}}>
      {pins.error?<Text style={s.more} accessibilityLiveRegion="polite">{pins.error}</Text>:null}
      {pins.ready&&!pins.items.length&&<Text style={s.title}>Tocá la estrella de una publicación o búsqueda para guardarla aquí.</Text>}
      {pins.items.map(pin=><View key={pin.kind+pin.value} style={s.preview}>
        <Pressable accessibilityRole="button" style={s.saved} onPress={()=>pin.kind==='video'?pins.openVideo(pin):driver.show(pin.kind==='listing'
          ?{kind:'listing',id:pin.value}:{kind:'shop',query:pin.value})}>
          <Text style={s.soft}>{pin.kind==='listing'?'Publicación':pin.kind==='video'?'Mirador':'Búsqueda'}</Text>
          <Text style={s.title}>{pin.title}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={S.forgetPin+' '+pin.title} onPress={()=>void pins.toggle(pin)}
          style={s.cine}><Icon name="close" size={20}/></Pressable>
      </View>)}
      <Pressable accessibilityRole="button" style={s.cine} onPress={()=>driver.show({kind:'shop',query:''})}>
        <Text style={s.more}>{S.enterMarket}</Text><Icon name="next" size={18}/>
      </Pressable>
    </ScrollView>
  </View>;
}

const s=StyleSheet.create({
  page:{...StyleSheet.absoluteFill,zIndex:10,backgroundColor:'#080809'},
  shortcut:{minHeight:48,marginHorizontal:16,paddingHorizontal:6,gap:10,flexDirection:'row',alignItems:'center'},
  preview:{minHeight:64,marginHorizontal:14,marginTop:9,borderRadius:17,flexDirection:'row',alignItems:'center',
    padding:8,paddingRight:11,gap:6,backgroundColor:'#120F0C',borderColor:'#57402A',borderWidth:StyleSheet.hairlineWidth},
  art:{alignItems:'center',justifyContent:'center',width:46,height:46,borderRadius:11,overflow:'hidden',backgroundColor:'#000'},
  poster:{position:'absolute',left:0,top:0,width:46,height:46},
  copy:{flex:1,gap:3,marginLeft:5},
  title:{color:'#F8F4EE',fontSize:16,fontWeight:'600'},
  soft:{color:'#C7C2BE',fontSize:13},
  more:{color:gold,fontSize:14,fontWeight:'500'},
  top:{flexDirection:'row',alignItems:'center',minHeight:56,paddingLeft:18,paddingRight:8,justifyContent:'space-between'},
  head:{fontFamily:'serif',color:'#FFF5E3',fontSize:26,flexShrink:1},
  cine:{minWidth:48,minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:9},
  media:{flex:1,overflow:'hidden',backgroundColor:'#000'},
  pin:{position:'absolute',top:50,right:0,width:54,height:54},
  wait:{flex:1,alignItems:'center',justifyContent:'center',gap:9},
  down:{opacity:.72},
  saved:{flex:1,minHeight:48,padding:6,gap:4,justifyContent:'center'},
  nav:{flexDirection:'row',borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#3A3834'},
  tab:{flex:1,minHeight:65,alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:3},
  navLabel:{fontSize:13,color:'#FFF2DB'},
});
