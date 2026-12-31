import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../mobile/src/business/auth';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, radius, space } from '../design/tokens';
import { S } from '../strings';
import type { AlphaState } from './accessFacts';
import { alphaEnabled, checkAlpha } from './accessClient';

const CHECK_INTERVAL_MS = 15_000;

export function AlphaGate({ children }: { children: ReactNode }) {
  if (!alphaEnabled()) return <>{children}</>;
  return <AlphaAuthorization>{children}</AlphaAuthorization>;
}

function AlphaAuthorization({ children }: { children: ReactNode }) {
  const auth = useAuth();
  if (auth.status === 'checking') return <AccessScreen state="checking" />;
  if (!auth.token || auth.status !== 'signed_in') return <AccessScreen state={auth.alphaAccessEnded ? "denied" : "sign_in"} />;
  // Switching accounts destroys every cached decision and in-flight check.
  return <VerifiedSession key={auth.token} token={auth.token}>{children}</VerifiedSession>;
}

function VerifiedSession({ token, children }: { token: string; children: ReactNode }) {
  const [state, setState] = useState<AlphaState>('checking');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let alive = true;
    let sequence = 0;
    let controller: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = AppState.currentState !== 'background' && AppState.currentState !== 'inactive';
    const cancel = () => {
      sequence += 1;
      controller?.abort();
      controller = null;
      if (timer) clearTimeout(timer);
      timer = null;
    };
    const check = async (block: boolean) => {
      cancel();
      if (!active || !alive) return;
      const id = sequence;
      if (block) setState('checking');
      const request = new AbortController();
      controller = request;
      const next = await checkAlpha(token, request);
      if (!alive || !active || id !== sequence) return;
      setState(next);
      // Serial checks while open; a denial/error unmounts the entire stage.
      timer = setTimeout(() => void check(false), CHECK_INTERVAL_MS);
    };
    const sub = AppState.addEventListener('change', next => {
      active = next === 'active';
      cancel();
      // Hide content before foregrounding, and discard late in-flight answers.
      setState('checking');
      if (active) void check(true);
    });
    void check(true);
    return () => { alive = false; cancel(); sub.remove(); };
  }, [token, retry]);

  return state === 'allowed' ? <>{children}</> :
    <AccessScreen state={state} onRetry={() => setRetry(value => value + 1)} />;
}

function AccessScreen({ state, onRetry }: { state: AlphaState; onRetry?: () => void }) {
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const signIn = async () => {
    setBusy(true); setFailed(false);
    try {
      const result = await auth.signIn('any', true);
      if (!result.ok) setFailed(result.reason !== 'cancelled' && result.reason !== 'access_ended');
    } catch { setFailed(true); }
    finally { setBusy(false); }
  };
  const title = state === 'denied' ? S.alphaEnded : S.alphaTitle;
  const message = state === 'checking' ? S.alphaChecking : state === 'denied' ? S.alphaDenied :
    state === 'offline' ? S.alphaOffline : S.alphaSignIn;
  return (
    <View style={[styles.screen, { paddingTop: insets.top + space[5], paddingBottom: insets.bottom + space[5] }]} testID="alpha-access-gate">
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <Text style={styles.text}>{message}</Text>
      {state === 'checking' || busy ? <ActivityIndicator color={color.metal} /> : <>
        {state === 'sign_in' || state === 'denied' ? <Pressable accessibilityRole="button" onPress={() => void signIn()} style={styles.button}><Text style={styles.action}>{S.alphaSignInButton}</Text></Pressable> : null}
        {onRetry && state !== 'sign_in' ? <Pressable accessibilityRole="button" onPress={onRetry} style={styles.button}><Text style={styles.action}>{S.alphaRetry}</Text></Pressable> : null}
        {failed ? <Text style={styles.text}>{S.alphaSignInFailed}</Text> : null}
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(SERVER_URL + '/privacy').catch(() => undefined)}><Text style={styles.link}>{S.alphaPrivacy}</Text></Pressable>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(SERVER_URL + '/account/delete').catch(() => undefined)}><Text style={styles.link}>{S.alphaDelete}</Text></Pressable>
      </>}
    </View>
  );
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.void, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space[5], gap: space[4] },
  title: { fontSize: 24, fontWeight: '600', color: color.metal, textAlign: 'center' },
  text: { color: color.text, fontSize: 16, lineHeight: 24, textAlign: 'center' },
  button: { borderColor: color.metal, borderWidth: 1, borderRadius: radius.pill, padding: space[4], minHeight: 48 },
  link: { color: color.textSecondary, fontSize: 14, textDecorationLine: 'underline', textAlign: 'center', padding: space[2] },
  action: { color: color.metal, fontSize: 16, fontWeight: '600', textAlign: 'center' },
});
