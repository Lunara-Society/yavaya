import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { agoWords } from '../alerts/Alerts';
import { createBlockScene, type BlockScene } from '../engine/blockScene';
import type { Gl } from '../engine/kit';
import { done, wrong, useStill } from '../hub/feel';
import { Icon, type IconName } from '../hub/icons';
import { Heading, Note, Quiet, Room, Slab, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { whatsapp } from '../hub/outside';
import { PlaceField, useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { ask, useServer } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { Turntable } from '../hub/Turntable';
import { CUTS as W } from '../words/districts';
import { H } from '../words/hubs';

/**
 * "¿Se te fue la luz?": power, water and internet as the neighbours tell them, and a block of houses
 * whose windows show it. One tap says it went; one tap says it is back.
 */
type Service = 'power' | 'water' | 'internet';
type Cut = { service: Service; placeCode: string; town: string; out: number; back: number; confirmed: boolean; since: string; mine: 'out' | 'back' | null };
type Cuts = { cuts: Cut[] };

const SERVICES: ReadonlyArray<{ id: Service; icon: IconName }> = [{ id: 'power', icon: 'bolt' }, { id: 'water', icon: 'drop' }, { id: 'internet', icon: 'signal' }];
const EVERY_MS = 45_000;
/** With this many saying so, the whole block goes dark; with fewer, part of it. */
const WHOLE_BLOCK = 3;

export function CutsScreen({ onBack }: ToolProps) {
  const { width } = useWindowDimensions();
  const still = useStill();
  const scene = useRef<BlockScene | null>(null);
  const [ready, setReady] = useState(false);
  const [stir, setStir] = useState(0);
  const [town, setTown] = useTown();
  const { data, message, reload } = useServer<Cuts>('/barrio', EVERY_MS);
  const [told, setTold] = useState<Cuts | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const make = useCallback((gl: Gl, w: number, h: number) => { const block = createBlockScene(gl, w, h); setReady(true); return block; }, []);
  useEffect(() => setTold(null), [data]);

  const cuts = (told ?? data)?.cuts ?? [];
  const here = cuts.filter((cut) => cut.placeCode === town?.code);
  const dark = here.find((cut) => cut.service === 'power');
  useEffect(() => { scene.current?.setLight(dark ? Math.max(0, 1 - dark.out / WHOLE_BLOCK) : 1); setStir((n) => n + 1); }, [dark, ready]);

  const tell = async (service: Service, state: 'out' | 'back') => {
    if (!town) return;
    setBusy(service);
    const reply = await ask<Cuts>('/barrio', { service, state, placeCode: town.code });
    setBusy(null);
    if (!reply.ok) { wrong(); return setProblem(reply.message); }
    done();
    setProblem(null);
    setTold(reply.data);
  };
  const elsewhere = cuts.filter((cut) => cut.placeCode !== town?.code);
  return (
    <Room title={W.title} line={W.line} onBack={onBack}
      stage={<View style={styles.stage}><Turntable make={make} scene={scene} height={width * 0.66} active still={still} stir={stir} label={W.scene} /></View>}>
      <PlaceField label={W.where} town={town} onChange={setTown} />
      {message && !data ? <><Note tone="warn">{message}</Note><Quiet label={H.retry} onPress={reload} /></> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {town ? (
        <SignedIn>
          {SERVICES.map(({ id, icon }) => <ServiceRow key={id} id={id} icon={icon} cut={here.find((cut) => cut.service === id)} town={town.name} busy={busy === id} tell={(state) => void tell(id, state)} />)}
        </SignedIn>
      ) : null}
      <Heading>{W.elsewhere}</Heading>
      {elsewhere.length === 0 && data ? <Note>{W.noneElsewhere}</Note> : null}
      {elsewhere.map((cut) => (
        <View key={`${cut.service}${cut.placeCode}`} style={kit.fact}>
          <Text style={[words.body, kit.grow]}>{cut.town}</Text>
          <Text style={words.soft}>{[W.service[cut.service], agoWords(cut.since)].join(' · ')}</Text>
        </View>
      ))}
      <Text style={words.label}>{W.expires}</Text>
    </Room>
  );
}

function ServiceRow({ id, icon, cut, town, busy, tell }: { id: Service; icon: IconName; cut: Cut | undefined; town: string; busy: boolean; tell: (state: 'out' | 'back') => void }) {
  return (
    <Slab>
      <View style={styles.head}>
        <View style={[recess, styles.sign]}><Icon name={icon} size={26} tint={cut ? ink.ember : ink.gold} /></View>
        <View style={kit.grow}>
          <Text style={words.heading}>{W.service[id]}</Text>
          <Text style={[words.label, cut && { color: ink.ember }]}>{cut ? `${W.since(agoWords(cut.since))} · ${W.people(cut.out)}` : W.fine}</Text>
          {cut ? <Text style={words.label}>{cut.confirmed ? W.confirmed : W.one}</Text> : null}
        </View>
      </View>
      <View style={kit.pair}>
        <View style={kit.grow}><Quiet label={W.gone} disabled={busy || cut?.mine === 'out'} onPress={() => tell('out')} /></View>
        <View style={kit.grow}><Quiet label={W.back} disabled={busy || !cut || cut.mine === 'back'} onPress={() => tell('back')} /></View>
      </View>
      {cut && !cut.confirmed ? <Quiet label={W.tell} icon="share" onPress={() => void whatsapp(W.shareWords(id === 'power' ? 'la luz' : id === 'water' ? 'el agua' : 'el internet', town))} /> : null}
    </Slab>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  sign: { width: 54, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
