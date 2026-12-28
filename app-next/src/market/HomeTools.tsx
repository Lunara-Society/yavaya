import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Icon, type IconName } from '../hub/icons';
import { S } from '../strings';
import { H, TOOLS } from '../words/hubs';
import { showcases } from './showcase';
import { quickActions } from './home';
import { Sculpture } from './Sculpture';

const gold='#EBC889';
type Action = () => void;
const held=require('../../assets/districts/nexus/hold.jpg');

export function HomeHeader({menu,sell,muted,unmute}:{menu:Action;sell:Action;muted:boolean;unmute:Action}) {
  return <View style={s.mast}>
    <Pressable accessibilityRole="button" accessibilityLabel="Menú" style={({pressed})=>[s.hit,pressed&&s.down]} onPress={menu}>
      <View style={s.bar}/><View style={s.bar}/><View style={s.bar}/>
    </Pressable>
    {muted && <Pressable accessibilityRole="button" accessibilityLabel={S.soundOn} onPress={unmute}
      style={s.hit}><Icon name="silent" size={20}/></Pressable>}
    <View pointerEvents="none" style={s.wordmark}>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.12} adjustsFontSizeToFit style={s.brand}>YAVAYA</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={TOOLS.sell!.title} onPress={sell}
      style={({pressed})=>[s.sell,pressed&&s.down]}>
      <Icon name="plus" size={17} weight={2} tint={gold}/>
      <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.25} style={s.gold}>{H.sellShort}</Text>
    </Pressable>
  </View>;
}

export function Heading({open,direct=false}:{open:Action;direct?:boolean}) {
  return <View style={s.row}>
    <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={1} style={s.heading}>
      {direct?'Accesos rápidos':S.districts}
    </Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Ver todos los distritos" style={({pressed})=>[s.all,pressed&&s.down]} onPress={open}>
      <Text style={s.gold} maxFontSizeMultiplier={1.3}>{direct?S.districts:'Ver todos'}</Text>
      <Icon name="next" size={15} tint={gold}/>
    </Pressable>
  </View>;
}

type Routes={atlas:Action;fiado:Action;mirador:Action;districts:Action;call:Action};
function Entry({name,icon,press}:{name:string;icon:IconName;press:Action}) {
  return <Pressable accessibilityRole="button" onPress={press} style={({pressed})=>[s.entry,pressed&&s.down]}>
    <Icon name={icon} size={21} tint={gold}/><Text style={s.label}>{name}</Text>
    <Icon name="next" size={16} tint="#B8B0A5"/>
  </Pressable>;
}
type MenuProps=Routes & {
  close:Action; settings:Action; cine:Action; cineName:string; saved:Action;
  sound:boolean; toggleSound:Action; direct:boolean; toggleDirect:Action;
  preview:boolean; togglePreview:Action; google:ReactNode; favorite?:{title:string;open:Action};
};
export function HomeMenu(p:MenuProps) {
  const switches=[
    [S.sound,p.sound,p.toggleSound],['Directo',p.direct,p.toggleDirect],
    ['Vista previa de Mirador',p.preview,p.togglePreview],
  ] as const;
  return <View style={[StyleSheet.absoluteFill,s.menu]} accessibilityViewIsModal>
    <View style={s.row}>
      <Text style={s.heading} accessibilityRole="header">Menú</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={S.close} onPress={p.close} style={s.hit}>
        <Icon name="close" size={22}/>
      </Pressable>
    </View>
    <ScrollView contentContainerStyle={s.page}>
      {p.google && <View style={s.account}>{p.google}</View>}
      {p.favorite && <Entry name={'Favorito · '+p.favorite.title} icon="heart" press={p.favorite.open}/>}
      <Entry name={S.roxiCall} icon="phone" press={p.call}/>
      <Entry name={S.districts} icon="square" press={p.districts}/>
      <Entry name="Mirador" icon="video" press={p.mirador}/>
      <Entry name={'Cine · '+p.cineName} icon="film" press={p.cine}/>
      <Entry name={S.atlas} icon="route" press={p.atlas}/>
      <Entry name={H.fiadoShort} icon="book" press={p.fiado}/>
      <Entry name="Guardados" icon="heart" press={p.saved}/>
      {switches.map(([text,value,act])=><View key={text} style={s.entry}>
        <Text style={s.label}>{text}</Text>
        <Switch accessibilityLabel={text} value={value} trackColor={{true:'#AC8850',false:'#45423E'}} onValueChange={act}/>
      </View>)}
      <Entry name="Ajustes" icon="gauge" press={p.settings}/>
    </ScrollView>
  </View>;
}

