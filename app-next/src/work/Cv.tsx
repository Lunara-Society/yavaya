import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { done, tap, wrong } from '../hub/feel';
import { Choice, Field, Gold, Note, Quiet, Rise, Room, Slab, Sure, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { sharePdf } from '../hub/paper';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { driver } from '../roxi/driver';
import { CV as W } from '../words/districts';
import { H } from '../words/hubs';
import { cvHtml, type CvSheet, type Job } from './documents';

/** "Mi hoja de vida": three short pages of questions and a clean sheet at the end, for people who were never shown how to write one. */
const EMPTY: CvSheet = { name: '', want: '', phone: '', town: '', about: '', jobs: [], study: '', skills: [], other: '', reference: '' };
const BLANK: Job = { what: '', where: '', when: '', did: '' };
const LAST = 2;

export function Cv({ onBack }: ToolProps) {
  const [cv, setCv] = useLocal<CvSheet>('hoja-de-vida', EMPTY);
  const [page, setPage] = useState(0);
  const change = (part: Partial<CvSheet>) => setCv((before) => ({ ...before, ...part }));
  const ready = Boolean(cv.name.trim() && cv.phone.trim() && cv.want.trim());
  if (page > LAST) return <Sheet cv={cv} onBack={() => setPage(LAST)} onClear={() => { setCv(EMPTY); setPage(0); }} />;
  const next = () => { if (page === LAST && !ready) return wrong(); if (page === LAST) done(); else tap(); setPage(page + 1); };
  return (
    <Room key={page} title={W.steps[page]!} line={page === 0 ? W.line : undefined} onBack={page === 0 ? onBack : () => setPage(page - 1)} footer={<Gold label={page === LAST ? W.see : W.next} onPress={next} />}>
      <View style={styles.steps} accessible={false}>{W.steps.map((step, index) => <View key={step} style={[styles.step, index <= page && { backgroundColor: ink.gold }]} />)}</View>
      {page === 0 ? <Who cv={cv} change={change} /> : null}
      {page === 1 ? <Jobs cv={cv} change={change} /> : null}
      {page === LAST ? <Skills cv={cv} change={change} /> : null}
      {page === LAST && !ready ? <Note>{W.missing}</Note> : null}
    </Room>
  );
}

type Part = { cv: CvSheet; change: (part: Partial<CvSheet>) => void };

const Who = ({ cv, change }: Part) => (
  <>
    <Field label={W.name} value={cv.name} maxLength={80} onChangeText={(name) => change({ name })} />
    <Field label={W.want} value={cv.want} placeholder={W.wantPlaceholder} maxLength={100} onChangeText={(want) => change({ want })} />
    <Field label={W.phone} value={cv.phone} keyboardType="phone-pad" maxLength={24} onChangeText={(phone) => change({ phone })} />
    <Field label={W.town} value={cv.town} maxLength={80} onChangeText={(town) => change({ town })} />
    <Field label={W.about} value={cv.about} placeholder={W.aboutPlaceholder} multiline maxLength={300} onChangeText={(about) => change({ about })} />
    <Note>{W.tip}</Note>
  </>
);

function Jobs({ cv, change }: Part) {
  const [job, setJob] = useState<Job>(BLANK);
  const set = (part: Partial<Job>) => setJob((before) => ({ ...before, ...part }));
  const add = () => { if (!job.what.trim()) return wrong(); done(); change({ jobs: [...cv.jobs, job] }); setJob(BLANK); };
  return (
    <>
      <Text style={words.soft}>{W.jobsHint}</Text>
      {cv.jobs.map((item, index) => (
        <View key={`${item.what}${index}`} style={kit.fact}>
          <View style={kit.grow}><Text style={words.body}>{item.what}</Text><Text style={words.label}>{[item.where, item.when].filter(Boolean).join(' · ')}</Text></View>
          <Quiet label={H.delete} onPress={() => change({ jobs: cv.jobs.filter((_, i) => i !== index) })} />
        </View>
      ))}
      <Slab>
        <Field label={W.what} value={job.what} maxLength={80} onChangeText={(what) => set({ what })} />
        <Field label={W.where} value={job.where} maxLength={80} onChangeText={(where) => set({ where })} />
        <Field label={W.when} value={job.when} placeholder={W.whenPlaceholder} maxLength={40} onChangeText={(when) => set({ when })} />
        <Field label={W.did} value={job.did} placeholder={W.didPlaceholder} multiline maxLength={300} onChangeText={(did) => set({ did })} />
        <Quiet label={W.addJob} icon="plus" disabled={!job.what.trim()} onPress={add} />
      </Slab>
    </>
  );
}

const Skills = ({ cv, change }: Part) => (
  <>
    <Choice many label={W.skills} options={W.skillOptions.map((skill) => ({ value: skill, label: skill }))} value={cv.skills} onChange={(skills) => change({ skills })} />
    <Field label={W.other} value={cv.other} maxLength={100} onChangeText={(other) => change({ other })} />
    <Field label={W.study} value={cv.study} placeholder={W.studyPlaceholder} multiline maxLength={300} onChangeText={(study) => change({ study })} />
    <Field label={W.reference} value={cv.reference} placeholder={W.referencePlaceholder} maxLength={160} onChangeText={(reference) => change({ reference })} />
  </>
);

/** The sheet as it will be printed, before it is sent. */
function Sheet({ cv, onBack, onClear }: { cv: CvSheet; onBack: () => void; onClear: () => void }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  const share = async () => { setBusy(true); const worked = await sharePdf(cvHtml(cv, W.heads as Record<string, string>), W.title); setBusy(false); setProblem(!worked); };
  const skills = [...cv.skills, cv.other.trim()].filter(Boolean).join(', ');
  const parts = [[W.heads.about, cv.about], [W.heads.study, cv.study], [W.heads.skills, skills], [W.heads.reference, cv.reference]] as const;
  return (
    <Room title={W.title} onBack={onBack} footer={<Gold label={W.share} icon="share" busy={busy} onPress={() => void share()} />}>
      <Rise>
        <View style={styles.paper}>
          <Text style={styles.name}>{cv.name}</Text>
          <Text style={styles.text}>{cv.want}</Text>
          <Text style={styles.soft}>{[cv.phone, cv.town].filter(Boolean).join(' · ')}</Text>
          <View style={styles.rule} />
          {cv.jobs.length ? <Text style={styles.head}>{W.heads.jobs}</Text> : null}
          {cv.jobs.map((job, index) => <View key={`${job.what}${index}`} style={styles.job}><Text style={[styles.text, styles.strong]}>{job.what}</Text><Text style={styles.soft}>{[job.where, job.when].filter(Boolean).join(' · ')}</Text>{job.did ? <Text style={styles.text}>{job.did}</Text> : null}</View>)}
          {parts.filter(([, text]) => text.trim()).map(([head, text]) => <View key={head}><Text style={styles.head}>{head}</Text><Text style={styles.text}>{text}</Text></View>)}
        </View>
      </Rise>
      {problem ? <Note tone="warn">{H.failed}</Note> : null}
      <Quiet label={W.search} icon="search" onPress={() => driver.show({ kind: 'hub', district: 'trabajo' })} />
      <Sure label={H.delete} ask={W.clearAsk} yes={H.yes} no={H.no} tone="warn" onYes={onClear} />
    </Room>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: 'row', gap: 6 },
  step: { flex: 1, height: 3, borderRadius: 2, backgroundColor: ink.line },
  paper: { backgroundColor: '#F7F2E6', borderRadius: 6, padding: 24, gap: 4, boxShadow: '0 22px 36px rgba(0,0,0,0.6)' },
  name: { fontFamily: 'serif', fontSize: 30, lineHeight: 37, color: '#191509' },
  rule: { height: 1.5, backgroundColor: '#B9975A', marginVertical: 10 },
  head: { fontFamily: 'serif', fontSize: 18, lineHeight: 24, color: '#7A5D25', marginTop: 10 },
  job: { marginBottom: 8 },
  strong: { fontWeight: '700' },
  text: { fontSize: 15.5, lineHeight: 23, color: '#191509' },
  soft: { fontSize: 14, lineHeight: 20, color: '#5A5240' },
});
