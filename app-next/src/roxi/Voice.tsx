import { ConversationProvider, useConversation } from '@elevenlabs/react-native';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, PermissionsAndroid, Platform } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { apiRequest } from '../../../mobile/src/business/api';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { roxiTools, type RoxiResultCard, type ToolContext } from '../../../mobile/src/roxi/tools';
import { takePendingDraft } from '../../../mobile/src/roxi/drafts';
import { driver } from './driver';
import { RoxiVoiceContext, type RoxiLine, type RoxiVoice } from '../../../mobile/src/roxi/voice-context';
import { S } from '../strings';

/**
 * Roxi's voice in the new app: the same agent, prompt, knowledge, tools, allowance and
 * metering as the current app (mobile/src/roxi/RoxiVoiceProvider.tsx, which this follows
 * step for step). The server opens each conversation (/api/mobile/v1/roxi/start) and meters
 * it when it ends (/api/roxi/usage); her tools run with the member's own session.
 *
 * One difference while the new app has no pages of its own (NEW_APP_PLAN.md, milestone 1):
 * a page she opens shows in the phone's in-app browser on yavaya.lat.
 */
/** Roxi's listing draft, as strings for the app's sell screen; anything that is not a listing stays for the website. */
function listingDraft(): Record<string, string> | undefined {
  const draft = takePendingDraft();
  if (!draft || draft.form !== 'mercadito_listing') return undefined;
  return Object.fromEntries(Object.entries(draft.fields).map(([key, value]) => [key, String(value)]));
}

type Tools = ReturnType<typeof roxiTools>;

/**
 * Every tool Roxi uses says what she is doing while she does it (driver.doing), so the member
 * watches her work and can interrupt. A Mercadito search also opens the shop on that search,
 * so the results appear on screen as she reads them.
 */
function narrated(tools: Tools): Tools {
  return Object.fromEntries(
    Object.entries(tools).map(([name, run]) => [
      name,
      async (parameters: Record<string, unknown>) => {
        const query = typeof parameters.query === 'string' ? parameters.query : '';
        driver.doing(S.roxiDoing(name, query));
        if (name === 'search_yavaya' && parameters.scope === 'mercadito') driver.show({ kind: 'shop', query });
        try {
          return await run(parameters);
        } finally {
          driver.doing(null);
        }
      },
    ]),
  ) as Tools;
}

export function RoxiVoiceProvider({ children }: { children: ReactNode }) {
  return (
    <ConversationProvider>
      <Voice>{children}</Voice>
    </ConversationProvider>
  );
}

type SessionInfo = { enabled?: boolean; locale?: string; member?: { firstName: string; yayId: string; placeName: string | null; emailVerified: boolean } };
type StartInfo = { ok?: boolean; conversationToken?: string; conversationId?: string | null; agentId?: string; status?: string; message?: string };

const LEVEL_POLL_MS = 50;
const LEVEL_GAIN = 1.8;
const INPUT_WEIGHT = 0.6;
const MAX_LINES = 40;
const LEVEL_EASE_MS = 90;
/** She settles back to rest over a few of her level steps, so the end of a sentence is not a cut. */
const SETTLE_STEPS = 4;
const SETTLE_MS = LEVEL_EASE_MS * SETTLE_STEPS;
const RESTING = 0;
const LISTENING = 1;
const THINKING = 2;
const SPEAKING = 3;

