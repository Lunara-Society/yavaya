import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated, BackHandler, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View,
} from 'react-native';
import Reanimated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { color, radius, space } from '../design/tokens';
import { S } from '../strings';
import { createDirector, type Selection } from './gesture';
import { useDriver } from '../roxi/useDriver';
import { scene, type Arrival } from './continuity';
import { colors, Miniature } from './Light';
import { Mercadito } from './Mercadito';
import { Guardian } from './Guardian';
import { Presenter } from './Presenter';

type Props = {
  arrival: Arrival;
  reduced: boolean;
  foreground: boolean;
  google: ReactNode;
  greet: () => void;
  finish: () => void;
  interrupt: () => void;
  replay: () => void;
  browse: () => void;
};

function VoiceStatus({ reduced }: { reduced: boolean }) {
  const { state, level, muted, lines, note, phase } = useRoxi();
  const { doing } = useDriver();
  const line = lines.at(-1);
  const glow = useAnimatedStyle(() => ({
    opacity: reduced || muted ? .55 : .42 + level.value * .58,
    transform: [{scaleX: reduced || muted ? 1 : 1 + level.value * 1.41}],
    backgroundColor: state.value === 3 ? '#F4D18D' : '#77E9EB',
  }));
  return (
    <View style={styles.feedback}>
      <Reanimated.View style={[styles.signal, glow]} />
      <Text style={styles.status} numberOfLines={3} accessibilityLiveRegion="polite">
        {note ?? doing ?? (phase === 'starting' ? S.connecting : muted ? S.muted :
          line && line.who !== 'you' ? line.text : S.listening)}
      </Text>
    </View>
  );
}

