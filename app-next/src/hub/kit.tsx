import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, Easing, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { H } from '../words/hubs';
import { useBack } from './back';
import { goOn } from './dictate';
import { press as pressFeel, tap, tick, useStill } from './feel';
import { Icon, type IconName } from './icons';
import { gap, gold, ink, obsidian, recess, sheen, smoked, words } from './material';
import { canHear, leaning, loud, useEar } from './senses';

/**
 * The parts every hub and tool is built from. A tool says what it does; how a slab gives under a
 * thumb, how light crosses it, how a number is dialled, is decided once, here.
 */

/** How far down the room the member has scrolled: what the light on each slab follows. */
export const Scroll = createContext<Animated.Value | null>(null);

const RISE_MS = 460;
const RISE_STEP_MS = 55;
const RISE_FROM = 26;
const RISE_TILT = '13deg';
const DEPTH = 900;

/** Arrives from below and stands up, one after another, so the eye is led down the page once. */
export function Rise({ order = 0, children, style }: { order?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useStill();
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { at.setValue(1); return undefined; }
    const arrival = Animated.timing(at, { toValue: 1, duration: RISE_MS, delay: order * RISE_STEP_MS, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true });
    arrival.start();
    return () => arrival.stop();
  }, [at, order, still]);
  return (
    <Animated.View style={[style, {
      opacity: at,
      transform: [{ perspective: DEPTH }, { translateY: at.interpolate({ inputRange: [0, 1], outputRange: [RISE_FROM, 0] }) }, { rotateX: at.interpolate({ inputRange: [0, 1], outputRange: [RISE_TILT, '0deg'] }) }],
    }]}>{children}</Animated.View>
  );
}

const LEAN = 3.2;
const SINK = 0.984;
const SPRING = { stiffness: 260, damping: 22, mass: 0.7, useNativeDriver: true } as const;
const SHEEN_TRAVEL = 1.6;
const SHEEN_LEAN = 0.9;

type SlabProps = { children: ReactNode; onPress?: (box: { x: number; y: number; width: number; height: number }) => void; label?: string; style?: StyleProp<ViewStyle>; disabled?: boolean };

/**
 * A slab of obsidian. Pressed, it leans towards the thumb, because it is resting on something soft.
 * A band of light crosses it as the room scrolls past or the phone is tipped, the way a lamp would show on real glass.
 */
export function Slab({ children, onPress, label, style, disabled = false }: SlabProps) {
  const scroll = useContext(Scroll);
  const still = useStill();
  const [size, setSize] = useState({ width: 1, height: 1, y: 0 });
  const window = useWindowDimensions();
  const view = useRef<ComponentRef<typeof View>>(null);
  const down = useRef(new Animated.Value(0)).current;
  const lean = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const settle = (toValue: number) => Animated.spring(down, { toValue, ...SPRING }).start();
  const light = useMemo(() => {
    if (!scroll || still) return null;
    const passing = scroll.interpolate({ inputRange: [size.y - window.height, size.y + size.height], outputRange: [-size.width * SHEEN_TRAVEL, size.width * SHEEN_TRAVEL], extrapolate: 'clamp' });
    // And as the phone is tipped in the hand.
    return Animated.add(passing, leaning.x.interpolate({ inputRange: [-1, 1], outputRange: [-size.width * SHEEN_LEAN, size.width * SHEEN_LEAN] }));
  }, [scroll, still, size, window.height]);
  const surface = (
    <Animated.View
      style={[obsidian, styles.slab, style, onPress ? {
        transform: [
          { perspective: DEPTH },
          { rotateX: lean.y.interpolate({ inputRange: [-1, 1], outputRange: [`${LEAN}deg`, `${-LEAN}deg`] }) },
          { rotateY: lean.x.interpolate({ inputRange: [-1, 1], outputRange: [`${-LEAN}deg`, `${LEAN}deg`] }) },
          { scale: down.interpolate({ inputRange: [0, 1], outputRange: [1, SINK] }) },
        ],
      } : null]}>
      {light ? (
        <View pointerEvents="none" style={styles.sheenWindow}>
          <Animated.View style={[sheen, StyleSheet.absoluteFill, { transform: [{ translateX: light }] }]} />
        </View>
      ) : null}
      {children}
    </Animated.View>
  );
  const measured = (event: LayoutChangeEvent) => setSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height, y: event.nativeEvent.layout.y });
  if (!onPress) return <View onLayout={measured}>{surface}</View>;
  return (
    <Pressable
      ref={view}
      onLayout={measured}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPressIn={(event) => {
        tap();
        const { locationX, locationY } = event.nativeEvent;
        const side = (value: number, whole: number) => Math.max(-1, Math.min(1, (value / whole) * 2 - 1));
        if (!still) Animated.spring(lean, { toValue: { x: side(locationX, size.width), y: side(locationY, size.height) }, ...SPRING }).start();
        settle(1);
      }}
      onPressOut={() => { settle(0); Animated.spring(lean, { toValue: { x: 0, y: 0 }, ...SPRING }).start(); }}
      onPress={() => view.current?.measureInWindow((x, y, width, height) => onPress({ x, y, width, height }))}>
      {surface}
    </Pressable>
  );
}

