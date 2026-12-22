import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Awake } from '../hub/Awake';
import { done, press } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Choice, Gold, Heading, Note, Opens, Quiet, Rise, Room, Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { VoiceKey } from '../hub/steps';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { GUIDES, INSIDE as W, PARTS, THINGS, TROUBLES, type GuideId, type PageId, type Thing } from '../words/inside';
import { useDrops } from './Drops';
import { GuideBody, GuideFooter } from './InsideGuide';
import { aloud, back, beginning, FAULT, follow, helpWords, partsOf, standAt, standIn, startOf, stepAt, troublesOf, type Page, type Stand, type View as Look } from './insideFacts';
import { InsideStage } from './InsideStage';
import { Smell } from './Smell';
import { useWeighing } from './Weigh';

/**
 * "Por dentro": a toilet, a tap and a gas cylinder that work, are cut open and come apart under a finger. Whoever has one that
 * fails says what they see happen; the piece at fault gives off light, and the machine goes through every step of putting it
 * right along with them. Nothing leaves the phone.
 */
const ICONS: Record<Thing, IconName> = { toilet: 'toilet', tap: 'tap', gas: 'gas' };
const RUN_S: Record<Thing, number> = { toilet: 0.7, tap: 3.2, gas: 0 };
/** The piece one works it with: touched, it also works. */
const HANDS: Partial<Record<Thing, string>> = { toilet: 'handle', tap: 'grip' };

export function Inside({ with: start, onBack, open }: ToolProps) {
  const began = useMemo(() => startOf(start), [start]);
  const [thing, setThing] = useState<Thing>(began.thing);
  const [page, setPage] = useState<Page>(began.page);
  const [view, setView] = useState<Look>('inside');
  const [runs, setRuns] = useState({ at: 0, seconds: 0 });
  const [loud, setLoud] = useLocal('adentro-voz', false);
  const { say, hush } = useVoice();
  const drops = useDrops({ onFix: () => setPage({ kind: 'guide', path: [beginning('washer')] }) });
  const weighing = useWeighing();

  const run = (seconds = RUN_S[thing]) => { press(); setRuns((before) => ({ at: before.at + 1, seconds })); };
  const swap = (next: Thing) => { setThing(next); setView('inside'); setPage({ kind: 'home' }); setRuns({ at: 0, seconds: 0 }); };
  const see = (part: string) => { setPage({ kind: 'part', part }); if (HANDS[thing] === part) run(); };
  const go = (to: GuideId | PageId) => setPage(to === 'drops' || to === 'weigh' || to === 'smell' ? { kind: to } : { kind: 'guide', path: [beginning(to)] });

  // The machine is one and the same on every page: it only changes how it stands.
  const stand = useMemo((): Stand => {
    if (page.kind === 'guide') return standAt(page.path.at(-1)!);
    if (page.kind === 'part') return standIn(view === 'whole' ? 'inside' : view, page.part);
    if (page.kind === 'drops') return drops.stand;
    if (page.kind === 'weigh') return weighing.stand;
    return standIn(page.kind === 'home' ? view : 'inside');
  }, [drops.stand, page, view, weighing.stand]);

  const step = page.kind === 'guide' ? stepAt(page.path.at(-1)!) : null;
  const guide = page.kind === 'guide' ? GUIDES[page.path.at(-1)!.guide] : null;
  const path = 'path' in page ? page.path : [];
  const key = page.kind === 'guide' ? `${page.path.at(-1)!.guide} ${page.path.at(-1)!.step}` : page.kind;
  // Said when it arrives, for whoever has their hands in the tank.
  const saying = useRef('');
  saying.current = step ? aloud(step) : aloud({ say: guide?.title ?? '', more: guide?.why });
  const inGuide = guide !== null;
  useEffect(() => { if (loud && inGuide) say(saying.current); else hush(); }, [hush, inGuide, key, loud, say]);
  useEffect(() => { if (page.kind === 'done') done(); }, [page.kind]);

  const home = page.kind === 'home';
  const name = W.named[thing];
  const answer = (to: Parameters<typeof follow>[1]) => setPage(follow(path, to));

  /** What each kind of page is called, what it says, and the one thing to do on it. */
  const show = (): { title: string; line?: string; body: ReactNode; footer?: ReactNode } => {
    if (page.kind === 'drops') return drops;
    if (page.kind === 'weigh') return weighing;
    if (page.kind === 'part') {
      const { name: title, also, does, fails, care } = PARTS[thing][page.part]!;
      return { title, line: also, body: <PartBody does={does} fails={fails} care={care} troubles={troublesOf(thing, page.part)} onGo={go} /> };
    }
    if (page.kind === 'guide' && guide) return { title: step?.say ?? guide.title, line: step ? step.more : guide.why, body: <GuideBody place={page.path.at(-1)!} />, footer: <GuideFooter key={key} place={page.path.at(-1)!} onAnswer={answer} onStart={() => setPage({ kind: 'guide', path: [...page.path, { ...page.path.at(-1)!, step: FAULT + 1 }] })} /> };
    if (page.kind === 'done') { const { guide: last } = path.at(-1)!; return { title: last === 'dye' || last === 'soap' ? W.fineTitle : W.doneTitle, line: GUIDES[last].end, body: null, footer: <Quiet label={W.again} onPress={() => setPage({ kind: 'home' })} /> }; }
    if (page.kind === 'help') return { title: W.helpTitle[thing], line: W.helpLine, body: <Help words={helpWords(thing, path)} onFind={() => open('board', 'hogar')} />, footer: <Gold label={W.send} icon="share" onPress={() => void whatsapp(helpWords(thing, path))} /> };
    return { title: W.title, line: W.line, body: <Home thing={thing} view={view} onThing={swap} onView={setView} onRun={W.run[thing] ? () => run() : undefined} onGo={go} onPart={see} /> };
  };
  if (page.kind === 'smell') return <Smell onBack={() => setPage({ kind: 'home' })} />;
  const { title, line, body, footer } = show();
  const away = () => { if (home) return onBack(); return setPage(page.kind === 'guide' || page.kind === 'done' || page.kind === 'help' ? back(page.kind === 'guide' ? path : [...path, path.at(-1)!]) : { kind: 'home' }); };
  return (
    <Room title={title} line={line} page={key} onBack={away} footer={footer}
      action={guide ? <VoiceKey voice={loud} onVoice={() => setLoud(!loud)} /> : undefined}
      stage={<InsideStage key={thing} thing={thing} stand={stand} runs={runs} names={home && view === 'apart'} label={W.scene(name, W.how[home ? view : 'inside'])} onPart={(part) => { if (home || page.kind === 'part') see(part); }} />}>
      {guide || page.kind === 'drops' ? <Awake /> : null}
      {body}
    </Room>
  );
}

