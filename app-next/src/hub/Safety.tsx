import * as WebBrowser from 'expo-web-browser';
import { Text, View } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { useAuth } from '../../../mobile/src/business/auth';
import { driver } from '../roxi/driver';
import { ROXI_WHATSAPP } from '../roxi/whatsapp';
import { SAFETY as W } from '../words/safety';
import { Heading, Note, Quiet, Room, Waiting, styles as kit } from './kit';
import { words } from './material';
import { hasMedical } from './medical';
import { ask, useServer } from './server';
import { SignedIn } from './SignIn';

/** "Seguridad y privacidad": who is blocked, what is kept and where, that Roxi is an AI, and the way out of all of it. */
type Blocks = { blocks: Array<{ yayId: string; name: string }> };
const page = (path: string) => () => { void WebBrowser.openBrowserAsync(`${SERVER_URL}${path}`); };

export function Safety({ onBack }: { onBack: () => void }) {
  return (
    <Room title={W.title} line={W.line} onBack={onBack}>
      <Heading>{W.keepTitle}</Heading>
      <Text style={words.body}>{hasMedical ? W.keep : W.keepShort}</Text>
      <Quiet label={W.policy} icon="page" onPress={page('/privacy')} />
      <Quiet label={W.terms} icon="page" onPress={page('/terms')} />
      <Heading>{W.roxiTitle}</Heading>
      <Text style={words.body}>{W.roxi}</Text>
      <Heading>{W.blocksTitle}</Heading>
      <SignedIn why={W.needSignIn}><Blocked /></SignedIn>
      <Heading>{W.helpTitle}</Heading>
      <Quiet label={W.help} icon="share" onPress={() => void WebBrowser.openBrowserAsync(ROXI_WHATSAPP)} />
      <Quiet label={W.account} icon="bin" tone="warn" onPress={() => driver.show({ kind: 'mine' })} />
      <Text style={words.label}>{W.accountHint}</Text>
    </Room>
  );
}

function Blocked() {
  const auth = useAuth();
  const { data, message, loading, reload } = useServer<Blocks>(auth.status === 'signed_in' ? '/safety' : null);
  if (!data) return loading ? <Waiting /> : <Note>{message ?? W.blocksNone}</Note>;
  if (data.blocks.length === 0) return <Note>{W.blocksNone}</Note>;
  const unblock = async (yayId: string) => { await ask('/safety', { action: 'unblock', yayId }); reload(); };
  return (
    <View>
      {data.blocks.map((person) => (
        <View key={person.yayId} style={kit.fact}>
          <Text style={[words.body, kit.grow]}>{person.name}</Text>
          <Quiet label={W.unblock} onPress={() => void unblock(person.yayId)} />
        </View>
      ))}
    </View>
  );
}
