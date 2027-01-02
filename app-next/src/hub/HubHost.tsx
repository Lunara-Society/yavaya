import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, StyleSheet, View, useWindowDimensions } from 'react-native';
import { count } from '../alerts/health';
import { Passage } from '../market/Passage';
import { driver } from '../roxi/driver';
import { useDriver } from '../roxi/useDriver';
import { H } from '../words/hubs';
import { goBack, useBackUnder } from './back';
import { useStill } from './feel';
import { Hub } from './Hub';
import { Note, Room } from './kit';
import { obsidian } from './material';
import { ROOMS, TOOLS, type ToolProps } from './registry';
import { RoxiBar } from './RoxiBar';
import { Safe } from './Safe';
import { useTilt } from './senses';

/**
 * The window every district's room and its tools live in. A tool grows out of the slab that was
 * touched and folds back into it, so the member always knows where they came from.
 */
type Box = { x: number; y: number; width: number; height: number };

const GROW_MS = 380;
const FOLD_MS = 240;

export function HubHost({foreground = true,turnModels}: {foreground?: boolean;turnModels:boolean}) {
  const still = useStill();
  const { screen } = useDriver();
  const shown = screen?.kind === 'hub' || screen?.kind === 'tool' ? screen : null;
  const [district, setDistrict] = useState(shown?.district ?? null);
  const from = useRef<Box | null>(null);
  useTilt(foreground && shown !== null && !still);
  useEffect(() => { if (shown) setDistrict(shown.district); }, [shown]);
  const [kind, name] = [shown?.kind, shown?.kind === 'tool' ? shown.tool : shown?.district];
  useEffect(() => { if (kind) count(kind === 'hub' ? 'hub.open' : 'tool.open'); }, [kind, name]);
  const tool = shown?.kind === 'tool' ? shown : null;

  const open = useCallback((id: string, start?: string, box?: Box) => {
    from.current = box ?? null;
    const known = TOOLS[id];
    if (known?.go) return known.go();
    if (known && district) driver.show({ kind: 'tool', district, tool: id, ...(start ? { with: start } : {}) });
  }, [district]);
  // A tool folds back into its room. The question itself has no room, and what was opened from it goes back to it.
  const asking = tool?.tool === 'ask';
  const toRoom = useCallback(() => {
    const from = driver.from();
    if (tool?.fromStudio || asking || from?.kind === 'shop' || from?.kind === 'listing' || (from?.kind === 'tool' && from.tool === 'ask')) return driver.back();
    if (district) driver.show({ kind: 'hub', district }, true);
  }, [asking, district, tool?.fromStudio]);

  const place = shown?.district ?? district;
  if (!place || !ROOMS[place]) return null;
  return (
    <Modal visible={shown !== null} animationType={still ? "none" : "fade"} onRequestClose={() => { if (!goBack()) driver.back(); }} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.window}>
        <RoxiBar />
        <View style={styles.window}>
          {asking || tool?.fromStudio || (tool && (driver.from()?.kind === 'shop' || driver.from()?.kind === 'listing')) ? null : <Safe key={place} place={place} onBack={driver.back}><Hub district={place} turnModels={turnModels} active={foreground && shown !== null && !tool} open={open} onBack={driver.back} /></Safe>}
          {tool ? <Grown key={`${tool.tool}:${tool.with ?? ''}`} from={from.current} onFolded={toRoom}>{(fold) => <Safe place={tool.tool} onBack={fold}><Tool id={tool.tool} district={place} with={tool.with} open={open} onBack={fold} /></Safe>}</Grown> : null}
        </View>
        {!still && shown?.kind==='hub' && <Passage screen={shown}/>}
      </View>
    </Modal>
  );
}

function Tool({ id, ...props }: ToolProps & { id: string }) {
  const Screen = TOOLS[id]?.screen?.();
  if (Screen) return <Screen {...props} />;
  return <Room title={H.close} onBack={props.onBack}><Note>{H.failed}</Note></Room>;
}

function Grown({ from, onFolded, children }: { from: Box | null; onFolded: () => void; children: (fold: () => void) => ReactNode }) {
  const window = useWindowDimensions();
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  const folding = useRef(false);
  const start = from ?? { x: 0, y: window.height * 0.12, width: window.width, height: window.height };
  useEffect(() => {
    if (still) { at.setValue(1); return undefined; }
    const grow = Animated.timing(at, { toValue: 1, duration: GROW_MS, easing: Easing.bezier(0.2, 0.9, 0.2, 1), useNativeDriver: true });
    grow.start();
    return () => grow.stop();
  }, [at, still]);
  const fold = useCallback(() => {
    if (folding.current) return;
    folding.current = true;
    if (still) return onFolded();
    Animated.timing(at, { toValue: 0, duration: FOLD_MS, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(onFolded);
  }, [at, onFolded, still]);
  // For a tool that fills the screen without being a page of the kit: the phone's back folds it too, instead of making it vanish.
  useBackUnder(fold);
  const between = (a: number, b: number) => at.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, obsidian, {
        borderRadius: 0,
        transform: [
          { translateX: between(start.x + start.width / 2 - window.width / 2, 0) },
          { translateY: between(start.y + start.height / 2 - window.height / 2, 0) },
          { scaleX: between(start.width / window.width, 1) },
          { scaleY: between(start.height / window.height, 1) },
        ],
      }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: at.interpolate({ inputRange: [0, 0.45, 1], outputRange: [0, 0, 1] }), transform: [{ translateY: between(18, 0) }] }]}>
        {children(fold)}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ window: { flex: 1, backgroundColor: '#04060A' } });
