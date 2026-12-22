import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tap, tick } from '../hub/feel';
import { Icon } from '../hub/icons';
import { styles as kit } from '../hub/kit';
import { gold, ink, obsidian } from '../hub/material';
import { VITALS as W } from '../words/vitals';

/** Ten large keys, for a finger that shakes and eyes that need glasses. They ask for no point and no line: "12882" is 128/82. */
const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']] as const;

type Props = { onDigit: (digit: string) => void; onErase: () => void; onNext: () => void; ready: boolean };
export function Pad({ onDigit, onErase, onNext, ready }: Props) {
  const digit = (n: string) => (
    <Pressable key={n} accessibilityRole="button" accessibilityLabel={n} onPressIn={tick} onPress={() => onDigit(n)} style={({ pressed }) => [obsidian, styles.key, pressed && styles.down]}>
      <Text style={styles.digit} maxFontSizeMultiplier={1.2}>{n}</Text>
    </Pressable>
  );
  return (
    <View style={styles.pad}>
      {ROWS.map((row) => <View key={row[0]} style={styles.row}>{row.map(digit)}</View>)}
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={W.erase} onPressIn={tap} onPress={onErase} style={({ pressed }) => [styles.key, pressed && kit.quietDown]}><Icon name="erase" size={28} tint={ink.soft} /></Pressable>
        {digit('0')}
        <Pressable accessibilityRole="button" accessibilityLabel={W.next} accessibilityState={{ disabled: !ready }} disabled={!ready} onPressIn={tap} onPress={onNext} style={({ pressed }) => [ready ? gold : obsidian, styles.key, pressed && styles.down]}>
          <Icon name="check" size={30} tint={ready ? ink.onGold : ink.soft} weight={2.4} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  key: { flex: 1, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  down: { transform: [{ scale: 0.97 }], opacity: 0.86 },
  digit: { fontSize: 27, lineHeight: 34, color: ink.title, fontWeight: '400', fontVariant: ['tabular-nums'] },
});
