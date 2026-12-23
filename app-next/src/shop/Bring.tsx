import * as ImagePicker from 'expo-image-picker';
import { useDeferredValue, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { count, failed } from '../alerts/health';
import { done } from '../hub/feel';
import { Field, Gold, Heading, Note, Quiet, Rise, Room, Slab } from '../hub/kit';
import { ink, words } from '../hub/material';
import { share, whatsapp } from '../hub/outside';
import type { ToolProps } from '../hub/registry';
import { useLocal } from '../local/store';
import { canRead, dropPaper, readPaper } from '../read/reader';
import { piecesOf } from '../read/readFacts';
import { driver } from '../roxi/driver';
import { S } from '../strings';
import { BRING as W } from '../words/shared';
import { signOf } from '../work/moneyFacts';
import { DESCRIPTION_MAX, readPasted } from './paste';
import { fromPicture, readyLink, shortLink } from './ready';

/**
 * "Traé a quien vende": somebody sells well on Facebook or WhatsApp and is not here yet. Their ad is pasted, or read from a
 * picture of the screen, and becomes a message that asks them, with a link where it is already filled in. The member sends it
 * by hand, one at a time; the seller decides, adds their photos and publishes in their own name. Nothing is sent, read or kept
 * anywhere by us: the ad is inside the link (ready.ts), and who was asked stays on this phone.
 */
type Asked = { title: string; at: number };
const MOST_ASKED = 60;

export function Bring({ with: start, onBack }: ToolProps) {
  const [text, setText] = useState(start ?? '');
  const [name, setName] = useState('');
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useLocal<Asked[]>('traidos', []);
  const said = useDeferredValue(text);
  const listing = useMemo(() => readPasted(said), [said]);
  const ready = Boolean(listing.title && listing.title.length >= 4);
  const link = ready ? readyLink(SERVER_URL, listing) : '';
  const message = ready ? W.message(name.trim(), listing.title!, link) : '';
  const again = ready && asked.some(({ title }) => title === listing.title);

  const pick = async () => {
    setProblem(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (picked.canceled || !picked.assets[0]) return;
      setReading(true);
      const page = await readPaper(picked.assets[0].uri);
      dropPaper(picked.assets[0].uri, ...(page ? [page.uri] : []));
      const found = page ? piecesOf(page).map((piece) => piece.text).join('\n') : '';
      if (found) setText(fromPicture(found).slice(0, DESCRIPTION_MAX)); else setProblem(W.noLetters);
    } catch (error) {
      failed(error, 'bring');
      setProblem(W.noLetters);
    } finally {
      setReading(false);
    }
  };
  const send = async (by: (message: string) => Promise<unknown>) => {
    await by(message);
    done();
    count('bring.sent');
    setAsked((before) => [{ title: listing.title!, at: Date.now() }, ...before.filter(({ title }) => title !== listing.title)].slice(0, MOST_ASKED));
  };

  return (
    <Room title={W.title} line={W.line} onBack={onBack} footer={ready ? <Gold label={W.send} icon="share" onPress={() => void send(share)} /> : undefined}>
      <Field label={W.ad} value={text} placeholder={W.adPlaceholder} multiline maxLength={DESCRIPTION_MAX} onChangeText={(next) => { setProblem(null); setText(next); }} />
      {canRead() ? <Quiet label={reading ? W.reading : W.picture} icon="page" disabled={reading} onPress={() => void pick()} /> : null}
      {problem ? <Note tone="warn">{problem}</Note> : null}
      {ready ? (
        <Rise key="ready" style={styles.stack}>
          <Slab>
            <Text style={words.title}>{listing.title}</Text>
            <Text style={[words.heading, styles.price]}>{listing.price ? `${signOf(listing.currency ?? '')} ${Number(listing.price).toLocaleString('es-NI')}`.trim() : W.noPrice}</Text>
            <Text style={words.label}>{[listing.category && S.categories[listing.category], listing.condition && S.conditions[listing.condition]].filter(Boolean).join(' · ') || W.rest}</Text>
          </Slab>
          <Field label={W.name} value={name} maxLength={40} onChangeText={setName} />
          <Heading>{W.goes}</Heading>
          <Preview message={message} link={link} />
          {again ? <Note tone="warn">{W.again}</Note> : null}
          <Quiet label={W.whatsapp} icon="phone" onPress={() => void send(whatsapp)} />
          <Note>{W.manners}</Note>
        </Rise>
      ) : null}
      <Quiet label={W.godparent} icon="heart" onPress={() => driver.show({ kind: 'tool', district: 'mercado', tool: 'godparent' })} />
      {asked.length > 0 ? <Text style={words.label}>{W.asked(asked.length)}</Text> : null}
    </Room>
  );
}

/** The message as it will arrive. The link carries the whole ad, so here it is only said where it goes. */
function Preview({ message, link }: { message: string; link: string }) {
  const [before, after] = message.split(link);
  return <View style={styles.bubble}><Text style={words.body}>{before}<Text style={styles.link}>{shortLink(link)}</Text>{after}</Text></View>;
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  price: { color: ink.gold, marginTop: 2 },
  link: { color: ink.gold },
  bubble: { alignSelf: 'flex-end', maxWidth: '94%', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderBottomRightRadius: 6, backgroundColor: 'rgba(46,62,72,.55)' },
});
