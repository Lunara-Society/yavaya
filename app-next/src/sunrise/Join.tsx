import { useEffect, useState } from 'react';
import { count } from '../alerts/health';
import { setNews } from '../alerts/news';
import { done, wrong } from '../hub/feel';
import { Field, Gold, Note, Quiet, Room, Switch, Waiting } from '../hub/kit';
import { ask } from '../hub/server';
import { SignedIn } from '../hub/SignIn';
import { H } from '../words/hubs';
import { SUNRISE as W } from '../words/sunrise';
import { Homes } from './Homes';
import { codeIn, phoneZone, type Invite, type Whose } from './sunFacts';

/**
 * An invitation, opened from its link or typed by hand: who asks, what it means in one sentence, and one button. Nothing
 * is shared until it is pressed.
 */
type Props = { code: string | null; mail: boolean; onBack: () => void; onJoined: (whose: Whose) => void };

/** What it is about, before anybody is there: a street, and the window of whoever asks. */
const STREET = [{ light: 1, shut: false }, { light: 0, shut: false }, { light: 1, shut: false }];
const HOME = [{ light: 1, shut: false }];
const HOME_PART = 0.52;

export function Join({ code: given, mail, onBack, onJoined }: Props) {
  const [code, setCode] = useState(given);
  const [typed, setTyped] = useState('');
  const [invite, setInvite] = useState<Invite | null | 'asking'>(given ? 'asking' : null);
  const [byEmail, setByEmail] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!code) return undefined;
    let gone = false;
    setInvite('asking');
    void ask<{ invite: Invite | null }>(`/sunrise/invites/${code}`).then((reply) => {
      if (gone) return;
      setInvite(reply.ok ? reply.data.invite : null);
      setProblem(reply.ok ? (reply.data.invite ? null : W.joinGone) : reply.message);
    });
    return () => { gone = true; };
  }, [code]);

  const look = () => {
    const read = codeIn(typed);
    setProblem(read ? null : W.joinCodeBad);
    if (read) setCode(read); else wrong();
  };
  const accept = async (whose: Whose) => {
    setBusy(true);
    const reply = await ask<object>(`/sunrise/invites/${code ?? ''}`, { timeZone: phoneZone(), byEmail: whose === 'mine' && mail && byEmail });
    setBusy(false);
    if (!reply.ok) { wrong(); setProblem(reply.message); return; }
    done();
    count('sunrise.shared');
    // Whoever is going to be told needs a phone that tells them: it is asked now, when it is plain what for.
    if (whose === 'mine') await setNews(true);
    onJoined(whose);
  };

  if (invite === 'asking') return <Room title={W.title} onBack={onBack}><Waiting /></Room>;
  if (!invite) {
    return (
      <Room title={W.joinCode} onBack={onBack} footer={<Gold label={W.joinNext} onPress={look} />}>
        <Field label={W.joinCodeLabel} placeholder={W.joinCodePlaceholder} value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} maxLength={12} error={problem} onSubmitEditing={look} />
        <Homes homes={STREET} />
      </Room>
    );
  }
  if (invite.own) return <Room title={W.title} onBack={onBack}><Note>{W.joinOwn}</Note></Room>;
  const { whose, name } = invite;
  return (
    <Room title={W.joinTitle[whose](name)} line={whose === 'mine' ? W.joinLine.mine : W.joinLine.yours(name)} onBack={onBack} stage={<Homes homes={HOME} part={HOME_PART} />}>
      <SignedIn why={W.joinSignIn}>
        {whose === 'mine' && mail ? <Switch label={W.joinMail} hint={W.joinMailHint} value={byEmail} onChange={setByEmail} /> : null}
        {problem ? <Note tone="warn">{problem}</Note> : null}
        <Gold label={W.joinYes[whose]} busy={busy} onPress={() => void accept(whose)} />
        <Quiet label={H.no} onPress={onBack} />
      </SignedIn>
      <Note>{W.limits}</Note>
    </Room>
  );
}
