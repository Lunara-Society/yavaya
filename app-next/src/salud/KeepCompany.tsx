import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { count } from '../alerts/health';
import { wrong } from '../hub/feel';
import { Agree, Choice, Field, Gold, Heading, Note, Room } from '../hub/kit';
import { PlaceField, type Town } from '../hub/PlaceField';
import { ask } from '../hub/server';
import { useLocal } from '../local/store';
import { COMPANY as C } from '../words/salud';
import type { OwnCompanion } from './companyFacts';

/** Signing up to keep somebody company, or changing what was said. The promises are made again each time. */
const PLEDGES = Object.keys(C.companionPledges);
const options = (from: Readonly<Record<string, string>>) => Object.entries(from).map(([value, label]) => ({ value, label }));

export function KeepCompany({ me, onBack, onDone }: { me: OwnCompanion | null; onBack: () => void; onDone: () => void }) {
  const [kinds, setKinds] = useState<string[]>(me?.kinds ?? ['appointment', 'talk']);
  const [skills, setSkills] = useState<string[]>(me?.skills ?? ['listening']);
  const [gender, setGender] = useState<string>(me ? (me.gender ?? 'none') : 'none');
  const [pay, setPay] = useState<string>(me?.pay ?? 'free');
  const [price, setPrice] = useState(me?.priceText ?? '');
  const [about, setAbout] = useState(me?.about ?? '');
  const [town, setTown] = useState<Town | null>(null);
  const [saved, setSaved] = useLocal('telefono', '');
  const [phone, setPhone] = useState(me?.phone || saved);
  const [pledges, setPledges] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The town they gave last time comes back by its code.
  useEffect(() => {
    if (!me?.placeCode) return;
    void apiRequest(`/api/places?code=${encodeURIComponent(me.placeCode)}`).then((reply) => {
      const place = (reply.body as { places?: Array<Omit<Town, 'currency'> & { currencyCode: string | null }> } | null)?.places?.[0];
      if (place) setTown({ id: place.id, code: place.code, name: place.name, context: place.context, currency: place.currencyCode ?? 'USD' });
    });
  }, [me?.placeCode]);

  const ready = kinds.length > 0 && town !== null && phone.trim() !== '' && PLEDGES.every((pledge) => pledges.includes(pledge));
  const send = async () => {
    if (!town) return;
    setBusy(true);
    const reply = await ask<object>('/company', { kinds, skills, gender: gender === 'none' ? null : gender, pay, priceText: price, about, placeCode: town.code, phone, pledges }, 'PATCH');
    setBusy(false);
    if (!reply.ok) { wrong(); setProblem(reply.message); return; }
    setSaved(phone);
    count('company.joined');
    onDone();
  };
  return (
    <Room title={C.joinTitle} line={C.joinLead} onBack={onBack} footer={<>{problem ? <Note tone="warn">{problem}</Note> : null}<Gold label={C.sendJoin} disabled={!ready} busy={busy} onPress={() => void send()} /></>}>
      <Choice many label={C.kindsLabel} options={options(C.kind)} value={kinds} onChange={setKinds} />
      <PlaceField label={C.where} town={town} onChange={setTown} />
      <Note>{C.whereHint}</Note>
      <Choice many label={`${C.skillsLabel}. ${C.skillsHint}`} options={options(C.skill)} value={skills} onChange={setSkills} />
      <Choice label={C.genderLabel} options={options(C.gender)} value={gender} onChange={setGender} />
      <Choice label={C.payLabel} options={options(C.pay)} value={pay} onChange={setPay} />
      {pay === 'free' ? null : <Field label={C.price} value={price} placeholder={C.pricePlaceholder} maxLength={60} onChangeText={setPrice} />}
      <Field label={C.about} value={about} placeholder={C.aboutPlaceholder} multiline maxLength={240} onChangeText={setAbout} />
      <Field label={C.phone} value={phone} placeholder={C.phonePlaceholder} keyboardType="phone-pad" autoComplete="tel" onChangeText={setPhone} />
      <Heading>{C.pledges}</Heading>
      <View>
        {PLEDGES.map((pledge) => <Agree key={pledge} label={C.companionPledges[pledge]!} value={pledges.includes(pledge)} onChange={(yes) => setPledges((all) => (yes ? [...all, pledge] : all.filter((item) => item !== pledge)))} />)}
      </View>
    </Room>
  );
}
