import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { failed } from '../alerts/health';
import { press, tap, useStill } from '../hub/feel';
import { canHear, useEar } from '../hub/senses';
import { useVoice } from '../hub/voice';
import { Icon, type IconName } from '../hub/icons';
import { Gold, Heading, Note, Quiet, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { gold, ink, recess, words } from '../hub/material';
import { callShort } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import { TOOLS, type ToolProps } from '../hub/registry';
import { useWhere } from '../hub/useWhere';
import { driver, type Screen } from '../roxi/driver';
import { ASK as W } from '../words/ask';
import { H, TOOLS as TOOL_WORDS } from '../words/hubs';
import { takeTurn } from './aloud';
import { answer, type Answer } from './answers';
import { districtOf, thingIn, understand, type Hit } from './askFacts';
import { Compass } from './Compass';
import { ActionList } from '../market/StudioPaths';
import { finishFor, districtId } from '../market/interiors';
import { Sculpture } from '../market/Sculpture';
import { STUDIO as ST } from '../words/studio';
import { KeepPlan } from './PlanMemory';
import { planFor } from './plan';
import { RING } from './ring';

/**
 * "¿Qué necesitás?": somebody says it as they would to a neighbour, and the compass swings to where the help is. What has
 * an answer is answered right there; the rest opens with what they said already written in. Nothing leaves the phone.
 */
const EXAMPLE_MS = 3600;
const LARGEST = 316;
/** With the keyboard open there is less room: the compass takes this much of the window at most. */
const SHARE = 0.34;
/** From this score on there is no doubt (words/ask.ts). */
const CERTAIN = 4;
const SHORTEST = 3;
/** Nobody is told "I did not understand" in the middle of a sentence: only after this long without another letter. */
const PAUSE_MS = 900;

export function Ask({ district, with: start, onBack }: ToolProps) {
  const { width, height } = useWindowDimensions();
  const still = useStill();
  const [text, setText] = useState(start ?? '');
  const [turn, setTurn] = useState(0);
  const [town] = useTown();
  const { place, name } = useWhere(town);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const hears = canHear();
  const { listening, problem, start: listen, enough, forgive } = useEar(setText);
  // Opened with the microphone on the home, it listens at once.
  const [aloud] = useState(takeTurn);
  useEffect(() => { if (aloud) void listen(); }, [aloud, listen]);
  const said = text.trim();
  const [paused, setPaused] = useState(said);
  useEffect(() => { const timer = setTimeout(() => setPaused(said), PAUSE_MS); return () => clearTimeout(timer); }, [said]);
  const hits = useMemo(() => understand(said, district), [district, said]);
  const found = useMemo(() => answer(said, { now: new Date(), place, town: name, code: town?.code }), [name, place, said, town]);
  const plan = useMemo(() => !found && !listening ? planFor(said, hits) : null,[found,listening,said,hits]);
  const example = W.examples[turn % W.examples.length]!;

  // Until something is written, the needle shows what can be asked, one example after another.
  useEffect(() => {
    if (said || still || listening) return undefined;
    const timer = setInterval(() => setTurn((n) => n + 1), EXAMPLE_MS);
    return () => clearInterval(timer);
  }, [listening, said, still]);

  const go = (screen: Screen) => {
    // What was asked stays here, so coming back finds it as it was.
    driver.show({ kind: 'tool', district, tool: 'ask', ...(said ? { with: said } : {}) }, true);
    driver.show(screen);
  };
  const unknown = !plan && said.length >= SHORTEST && hits.length === 0 && !found;
  const lost = unknown && paused === said && !listening;
  const first = plan?.actions[0]?.screen ?? hits[0]?.screen ?? found?.more?.screen ?? (unknown ? searchFor(said) : undefined);
  const more = found?.more?.screen;
  const points = plan ? plan.district : !said ? example.district : hits[0] ? districtOf(hits[0]) : more && 'district' in more ? more.district : null;
  return (
    <Room title={W.title} line={hears ? W.line : W.lineWritten} onBack={onBack}
      stage={plan ? <View style={styles.planHead}>
        <Sculpture id={districtId(plan.district)} size={68}/>
        <View style={kit.grow}>
          <Text style={words.heading} accessibilityRole="header">{plan.title}</Text>
          <Text style={words.soft}>{ST.hint}</Text>
        </View>
      </View> : <Compass size={Math.min(width - 36, LARGEST, height * SHARE)} district={points} sure={listening && !said ? 0 : !said || (hits[0]?.score ?? CERTAIN) >= CERTAIN ? 1 : 0.5} felt={Boolean(said)} />}
      footer={(
        <View style={styles.bar}>
          <View style={[recess, styles.well]}>
            <TextInput ref={input} value={text} onChangeText={(next) => { forgive(); setText(next); }} accessibilityLabel={W.title} placeholder={listening ? H.listening : example.said} placeholderTextColor="rgba(226,231,242,0.42)" cursorColor={ink.gold} selectionColor="rgba(221,187,121,0.4)"
              autoFocus={!start && !aloud} returnKeyType="go" submitBehavior="submit" onSubmitEditing={() => { if (first) { press(); go(first); } }} maxLength={160} style={styles.input} />
            {text ? <Pressable accessibilityRole="button" accessibilityLabel={W.clear} hitSlop={6} onPress={() => { tap(); setText(''); input.current?.focus(); }} style={styles.clear}><Icon name="close" size={18} tint={ink.soft} /></Pressable> : null}
          </View>
          {/* As in WhatsApp: with nothing written, the button listens; with something written, it goes. */}
          {hears && (listening || !said) ? (
            <Pressable accessibilityRole="button" accessibilityLabel={listening ? H.enough : H.speak} onPress={() => { press(); if (listening) return enough(); Keyboard.dismiss(); void listen(town?.code); }} style={[gold, styles.go]}>
              <Icon name={listening ? 'square' : 'mic'} size={listening ? 22 : 25} tint={ink.onGold} weight={2} />
            </Pressable>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={W.go} accessibilityState={{ disabled: !first }} disabled={!first} onPress={() => { press(); if (first) go(first); }} style={[gold, styles.go, !first && styles.dim]}>
              <Icon name="next" size={24} tint={ink.onGold} weight={2.2} />
            </Pressable>
          )}
        </View>
      )}>
      {problem ? <Note tone="warn">{H.unheard[problem]}</Note> : null}
      {found ? <Rise key={`${found.title}${found.line}`}><Told found={found} go={go} /></Rise> : null}
      {plan ? <Slab>
        <ActionList actions={plan.actions} go={go} edge={finishFor(plan.district).light}/>
        {plan.remember && <KeepPlan text={said}/>}
      </Slab> : null}
      {!plan && hits.map((hit, order) => <Rise key={`${hit.id}${hit.title ?? ''}`} order={order}><Offer hit={hit} go={go} /></Rise>)}
      {lost ? (
        <>
          <Note>{W.none}</Note>
          <Offer hit={{ id: 'shop', title: W.search(thingIn(said) || said), line: W.searchLine, screen: searchFor(said), score: 0 }} go={go} />
          <Offer hit={{ id: 'wanted', screen: { kind: 'tool', district: 'mercado', tool: 'wanted', with: thingIn(said) || said }, score: 0 }} go={go} />
        </>
      ) : null}
      {!said ? (
        <>
          <Heading>{W.examplesTitle}</Heading>
          {W.examples.map((item) => (
            <Pressable key={item.said} accessibilityRole="button" onPress={() => { tap(); setText(item.said); }} style={({ pressed }) => [styles.example, pressed && kit.quietDown]}>
              <Icon name={iconOf(item.district)} size={20} tint={ink.gold} /><Text style={[words.body, kit.grow]}>{item.said}</Text>
            </Pressable>
          ))}
          <Text style={words.label}>{hears ? W.own : W.ownWritten}</Text>
        </>
      ) : null}
    </Room>
  );
}

const searchFor = (said: string): Screen => ({ kind: 'shop', query: thingIn(said) || said });
const iconOf = (district: string): IconName => RING.find((place) => place.district === district)?.icon ?? 'more';

/** An answer, as large as it matters. */
function Told({ found, go }: { found: Answer; go: (screen: Screen) => void }) {
  const { title, line, detail, more, call } = found;
  const { speaking, say, hush } = useVoice();
  const aloud = [title, line, detail].filter(Boolean).join('. ');
  const dial = async () => { if (call && !(await callShort(call))) failed('no dialler', 'ask'); };
  return (
    <Slab>
      <Text accessibilityLiveRegion="polite" style={styles.answer} adjustsFontSizeToFit numberOfLines={2}>{title}</Text>
      <Text style={words.body}>{line}</Text>
      {detail ? <Text style={call ? words.body : words.soft}>{detail}</Text> : null}
      {call ? <Gold label={W.call(call)} icon="phone" onPress={() => void dial()} /> : null}
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.hear} icon={speaking ? 'square' : 'voice'} onPress={() => (speaking ? hush() : say(aloud))} /></View>
        {more ? <View style={kit.grow}><Quiet label={more.label} icon="next" onPress={() => go(more.screen)} /></View> : null}
      </View>
    </Slab>
  );
}

