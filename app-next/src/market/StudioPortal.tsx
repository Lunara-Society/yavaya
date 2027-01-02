import {useLayoutEffect,useRef,useState} from 'react';
import {Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Circle,Defs,LinearGradient,Path,Rect,Stop} from 'react-native-svg';

// A single hand-drawn seam. The two halves part inside the existing film
// bounds. The native compositor moves them, with no JS tick or video layer.
const vein='M81 0 Q78 8 83 20 T86 37 L84 44 Q79 55 83 70 T80 100';
function Rim({tone,reverse}:{tone:string;reverse:boolean}) {
  return <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
    <Defs>
      <LinearGradient id="rim" x1="0%" y1="0%" x2="100%" y2="0%">
        <Stop offset="0" stopColor="#050403" stopOpacity=".98"/>
        <Stop offset="0.58" stopColor="#070506" stopOpacity=".93"/>
        <Stop offset="0.78" stopColor={tone} stopOpacity=".23"/>
        <Stop offset="0.832" stopColor="#FFE1A4" stopOpacity=".75"/>
        <Stop offset="1" stopColor={tone} stopOpacity="0"/>
      </LinearGradient>
    </Defs>
    <Rect width="100" height="100" fill="url(#rim)"/>
    <Path d={vein} stroke={tone} strokeWidth="4" strokeOpacity=".58" fill="none"/>
    <Path d={vein} stroke="#FFF0C9" strokeWidth="1.2" fill="none"/>
    <Path d={reverse?'M79 6 Q72 25 85 35M82 73L77 85L79 95':'M86 38Q89 55 81 63M82 16L77 24L83 29'}
      stroke={tone} strokeWidth=".75" fill="none"/>
  </Svg>;
}

// Key this component to the district. Pausing, scrolling or returning from
// a tool must not replay a reveal over the current selection.
export function WallReveal({motion,tone}:{motion:boolean;tone:string}) {
  const [mounted,setMounted]=useState(motion);
  const phase=useRef(new Animated.Value(0)).current;
  useLayoutEffect(()=>{
    if (!mounted) return;
    if (!motion) {setMounted(false);return;}
    const reveal=Animated.timing(phase,{toValue:1,duration:590,easing:Easing.inOut(Easing.cubic),
      useNativeDriver:true,isInteraction:false});
    reveal.start(({finished})=>{if(finished)setMounted(false);});
    return ()=>reveal.stop();
  },[mounted,motion,phase]);
  if (!mounted || !motion) return null;
  const scaleX=phase.interpolate({inputRange:[0,1],outputRange:[1,.02]});
  const opacity=phase.interpolate({inputRange:[0,.12,.72,1],outputRange:[.66,.92,.52,0]});
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" importantForAccessibility="no-hide-descendants">
    <Animated.View style={[s.wing,s.left,{opacity,transform:[{scaleX}]}]}>
      <Rim tone={tone} reverse={false}/>
    </Animated.View>
    <Animated.View style={[s.wing,s.right,{opacity,transform:[{scaleX}]}]}>
      <View style={s.turn}><Rim tone={tone} reverse/></View>
    </Animated.View>
  </View>;
}

// Traces sit in the two unused wings of the glass. One native clock moves
// the pair without polling the video or redrawing the SVG on every frame.
export function GlassOrbit({tone,motion}:{tone:string;motion:boolean}) {
  const time=useRef(new Animated.Value(0)).current;
  useLayoutEffect(()=>{
    if (!motion) return;
    const orbit=Animated.loop(Animated.timing(time,{toValue:1,duration:5200,
      easing:Easing.linear,isInteraction:false,useNativeDriver:true}));
    orbit.start();
    return ()=>orbit.stop();
  },[motion,time]);
  const travel=time.interpolate({inputRange:[0,.25,.5,.75,1],outputRange:[0,10,0,-10,0]});
  const light=time.interpolate({inputRange:[0,.5,1],outputRange:[.56,1,.56]});
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    {[false,true].map(reverse=><View key={String(reverse)} style={[s.trace,reverse?{right:0,transform:[{scaleX:-1}]}:{left:0}]}>
      <Svg width="100%" height="100%" viewBox="0 0 70 160" preserveAspectRatio="none" fill="none">
        <Path d="M65 7H33L11 29V131L33 153H65 M46 14H35L20 30V52M20 108V130L35 146H46"
          stroke={tone} strokeOpacity=".63" strokeWidth="1.3"/>
        <Path d="M8 68V92 M27 10H12 M27 150H12" stroke="#FFDE97" strokeWidth="2.1"/>
        <Path d="M69 22A70 70 0 0 0 69 138 M69 32A60 60 0 0 0 69 128"
          stroke={tone} strokeWidth="1.7" strokeDasharray="1.5 5"/>
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill,{opacity:light,transform:[{translateY:travel}]}]}>
        <Svg width="100%" height="100%" viewBox="0 0 70 160" preserveAspectRatio="none">
          <Path d="M11 80H50" stroke={tone} strokeWidth="1.6"/>
          <Circle cx="39" cy="80" r="10" fill={tone} opacity=".24"/>
          <Circle cx="39" cy="80" r="4" fill={tone}/>
          <Circle cx="39" cy="80" r="1.8" fill="#FFF5E1"/>
        </Svg>
      </Animated.View>
    </View>)}
  </View>;
}

export function FocusRing({size,tone}:{size:number;tone:string}) {
  const phase=useRef(new Animated.Value(0)).current;
  const [done,finish]=useState(false);
  useLayoutEffect(()=>{
    const pick=Animated.timing(phase,{toValue:1,duration:790,easing:Easing.out(Easing.quad),
      useNativeDriver:true,isInteraction:false});
    pick.start(({finished})=>{if(finished)finish(true);});
    return ()=>pick.stop();
  },[phase]);
  if (done) return null;
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" style={s.center}>
    <Animated.View style={{width:size,height:size,
      opacity:phase.interpolate({inputRange:[0,.22,.7,1],outputRange:[0,.9,.65,0]}),
      transform:[{scale:phase.interpolate({inputRange:[0,.65,1],outputRange:[1.24,.98,1]})},
        {rotate:phase.interpolate({inputRange:[0,.8,1],outputRange:['-34deg','0deg','0deg']})}]}}>
      <Svg viewBox="0 0 180 180" width="100%" height="100%" fill="none">
        <Circle cx="90" cy="90" r="78" stroke={tone} strokeOpacity=".52" strokeWidth=".65"/>
        <Circle cx="90" cy="90" r="84" stroke="#FFE6B5" strokeWidth="3" strokeDasharray={[.65,5.95]}/>
        <Path d="M31 52A70 70 0 0 1 77 21 M149 128A70 70 0 0 1 103 159 M62 154A70 70 0 0 1 21 104 M118 26A70 70 0 0 1 159 76"
          stroke={tone} strokeWidth="1.6" strokeLinecap="round"/>
        <Path d="M90 2V19M90 161V178M2 90H19M161 90H178" stroke="#FFF2CC" strokeWidth="1.4"/>
      </Svg>
    </Animated.View>
  </View>;
}

const s=StyleSheet.create({
  trace:{position:'absolute',width:'22%',height:'100%'},
  center:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},
  wing:{position:'absolute',width:'60%',height:'100%',top:0},
  left:{left:0,transformOrigin:'left center'},
  right:{right:0,transformOrigin:'right center'},
  turn:{...StyleSheet.absoluteFill,transform:[{scaleX:-1}]},
});
