import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { Gl } from '../engine/kit';
import { createLandScene, type LandScene, type Town as MapTown } from '../engine/landScene';
import { tap, useStill } from '../hub/feel';
import { Follow } from '../hub/Follow';
import { Gold, Note, Quiet, Room, Slab } from '../hub/kit';
import { ink, words } from '../hub/material';
import { share } from '../hub/outside';
import { PlaceField, useTown } from '../hub/PlaceField';
import type { ToolProps } from '../hub/registry';
import { useServer } from '../hub/server';
import { Turntable } from '../hub/Turntable';
import { driver } from '../roxi/driver';
import { LIGHTS as W } from '../words/districts';
import { H } from '../words/hubs';
import { placeOf } from './places';

/**
 * "Encendé tu pueblo": the whole land in relief, dark, with every town where somebody has published
 * lit on it. The member's own town is there too, dark, until somebody lights it.
 */
export type Light = { code: string; name: string; latitude: number | null; longitude: number | null; posts: number; founders: number };
const FOUNDERS = 10;

export const useLights = (active: boolean) => useServer<{ towns: Light[] }>(active ? '/lights' : null);
export const onMap = (light: Light): MapTown[] => (light.latitude === null || light.longitude === null ? [] : [{ code: light.code, latitude: light.latitude, longitude: light.longitude, posts: light.posts }]);

export function Lights({ onBack }: ToolProps) {
  const { width, height: tall } = useWindowDimensions();
  const height = Math.min(tall * 0.52, width * 1.2);
  const still = useStill();
  const scene = useRef<LandScene | null>(null);
  const [stir, setStir] = useState(0);
  const [ready, setReady] = useState(false);
  const { data, message, reload } = useLights(true);
  const [own, setOwn] = useTown();
  const [chosen, setChosen] = useState<string | null>(null);
  const make = useCallback((gl: Gl, w: number, h: number) => { const land = createLandScene(gl, w, h); setReady(true); return land; }, []);

  const lights = useMemo(() => data?.towns ?? [], [data]);
  const ownPlace = useMemo(() => (own ? placeOf(own.code) : null), [own]);
  const ownDark = own !== null && data !== null && !lights.some((light) => light.code === own.code);

  useEffect(() => {
    const dark: MapTown[] = ownDark && own && ownPlace ? [{ code: own.code, ...ownPlace, posts: 0, dark: true }] : [];
    scene.current?.setTowns([...lights.flatMap(onMap), ...dark]);
    setStir((n) => n + 1);
  }, [lights, own, ownDark, ownPlace, ready]);
  const look = (code: string | null) => { setChosen(code); scene.current?.focus(code); setStir((n) => n + 1); };

  const light = lights.find((item) => item.code === chosen);
  const name = light?.name ?? (chosen === own?.code ? own?.name : undefined);
  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={<Gold label={W.publish} icon="plus" onPress={() => driver.show({ kind: 'sell', fields: {} })} />}
      stage={(
        <View style={styles.stage}>
          <Turntable make={make} scene={scene} height={height} active still={still} stir={stir} label={W.map} onTap={(x, y) => { const code = scene.current?.pick(x, y) ?? null; if (code) tap(); look(code); }} />
          {name && chosen ? (
            <Follow where={() => scene.current?.anchor(chosen) ?? null} width={width} height={height} active>
              <View style={styles.tag}><Text style={styles.tagName} numberOfLines={1}>{name}</Text><Text style={words.label} numberOfLines={1}>{light ? W.posts(light.posts) : W.dimly}</Text></View>
            </Follow>
          ) : null}
        </View>
      )}>
      {message && !data ? <><Note tone="warn">{message}</Note><Quiet label={H.retry} onPress={reload} /></> : null}
      {data ? <Text style={words.heading}>{W.lit(lights.length)}</Text> : null}
      {chosen ? <Quiet label={W.see} onPress={() => look(null)} /> : <Text style={words.soft}>{W.touch}</Text>}
      {light ? <Note>{W.founders(FOUNDERS - light.founders)}</Note> : null}
      <PlaceField label={W.own} town={own} onChange={(town) => { setOwn(town); if (town) look(town.code); }} />
      {ownDark && own ? <Slab><Text style={words.heading}>{W.dark(own.name)}</Text><Text style={words.soft}>{W.darkLine}</Text></Slab> : null}
      {own && data && !ownDark ? <Quiet label={H.share} icon="share" onPress={() => void share(W.shareWords(own.name))} /> : null}
      <Text style={words.label}>{W.credit}</Text>
    </Room>
  );
}

const styles = StyleSheet.create({
  stage: { marginHorizontal: -18 },
  tag: { position: 'absolute', left: -110, width: 220, bottom: 8, alignItems: 'center' },
  tagName: { fontFamily: 'serif', fontSize: 20, lineHeight: 26, color: ink.title, textShadowColor: 'rgba(0,0,0,0.9)', textShadowRadius: 8 },
});
