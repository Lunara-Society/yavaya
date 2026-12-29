import { type ComponentRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { railArt, railHeight } from './homeBar';
import { Animated, useWindowDimensions, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, Vibration, View,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { S } from '../strings';
import { Sculpture } from './Sculpture';
import { flightOrigin, followDistrict, order, revealDistrict, slots, strip, wrapStart } from './rail';
import { showcases } from './showcase';


type Props = {
  selected: number | null; live: boolean; follow:boolean;
  choose: (id: number, origin: number) => void;
  open: (id: number) => void;
  activity: () => void;
};

/** Only a settled drag can switch the wall film. Tap to enter, hold to preview. */
export function DistrictRail({ selected, live, choose, open, activity, follow }: Props) {
  const {fontScale,height}=useWindowDimensions();
  const [width, setWidth] = useState(0);
  const item = width / slots;
  const art = Math.min(item?Math.floor(item*.84):92,railArt(width,height,fontScale)+(height>735?16:0));
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const initial = useRef(revealDistrict(slots, selected));
  const start = useRef<number>(initial.current);
  const position = useRef(initial.current);
  const from = useRef<number | null>(null);
  const x = useRef(new Animated.Value(0)).current;
  const drift = useRef(new Animated.Value(0)).current;
  const offset = useMemo(() => ({x: initial.current * item, y: 0}), [item]);
  const offsets = useMemo(() =>
    Array.from({length: strip.length - slots + 1}, (_, i) => i * item), [item]);
  const lastSelection = useRef(selected);
  const lastWidth = useRef(0);
  const dragging = useRef(false);
  const fallback = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useLayoutEffect(()=>{
    from.current=null;
    return ()=>clearTimeout(fallback.current);
  },[follow,item,selected]);

  const scroll = useMemo(() => Animated.event(
    [{ nativeEvent: { contentOffset: { x } } }], {
      useNativeDriver: true,
      listener: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!item) return;
        position.current = event.nativeEvent.contentOffset.x / item;
        start.current = Math.round(position.current);
      },
    }), [item, x]);
  useEffect(() => {
    if (!live) { drift.setValue(0); return; }
    const move = (toValue: number) => Animated.timing(drift, {
      toValue, duration: 2240, easing: Easing.inOut(Easing.sin), isInteraction: false, useNativeDriver: true,
    });
    const animation = Animated.loop(Animated.sequence([move(1), move(0)]));
    animation.start();
    return () => animation.stop();
  }, [live, drift]);

  useLayoutEffect(() => {
    if (!item) return;
    const next = selected === lastSelection.current ? start.current : revealDistrict(start.current, selected);
    lastSelection.current = selected;
    if (next !== start.current || lastWidth.current !== width) {
      start.current = position.current = next;
      x.setValue(next * item);
      lastWidth.current = width;
      list.current?.scrollTo({x: next * item, animated: false});
    }
  }, [selected, width, item, x]);

  function settle(x: number) {
    clearTimeout(fallback.current);
    if (!item) return;
    const index = Math.round(x / item);
    const next = wrapStart(index);
    if (from.current !== null) {
      activity();
      const film=follow && followDistrict(from.current,next,selected);
      if(film)choose(film.id,film.origin);
      if (live && Platform.OS === 'android' && wrapStart(from.current) !== next) Vibration.vibrate(8);
    }
    from.current = null;
    start.current = position.current = next;
    dragging.current = false;
    // The two ends show identical cells. Jump only after native scrolling has stopped.
    if (next !== index) list.current?.scrollTo({x: next * item, animated: false});
  }

  return (
    <View style={[styles.rail,{height:railHeight(fontScale,art)}]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {item > 0 && <Animated.ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false}
        contentOffset={offset} bounces={false} overScrollMode="never"
        snapToOffsets={offsets} decelerationRate="fast" disableIntervalMomentum
        scrollEventThrottle={16} directionalLockEnabled onScroll={scroll}
        onScrollBeginDrag={() => {
          clearTimeout(fallback.current);
          dragging.current = true; from.current = start.current;
        }}
        onScrollEndDrag={() => {
          dragging.current = false;
          // A short drag ending exactly on a snap may have no momentum event.
          fallback.current=setTimeout(()=>settle(position.current*item),180);
        }}
        onMomentumScrollBegin={()=>clearTimeout(fallback.current)}
        onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
        {strip.map((id, index) => {
          const {key, title} = showcases[id];
          const active = selected === id;
          const center = (index - 1) * item;
          const distance = (outputRange: number[]) => x.interpolate({
            inputRange: [center - 2 * item, center - item, center, center + item, center + 2 * item],
            outputRange, extrapolate: 'clamp',
          });
          const angle = x.interpolate({ inputRange: [center - 1.6 * item, center, center + 1.6 * item],
            outputRange: ['-14deg', '0deg', '14deg'], extrapolate: 'clamp' });
          const lift = drift.interpolate({inputRange: [0, 1], outputRange: id % 2 ? [-2.6, .1] : [.1, -2.6]});
          const clone = index < slots || index >= slots + order.length;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={title}
              accessibilityHint={S.browseDistricts + ' ' + S.quickDistrict} accessibilityState={{selected: active}}
              importantForAccessibility={clone ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={clone}
              onPress={() => { if (!dragging.current) open(id); }}
              delayLongPress={430} onLongPress={() => { if (!dragging.current) choose(id, flightOrigin(index, position.current)); }}
              style={({pressed}) => [styles.tile, {width: item}, pressed && styles.down]}>
              <Animated.View pointerEvents="none" style={{height: art + 2, justifyContent: 'flex-end',
                opacity: live ? distance([.34,.97,1,.97,.34]) : 1,
                transform: live ? [{perspective: 440}, {rotateY: angle}, {translateY: lift},
                  {scale: distance([.78,.94,1,.94,.78])}] : undefined}}>
                <Sculpture id={id} size={art}/>
              </Animated.View>
              <Text style={[styles.title, active && styles.selected]} numberOfLines={1} adjustsFontSizeToFit>
                {key === 'salud' ? S.healthShort : title}
              </Text>
              <View style={[styles.mark,active&&styles.lit]}/>
            </Pressable>
          );
        })}
      </Animated.ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {width: '100%',backgroundColor:'#000'},
  mark:{width:26,height:2,marginTop:5,borderRadius:1},
  lit:{backgroundColor:'#D4A05A'},
  selected:{color:'#F6D698',fontWeight:'600'},
  tile: {alignItems: 'center', paddingHorizontal: 4},
  down: {opacity: .65, transform: [{scale: .96}]},
  title: {fontSize: 15, color:'#E4DAD0', maxWidth: '100%',fontWeight:'500'},
});