/** The one thing to do next. Polished gold, and there is never more than one on a screen. */
export function Gold({ label, onPress, busy = false, disabled = false, icon }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean; icon?: IconName }) {
  const down = useRef(new Animated.Value(0)).current;
  const settle = (toValue: number) => Animated.spring(down, { toValue, ...SPRING }).start();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy}
      onPressIn={() => { pressFeel(); settle(1); }} onPressOut={() => settle(0)} onPress={onPress}>
      <Animated.View style={[gold, styles.button, (disabled || busy) && styles.dim, { transform: [{ translateY: down.interpolate({ inputRange: [0, 1], outputRange: [0, 2] }) }, { scale: down.interpolate({ inputRange: [0, 1], outputRange: [1, 0.988] }) }] }]}>
        {busy ? <ActivityIndicator color={ink.onGold} /> : <>{icon ? <Icon name={icon} size={21} tint={ink.onGold} weight={1.9} /> : null}<Text style={styles.onGold}>{label}</Text></>}
      </Animated.View>
    </Pressable>
  );
}

/** Everything else that can be done from here. */
export function Quiet({ label, onPress, icon, tone = 'plain', disabled = false }: { label: string; onPress: () => void; icon?: IconName; tone?: 'plain' | 'warn'; disabled?: boolean }) {
  const tint = tone === 'warn' ? ink.ember : ink.title;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPressIn={tap} onPress={onPress}
      style={({ pressed }) => [styles.button, styles.quiet, pressed && styles.quietDown, disabled && styles.dim]}>
      {icon ? <Icon name={icon} size={20} tint={tint} /> : null}
      <Text style={[words.body, styles.quietText, { color: tint }]}>{label}</Text>
    </Pressable>
  );
}

/** A sign on smoked glass, with its name under it where there is room: not everybody reads drawings. */
export function Round({ icon, label, under, onPress, on = false, hidden = false }: { icon: IconName; label: string; under?: string; onPress: () => void; on?: boolean; hidden?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: on }} accessibilityElementsHidden={hidden} importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'} disabled={hidden} onPressIn={tap} onPress={onPress} hitSlop={8} style={[under ? styles.named : null, hidden && styles.gone]}>
      <View style={[smoked, styles.back]}><Icon name={icon} tint={on ? ink.gold : ink.title} weight={1.9} /></View>
      {under ? <Text numberOfLines={1} style={styles.under}>{under}</Text> : null}
    </Pressable>
  );
}

/** Something that cannot be taken back asks once more, right where it was touched. */
export function Sure({ label, ask, yes, no, onYes, icon, tone = 'plain' }: { label: string; ask: string; yes: string; no: string; onYes: () => void; icon?: IconName; tone?: 'plain' | 'warn' }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Quiet label={label} icon={icon} tone={tone} onPress={() => setAsking(true)} />;
  return (
    <Note tone={tone}>
      <Text style={words.body}>{ask}</Text>
      <View style={styles.pair}>
        <View style={styles.grow}><Quiet label={no} onPress={() => setAsking(false)} /></View>
        <View style={styles.grow}><Quiet label={yes} tone={tone} onPress={() => { setAsking(false); onYes(); }} /></View>
      </View>
    </Note>
  );
}

/**
 * Where the member writes, or says it out loud: cut into the slab, with a gold line that runs along it while they write, and
 * as far as their voice goes while they speak. Numbers and phones are only written: said aloud they come out wrong.
 */