type HomeProps = { thing: Thing; view: Look; onThing: (thing: Thing) => void; onView: (view: Look) => void; onRun?: () => void; onGo: (to: GuideId | PageId) => void; onPart: (part: string) => void };
function Home({ thing, view, onThing, onView, onRun, onGo, onPart }: HomeProps) {
  return (
    <>
      <Choice options={THINGS.map((value) => ({ value, label: W.things[value], icon: ICONS[value] }))} value={thing} onChange={onThing} />
      <Choice label={W.view} options={(['whole', 'inside', 'apart'] as const).map((value) => ({ value, label: W.views[value] }))} value={view} onChange={onView} />
      <Text style={words.label}>{W.hint}</Text>
      {onRun ? <Quiet label={W.run[thing]!} icon={ICONS[thing]} onPress={onRun} /> : null}
      <Heading>{W.trouble}</Heading>
      <Troubles items={TROUBLES[thing]} onGo={onGo} />
      <Opens key={thing} label={W.parts} icon="wrench">
        <Heading>{W.parts}</Heading>
        <View style={styles.rows}>{partsOf(thing).map((part) => <Row key={part} say={PARTS[thing][part]!.name} onPress={() => onPart(part)} />)}</View>
      </Opens>
      <Text style={words.label}>{W.fair}</Text>
    </>
  );
}

function Troubles({ items, onGo }: { items: readonly { say: string; to: GuideId | PageId; tone?: 'danger' }[]; onGo: (to: GuideId | PageId) => void }) {
  return <View style={styles.rows}>{items.map(({ say, to, tone }, order) => <Rise key={say} order={order}><Row say={say} danger={tone === 'danger'} onPress={() => onGo(to)} /></Rise>)}</View>;
}
function Row({ say, danger = false, onPress }: { say: string; danger?: boolean; onPress: () => void }) {
  return (
    <Slab label={say} onPress={onPress} style={styles.row}>
      {danger ? <Icon name="phone" size={24} tint={ink.ember} weight={1.9} /> : null}
      <Text style={[words.body, kit.grow, danger && { color: ink.ember }]}>{say}</Text>
      <Icon name="next" size={20} tint={danger ? ink.ember : ink.soft} />
    </Slab>
  );
}

function PartBody({ does, fails, care, troubles, onGo }: { does: string; fails?: string; care?: string; troubles: readonly { say: string; to: GuideId | PageId }[]; onGo: (to: GuideId | PageId) => void }) {
  return (
    <>
      <Rise style={styles.part}><Text style={words.label}>{W.does}</Text><Text style={[words.body, styles.large]}>{does}</Text></Rise>
      {fails ? <Rise order={1}><Note tone="warn"><Text style={words.label}>{W.fails}</Text><Text style={words.body}>{fails}</Text></Note></Rise> : null}
      {care ? <Rise order={2}><Note><Text style={words.label}>{W.care}</Text><Text style={words.body}>{care}</Text></Note></Rise> : null}
      {troubles.length ? <><Heading>{W.fix}</Heading><Troubles items={troubles} onGo={onGo} /></> : null}
    </>
  );
}

function Help({ words: written, onFind }: { words: string; onFind: () => void }) {
  return (
    <>
      <Rise style={[recess, styles.letter]}><Text style={words.body}>{written}</Text></Rise>
      <Note>{W.close}</Note>
      <Quiet label={W.find} icon="search" onPress={onFind} />
    </>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 14 },
  part: { gap: 6 },
  large: { fontSize: 18, lineHeight: 26 },
  letter: { padding: 18 },
});
