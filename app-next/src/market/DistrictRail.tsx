import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { railArt, railHeight } from './homeBar';
import { Animated, useWindowDimensions, Easing, Pressable, StyleSheet, Text, View,
  type GestureResponderEvent } from 'react-native';
import { tick } from '../hub/feel';
import { S } from '../strings';
import { Sculpture } from './Sculpture';
import { flightOrigin, followDistrict, horizontalDrag, railSteps, reach, revealDistrict, slots, strip, wrapStart } from './rail';
import { showcases } from './showcase';


type Props = {
  selected: number | null; live: boolean; follow:boolean; tactile:boolean;
  choose: (id: number, origin: number) => void;
  open: (id: number, at?: {x:number;y:number}) => void;
  activity: () => void;
  onSwipeStart: () => void;
};

/** Only a released drag can switch the wall film. Tap to enter, hold to preview. */
export function DistrictRail({ selected, live, choose, open, activity, follow, tactile, onSwipeStart }: Props) {
  const {fontScale,height}=useWindowDimensions();
  const [width, setWidth] = useState(0);
  const item = width / slots;
  const art = Math.min(item?Math.floor(item*.84):92,railArt(width,height,fontScale)+(height>735?16:0));
  const [visible, setVisible] = useState(()=>revealDistrict(slots,selected));
  const start=useRef(visible);
  const down=useRef<{x:number;y:number}|null>(null);
  const dragging=useRef(false);
  const held=useRef(false);
  const drift = useRef(new Animated.Value(0)).current;
  const offset=useRef(new Animated.Value(0)).current;

  // Measure the gesture on the stationary viewport. Native snapping
  // sometimes returns to the original cell after a full swipe on Android.
  function distance({nativeEvent:e}:GestureResponderEvent) {
    const touch=e.changedTouches?.[0] ?? e;
    const origin=down.current;
    return origin ? {dx:touch.pageX-origin.x,dy:touch.pageY-origin.y} : {dx:0,dy:0};
  }

  function resetPosition() {
    offset.stopAnimation();
    offset.setValue(-start.current*item);
  }

  // Outside selections (grid, long press, restored district) and rotation
  // cancel a pending gesture. A selection from this row already has a target.
  useLayoutEffect(()=>{
    down.current=null;
    dragging.current=false;
    resetPosition();
    return ()=>offset.stopAnimation();
  },[item,follow,offset]);
  useLayoutEffect(()=>{
    const next=revealDistrict(start.current,selected);
    if (next===start.current) return;
    down.current=null;
    dragging.current=false;
    start.current=next;
    setVisible(next);
    resetPosition();
  },[selected]);

  useEffect(() => {
    if (!live) { drift.setValue(0); return; }
    const move = (toValue: number) => Animated.timing(drift, {
      toValue, duration: 2240, easing: Easing.inOut(Easing.sin), isInteraction: false, useNativeDriver: true,
    });
    const animation = Animated.loop(Animated.sequence([move(1), move(0)]));
    animation.start();
    return () => animation.stop();
  }, [live, drift]);

  function settle(steps:number) {
    dragging.current=false;
    down.current=null;
    const target=start.current+steps;
    const next=wrapStart(target);
    start.current=next;
    setVisible(next);
    const film=steps && follow && followDistrict(next,selected);
    activity();
    if (film) {
      choose(film.id,film.origin);
      if (live && tactile) tick();
    }
    if (!live) {resetPosition();return;}
    // Travel to the adjacent copy at the seam, then move to the identical
    // real cells. Never issue a second selection from animation completion.
    Animated.timing(offset,{toValue:-target*item,duration:150,
      easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false})
      .start(({finished})=>{
        if (finished && target!==next && start.current===next) offset.setValue(-next*item);
      });
  }

  return (
    <View style={[styles.rail,{height:railHeight(fontScale,art)}]}
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      onStartShouldSetResponderCapture={({nativeEvent:e})=>{
        if (e.touches.length!==1) {down.current=null;return false;}
        held.current=false;
        resetPosition();
        down.current={x:e.pageX,y:e.pageY};
        return false;
      }}
      onMoveShouldSetResponderCapture={event=>{
        const {dx,dy}=distance(event);
        return item>0 && !held.current && event.nativeEvent.touches.length===1 && horizontalDrag(dx,dy);
      }}
      onResponderGrant={()=>{
        dragging.current=true;
        onSwipeStart();
        return true;
      }}
      onResponderMove={event=>{
        if (!dragging.current || !down.current) return;
        const {dx}=distance(event);
        offset.setValue(-start.current*item+Math.max(-reach*item,Math.min(reach*item,dx)));
      }}
      onResponderRelease={event=>{
        if (!dragging.current) return;
        const {dx,dy}=distance(event);
        settle(railSteps(dx,dy,item));
      }}
      onResponderTerminate={()=>{if(dragging.current)settle(0);}}>
      {item>0 && <Animated.View style={{flexDirection:'row',width:item*strip.length,
        transform:[{translateX:offset}]}}>
        {strip.map((id, index) => {
          const {key, title} = showcases[id];
          const active = selected === id;
          const lift = drift.interpolate({inputRange: [0, 1], outputRange: id % 2 ? [-2.6, .1] : [.1, -2.6]});
          const outside = index < visible || index >= visible + slots;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={title}
              accessibilityHint={S.browseDistricts + ' ' + S.quickDistrict} accessibilityState={{selected: active}}
              importantForAccessibility={outside ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={outside}
              accessibilityActions={outside?undefined:[{name:'previous',label:S.previousDistrict},{name:'next',label:S.nextDistrict}]}
              onAccessibilityAction={({nativeEvent:{actionName}})=>{
                if (actionName==='next'||actionName==='previous') {
                  onSwipeStart();
                  settle(actionName==='next'?1:-1);
                }
              }}
              // A preview moves the row beneath the held finger. Its release
              // must never activate the new neighbour in the original slot.
              onPress={({nativeEvent:e}) => {
                if (!dragging.current && !held.current) open(id,live?{x:e.pageX,y:e.pageY}:undefined);
              }}
              delayLongPress={430} onLongPress={() => {
                if (dragging.current) return;
                held.current=true;
                choose(id, flightOrigin(index, start.current));
              }}
              style={({pressed}) => [styles.tile, {width: item}, pressed && styles.down]}>
              <Animated.View pointerEvents="none" style={{height: art + 2, justifyContent: 'flex-end',
                transform: live ? [{translateY: lift}] : undefined}}>
                <View style={!active && styles.neighbor}><Sculpture id={id} size={art}/></View>
              </Animated.View>
              <Text style={[styles.title, active && styles.selected]} numberOfLines={1} adjustsFontSizeToFit>
                {key === 'salud' ? S.healthShort : title}
              </Text>
              <View style={[styles.mark,active&&styles.lit]}/>
            </Pressable>
          );
        })}
      </Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {width: '100%',overflow:'hidden',backgroundColor:'#000'},
  mark:{width:26,height:2,marginTop:5,borderRadius:1},
  lit:{backgroundColor:'#D4A05A'},
  selected:{color:'#F6D698',fontWeight:'600'},
  tile: {alignItems: 'center', paddingHorizontal: 4},
  neighbor:{opacity:.76,transform:[{scale:.89}]},
  down: {opacity: .65, transform: [{scale: .96}]},
  title: {fontSize: 15, color:'#E4DAD0', maxWidth: '100%',fontWeight:'500'},
});
