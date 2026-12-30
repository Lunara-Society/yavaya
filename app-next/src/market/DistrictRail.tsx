import { type ComponentRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { railArt, railHeight } from './homeBar';
import { Animated, useWindowDimensions, Easing, Pressable, ScrollView, StyleSheet, Text, View,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { tick } from '../hub/feel';
import { S } from '../strings';
import { Sculpture } from './Sculpture';
import { flightOrigin, followDistrict, revealDistrict, slots, strip, wrapStart } from './rail';
import { showcases } from './showcase';


type Props = {
  selected: number | null; live: boolean; follow:boolean; tactile:boolean;
  choose: (id: number, origin: number) => void;
  open: (id: number) => void;
  activity: () => void;
  onSwipeStart: () => void;
};

/** Only a settled drag can switch the wall film. Tap to enter, hold to preview. */
export function DistrictRail({ selected, live, choose, open, activity, follow, tactile, onSwipeStart }: Props) {
  const {fontScale,height}=useWindowDimensions();
  const [width, setWidth] = useState(0);
  const item = width / slots;
  const art = Math.min(item?Math.floor(item*.84):92,railArt(width,height,fontScale)+(height>735?16:0));
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const initial = useRef(revealDistrict(slots, selected));
  const start = useRef<number>(initial.current);
  const position = useRef(initial.current);
  const [visible, setVisible] = useState(initial.current);
  const manual = useRef(false);
  const drift = useRef(new Animated.Value(0)).current;
  const offset = useMemo(() => ({x: initial.current * item, y: 0}), [item]);
  const offsets = useMemo(() =>
    Array.from({length: strip.length - slots + 1}, (_, i) => i * item), [item]);

  const dragging = useRef(false);
  const fallback = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  useLayoutEffect(()=>{
    manual.current=false;
    dragging.current=false;
    return ()=>clearTimeout(fallback.current);
  },[follow,item,selected]);

  // The native strip owns horizontal motion. Derive selection from the
  // settled offset only, never shade a visible tile using a previous offset.
  function scroll(event:NativeSyntheticEvent<NativeScrollEvent>) {
    if(!item)return;
    position.current=event.nativeEvent.contentOffset.x/item;
    if (manual.current && !dragging.current) waitForRest();
  }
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
    const next = revealDistrict(start.current, selected);
    start.current = position.current = next;
    setVisible(next);
    list.current?.scrollTo({x: next * item, animated: false});
  }, [selected, item, follow]);

  function waitForRest() {
    clearTimeout(fallback.current);
    // Some devices send no momentum end for short drags. Wait for the
    // last scroll event, rather than committing in the middle of a fling.
    fallback.current=setTimeout(()=>settle(position.current*item),180);
  }

  function settle(x: number) {
    if (!item || dragging.current || !manual.current) return;
    clearTimeout(fallback.current);
    manual.current=false;
    const next = wrapStart(Math.round(x / item));
    const film = follow && followDistrict(next,selected);
    activity();
    if (film) {
      choose(film.id,film.origin);
      if (live && tactile) tick();
    }
    start.current = position.current = next;
    setVisible(next);
    // Normalize the two seams and any partial snap without a second selection.
    if (Math.abs(x-next*item) > .5) list.current?.scrollTo({x: next * item, animated: false});
  }

  return (
    <View style={[styles.rail,{height:railHeight(fontScale,art)}]} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {item > 0 && <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false}
        contentOffset={offset} bounces={false} overScrollMode="never"
        snapToOffsets={offsets} decelerationRate="fast" disableIntervalMomentum
        scrollEventThrottle={16} directionalLockEnabled onScroll={scroll}
        onScrollBeginDrag={() => {
          clearTimeout(fallback.current);
          dragging.current = manual.current = true;
          onSwipeStart();
        }}
        onScrollEndDrag={event => {
          dragging.current = false;
          position.current=event.nativeEvent.contentOffset.x/item;
          waitForRest();
        }}
        onMomentumScrollBegin={waitForRest}
        onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
        {strip.map((id, index) => {
          const {key, title} = showcases[id];
          const active = selected === id;
          const lift = drift.interpolate({inputRange: [0, 1], outputRange: id % 2 ? [-2.6, .1] : [.1, -2.6]});
          const outside = index < visible || index >= visible + slots;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={title}
              accessibilityHint={S.browseDistricts + ' ' + S.quickDistrict} accessibilityState={{selected: active}}
              importantForAccessibility={outside ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={outside}
              onPress={() => { if (!dragging.current) open(id); }}
              delayLongPress={430} onLongPress={() => { if (!dragging.current) choose(id, flightOrigin(index, position.current)); }}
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
      </ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {width: '100%',backgroundColor:'#000'},
  mark:{width:26,height:2,marginTop:5,borderRadius:1},
  lit:{backgroundColor:'#D4A05A'},
  selected:{color:'#F6D698',fontWeight:'600'},
  tile: {alignItems: 'center', paddingHorizontal: 4},
  neighbor:{opacity:.76,transform:[{scale:.89}]},
  down: {opacity: .65, transform: [{scale: .96}]},
  title: {fontSize: 15, color:'#E4DAD0', maxWidth: '100%',fontWeight:'500'},
});