export function DirectHome({ask,google,open,atlas,fiado,mirador,districts,call}: Routes & {
  ask:ReactNode;google:ReactNode;open:(key:typeof quickActions[number][0])=>void;
}) {
  const links=[['route',S.atlas,atlas],['video','Mirador',mirador],['book',H.fiadoShort,fiado]] as const;
  return <ScrollView contentContainerStyle={s.direct}>
    <View style={s.intro}>
      <Text style={s.prompt} accessibilityRole="header">¿Qué{'\n'}necesitás?</Text>
      <Pressable onPress={call} accessibilityRole="button" accessibilityLabel={S.roxiCall} style={s.portrait}>
        <Image source={held} fadeDuration={0} resizeMode="stretch" style={s.crop}/>
        <View pointerEvents="none" style={s.fade}/>
      </Pressable>
    </View>
    {ask}
    {google && <View style={s.account}>{google}</View>}
    <Heading direct open={districts}/>
    {quickActions.map(([key,action])=>{
      const id=showcases.findIndex(it=>it.key===key);
      const name=key==='salud'?S.healthShort:showcases[id]!.title;
      return <Pressable key={key} accessibilityRole="button" accessibilityLabel={action+', '+name}
        onPress={()=>open(key)} style={({pressed})=>[s.task,pressed&&s.down]}>
        <Sculpture id={id} size={44}/><Text style={s.label}>{action}</Text>
        <Text style={s.small} maxFontSizeMultiplier={1.2}>{name}</Text>
        <Icon name="next" size={15} tint={gold}/>
      </Pressable>;
    })}
    <View style={s.links}>
      {links.map(([icon,name,go])=><Pressable key={name} accessibilityRole="button" onPress={go}
        style={({pressed})=>[s.link,pressed&&s.down]}>
        <Icon name={icon} size={17} tint={gold}/><Text style={s.gold} maxFontSizeMultiplier={1.25}>{name}</Text>
      </Pressable>)}
    </View>
  </ScrollView>;
}

const s=StyleSheet.create({
  mast:{height:54,flexDirection:'row',alignItems:'center',paddingHorizontal:6,zIndex:3,backgroundColor:'#070708'},
  hit:{width:48,height:48,alignItems:'center',justifyContent:'center',gap:4},
  bar:{width:19,height:1.5,backgroundColor:'#F7EFDF',borderRadius:1},
  wordmark:{position:'absolute',left:94,right:94,alignItems:'center'},
  brand:{fontSize:24,letterSpacing:4,fontFamily:'serif',color:'#F2D397',textShadowColor:'#58370D',textShadowRadius:5},
  sell:{marginLeft:'auto',minHeight:48,paddingHorizontal:8,flexDirection:'row',alignItems:'center',gap:4,maxWidth:96},
  gold:{color:gold,fontSize:14,fontWeight:'500',flexShrink:1},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingLeft:18,paddingRight:8,minHeight:48},
  heading:{fontFamily:'serif',fontSize:21,color:'#F7F2E9',flexShrink:1},
  all:{flexDirection:'row',minHeight:48,gap:6,alignItems:'center',paddingHorizontal:9},
  down:{opacity:.69,transform:[{scale:.98}]},
  menu:{backgroundColor:'#0B0B0D',zIndex:18,paddingTop:6},
  page:{paddingHorizontal:18,paddingBottom:24},
  entry:{flexDirection:'row',minHeight:55,alignItems:'center',gap:13,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#3B3630',paddingVertical:7},
  label:{flex:1,color:'#F6F1E8',fontSize:16},
  account:{paddingVertical:6,alignItems:'center'},
  direct:{paddingBottom:14,backgroundColor:'#000'},
  intro:{minHeight:138,alignItems:'center',justifyContent:'space-between',flexDirection:'row',paddingLeft:18,paddingRight:10},
  prompt:{flexShrink:1,fontFamily:'serif',fontSize:33,color:'#F7F2E9',paddingVertical:10},
  portrait:{height:136,width:115,overflow:'hidden',borderRadius:24},
  crop:{position:'absolute',top:-54,left:-64,width:292,height:519},
  fade:{...StyleSheet.absoluteFill,backgroundImage:'linear-gradient(180deg, transparent 70%, #000000 100%)'},
  task:{marginHorizontal:16,flexDirection:'row',alignItems:'center',minHeight:64,gap:8,paddingVertical:4,
    borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#3B3630'},
  small:{fontSize:12,color:'#C5BFB4',maxWidth:'29%'},
  links:{marginTop:10,marginHorizontal:14,borderRadius:18,backgroundColor:'#181819',flexDirection:'row',flexWrap:'wrap',padding:3},
  link:{flexDirection:'row',gap:6,minHeight:48,minWidth:80,flexGrow:1,justifyContent:'center',alignItems:'center'},
});
