import { useEffect, useState } from 'react';
import {
  AccessibilityInfo, AppState, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, radius, space } from '../design/tokens';
import { S } from '../strings';
import { createDirector, type Selection } from './gesture';
import { useDriver } from '../roxi/useDriver';
import { colors, Miniature } from './Light';
import { Mercadito } from './Mercadito';
import { Presenter } from './Presenter';

type Props = {
  browsing: boolean;
  firstVisit: boolean;
  browse: () => void;
};

export function Districts({ firstVisit, browsing, browse }: Props) {
  const insets = useSafeAreaInsets();
  const [direct] = useState(createDirector);
  const { screen } = useDriver();
  const covered = browsing || screen !== null;
  const [selected, select] = useState<Selection>(firstVisit ? 0 : null);
  const [grid, setGrid] = useState(false);
  const [cinema, setCinema] = useState(false);
  const [sound, setSound] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let pending = true;
    const app = AppState.addEventListener('change', s => setForeground(s === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', flag => {
      pending = false;
      setReduced(flag);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(flag => {
      if (pending) setReduced(flag);
    }).catch(() => { if (pending) setReduced(true); });
    return () => { pending = false; app.remove(); motion.remove(); };
  }, []);

  useEffect(() => {
    if (cinema || selected === null) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => { select(null); return true; });
    return () => back.remove();
  }, [cinema, selected]);

  const choose = (id: number) => {
    setGrid(false);
    if (id !== selected) select(id);
    else if (id === 0) setCinema(true);
    else select(null);
  };
  const live = foreground && !covered && !grid && reduced === false;
  const toggleSound = () => setSound(on => !on);

  if (cinema) return (
    <Mercadito autoStart browsing={covered} sound={sound} toggleSound={toggleSound}
      browse={browse} close={() => setCinema(false)} />
  );

  return (
    <View style={styles.scene}>
      <View style={styles.header}>
        <Text style={styles.brand} maxFontSizeMultiplier={1.2}>YAVAYA</Text>
        <Pressable accessibilityRole="switch" accessibilityLabel={sound ? S.soundOff : S.soundOn}
          accessibilityState={{ checked: sound }} style={styles.sound} onPress={toggleSound}>
          <View style={[styles.dot, sound && styles.lit]} />
          <Text style={styles.label}>{S.sound}</Text>
        </Pressable>
      </View>
      <Presenter direct={direct} active={foreground && !covered && !grid && reduced !== null} selected={reduced === null ? null : selected} sound={sound}
        reduced={reduced !== false} onObject={() => { if (selected !== null) choose(selected); }} />
      <View style={styles.divider}>
        <Pressable style={styles.listButton} accessibilityRole="button" onPress={() => setGrid(true)}>
          <Text style={styles.navigation}>{S.districts}  ›</Text>
        </Pressable>
        <View style={styles.line} />
        {selected === 0 ? (
          <Pressable accessibilityRole="button" onPress={() => setCinema(true)} style={styles.listButton}>
            <Text style={styles.navigation}>▷  {S.cinema}</Text>
          </Pressable>
        ) : selected !== null ? (
          <Pressable style={styles.listButton} onPress={() => select(null)}
            accessibilityRole="button" accessibilityLabel={S.dismissDistrict}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={styles.caption}>
              {S.districtNames[selected]} · {S.sample}  {S.close}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View style={styles.deck}>
        {[0,1,2].map(id => (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={S.districtNames[id]}
            accessibilityState={{selected: selected === id}} onPress={() => choose(id)}
            style={({pressed}) => [styles.tile, pressed && styles.down]}>
            <Miniature id={id} size={65} live={live && selected === id} />
            <View style={[styles.reflection, selected === id && [styles.highlight, { backgroundColor: colors[id], shadowColor: colors[id] }]]} />
            <Text style={[styles.title, selected === id && { color: colors[id] }]} numberOfLines={1} adjustsFontSizeToFit>
              {S.districtNames[id]}
            </Text>
          </Pressable>
        ))}
      </View>
      <Modal visible={grid} animationType={reduced ? 'none' : 'fade'} transparent
        onRequestClose={() => setGrid(false)}>
        <View style={[styles.veil, { paddingTop: insets.top + space[2], paddingBottom: insets.bottom + space[2] }]}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text style={styles.sheetTitle} accessibilityRole="header">{S.districts}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={S.backToDistricts} onPress={() => setGrid(false)}
                style={styles.cancel}><Text style={styles.chosen}>{S.close}</Text></Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
              {S.districtNames.map((name, id) => (
                <Pressable key={name} accessibilityRole="button" accessibilityState={{selected: selected === id}}
                  accessibilityLabel={id === 0 ? name : name + ', ' + S.sample}
                  onPress={() => choose(id)} style={({pressed}) => [
                    styles.cell, selected === id && styles.selected, pressed && styles.down,
                  ]}>
                  <Miniature id={id} size={47} />
                  <Text style={styles.cellName}>{name}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space[5] },
  brand: { fontFamily: 'serif', color: '#F1D19A', fontSize: 20, letterSpacing: 5 },
  sound: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: space[2] },
  label: { color: color.textSecondary, fontSize: 13 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: color.metal },
  lit: { backgroundColor: color.metal },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5] },
  listButton: { minHeight: 46, justifyContent: 'center', flexShrink: 1 },
  navigation: { color: '#F6D79E', fontSize: 14, letterSpacing: .55 },
  caption: { color: color.textSecondary, fontSize: 13 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: color.metalSoft },
  deck: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: space[4] },
  tile: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  down: { opacity: .65, transform: [{scale: .96}] },
  reflection: { height: 3, width: 52, borderRadius: 26, backgroundColor: color.hairline, marginBottom: 6 },
  highlight: { shadowOpacity: .8, shadowRadius: 5 },
  title: { fontFamily: 'serif', fontSize: 16, color: color.text },
  chosen: { color: '#FFE2A5' },
  veil: { flex: 1, backgroundColor: 'rgba(0,0,0,.88)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  sheet: { width: '100%', maxWidth: 530, maxHeight: '100%', backgroundColor: '#0A0C11', borderRadius: 24, paddingVertical: 14,
    borderWidth: 1, borderColor: color.metalSoft },
  sheetTitle: { color: '#F1D19A', fontFamily: 'serif', fontSize: 26 },
  cancel: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', padding: 8 },
  cell: { width: '33.33%', padding: 6, alignItems: 'center', borderRadius: radius.panel, borderWidth: 1, borderColor: 'transparent', gap: 5 },
  selected: { backgroundColor: '#211D16', borderColor: color.metalSoft },
  cellName: { color: color.text, fontSize: 13, textAlign: 'center' },
});