export function Districts({ arrival, reduced, foreground, google, greet, finish, interrupt, replay, browse }: Props) {
  const insets = useSafeAreaInsets();
  const [direct] = useState(createDirector);
  const { screen } = useDriver();
  const voice = useRoxi();
  const [selected, select] = useState<Selection>(0);
  const [grid, setGrid] = useState(false);
  const [cinema, setCinema] = useState(false);
  const [expanded, expand] = useState(false);
  const [sound, setSound] = useState(true);
  const [requested, request] = useState<Selection>(null);
  const [settled, settle] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const {calling, hand, action} = scene(voice.phase, selected);
  const opening = arrival !== 'open';
  const available = foreground && !screen && !grid && !cinema;
  const live = available && !opening && !reduced && !calling;
  const controls = useRef(new Animated.Value(0)).current;
  const toggleSound = () => { if (sound && !opening) interrupt(); setSound(on => !on); };
  const back = useCallback(() => {
    if (screen || cinema || grid) return false;
    if (calling) voice.end();
    else if (opening) interrupt();
    else if (expanded || requested !== null) { expand(false); request(null); }
    else if (selected !== null) select(null);
    else return false;
    return true;
  }, [screen, cinema, grid, calling, voice.end, opening, interrupt, expanded, requested, selected]);

  useEffect(() => {
    if (cinema || screen || grid) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', back);
    return () => subscription.remove();
  }, [back, cinema, grid, screen]);

  useEffect(() => {
    const fade = Animated.timing(controls, { toValue: opening ? 0 : 1,
      duration: reduced ? 0 : opening ? 140 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [opening, reduced, controls]);

  useEffect(() => {
    if (!voice.note || calling) { setNotice(null); return; }
    setNotice(voice.note);
  }, [voice.note, calling]);

  useEffect(() => {
    if (!notice) return;
    const clear = setTimeout(() => setNotice(null), 6500);
    return () => clearTimeout(clear);
  }, [notice]);
  // A second tap while the object is still arriving queues its expansion, never a different district.
  useEffect(() => {
    if (requested === null || requested !== selected || !settled || calling || opening) return;
    expand(true);
    request(null);
  }, [requested, selected, settled, calling, opening]);
  const enlarged = useCallback(() => {
    if (selected === 0 && expanded && !calling) setCinema(true);
  }, [selected, expanded, calling]);

  const choose = (id: number) => {
    interrupt();
    setNotice(null);
    setGrid(false);
    request(null);
    expand(false);
    if (id !== selected) { select(id); }
    else if (!expanded) request(id);
  };
  const call = () => {
    interrupt();
    request(null);
    expand(false);
    setNotice(null);
    if (calling) voice.end();
    else if (voice.phase === 'unsupported' || google) setNotice(google ? S.signIn : S.unavailable);
    else void voice.start();
  };
  const primary = () => {
    if (calling) return call();
    interrupt();
    if (opening) return;
    if (action === 'products') return browse();
    if (expanded) expand(false);
    else if (selected !== null) request(selected);
    else setGrid(true);
  };
  const label = opening ? S.skip : action === 'products' ? S.enterMarket : expanded ? S.backToDistricts :
    selected === null ? S.districts : S.showDistrict(S.districtNames[selected]);

  return (
    <View style={styles.scene}>
      <View style={styles.header}>
        {google ?? <Text style={styles.brand} maxFontSizeMultiplier={1.2}>YAVAYA</Text>}
        <Pressable accessibilityRole="switch" accessibilityLabel={sound ? S.soundOff : S.soundOn}
          accessibilityState={{ checked: sound }} style={styles.sound} onPress={toggleSound}>
          <View style={[styles.dot, sound && styles.lit]} />
          <Text style={styles.label}>{S.sound}</Text>
        </Pressable>
      </View>
      <Presenter direct={direct} active={available && !opening}
        selected={opening ? null : hand} sound={sound && !calling} reduced={reduced}
        talking={calling} response={voice.lines.at(-1)?.id ?? 0} expanded={expanded}
        onExpanded={enlarged} onReady={settle}
        onObject={() => { if (selected !== null) choose(selected); }}
        portrait={arrival === 'guardian' ? <Guardian active={available} sound={sound} greet={greet} finish={finish} />
          : arrival === 'pending' ? <View style={[StyleSheet.absoluteFill, styles.black]} /> : undefined}
      />
      <View style={styles.space}>
        {calling ? <VoiceStatus reduced={reduced} /> :
        notice ? <View style={styles.feedback}>
          <Text accessibilityLiveRegion="polite" adjustsFontSizeToFit numberOfLines={4} style={styles.status}>{notice}</Text>
          <Pressable onPress={() => setNotice(null)} accessibilityRole="button" style={styles.cancel}>
            <Text style={styles.navigation}>{S.close}</Text>
          </Pressable>
        </View> :
        <Animated.View pointerEvents={opening ? 'none' : 'auto'} accessibilityElementsHidden={opening}
          importantForAccessibility={opening ? 'no-hide-descendants' : 'auto'}
          style={{ opacity: controls, transform:[{translateY:controls.interpolate({inputRange:[0,1],outputRange:[12,0]})}] }}>
          <View style={styles.divider}>
            <Pressable style={styles.listButton} accessibilityRole="button" onPress={() => { interrupt(); setGrid(true); }}>
              <Text style={styles.navigation}>{S.districts}  ›</Text>
            </Pressable>
            <View style={styles.line} />
            {selected === 0 ? (
              <Pressable accessibilityRole="button" onPress={() => choose(0)} style={styles.listButton}>
                <Text style={styles.navigation}>▷  {S.cinema}</Text>
              </Pressable>
            ) : selected !== null ? (
              <Pressable style={styles.listButton} onPress={() => { expand(false); request(null); select(null); }}
                accessibilityRole="button" accessibilityLabel={S.dismissDistrict}>
                <Text numberOfLines={1} adjustsFontSizeToFit style={styles.caption}>
                  {expanded ? S.inspect : S.districtNames[selected] + ' · ' + S.sample}  {S.close}
                </Text>
              </Pressable>
            ) : null}
          </View>
          <View style={styles.deck}>
            {[0,1,2].map(id => (
              <Pressable key={id} accessibilityRole="button" accessibilityLabel={S.districtNames[id]}
                accessibilityState={{selected: selected === id}} onPress={() => choose(id)}
                style={({pressed}) => [styles.tile, pressed && styles.down]}>
                <Miniature id={id} size={60} live={live && selected === id} />
                <View style={[styles.reflection, selected === id && [styles.highlight, { backgroundColor: colors[id], shadowColor: colors[id] }]]} />
                <Text style={[styles.title, selected === id && { color: colors[id] }]} numberOfLines={1} adjustsFontSizeToFit>
                  {S.districtNames[id]}
                </Text>
              </Pressable>
            ))}
          </View>
        </Animated.View>}
      </View>
      <View style={styles.actions}>
        {calling ? <>
          {voice.phase === 'live' && (
            <Pressable style={styles.mic} accessibilityRole="button" onPress={() => voice.setMuted(!voice.muted)}>
              <Text style={styles.navigation} numberOfLines={1} adjustsFontSizeToFit>{voice.muted ? S.unmute : S.mute}</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" style={styles.action} onPress={call}>
            <Text style={styles.actionText}>{S.endCall}</Text>
          </Pressable>
        </> : <>
          <Pressable onPress={call} accessibilityRole="button" accessibilityLabel={S.roxiCall} style={styles.call}>
            <Text style={styles.navigation}>{S.roxiName}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" style={styles.action} onPress={primary}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.actionText}>{label}  ›</Text>
          </Pressable>
          {opening && <Pressable accessibilityRole="button" style={styles.listButton} onPress={() => { interrupt(); browse(); }}>
            <Text style={styles.navigation}>{S.market}</Text>
          </Pressable>}
        </>}
      </View>
      {cinema && <View style={[StyleSheet.absoluteFill,styles.cinema]}>
        <Mercadito autoStart browsing={screen !== null} sound={sound} toggleSound={toggleSound}
          browse={browse} close={() => { expand(false); setCinema(false); }} />
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={styles.action} onPress={browse}>
            <Text style={styles.actionText}>{S.enterMarket}  ›</Text>
          </Pressable>
        </View>
      </View>}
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
            {!reduced && <Pressable accessibilityRole="button" style={styles.replay}
              onPress={() => { setGrid(false); expand(false); request(null); replay(); }}>
              <Text style={styles.navigation}>▷  {S.welcome}</Text>
            </Pressable>}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1, width: '100%', maxWidth: 640, alignSelf: 'center' },
  black: { backgroundColor:'#000' },
  space: { height: 139, justifyContent:'center' },
  cinema: { backgroundColor:'#000', justifyContent:'center', zIndex:10 },
  replay: { minHeight:48, alignItems:'center', justifyContent:'center' },
  actions: { alignItems:'center', flexDirection:'row', gap:12, height:66, justifyContent:'center', paddingHorizontal:16 },
  call: { height:52, width:58, borderRadius:28, borderColor:color.metalSoft, borderWidth:1, justifyContent:'center', alignItems:'center' },
  mic: {flexShrink:1, minHeight:52, justifyContent:'center', paddingHorizontal:12},
  action: { borderRadius:28, flexShrink:1, paddingHorizontal:24, backgroundColor:'#EACB91',
    height:52, justifyContent:'center', alignItems:'center' },
  actionText: { fontSize:16, fontWeight:'600', color:'#0A0908' },
  signal: { height:2, width:57, borderRadius:2, marginBottom:18 },
  feedback: { alignItems:'center', justifyContent:'center', paddingHorizontal:20 },
  status: { textAlign:'center', color:color.text, fontSize:16, lineHeight:22 },
  header: { height:50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  brand: { fontFamily: 'serif', color: '#F1D19A', fontSize: 20, letterSpacing: 5 },
  sound: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: space[2] },
  label: { color: color.textSecondary, fontSize: 13 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: color.metal },
  lit: { backgroundColor: color.metal },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingHorizontal: space[5] },
  listButton: { minHeight: 44, justifyContent: 'center', flexShrink: 1 },
  navigation: { color: '#F6D79E', fontSize: 14, letterSpacing: .55 },
  caption: { color: color.textSecondary, fontSize: 13 },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: color.metalSoft },
  deck: { flexDirection: 'row', justifyContent: 'space-evenly', paddingBottom: 2 },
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
