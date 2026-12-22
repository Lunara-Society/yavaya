import { Pressable, StyleSheet, View, type ViewProps } from 'react-native';
import { tap } from './feel';
import { Icon, type IconName } from './icons';
import { gold, ink, obsidian } from './material';

/** Round keys in a row, as on a player: signs instead of words, for who does not read, with the name for who listens. */
export function Keys({ children }: { children: ViewProps['children'] }) {
  return <View style={styles.keys}>{children}</View>;
}

export function Key({ icon, label, onPress, large = false, disabled = false }: { icon: IconName; label: string; onPress: () => void; /** The one that matters. */ large?: boolean; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPressIn={tap} onPress={onPress} style={({ pressed }) => [large ? [gold, styles.large] : [obsidian, styles.small], pressed && styles.down, disabled && styles.dim]}>
      <Icon name={icon} size={large ? 34 : 28} tint={large ? ink.onGold : ink.title} weight={large ? 2.2 : 1.8} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  keys: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26 },
  small: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  large: { width: 78, height: 78, borderRadius: 39, alignItems: 'center', justifyContent: 'center' },
  down: { transform: [{ scale: 0.95 }] },
  dim: { opacity: 0.4 },
});