export function Field({ label, hint, error, style, inputStyle, ...input }: { label: string; hint?: string; error?: string | null; style?: StyleProp<ViewStyle>; inputStyle?: StyleProp<TextStyle> } & Omit<TextInputProps, 'style'>) {
  const line = useRef(new Animated.Value(0)).current;
  const run = (toValue: number) => Animated.timing(line, { toValue, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  const written = useRef('');
  const { listening, problem, start, enough } = useEar((said) => input.onChangeText?.(goOn(written.current, said).slice(0, input.maxLength)));
  const hears = canHear() && !input.keyboardType && input.editable !== false;
  const speak = () => {
    tap();
    if (listening) return enough();
    written.current = input.value ?? '';
    void start();
  };
  const wrong = problem ? H.unheard[problem] : error;
  return (
    <View style={[styles.field, style]}>
      <Text style={words.label}>{label}</Text>
      <View style={[recess, styles.recess]}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="rgba(226,231,242,0.42)"
          cursorColor={ink.gold}
          selectionColor="rgba(221,187,121,0.4)"
          {...input}
          onFocus={(event) => { run(1); input.onFocus?.(event); }}
          onBlur={(event) => { run(0); input.onBlur?.(event); }}
          {...(listening && !input.value ? { placeholder: H.listening } : {})}
          style={[styles.input, input.multiline && styles.tall, hears && styles.heard, inputStyle]}
        />
        {hears ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${listening ? H.enough : H.speak}: ${label}`} hitSlop={5} onPress={speak} style={[styles.mic, listening && gold]}>
            <Icon name={listening ? 'square' : 'mic'} size={20} tint={listening ? ink.onGold : ink.gold} weight={1.9} />
          </Pressable>
        ) : null}
        <Animated.View pointerEvents="none" style={[styles.line, { transform: [{ scaleX: listening ? loud : line }] }]} />
      </View>
      {wrong ? <Text accessibilityLiveRegion="polite" style={[words.label, { color: ink.ember }]}>{wrong}</Text> : hint ? <Text style={words.label}>{hint}</Text> : null}
    </View>
  );
}

type Option<T extends string> = { value: T; label: string; icon?: IconName };

/** Choosing one of a few, or several when `many`. */
export function Choice<T extends string>({ label, options, value, onChange, many }: { label?: string; options: readonly Option<T>[] } & ({ many?: false; value: T | null; onChange: (value: T) => void } | { many: true; value: readonly T[]; onChange: (value: T[]) => void })) {
  const chosen = (item: T) => (many ? (value as readonly T[]).includes(item) : value === item);
  const choose = (item: T) => {
    tap();
    if (!many) return (onChange as (value: T) => void)(item);
    const list = value as readonly T[];
    return (onChange as (value: T[]) => void)(list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);
  };
  return (
    <View style={styles.field}>
      {label ? <Text style={words.label}>{label}</Text> : null}
      <View style={styles.pills}>
        {options.map((option) => {
          const on = chosen(option.value);
          return (
            <Pressable key={option.value} accessibilityRole={many ? 'checkbox' : 'radio'} accessibilityState={many ? { checked: on } : { selected: on }} onPress={() => choose(option.value)} style={[styles.pill, on ? [gold, styles.pillOn] : styles.pillOff]}>
              {option.icon ? <Icon name={option.icon} size={18} tint={on ? ink.onGold : ink.gold} /> : null}
              <Text style={[styles.pillText, { color: on ? ink.onGold : ink.text }]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const STEP = 14;
const LABEL_EVERY = 5;

/**
 * A number, dialled on a ruler that slides under a gold mark. It has weight, it stops on a value and
 * each one is felt, so it can be set by an unsteady hand and without a keyboard.
 */
export function Dial({ label, min, max, step = 1, value, onChange, show = String }: { label: string; min: number; max: number; step?: number; value: number; onChange: (value: number) => void; show?: (value: number) => string }) {
  const [width, setWidth] = useState(0);
  const ruler = useRef<ComponentRef<typeof ScrollView>>(null);
  const count = Math.round((max - min) / step);
  const index = Math.round((value - min) / step);
  const last = useRef(index);
  const own = useRef(false);
  // Set from outside (a button, Roxi): the ruler follows. Set by the finger: it is already there.
  useEffect(() => {
    if (width && !own.current) ruler.current?.scrollTo({ x: index * STEP, animated: false });
    own.current = false;
  }, [index, width]);
  const move = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.max(0, Math.min(count, Math.round(event.nativeEvent.contentOffset.x / STEP)));
    if (next === last.current) return;
    last.current = next;
    own.current = true;
    tick();
    onChange(Number((min + next * step).toFixed(4)));
  };
  const nudge = (by: number) => {
    const next = Math.max(0, Math.min(count, index + by));
    last.current = next;
    tick();
    onChange(Number((min + next * step).toFixed(4)));
  };
  return (
    <View style={styles.field} accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: show(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={(event) => nudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)}>
      <View style={styles.dialTop}>
        <Text style={[words.label, styles.grow]}>{label}</Text>
        <Text style={[words.heading, styles.tabular]}>{show(value)}</Text>
      </View>
      <View style={[recess, styles.dial]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width ? (
          <ScrollView ref={ruler} horizontal showsHorizontalScrollIndicator={false} snapToInterval={STEP} decelerationRate="fast" scrollEventThrottle={16} onScroll={move}
            contentOffset={{ x: index * STEP, y: 0 }} contentContainerStyle={{ paddingHorizontal: width / 2 - STEP / 2 }}>
            {Array.from({ length: count + 1 }, (_, mark) => (
              <View key={mark} style={styles.markCell}>
                <View style={[styles.mark, mark % LABEL_EVERY === 0 && styles.markLong]} />
              </View>
            ))}
          </ScrollView>
        ) : null}
        <View pointerEvents="none" style={styles.index} />
      </View>
    </View>
  );
}

/** On or off, said with a word as well as a colour. */
export function Switch({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void }) {
  const at = useRef(new Animated.Value(value ? 1 : 0)).current;
  useEffect(() => { Animated.spring(at, { toValue: value ? 1 : 0, ...SPRING }).start(); }, [at, value]);
  return (
    <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }} onPress={() => { tap(); onChange(!value); }} style={styles.switchRow}>
      <View style={styles.grow}>
        <Text style={words.body}>{label}</Text>
        {hint ? <Text style={words.label}>{hint}</Text> : null}
      </View>
      <View style={[recess, styles.track]}>
        <Animated.View style={[value ? gold : styles.thumbOff, styles.thumb, { transform: [{ translateX: at.interpolate({ inputRange: [0, 1], outputRange: [0, 24] }) }] }]} />
      </View>
    </Pressable>
  );
}

/** A promise, or a "yes, I read it": a box that fills with gold. */
export function Agree({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => { tap(); onChange(!value); }} style={styles.switchRow}>
      <View style={[value ? gold : recess, styles.box]}>{value ? <Icon name="check" size={18} tint={ink.onGold} weight={2.2} /> : null}</View>
      <Text style={[words.body, styles.grow]}>{label}</Text>
    </Pressable>
  );
}

/** Something to know, set apart by a gold rule: a warning, or what just happened. */
export function Note({ children, tone = 'plain' }: { children: ReactNode; tone?: 'plain' | 'warn' }) {
  return (
    <View style={[styles.note, tone === 'warn' && { borderLeftColor: ink.ember }]} accessibilityLiveRegion="polite">
      {typeof children === 'string' ? <Text style={words.soft}>{children}</Text> : children}
    </View>
  );
}

/** One fact and its value, on one line. */
export function Fact({ name, value }: { name: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={[words.soft, styles.grow]}>{name}</Text>
      <Text style={[words.body, styles.tabular, styles.factValue]}>{value}</Text>
    </View>
  );
}

export function Heading({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={[words.heading, styles.heading]}>{children}</Text>;
}

/** Kept shut until it is wanted, so that a screen begins with one thing to do. */
export function Opens({ label, icon, shut = true, children }: { label: string; icon: IconName; /** Whether it begins shut. */ shut?: boolean; children: ReactNode }) {
  const [shown, setShown] = useState(!shut);
  return shown ? <Rise style={styles.opened}>{children}</Rise> : <Quiet label={label} icon={icon} onPress={() => setShown(true)} />;
}

export function Waiting({ label }: { label?: string }) {
  return <View style={styles.waiting}><ActivityIndicator color={ink.gold} />{label ? <Text style={words.soft}>{label}</Text> : null}</View>;
}

type RoomProps = { accent?: string; title: string; line?: string; onBack: () => void; backLabel?: string; children: ReactNode; footer?: ReactNode; stage?: ReactNode; /** It stays in sight while what is under it scrolls, for when what one changes is seen in it. */ stays?: boolean; action?: ReactNode; keyboard?: boolean; /** When this changes, what is shown is another page: it begins at its top. */ page?: string };

/** One screen: a way back, what it is, what it does, and at most one gold button under the thumb. */
export function Room({ accent, title, line, onBack, backLabel = 'Volver', children, footer, stage, stays = false, action, page }: RoomProps) {
  const insets = useSafeAreaInsets();
  useBack(onBack);
  const scroll = useRef(new Animated.Value(0)).current;
  const paper = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => paper.current?.scrollTo({ y: 0, animated: false }), [page]);
  return (
    <Scroll.Provider value={scroll}>
      <KeyboardAvoidingView behavior="padding" style={styles.room}>
        <View style={[styles.bar, { paddingTop: insets.top + 6 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPressIn={tap} onPress={onBack} hitSlop={8} style={({ pressed }) => [obsidian, styles.back, pressed && styles.quietDown]}>
            <Icon name="back" size={24} tint={ink.title} weight={1.9} />
          </Pressable>
          <View style={styles.grow} />
          {action}
        </View>
        <Animated.ScrollView
          ref={paper}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          stickyHeaderIndices={stage && stays ? [line ? 2 : 1] : undefined}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scroll } } }], { useNativeDriver: true })}
          contentContainerStyle={[styles.page, { paddingBottom: (footer ? 24 : 40) + (footer ? 0 : insets.bottom) }]}>
          <Text accessibilityRole="header" style={[words.title, accent ? {color:accent} : null]}>{title}</Text>
          {line ? <Text style={[words.soft, styles.lead]}>{line}</Text> : null}
          {stage}
          {children}
        </Animated.ScrollView>
        {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </Scroll.Provider>
  );
}

export const styles = StyleSheet.create({
  room: { flex: 1, backgroundColor: '#04060A' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingBottom: 8 },
  back: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  page: { paddingHorizontal: 18, paddingTop: 8, gap },
  lead: { marginTop: -8, maxWidth: 520 },
  footer: { paddingHorizontal: 18, paddingTop: 12, gap: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: ink.line, backgroundColor: '#04060A' },
  slab: { padding: 18, gap: 10, overflow: 'hidden' },
  sheenWindow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden', borderRadius: 22 },
  button: { minHeight: 56, borderRadius: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  onGold: { fontSize: 17, fontWeight: '700', color: ink.onGold, letterSpacing: 0.2, flexShrink: 1, textAlign: 'center' },
  quiet: { borderWidth: 1, borderColor: ink.line, paddingHorizontal: 14 },
  quietText: { flexShrink: 1, textAlign: 'center' },
  quietDown: { backgroundColor: 'rgba(255,231,186,0.07)' },
  dim: { opacity: 0.45 },
  named: { width: 96, alignItems: 'center', gap: 6 },
  under: { fontSize: 13, lineHeight: 17, color: '#E3DCCD' },
  gone: { opacity: 0 },
  field: { gap: 8 },
  recess: { overflow: 'hidden' },
  input: { minHeight: 54, paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, color: ink.text },
  tall: { minHeight: 118, textAlignVertical: 'top' },
  heard: { paddingRight: 54 },
  mic: { position: 'absolute', right: 7, bottom: 7, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  line: { position: 'absolute', left: 14, right: 14, bottom: 0, height: 2, backgroundColor: ink.gold, transformOrigin: 'left' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 46, paddingHorizontal: 15, paddingVertical: 10, borderRadius: 14 },
  pillOn: { borderRadius: 14 },
  pillOff: { backgroundColor: '#11151D', boxShadow: 'inset 0 1px 0 rgba(255,231,186,0.14), inset 0 -1px 0 rgba(0,0,0,0.6)' },
  pillText: { fontSize: 15.5, lineHeight: 21, fontWeight: '500', flexShrink: 1 },
  dialTop: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  dial: { height: 62, overflow: 'hidden' },
  markCell: { width: STEP, height: 62, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  mark: { width: 1.5, height: 14, backgroundColor: 'rgba(233,207,150,0.38)' },
  markLong: { height: 26, backgroundColor: 'rgba(233,207,150,0.75)' },
  index: { position: 'absolute', left: '50%', marginLeft: -1.5, top: 6, bottom: 8, width: 3, borderRadius: 2, backgroundColor: '#F6DDA4', boxShadow: '0 0 0 1px rgba(60,38,8,0.7)' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
  track: { width: 58, height: 34, borderRadius: 17, padding: 3 },
  thumbOff: { backgroundImage: 'linear-gradient(170deg, #6B7382 0%, #3A414E 60%, #2A303B 100%)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.35), 0 3px 6px rgba(0,0,0,0.6)' },
  thumb: { width: 28, height: 28, borderRadius: 14 },
  box: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  note: { borderLeftWidth: 2, borderLeftColor: ink.gold, paddingLeft: 14, paddingVertical: 4, gap: 6 },
  fact: { flexDirection: 'row', alignItems: 'baseline', gap: 14, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: ink.line },
  factValue: { flexShrink: 1, textAlign: 'right' },
  heading: { marginTop: 10 },
  opened: { gap: 16 },
  waiting: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  pair: { flexDirection: 'row', gap: 10 },
  grow: { flex: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
