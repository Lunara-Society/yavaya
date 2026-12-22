import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoxi } from '../../../mobile/src/roxi/voice-context';
import { driver } from '../roxi/driver';
import { useDriver } from '../roxi/useDriver';
import { S } from '../strings';
import { gold, ink, words } from './material';

/** While the member is talking with Roxi, she stays within reach here too: what she is doing, silence, and goodbye. */
export function RoxiBar() {
  const voice = useRoxi();
  const { doing } = useDriver();
  const insets = useSafeAreaInsets();
  if (voice.phase !== 'live') return null;
  return (
    <View style={{ paddingTop: insets.top, backgroundColor: '#04060A' }}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" onPress={driver.close} style={styles.control}><Text style={[words.body, { color: ink.gold }]}>{S.roxiName}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => voice.setMuted(!voice.muted)} style={styles.control}><Text style={words.body}>{voice.muted ? S.unmute : S.mute}</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={voice.end} style={styles.control}><Text style={words.body}>{S.endCall}</Text></Pressable>
      </View>
      {doing ? <Text accessibilityLiveRegion="polite" style={[gold, styles.doing]}>{doing}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 10 },
  control: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10 },
  doing: { marginHorizontal: 14, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 14, color: ink.onGold, fontWeight: '700', textAlign: 'center', borderRadius: 12 },
});
