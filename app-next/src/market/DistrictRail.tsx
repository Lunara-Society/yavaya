import { type ComponentRef, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { color } from '../design/tokens';
import { S } from '../strings';
import { colors, Miniature } from './Light';
import { order, revealDistrict, slots, strip, wrapStart } from './rail';
import { showcases } from './showcase';

type Props = { selected: number | null; live: boolean; choose: (id: number) => void };

/** A horizontal drag browses only. A tap sends the district's original ID to Roxi. */
export function DistrictRail({ selected, live, choose }: Props) {
  const [width, setWidth] = useState(0);
  const item = width / slots;
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const initial = useRef(revealDistrict(slots, selected));
  const start = useRef<number>(initial.current);
  const offset = useMemo(() => ({x: initial.current * item, y: 0}), [item]);
  const offsets = useMemo(() =>
    Array.from({length: strip.length - slots + 1}, (_, i) => i * item), [item]);
  const lastSelection = useRef(selected);
  const lastWidth = useRef(0);
  const dragging = useRef(false);

  useLayoutEffect(() => {
    if (!item) return;
    const next = selected === lastSelection.current ? start.current : revealDistrict(start.current, selected);
    lastSelection.current = selected;
    if (next !== start.current || lastWidth.current !== width) {
      start.current = next;
      lastWidth.current = width;
      list.current?.scrollTo({x: next * item, animated: false});
    }
  }, [selected, width, item]);

  function settle(x: number) {
    const index = Math.round(x / item);
    const next = wrapStart(index);
    start.current = next;
    dragging.current = false;
    // The two ends show identical cells. Jump only after native scrolling has stopped.
    if (next !== index) list.current?.scrollTo({x: next * item, animated: false});
  }

  return (
    <View style={styles.rail} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
      {item > 0 && <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false}
        contentOffset={offset} bounces={false} overScrollMode="never"
        snapToOffsets={offsets} decelerationRate="fast" disableIntervalMomentum
        scrollEventThrottle={32} directionalLockEnabled
        onScrollBeginDrag={() => { dragging.current = true; }}
        onScroll={event => {
          start.current = Math.round(event.nativeEvent.contentOffset.x / item);
        }}
        onScrollEndDrag={() => { dragging.current = false; }}
        onMomentumScrollEnd={event => settle(event.nativeEvent.contentOffset.x)}>
        {strip.map((id, index) => {
          const {key, title} = showcases[id];
          const active = selected === id;
          const clone = index < slots || index >= slots + order.length;
          return (
            <Pressable key={index} accessibilityRole="button" accessibilityLabel={title}
              accessibilityHint={S.browseDistricts} accessibilityState={{selected: active}}
              importantForAccessibility={clone ? 'no-hide-descendants' : 'auto'} accessibilityElementsHidden={clone}
              onPress={() => { if (!dragging.current) choose(id); }}
              style={({pressed}) => [styles.tile, {width: item}, pressed && styles.down]}>
              <Miniature id={id} size={60} live={live && active} />
              <View style={[styles.reflection, active && {backgroundColor: colors[id], shadowColor: colors[id]}]} />
              <Text style={[styles.title, active && {color: colors[id]}]} numberOfLines={1} adjustsFontSizeToFit>
                {key === 'salud' ? S.healthShort : title}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  rail: {width: '100%', height: 95},
  tile: {alignItems: 'center', paddingHorizontal: 4},
  down: {opacity: .65, transform: [{scale: .96}]},
  title: {fontFamily: 'serif', fontSize: 16, color: color.text, maxWidth: '100%'},
  reflection: {height: 3, width: 52, borderRadius: 26, backgroundColor: color.hairline, marginBottom: 6},
});
