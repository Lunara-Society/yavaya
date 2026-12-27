import { type ComponentRef, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { railArt, railHeight } from './homeBar';
import { Animated, useWindowDimensions, Easing, Platform, Pressable, ScrollView, StyleSheet, Text, Vibration, View,
  type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { color } from '../design/tokens';
import { S } from '../strings';
import { colors, Miniature } from './Light';
import { flightOrigin, order, revealDistrict, slots, strip, wrapStart } from './rail';
import { showcases } from './showcase';

const gleam = require('../../assets/districts/nexus/star.png');
type Props = {
  selected: number | null; live: boolean;
  choose: (id: number, origin: number) => void;
  open: (id: number) => void;
  activity: () => void;
};

/** A horizontal drag browses only. A tap sends the district's original ID to Roxi. */
export function DistrictRail({ selected, live, choose, open, activity }: Props) {
  const {fontScale,height}=useWindowDimensions();
  const [width, setWidth] = useState(0);
  const item = width / slots;
  const art = railArt(width, height, fontScale);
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
    const index = Math.round(x / item);
    const next = wrapStart(index);
    if (from.current !== null) {
      activity();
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
        onScrollBeginDrag={() => { dragging.current = true; from.current = start.current; }}
        onScrollEndDrag={() => { dragging.current = false; }}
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
              onPress={() => { if (!dragging.current) choose(id, flightOrigin(index, position.current)); }}
              delayLongPress={430} onLongPress={() => { if (!dragging.current) open(id); }}
              style={({pressed}) => [styles.tile, {width: item}, pressed && styles.down]}>
              <Animated.View pointerEvents="none" style={{height: art + 2, justifyContent: 'flex-end',
                opacity: live ? distance([.34,.97,1,.97,.34]) : 1,
                transform: live ? [{perspective: 440}, {rotateY: angle}, {translateY: lift},
                  {scale: distance([.78,.94,1,.94,.78])}] : undefined}}>
                <View style={key === 'yavayago' ? styles.rider : undefined}>
                  <Miniature id={id} size={art} live={live && active && !clone} />
                </View>
              </Animated.View>
              <Animated.Image pointerEvents="none" source={gleam} fadeDuration={0} resizeMode="stretch"
                style={[styles.gleam, {top:art-7, tintColor: colors[id], opacity: active ? .68 : .28 }]} />
              <View style={[styles.reflection, active && {backgroundColor: colors[id],width:54}]} />
              <Text style={[styles.title, active && {color: colors[id]}]} numberOfLines={1} adjustsFontSizeToFit>
                {key === 'salud' ? S.healthShort : title}
              </Text>
            </Pressable>
          );
        })}
      </Animated.ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {width: '100%'},
  tile: {alignItems: 'center', paddingHorizontal: 4},
  down: {opacity: .65, transform: [{scale: .96}]},
  title: {fontFamily: 'serif', fontSize: 16, color: color.text, maxWidth: '100%'},
  // Local contrast on the dark rider photograph only. Never change the film or the palm atlas.
  rider: {filter: [{brightness: 1.48}]},
  gleam: {position: 'absolute', width: '89%', height: 19},
  reflection: {height: 2, width: 34, borderRadius: 24, backgroundColor: color.hairline, marginBottom: 4},
});
