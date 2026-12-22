import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Gold, Heading, Note, Quiet, Room, Waiting, styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { share, whatsapp } from '../hub/outside';
import { Qr } from '../hub/Qr';
import { ask, type Reply } from '../hub/server';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { phoneZone, spaced, type Whose } from './sunFacts';

/** A code for one person: to send, to scan from this phone, or to read out over the phone. */
type Made = { code: string; url: string; expiresAt: string };
const WIDEST = 260;
const PART = 0.62;

export function Invitation({ whose, onBack }: { whose: Whose; onBack: () => void }) {
  const { width } = useWindowDimensions();
  const side = Math.min(WIDEST, width * PART);
  const [made, setMade] = useState<Reply<Made> | null>(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let gone = false;
    setMade(null);
    void ask<Made>('/sunrise/invites', { whose, timeZone: phoneZone() }).then((reply) => { if (!gone) setMade(reply); });
    return () => { gone = true; };
  }, [turn, whose]);

  return (
    <Room title={W.inviteTitle[whose]} line={W.inviteLine[whose]} onBack={onBack}>
      {made === null ? <Waiting /> : null}
      {made && !made.ok ? <><Note tone="warn">{made.message}</Note><Quiet label={H.retry} onPress={() => setTurn((n) => n + 1)} /></> : null}
      {made?.ok ? (
        <>
          <Gold label={W.inviteSend} icon="share" onPress={() => void whatsapp(W.inviteText[whose](made.data.url))} />
          <Quiet label={H.share} onPress={() => void share(W.inviteText[whose](made.data.url))} />
          <Heading>{W.inviteScan}</Heading>
          <View style={styles.paper}><Qr text={made.data.url} side={side} label={W.inviteScan} /></View>
          <Heading>{W.inviteDictate}</Heading>
          <Text selectable accessibilityLabel={[...made.data.code].join(' ')} style={styles.code}>{spaced(made.data.code)}</Text>
          <Text style={words.label}>{W.limits}</Text>
        </>
      ) : null}
    </Room>
  );
}

const styles = StyleSheet.create({
  paper: { alignItems: 'center', paddingVertical: 6 },
  code: { ...words.number, fontWeight: '500', letterSpacing: 4, color: ink.title, textAlign: 'center', ...kit.tabular },
});
