import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest } from '../../../mobile/src/business/api';
import { useLocal } from '../local/store';
import { tap } from './feel';
import { Field, styles } from './kit';
import { ink, words } from './material';

/** A town as Yavaya knows it. The last one chosen is remembered on the phone, so nobody types it twice. */
export type Town = { id: string; code: string; name: string; context: string; currency: string };

const PAUSE_MS = 300;
const SHOWN = 6;
const REMEMBERED = 'pueblo';

export const useTown = () => useLocal<Town | null>(REMEMBERED, null);

async function find(query: string): Promise<Town[]> {
  const reply = await apiRequest(`/api/places?settlements=1&q=${encodeURIComponent(query)}`);
  const places = (reply.body as { places?: Array<{ id: string; code: string; name: string; context: string; currencyCode: string | null }> } | null)?.places ?? [];
  return places.slice(0, SHOWN).map((place) => ({ id: place.id, code: place.code, name: place.name, context: place.context, currency: place.currencyCode ?? 'USD' }));
}

export function PlaceField({ label, initialText, placeholder = 'Escribí tu pueblo o ciudad', town, onChange, error }: { label: string; initialText?: string; placeholder?: string; town: Town | null; onChange: (town: Town | null) => void; error?: string | null }) {
  const [text, setText] = useState(town?.name ?? initialText ?? '');
  const [hits, setHits] = useState<Town[]>([]);
  useEffect(() => { if (town) setText(town.name); }, [town]);
  useEffect(() => {
    setHits([]);
    const asked = text.trim();
    if (asked.length < 2 || asked === town?.name) { setHits([]); return undefined; }
    let alive = true;
    const timer = setTimeout(() => void find(asked).then((found) => { if (alive) setHits(found); }).catch(()=>{if(alive)setHits([]);}), PAUSE_MS);
    return () => { alive = false; clearTimeout(timer); };
  }, [text, town?.name]);
  return (
    <View>
      <Field label={label} value={text} placeholder={placeholder} autoCorrect={false} error={error} hint={town ? town.context : undefined}
        onChangeText={(value) => { setText(value); if (town && value !== town.name) onChange(null); }} />
      {hits.map((hit) => (
        <Pressable key={hit.code} accessibilityRole="button" accessibilityLabel={`${hit.name}, ${hit.context}`} onPress={() => { tap(); setHits([]); setText(hit.name); onChange(hit); }}
          style={({ pressed }) => [{ paddingVertical: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: ink.line }, pressed && styles.quietDown]}>
          <Text style={words.body}>{hit.name}</Text>
          <Text style={words.label}>{hit.context}</Text>
        </Pressable>
      ))}
    </View>
  );
}
