/* eslint-disable ts-patterns/no-magic-numbers -- the report screen's type sizes and spacing, read together in the style sheet at the end */
/**
 * The crash report (AX-D053): when the app closed itself last time, the next
 * launch shows why, from Android's own record and the last JavaScript error,
 * so the owner can photograph it and send it. Shown once per crash.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lastExit } from '../../modules/yavaya-diagnostics';
import { GOLD, GLASS, INK } from '../aether/ui';
import { FATAL_KEY } from './recorder';
import { CRASH_REASONS, reportText, type Fatal } from './report';

const SEEN_KEY = 'yavaya.crashreport.seen.v1';
const VERSION = Constants.expoConfig?.version ?? '0.0.0';
const GAP = 16;

type Seen = { exit: number; fatal: number };

async function readSeen(): Promise<Seen> {
  try {
    const raw = await AsyncStorage.getItem(SEEN_KEY);
    return raw ? (JSON.parse(raw) as Seen) : { exit: 0, fatal: 0 };
  } catch {
    return { exit: 0, fatal: 0 };
  }
}

async function readFatal(): Promise<Fatal | null> {
  try {
    const raw = await AsyncStorage.getItem(FATAL_KEY);
    return raw ? (JSON.parse(raw) as Fatal) : null;
  } catch {
    return null;
  }
}

export function CrashReport() {
  const insets = useSafeAreaInsets();
  const [text, setText] = useState<string | null>(null);
  const [mark, setMark] = useState<Seen>({ exit: 0, fatal: 0 });

  useEffect(() => {
    (async () => {
      const [seen, fatal] = await Promise.all([readSeen(), readFatal()]);
      const exit = lastExit();
      const newExit = exit && CRASH_REASONS.has(exit.reason) && exit.timestamp > seen.exit ? exit : null;
      const newFatal = fatal && fatal.at > seen.fatal ? fatal : null;
      setMark({ exit: exit?.timestamp ?? seen.exit, fatal: fatal?.at ?? seen.fatal });
      if (newExit || newFatal) setText(reportText(VERSION, newExit, newFatal));
    })();
  }, []);

  const close = async () => {
    setText(null);
    try {
      await AsyncStorage.setItem(SEEN_KEY, JSON.stringify(mark));
    } catch {
      /* shown again next time: harmless */
    }
  };

  if (!text) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + GAP, paddingBottom: insets.bottom + GAP }]}>
        <Text style={styles.title} accessibilityRole="header">Informe de cierre</Text>
        <Text style={styles.lead}>La app se cerró sola la última vez. Haz una captura de esta pantalla y envíasela a Claude: dice dónde falló.</Text>
        <ScrollView style={styles.box} contentContainerStyle={styles.boxInner}>
          <Text selectable style={styles.mono}>{text}</Text>
        </ScrollView>
        <Pressable onPress={close} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>Entendido</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#050505', paddingHorizontal: GAP, gap: 12 },
  title: { fontFamily: 'Geist_600SemiBold', fontSize: 20, lineHeight: 26, color: GOLD.ink },
  lead: { fontFamily: 'Geist_400Regular', fontSize: 14, lineHeight: 20, color: INK.text },
  box: { flex: 1, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: GLASS.edge, backgroundColor: GLASS.fill },
  boxInner: { padding: 12 },
  mono: { fontFamily: 'GeistMono_400Regular', fontSize: 11, lineHeight: 15, color: INK.secondary },
  button: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 14, borderRadius: 14, backgroundColor: GLASS.fillStrong, borderWidth: StyleSheet.hairlineWidth, borderColor: GLASS.edgeLit },
  buttonText: { fontFamily: 'Geist_600SemiBold', fontSize: 15, color: GOLD.ink },
});
