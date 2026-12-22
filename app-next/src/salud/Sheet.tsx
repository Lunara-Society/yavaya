import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { count, failed } from '../alerts/health';
import { BODY } from '../engine/bodyMesh';
import { OUTLINE, onOutline } from '../engine/bodyOutline';
import { ZONES } from '../engine/zones';
import { done, tap, useStill } from '../hub/feel';
import { Icon } from '../hub/icons';
import { Choice, Dial, Field, Gold, Note, Quiet, Rise, Room, Sure, styles as kit } from '../hub/kit';
import { ink, obsidian, words } from '../hub/material';
import { sharePdf } from '../hub/paper';
import type { ToolProps } from '../hub/registry';
import { useVoice } from '../hub/voice';
import { useLocal } from '../local/store';
import { H } from '../words/hubs';
import { SHEET as W } from '../words/salud';
import { BodyStage } from './BodyStage';
import { EMPTY, cannotWait, sheetHtml, sheetLines, sheetSpeech, type DoctorSheet } from './sheetFacts';

/**
 * "Hoja para el doctor": showing on a body where it hurts and how, answering a few questions, and
 * leaving with a page a doctor reads in ten seconds. It is made and kept on the phone.
 */
const FIRST_PAIN = 5;
const WORST = 10;
const list = (from: Readonly<Record<string, string>>) => Object.entries(from).map(([value, label]) => ({ value, label }));

export function Sheet({ onBack, open, with: start }: ToolProps) {
  const [sheet, setSheet] = useLocal<DoctorSheet>('hoja', EMPTY);
  const [page, setPage] = useState<'body' | 'questions' | 'paper'>('body');
  const change = (part: Partial<DoctorSheet>) => setSheet((before) => ({ ...before, ...part }));
  if (page === 'questions') return <Questions sheet={sheet} change={change} onBack={() => setPage('body')} onNext={() => { count('body.done'); done(); setPage('paper'); }} />;
  if (page === 'paper') return <Paper sheet={sheet} onBack={() => setPage('questions')} onClear={() => { setSheet(EMPTY); setPage('body'); }} open={open} />;
  return <Where sheet={sheet} change={change} start={start ? Number(start) : null} onBack={onBack} onNext={() => setPage('questions')} />;
}

