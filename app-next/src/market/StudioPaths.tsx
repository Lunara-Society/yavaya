import {useLayoutEffect, useRef} from 'react';
import {Animated, Easing, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from 'react-native';
import {RING} from '../ask/ring';
import {Icon} from '../hub/icons';
import {TOOLS} from '../hub/registry';
import type {Screen} from '../roxi/driver';
import {STUDIO as W} from '../words/studio';
import {districtName, type SceneAction} from './studioActions';

export function actionIcon(icon:string) {
  return TOOLS[icon]?.icon ?? RING.find(place=>place.district===icon)?.icon ?? 'next';
}

export function ActionList({actions,go,edge}:{
  actions:SceneAction[];go:(screen:Screen)=>void;edge:string;
}) {
  return <View style={s.list}>{actions.map(({icon,label,screen},index)=>{
    const symbol=actionIcon(icon);
    const where=districtName(screen);
    return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label+', '+where}
      onPress={()=>go(screen)} style={({pressed})=>[s.row,index>0&&s.line,pressed&&s.pressed]}>
      <Icon name={symbol} size={23} weight={1.55} tint={edge}/>
      <View style={s.copy}>
        <Text style={s.name}>{label}</Text>
        <Text style={s.district}>{where}</Text>
      </View>
      <Icon name="next" size={17} tint={edge}/>
    </Pressable>;
  })}</View>;
}

export function StudioPaths({actions,go,close,edge,motion,title,controls}:{
  controls:React.ReactNode;
  actions:SceneAction[];go:(screen:Screen)=>void;close:()=>void;edge:string;motion:boolean;title:string;
}) {
  const {height,width,fontScale}=useWindowDimensions();
  const enter=useRef(new Animated.Value(motion?0:1)).current;
  useLayoutEffect(()=>{
    if (!motion) {enter.setValue(1);return;}
    const expand=Animated.timing(enter,{toValue:1,duration:250,easing:Easing.out(Easing.cubic),
      useNativeDriver:true,isInteraction:false});
    expand.start();
    return ()=>expand.stop();
  },[motion,enter]);
  return <Animated.View testID="studio-paths" style={[s.panel,{maxHeight:Math.min(470,height*.54),
    backgroundImage:'linear-gradient(180deg, '+edge+'13 0%, #0B0B0C 48%)',opacity:enter,
    transform:[{translateY:enter.interpolate({inputRange:[0,1],outputRange:[36,0]})}]}]}>
    <View style={[s.lip,{backgroundImage:'linear-gradient(90deg, transparent, '+edge+', transparent)'}]}/>
    <View style={s.top}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite"
        style={s.heading} numberOfLines={1} adjustsFontSizeToFit>{title===W.question && (width<380 || fontScale>1.15)?'Acciones':title}</Text>
      {controls}
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar opciones" style={s.close} onPress={close}>
        <Icon name="close" size={20} tint="#F6E8D3"/>
      </Pressable>
    </View>
    <ScrollView bounces={false} persistentScrollbar contentContainerStyle={s.scroll}>
      <ActionList {...{actions,go,edge}}/>
    </ScrollView>
  </Animated.View>;
}

const s=StyleSheet.create({
  panel:{flexShrink:1,width:'100%',alignSelf:'center',backgroundColor:'#0D0C0B',
    borderTopLeftRadius:24,borderTopRightRadius:24,overflow:'hidden'},
  top:{flexDirection:'row',alignItems:'center',paddingLeft:22,paddingRight:8,minHeight:54},
  heading:{flex:1,fontFamily:'serif',color:'#F6E3C6',fontSize:22},
  lip:{height:1,marginHorizontal:8},
  close:{width:48,height:48,alignItems:'center',justifyContent:'center'},
  scroll:{paddingHorizontal:20,paddingBottom:10},
  list:{width:'100%'},
  row:{flexDirection:'row',alignItems:'center',minHeight:62,paddingVertical:10,paddingHorizontal:4,gap:15},
  copy:{flex:1,gap:2},
  name:{fontSize:16,color:'#FFF4E4',fontWeight:'500'},
  district:{fontSize:13,color:'#C1BAB2'},
  line:{borderTopColor:'#4A423A',borderTopWidth:StyleSheet.hairlineWidth},
  pressed:{backgroundColor:'#FFFFFF0C',opacity:.72},
});
