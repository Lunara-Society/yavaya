import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Animated,Easing,PanResponder,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {colors,Miniature,PalmLight} from './Light';
import {PortalFilm} from './PortalFilm';
import {filmOf,playable} from '../films/library';
import {showcases} from './showcase';
import {order} from './rail';
import {adjacent,describe,position,portalSize,sweep} from './showroomLogic';

type HeaderProps={id:number;exit:()=>void;fromHand:boolean};
export function VitrinaHeader({id,exit,fromHand}:HeaderProps){
  return <View style={s.header}>
    <Pressable accessibilityRole="button" accessibilityLabel={fromHand?'Volver a Roxi':'Volver a distritos'}
      onPress={exit} style={s.back}><Text style={s.backText}>‹</Text><Text style={s.small}>{fromHand?'Roxi':'Volver'}</Text></Pressable>
    <Text style={s.word} maxFontSizeMultiplier={1.2}>VITRINA</Text>
    <Text style={[s.small,s.count]} maxFontSizeMultiplier={1.2}>{String(position(id)+1).padStart(2,'0')} / {order.length}</Text>
  </View>;
}

type Props={id:number;active:boolean;motion:boolean;fromHand:boolean;redirect:(id:number)=>void;
  enter?:()=>void;film:()=>void};
export function Vitrina({id,active,motion,fromHand,redirect,enter,film}:Props){
  const {width,height}=useWindowDimensions();
  const size=portalSize(Math.min(width,640),height);
  const {key,title,movie}=showcases[id];
  const sanctuary=key==='santuario';
  const source=useMemo(()=>sanctuary ? playable(filmOf(showcases[id])) : movie(),[id,sanctuary,movie]);
  const [manual,spin]=useState(!motion);
  const [error,fail]=useState(false);
  const [painted,paint]=useState(false);
  const [created,create]=useState(false);
  const entry=useRef(new Animated.Value(motion?0:1)).current;
  const fade=useRef(new Animated.Value(0)).current;
  const ready=useCallback(()=>paint(true),[]);
  const failed=useCallback(()=>{fail(true);spin(true);},[]);
  const video=motion&&!manual&&!error&&active&&created;
  const rotate=!sanctuary&&(manual||!motion||error);
  const tone=colors[id]??'#EAC786';
  const shift=useCallback((d:1|-1)=>redirect(adjacent(id,d)),[id,redirect]);
  const swipe=useMemo(()=>PanResponder.create({
    onMoveShouldSetPanResponder:(_,g)=>!rotate&&Math.abs(g.dx)>9&&Math.abs(g.dx)>Math.abs(g.dy)*1.4,
    onPanResponderRelease:(_,g)=>{const d=sweep(g.dx,g.dy);if(d)shift(d);},
  }),[rotate,shift]);
  useEffect(()=>{
    if(!motion){entry.setValue(1);return;}
    const run=Animated.timing(entry,{toValue:1,duration:fromHand?540:300,useNativeDriver:true,
      easing:Easing.out(Easing.cubic),isInteraction:false});
    run.start(({finished})=>{if(finished)create(true);});
    return ()=>run.stop();
  },[entry,fromHand,motion]);
  useEffect(()=>{
    if(!video){paint(false);fade.setValue(0);return;}
    if(!painted){
      const timer=setTimeout(failed,5000);
      return ()=>clearTimeout(timer);
    }
    const run=Animated.timing(fade,{toValue:1,duration:370,useNativeDriver:true,isInteraction:false});
    run.start();
    return ()=>run.stop();
  },[fade,video,painted,failed]);
  const hideModel=video&&painted;
  return <View style={s.hero}>
    <View style={[s.stage,{height:size+8}]} {...swipe.panHandlers}>
      <Animated.View style={{alignItems:'center',justifyContent:'center',width:size,height:size,
        opacity:entry.interpolate({inputRange:[0,1],outputRange:[.55,1]}),
        transform:[
          {translateX:entry.interpolate({inputRange:[0,1],outputRange:[fromHand?width*.19:0,0]})},
          {translateY:entry.interpolate({inputRange:[0,1],outputRange:[fromHand?height*.09:11,0]})},
          {scale:entry.interpolate({inputRange:[0,1],outputRange:[fromHand ? .42 : .92,1]})},
        ]}}>
        <Animated.View pointerEvents={rotate?'auto':'none'} style={{opacity:hideModel?fade.interpolate({
          inputRange:[0,1],outputRange:[1,0]}):1}}>
          <PalmLight id={id} size={size*.83}/>
          <Miniature id={id} size={size*.83} palm interactive={rotate}/>
        </Animated.View>
        {video&&<Animated.View pointerEvents="none" collapsable={false} style={[StyleSheet.absoluteFill,{opacity:fade}]}>
          <PortalFilm asset={source} ready={ready} failed={failed}/>
        </Animated.View>}
      </Animated.View>
      {([-1,1] as const).map(d=><Pressable key={d} accessibilityRole="button"
        accessibilityLabel={d<0?'Distrito anterior':'Distrito siguiente'} onPress={()=>shift(d)}
        style={({pressed})=>[s.arrow,d<0?{left:0}:{right:0},pressed&&s.down]}>
        <View style={[s.chevron,{transform:[{rotate:d<0?'225deg':'45deg'}]}]}/>
      </Pressable>)}
    </View>
    <View style={s.track} accessible={false}>
      {order.map(i=><View key={i} style={[s.point,i===id&&{backgroundColor:tone,width:23}]}/>)}
    </View>
    <Text style={s.title} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
    <Text style={s.desc}>{describe[key]}</Text>
    <View style={s.tools}>
      {!sanctuary && <>{motion&&!error?
        <Pressable accessibilityRole="button" style={s.tool} onPress={()=>spin(!manual)}>
          <Text style={[s.icon,{color:tone}]}>{manual?'◉':'↻'}</Text>
          <Text style={s.label}>{manual?'Ver escena':'Girar modelo'}</Text>
        </Pressable>:<Text style={[s.label,{paddingHorizontal:8}]}>Deslizá para girar</Text>}
      <View style={s.divider}/></>}
      <Pressable accessibilityRole="button" accessibilityLabel="Ver película" style={s.tool} onPress={film}>
        <View style={[s.play,{borderLeftColor:tone}]}/><Text style={s.label}>Ver película</Text>
      </Pressable>
    </View>
    {!sanctuary&&manual&&motion&&!error&&<Text style={s.guide}>Deslizá el dedo sobre la miniatura para girarla.</Text>}
    {enter&&<Pressable style={({pressed})=>[s.enter,pressed&&s.down]} accessibilityRole="button" onPress={enter}>
      <Text style={s.enterText} numberOfLines={1} adjustsFontSizeToFit>Abrir {title}</Text><Text style={s.next}>›</Text>
    </Pressable>}
  </View>;
}
const s=StyleSheet.create({
  header:{minHeight:52,alignItems:'center',justifyContent:'space-between',flexDirection:'row',paddingHorizontal:12},
  back:{flexDirection:'row',alignItems:'center',gap:6,minHeight:48,minWidth:78,paddingLeft:4},
  small:{fontSize:13,color:'#DECBAA'},backText:{color:'#F0D5A7',fontSize:28,lineHeight:32},
  count:{minWidth:78,paddingRight:4,textAlign:'right',fontVariant:['tabular-nums'],fontSize:12,letterSpacing:1},
  word:{fontSize:13,color:'#F7D99F',letterSpacing:3.2,fontFamily:'serif'},
  hero:{alignItems:'center',width:'100%',maxWidth:600,alignSelf:'center'},
  stage:{width:'100%',alignItems:'center',justifyContent:'center'},
  arrow:{position:'absolute',height:'82%',width:48,alignItems:'center',justifyContent:'center'},
  chevron:{borderRightWidth:1.5,borderTopWidth:1.5,width:13,height:13,borderColor:'#F4DBB2'},
  track:{flexDirection:'row',alignItems:'center',marginTop:10,marginBottom:12,gap:5},
  point:{width:4,height:3,borderRadius:3,backgroundColor:'#434344'},
  title:{fontFamily:'serif',fontSize:34,lineHeight:43,textAlign:'center',letterSpacing:.4,color:'#FFE9C2',paddingHorizontal:8},
  desc:{fontSize:14,lineHeight:21,color:'#C5C7CB',textAlign:'center',marginTop:4,paddingHorizontal:8},
  tools:{flexDirection:'row',alignItems:'center',justifyContent:'center',marginTop:3},
  tool:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',minHeight:48,paddingHorizontal:10,flexShrink:1},
  icon:{fontSize:19},play:{borderTopWidth:6,borderBottomWidth:6,borderLeftWidth:9,borderColor:'transparent'},
  label:{color:'#ECDABF',fontSize:13,flexShrink:1},guide:{color:'#BBC6CF',fontSize:12,textAlign:'center',marginBottom:7},
  divider:{width:1,height:14,backgroundColor:'#3B342B',marginHorizontal:4},
  enter:{width:'100%',minHeight:51,marginTop:5,alignItems:'center',justifyContent:'center',flexDirection:'row',
    backgroundColor:'#F3D399',borderColor:'#FFECC5',borderWidth:1,borderRadius:28,paddingHorizontal:15,gap:7},
  enterText:{fontSize:16,fontWeight:'600',color:'#160F07',flexShrink:1},
  next:{fontSize:24,color:'#271B0B'},down:{opacity:.68}
});