function Where({ sheet, change, start, onBack, onNext }: { sheet: DoctorSheet; change: (part: Partial<DoctorSheet>) => void; start: number | null; onBack: () => void; onNext: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const still = useStill();
  const [zone, setZone] = useState<number | null>(start);
  const pain = zone === null ? null : (sheet.pains[zone] ?? null);
  // Touching a place is already saying it hurts there: the dial starts in the middle, not at nothing.
  const level = pain?.level ?? FIRST_PAIN;
  const set = (next: { level?: number; feels?: string[] }) => { if (zone !== null) change({ pains: { ...sheet.pains, [zone]: { level, feels: pain?.feels ?? [], ...next } } }); };
  const pick = (found: number | null) => {
    if (found === null) return setZone(null);
    if (!sheet.pains[found]) change({ pains: { ...sheet.pains, [found]: { level: FIRST_PAIN, feels: [] } } });
    setZone(found);
  };
  const remove = () => {
    const { [zone ?? -1]: gone, ...rest } = sheet.pains;
    if (gone) tap();
    change({ pains: rest });
    setZone(null);
  };
  const levels = useMemo(() => Object.fromEntries(Object.entries(sheet.pains).map(([key, value]) => [Number(key), value.level])), [sheet.pains]);
  const marked = Object.entries(sheet.pains).map(([key, value]) => ({ zone: Number(key), level: value.level }));
  return (
    <View style={kit.room}>
      <View style={[kit.bar, { paddingTop: insets.top + 6 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={H.back} onPressIn={tap} onPress={onBack} hitSlop={8} style={[obsidian, kit.back]}><Icon name="back" tint={ink.title} weight={1.9} /></Pressable>
        <Text accessibilityRole="header" style={[words.heading, kit.grow]}>{W.title}</Text>
      </View>
      <View style={kit.grow}>
        <BodyStage height={height * 0.5} active still={still} pains={levels} zone={zone} onFail={(error) => failed(error, 'body')} onPick={pick}
          caption={zone === null ? undefined : ZONES[zone]} />
      </View>
      <View style={[obsidian, styles.panel, { paddingBottom: insets.bottom + 16 }]}>
        {zone === null ? (
          <>
            <Text style={words.body}>{W.touch}</Text>
            {marked.length ? (
              <View style={kit.pills}>
                {marked.map((item) => <Pressable key={item.zone} accessibilityRole="button" onPress={() => { tap(); setZone(item.zone); }} style={[kit.pill, kit.pillOff]}><Text style={[kit.pillText, { color: ink.text }]}>{ZONES[item.zone]}</Text><Text style={[kit.pillText, kit.tabular, { color: ink.gold }]}>{item.level}</Text></Pressable>)}
              </View>
            ) : <Text style={words.soft}>{W.private}</Text>}
            <Gold label={W.more} onPress={onNext} />
          </>
        ) : (
          <>
            <Dial label={W.pain} min={0} max={WORST} value={level} onChange={(next) => set({ level: next })} show={W.painShow} />
            <Choice many options={list(W.feel)} value={pain?.feels ?? []} onChange={(feels) => set({ feels })} />
            <View style={kit.pair}>
              <View style={kit.grow}><Quiet label={W.remove} onPress={remove} /></View>
              <View style={kit.grow}><Gold label={H.done} onPress={() => { if (level === 0) remove(); else setZone(null); }} /></View>
            </View>
          </>
        )}
      </View>
    </View>
  );
}

function Questions({ sheet, change, onBack, onNext }: { sheet: DoctorSheet; change: (part: Partial<DoctorSheet>) => void; onBack: () => void; onNext: () => void }) {
  return (
    <Room title={W.title} line={W.private} onBack={onBack} footer={<Gold label={H.done} onPress={onNext} />}>
      <Choice label={W.since} options={list(W.sinceWhen)} value={sheet.since} onChange={(since) => change({ since })} />
      <Choice label={W.course} options={list(W.courses)} value={sheet.course} onChange={(course) => change({ course })} />
      <Choice many label={W.also} options={list(W.alsos)} value={sheet.also} onChange={(also) => change({ also })} />
      <Field label={W.takes} value={sheet.takes} placeholder={W.takesPlaceholder} multiline onChangeText={(takes) => change({ takes })} />
      <Field label={W.allergies} value={sheet.allergies} placeholder={W.allergiesPlaceholder} onChangeText={(allergies) => change({ allergies })} />
      <Field label={W.conditions} value={sheet.conditions} placeholder={W.conditionsPlaceholder} onChangeText={(conditions) => change({ conditions })} />
      <Field label={W.questions} value={sheet.questions} placeholder={W.questionsPlaceholder} multiline onChangeText={(questions) => change({ questions })} />
      <Field label={W.who} value={sheet.who} placeholder={W.whoPlaceholder} onChangeText={(who) => change({ who })} />
      <Field label={W.age} value={sheet.age} keyboardType="number-pad" maxLength={3} onChangeText={(age) => change({ age })} />
    </Room>
  );
}

const made = () => W.made(new Date().toLocaleDateString('es', { day: 'numeric', month: 'long', year: 'numeric' }));
const spot = (zone: number) => { const [x = 0, y = 0] = BODY.centres[zone]?.[0] ?? []; return onOutline(x, y); };

function Paper({ sheet, onBack, onClear, open }: { sheet: DoctorSheet; onBack: () => void; onClear: () => void; open: ToolProps['open'] }) {
  const voice = useVoice();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const lines = sheetLines(sheet, W);
  const speech = sheetSpeech(sheet, W);
  const send = async () => {
    setBusy(true);
    const worked = await sharePdf(sheetHtml(sheet, { ...W, made: made() }, OUTLINE, spot), W.title);
    setBusy(false);
    setProblem(worked ? null : H.failed);
  };
  return (
    <Room title={W.title} onBack={onBack} footer={<Gold label={W.share} icon="share" busy={busy} disabled={lines.length === 0} onPress={() => void send()} />}>
      {cannotWait(sheet) ? <><Note tone="warn">{W.danger}</Note><Quiet label="Emergencias" icon="phone" tone="warn" onPress={() => open('emergency')} /></> : null}
      <Rise>
        <View style={styles.paper}>
          <Text style={styles.paperTitle}>{W.heading}</Text>
          {sheet.who || sheet.age ? <Text style={styles.paperText}>{[sheet.who, sheet.age ? `${sheet.age} años` : ''].filter(Boolean).join(', ')}</Text> : null}
          {lines.length === 0 ? <Text style={styles.paperText}>{W.nothing}</Text> : null}
          {lines.map((line) => (
            <View key={line.name} style={styles.paperLine}>
              <Text style={styles.paperName}>{line.name}</Text>
              <Text style={styles.paperText}>{line.text}</Text>
            </View>
          ))}
          <Text style={styles.paperFoot}>{made()}</Text>
        </View>
      </Rise>
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <Quiet label={voice.speaking ? W.stop : W.read} icon="voice" onPress={() => (voice.speaking ? voice.hush() : voice.say(speech))} />
      <Text style={words.soft}>{W.notDiagnosis} {W.private}</Text>
      <Sure label={W.clear} ask={W.clearAsk} yes={H.yes} no={H.no} tone="warn" onYes={onClear} />
    </Room>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 18, gap: 14, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  // Real paper: the one light thing in the app, because a doctor has to read it across a desk.
  paper: { backgroundColor: '#F5F0E4', borderRadius: 6, padding: 22, gap: 6, boxShadow: '0 22px 36px rgba(0,0,0,0.6), inset 0 0 40px rgba(148,116,58,0.10)' },
  paperTitle: { fontFamily: 'serif', fontSize: 27, lineHeight: 34, color: '#191509' },
  paperLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#BDB29A', paddingTop: 10, marginTop: 6 },
  paperName: { fontSize: 14, color: '#6A5B3A' },
  paperText: { fontSize: 18, lineHeight: 26, color: '#191509' },
  paperFoot: { marginTop: 14, fontSize: 13, lineHeight: 18, color: '#6A5B3A' },
});