function Voice({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [phase, setPhase] = useState<RoxiVoice['phase']>('idle');
  const [lines, setLines] = useState<RoxiLine[]>([]);
  const [results, setResults] = useState<RoxiResultCard[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const state = useSharedValue(0);
  const level = useSharedValue(0);
  const conversationId = useRef<string | null>(null);
  const nextId = useRef(1);
  const lastPath = useRef('/');

  const add = useCallback((who: RoxiLine['who'], text: string) => {
    const said = text.trim();
    if (!said) return;
    setLines((current) => [...current.slice(-MAX_LINES + 1), { id: nextId.current++, who, text: said }]);
  }, []);

  const report = useCallback(async () => {
    const id = conversationId.current;
    conversationId.current = null;
    if (id) await apiRequest('/api/roxi/usage', { method: 'POST', body: { conversationId: id } });
  }, []);

  const conversation = useConversation({
    micMuted: muted,
    onConnect: ({ conversationId: id }: { conversationId: string }) => {
      if (!conversationId.current) conversationId.current = id;
      setPhase('live');
    },
    onDisconnect: () => {
      setPhase('idle');
      state.value = withTiming(RESTING, { duration: SETTLE_MS });
      void report();
    },
    onError: (message: string) => setNote(message ? S.cutOff : null),
    onMessage: ({ message, source }: { message: string; source: 'user' | 'ai' }) => add(source === 'user' ? 'you' : 'roxi', message),
  });

  useEffect(() => {
    if (phase !== 'live') return undefined;
    const timer = setInterval(() => {
      const out = conversation.getOutputVolume();
      const heard = conversation.getInputVolume() * INPUT_WEIGHT;
      level.value = withTiming(Math.min(1, Math.max(out, heard) * LEVEL_GAIN), { duration: LEVEL_EASE_MS });
      state.value = conversation.isSpeaking ? SPEAKING : LISTENING;
    }, LEVEL_POLL_MS);
    return () => clearInterval(timer);
  }, [phase, conversation, level, state]);

  const toolContext = useMemo<ToolContext>(() => ({
    navigate: (path: string) => {
      lastPath.current = path;
      // The app's own screen when it has one, so the member watches Roxi work in the app (driver.ts).
      if (driver.go(path, listingDraft())) return;
      void WebBrowser.openBrowserAsync(`${SERVER_URL}${path}`);
    },
    pathname: () => lastPath.current.split('?')[0] ?? '/',
    takePhotos: () => [],
    showResults: (cards) => setResults(cards),
    stepAside: () => undefined,
    saved: (text) => add('note', S.saved(text)),
    confirm: (summary) =>
      new Promise<boolean>((resolve) => {
        Alert.alert(`${summary.connection}: ${summary.tool}`, summary.lines.join('\n'), [
          { text: S.deny, style: 'cancel', onPress: () => resolve(false) },
          { text: S.allow, onPress: () => resolve(true) },
        ], { cancelable: true, onDismiss: () => resolve(false) });
      }),
  }), [add]);

  const stop = useCallback((message: string) => {
    setNote(message);
    setPhase('idle');
    state.value = RESTING;
  }, [state]);

  // "Entra a tu cuenta" is only true while signed out: once the member signs in, take it away
  // (owner, 17 Dec: it stayed on screen after signing in, until Roxi was pressed again).
  useEffect(() => {
    if (auth.status === 'signed_in') setNote((current) => (current === S.signIn ? null : current));
  }, [auth.status]);

  const start = useCallback(async () => {
    if (phase === 'starting' || phase === 'live') return;
    setNote(null);
    if (auth.status !== 'signed_in') {
      setNote(S.signIn);
      return;
    }
    setPhase('starting');
    state.value = THINKING;
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) return stop(S.noMic);
    }
    const session = await apiRequest('/api/roxi/session');
    const info = session.body as SessionInfo | null;
    if (!info?.enabled || !info.member) return stop(session.status === 0 ? S.offline : S.unavailable);
    const opened = await apiRequest('/api/mobile/v1/roxi/start', { method: 'POST' });
    const begin = opened.body as StartInfo | null;
    if (!opened.ok || !begin?.ok) return stop(begin?.message ?? S.unavailable);
    conversationId.current = begin.conversationId ?? null;
    const member = info.member;
    const locale = info.locale === 'en' ? 'en' : 'es';
    try {
      conversation.startSession({
        ...(begin.conversationToken ? { conversationToken: begin.conversationToken } : { agentId: begin.agentId ?? '' }),
        connectionType: 'webrtc',
        userId: member.yayId,
        overrides: { agent: { language: locale } },
        dynamicVariables: {
          member_name: member.firstName || member.yayId,
          member_yay_id: member.yayId,
          member_place: member.placeName ?? '',
          member_email_verified: member.emailVerified,
          member_language: locale,
          current_page: 'app-next:roxi',
          previous_conversation: '',
          platform_status: begin.status ?? '',
          member_preferences: 'The member is using the new Yavaya app on their phone. Pages you open appear in the phone browser.',
        },
        clientTools: narrated(roxiTools(toolContext)),
      });
    } catch {
      stop(S.failedToOpen);
    }
    return undefined;
  }, [phase, auth.status, conversation, toolContext, state, stop]);

  const end = useCallback(() => {
    conversation.endSession();
    setPhase('idle');
    state.value = RESTING;
    void report();
  }, [conversation, report, state]);

  const say = useCallback((text: string) => {
    if (phase !== 'live' || !text.trim()) return;
    add('you', text);
    conversation.sendUserMessage(text.trim());
  }, [phase, conversation, add]);

  const context = useCallback((text: string) => {
    if (phase !== 'live' || !text.trim()) return;
    conversation.sendContextualUpdate(text.trim());
  }, [phase, conversation]);

  const value = useMemo<RoxiVoice>(
    () => ({ phase, state, level, lines, results, note, muted, start, end, setMuted, say, context }),
    [phase, state, level, lines, results, note, muted, start, end, say, context],
  );
  return <RoxiVoiceContext.Provider value={value}>{children}</RoxiVoiceContext.Provider>;
}
