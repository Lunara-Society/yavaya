import { useState } from 'react';
import { done, wrong } from '../hub/feel';
import { Choice, Field, Gold, Note, Room } from '../hub/kit';
import { PhotoStrip, type Photo } from '../hub/photos';
import { PlaceField, useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { sendForm, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { forgetLocal, useLocal } from '../local/store';
import { H } from '../words/hubs';
import { BOARD as W } from '../words/shared';

/** Publishing on a district's board. What is written stays on the phone until it is published, whatever happens in between. */
type Draft = { kind: 'offer' | 'request' | null; corner: string | null; title: string; body: string; price: string };
const EMPTY: Draft = { kind: null, corner: null, title: '', body: '', price: '' };
const TITLE_MIN = 6;
const BODY_MIN = 20;
const MOST_PHOTOS = 4;

export function PublishPost({ district, with: asked, onBack, open }: ToolProps) {
  const key = asked ?? district;
  const [draft, setDraft] = useLocal<Draft>(`publicar-${key}`, EMPTY);
  const [town, setTown] = useTown();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { data } = useServer<{ corners: Array<{ key: string; label: string }> }>(`/boards/${key}`);
  const change = (part: Partial<Draft>) => { setProblem(null); setDraft((before) => ({ ...before, ...part })); };
  const publish = async () => {
    if (!draft.kind || !draft.corner || !town) { wrong(); return setProblem(W.missing); }
    if (draft.title.trim().length < TITLE_MIN || draft.body.trim().length < BODY_MIN) { wrong(); return setProblem(W.tooShort); }
    setBusy(true);
    const reply = await sendForm<{ id: string }>(`/api/mobile/v1/boards/${key}`, { subdistrict: draft.corner, kind: draft.kind, title: draft.title.trim(), body: draft.body.trim(), priceText: draft.price.trim(), placeCode: town.code }, photos);
    setBusy(false);
    if (!reply.ok) { wrong(); return setProblem(reply.message); }
    done();
    setDraft(EMPTY);
    forgetLocal(`publicar-${key}`);
    open('post', reply.data.id);
  };
  return (
    <Room title={W.newTitle} line={W.newLine} onBack={onBack} footer={<SignedIn why={H.signIn}><Gold label={W.send} busy={busy} onPress={() => void publish()} /></SignedIn>}>
      <Choice label={W.what} options={[{ value: 'offer', label: W.offer }, { value: 'request', label: W.request }]} value={draft.kind} onChange={(kind) => change({ kind })} />
      {data ? <Choice label={W.corner} options={data.corners.map((item) => ({ value: item.key, label: item.label }))} value={draft.corner} onChange={(corner) => change({ corner })} /> : null}
      <Field label={W.name} value={draft.title} placeholder={W.namePlaceholder} maxLength={90} onChangeText={(title) => change({ title })} />
      <Field label={W.body} value={draft.body} placeholder={W.bodyPlaceholder} multiline maxLength={2000} onChangeText={(body) => change({ body })} />
      <Field label={W.price} value={draft.price} placeholder={W.pricePlaceholder} maxLength={60} onChangeText={(price) => change({ price })} />
      <PlaceField label={W.place} town={town} onChange={setTown} />
      <PhotoStrip photos={photos} most={MOST_PHOTOS} onChange={setPhotos} first={W.photos} />
      {problem ? <Note tone="warn">{problem}</Note> : null}
      <Note>{W.public}</Note>
    </Room>
  );
}