function Offer({ hit, go }: { hit: Hit; go: (screen: Screen) => void }) {
  const said = TOOL_WORDS[hit.id];
  const title = hit.title ?? said?.title ?? '';
  const line = hit.line ?? said?.line ?? '';
  return (
    <Slab label={`${title}. ${line}`} onPress={() => go(hit.screen)} style={styles.offer}>
      <View style={[recess, styles.sign]}><Icon name={TOOLS[hit.id]?.icon ?? iconOf(districtOf(hit))} size={25} weight={1.6} /></View>
      <View style={kit.grow}><Text style={words.heading}>{title}</Text>{line ? <Text style={words.soft}>{line}</Text> : null}</View>
    </Slab>
  );
}

const styles = StyleSheet.create({
  planHead: {flexDirection:'row',alignItems:'center',gap:16,paddingVertical:8},
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  well: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 18 },
  input: { flex: 1, minWidth: 0, minHeight: 56, paddingHorizontal: 18, fontSize: 18, color: ink.text },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  go: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.4 },
  answer: { fontSize: 40, lineHeight: 48, color: ink.title, fontFamily: words.title.fontFamily, fontVariant: ['tabular-nums'] },
  offer: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 16 },
  sign: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  example: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52, paddingHorizontal: 6, borderRadius: 14 },
});
