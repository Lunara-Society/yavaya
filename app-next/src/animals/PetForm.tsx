import { useState } from 'react';
import { done, wrong } from '../hub/feel';
import { Choice, Dial, Field, Gold, Note, Room } from '../hub/kit';
import { PhotoStrip } from '../hub/photos';
import { PET as W } from '../words/pets';
import { Medal } from './Medal';
import { AGES, ageStop, bornFrom, daysFrom } from './petFacts';
import { dropPhoto, keepPhoto, type Animal } from './pets';

/** Who it is. The medal above is written on as this is filled in. */
const GROWN_DAYS = 112;
const YOUNG_STOP = AGES.findIndex(({ n, unit }) => n === 3 && unit === 'month');

export const newAnimal = (today: string, species: Animal['species'], phone: string): Animal => ({
  id: String(Date.now()), species, name: '', looks: '', phone, photo: null, face: null, born: bornFrom(3, 'month', today), given: [], before: false, often: 1, tell: false,
});

export function PetForm({ start, isNew, today, onSave, onBack }: { start: Animal; isNew: boolean; today: string; onSave: (animal: Animal) => void; onBack: () => void }) {
  const [animal, setAnimal] = useState(start);
  const [stop, setStop] = useState(isNew ? YOUNG_STOP : ageStop(start.born, today));
  const [problem, setProblem] = useState<string | null>(null);
  const change = (part: Partial<Animal>) => { setProblem(null); setAnimal((before) => ({ ...before, ...part })); };
  /** A photo chosen here and not kept in the end leaves the phone again; the one it already had, only when the new one is saved. */
  const passing = (other: Animal) => { if (other.photo !== start.photo) dropPhoto(other); };
  const setPhoto = async (uri: string | null) => {
    const kept = uri ? await keepPhoto(uri, animal.id) : { photo: null, face: null };
    if (!kept) return setProblem(W.photoFailed);
    passing(animal);
    change(kept);
  };
  const save = () => {
    if (!animal.name.trim()) { wrong(); return setProblem(W.needName); }
    if (animal.photo !== start.photo) dropPhoto(start);
    done();
    onSave({ ...animal, name: animal.name.trim(), phone: animal.phone.trim(), looks: animal.looks.trim() });
  };
  const { n, unit } = AGES[stop]!;
  const grown = daysFrom(animal.born, today) >= GROWN_DAYS;
  return (
    <Room title={isNew ? W.title : animal.name || W.title} line={isNew ? W.lineNew : undefined} onBack={() => { passing(animal); onBack(); }} footer={<Gold label={W.keep} icon="check" onPress={save} />}
      stage={<Medal name={animal.name} phone={animal.phone} face={animal.face} />}>
      <Choice label={W.species} options={(['dog', 'cat'] as const).map((value) => ({ value, label: W.kinds[value] }))} value={animal.species} onChange={(species) => change({ species })} />
      <Field label={W.name} value={animal.name} placeholder={W.namePlaceholder[animal.species]} maxLength={16} autoCapitalize="words" error={problem} onChangeText={(name) => change({ name })} />
      <PhotoStrip photos={animal.photo ? [{ uri: animal.photo, name: 'mascota.jpg', type: 'image/jpeg' }] : []} most={1} first={W.photo} hint={W.photoHint} onChange={(photos) => void setPhoto(photos[0]?.uri ?? null)} />
      <Dial label={W.age} min={0} max={AGES.length - 1} value={stop} onChange={(next) => { setStop(next); change({ born: bornFrom(AGES[next]!.n, AGES[next]!.unit, today) }); }} show={() => W.ageWords(n, unit)} />
      {grown && animal.given.length === 0 ? <Choice label={W.before} options={[{ value: 'yes', label: W.beforeYes }, { value: 'no', label: W.beforeNo }]} value={animal.before ? 'yes' : 'no'} onChange={(answer) => change({ before: answer === 'yes' })} /> : null}
      <Field label={W.phone} hint={W.phoneHint} value={animal.phone} keyboardType="phone-pad" maxLength={18} onChangeText={(phone) => change({ phone })} />
      <Field label={W.looks} value={animal.looks} placeholder={W.looksPlaceholder} multiline maxLength={140} onChangeText={(looks) => change({ looks })} />
      {grown ? null : <Note>{W.street}</Note>}
    </Room>
  );
}
