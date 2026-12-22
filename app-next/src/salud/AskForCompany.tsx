import { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { count } from '../alerts/health';
import { wrong } from '../hub/feel';
import { Agree, Choice, Dial, Field, Gold, Heading, Note, Room, Switch } from '../hub/kit';
import { words } from '../hub/material';
import { PlaceField, useTown } from '../hub/PlaceField';
import { ask } from '../hub/server';
import { useLocal } from '../local/store';
import { COMPANY as C } from '../words/salud';
import { daysAhead, dayWords, hourWords } from './companyFacts';

/** Asking for company, in three short pages. Nothing is sent until the last one, and what is private is written only there. */
const DAYS = 14;
const FIRST_HOUR = 5;
const LAST_HOUR = 22;
const HALF = 0.5;
const START_HOUR = 8;
const MOST_HOURS = 14;
const MINUTES = 60;
const options = <T extends string>(from: Readonly<Record<T, string>>) => (Object.keys(from) as T[]).map((value) => ({ value, label: from[value] }));
const PLEDGES = Object.keys(C.requestPledges);

export function AskForCompany({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const [page, setPage] = useState(0);
  const [who, setWho] = useState<'me' | 'someone' | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [needs, setNeeds] = useState<string[]>(['company']);
  const [town, setTown] = useTown();
  const days = useMemo(() => daysAhead(DAYS), []);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(START_HOUR);
  const [hours, setHours] = useState(3);
  const [prefers, setPrefers] = useState<'any' | 'woman' | 'man'>('any');
  const [canPay, setCanPay] = useState(false);
  const [phone, setPhone] = useLocal('telefono', '');
  const [sealed, setSealed] = useState({ place: '', name: '', note: '' });
  const [pledges, setPledges] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const starts = useMemo(() => {
    const date = new Date(days[day] ?? days[0]!);
    date.setHours(Math.floor(hour), Math.round((hour % 1) * MINUTES), 0, 0);
    return date;
  }, [days, day, hour]);
  const ready = [who !== null && kind !== null, town !== null && starts.getTime() > Date.now() - 10 * 60_000, sealed.name.trim() !== '' && phone.trim() !== '' && PLEDGES.every((pledge) => pledges.includes(pledge))][page]!;
  const back = () => (page === 0 ? onBack() : setPage(page - 1));

  const send = async () => {
    if (!town) return;
    setBusy(true);
    const reply = await ask<{ id: string }>('/company', { forWhom: who, kind, needs, prefers, placeCode: town.code, startsAt: starts.toISOString(), hours, canPay, ...sealed, phone, pledges });
    setBusy(false);
    if (!reply.ok) { wrong(); setProblem(reply.message); return; }
    count('company.asked');
    onDone();
  };

  const footer = <>{problem ? <Note tone="warn">{problem}</Note> : null}{page < 2 ? <Gold label={C.next} disabled={!ready} onPress={() => { setProblem(null); setPage(page + 1); }} /> : <Gold label={C.sendAsk} disabled={!ready} busy={busy} onPress={() => void send()} />}</>;
  if (page === 0) {
    return (
      <Room key="who" title={C.stepWho} onBack={back} footer={footer}>
        <Choice label={C.whoLabel} options={options(C.who)} value={who} onChange={setWho} />
        <Choice label={C.kindLabel} options={options(C.kind)} value={kind} onChange={setKind} />
        <Choice many label={`${C.needsLabel} ${C.needsHint}.`} options={options(C.need)} value={needs} onChange={setNeeds} />
      </Room>
    );
  }
  if (page === 1) {
    return (
      <Room key="when" title={C.stepWhen} onBack={back} footer={footer}>
        <PlaceField label={C.town} town={town} onChange={setTown} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Choice label={C.day} options={days.map((date, i) => ({ value: String(i), label: dayWords(date) }))} value={String(day)} onChange={(value) => setDay(Number(value))} />
        </ScrollView>
        <Dial label={C.hour} min={FIRST_HOUR} max={LAST_HOUR} step={HALF} value={hour} onChange={setHour} show={() => hourWords(starts)} />
        <Dial label={C.hours} min={1} max={MOST_HOURS} value={hours} onChange={setHours} show={C.hoursShow} />
        <Choice label={C.prefersLabel} options={options(C.prefers)} value={prefers} onChange={setPrefers} />
        <Switch label={C.canPay} hint={C.canPayHint} value={canPay} onChange={setCanPay} />
      </Room>
    );
  }
  return (
    <Room key="sealed" title={C.stepSealed} onBack={back} footer={footer}>
      <Note>{C.sealedNote}</Note>
      <Field label={C.name} value={sealed.name} placeholder={C.namePlaceholder} maxLength={60} onChangeText={(name) => setSealed((all) => ({ ...all, name }))} />
      <Field label={C.place} value={sealed.place} placeholder={C.placePlaceholder} maxLength={90} onChangeText={(place) => setSealed((all) => ({ ...all, place }))} />
      <Field label={C.phone} value={phone} placeholder={C.phonePlaceholder} keyboardType="phone-pad" autoComplete="tel" onChangeText={setPhone} />
      <Field label={C.note} value={sealed.note} placeholder={C.notePlaceholder} multiline maxLength={500} onChangeText={(note) => setSealed((all) => ({ ...all, note }))} />
      <Heading>{C.pledges}</Heading>
      <View>
        {PLEDGES.map((pledge) => <Agree key={pledge} label={C.requestPledges[pledge]!} value={pledges.includes(pledge)} onChange={(yes) => setPledges((all) => (yes ? [...all, pledge] : all.filter((item) => item !== pledge)))} />)}
      </View>
      <Text style={words.label}>{C.notMedical}</Text>
    </Room>
  );
}
