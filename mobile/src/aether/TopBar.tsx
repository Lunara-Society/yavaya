import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Icon, type IconName } from '../design/icons';
import { T } from '../design/Text';
import { touch } from '../design/tokens';
import { cue } from '../motion/cues';
import { Wordmark } from './Wordmark';
import { GOLD, INK, SIZE } from './ui';

const SCRIM_EXTRA = 36;
const SCRIM_TOP = 0.92;
const SCRIM_MID = 0.55;
const SIDE = 6;
const BADGE = 18;
const BADGE_OFFSET = 8;
const BADGE_MAX = 99;
const BADGE_TEXT = 12;
const BADGE_PAD = 4;
const BADGE_LEADING = 2;
const WORDMARK = 19;
const ICON = 24;

function BarButton({ icon, label, onPress, tint = INK.text }: { icon: IconName; label: string; onPress: () => void; tint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        cue('tap');
        onPress();
      }}
      style={({ pressed }) => [styles.button, pressed && { backgroundColor: GOLD.soft }]}
    >
      <Icon name={icon} size={ICON} tint={tint} />
    </Pressable>
  );
}

/**
 * The top bar of the references: the menu on the left (and the way back when
 * deeper than a tab), the gold wordmark centred, and the bell on the right.
 * The red badge shows only a real unread count from the server; with no count
 * there is no badge. It floats over the scene on a fade to black.
 */
export function TopBar({ onMenu, onBack, onBell, onWordmark, badge }: {
  onMenu: () => void;
  onBack?: () => void;
  onBell: () => void;
  onWordmark: () => void;
  badge: number | null;
}) {
  const insets = useSafeAreaInsets();
  const height = insets.top + SIZE.topBar;
  return (
    <View pointerEvents="box-none" style={[styles.root, { height: height + SCRIM_EXTRA }]}>
      <Svg width="100%" height={height + SCRIM_EXTRA} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="topbar-scrim" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000" stopOpacity={SCRIM_TOP} />
            <Stop offset="0.6" stopColor="#000" stopOpacity={SCRIM_MID} />
            <Stop offset="1" stopColor="#000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#topbar-scrim)" />
      </Svg>
      <View style={[styles.row, { marginTop: insets.top, height: SIZE.topBar }]}>
        <View style={styles.side}>
          <BarButton icon="menu" label="Abrir el menú de distritos" onPress={onMenu} />
          {onBack ? <BarButton icon="back" label="Volver" onPress={onBack} /> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Yavaya. Ir al inicio" onPress={onWordmark} style={styles.center}>
          <Wordmark size={WORDMARK} />
        </Pressable>
        <View style={[styles.side, styles.right]}>
          <View>
            <BarButton icon="bell" label={badge ? `Avisos y mensajes: ${badge} sin leer` : 'Avisos y mensajes'} onPress={onBell} />
            {badge ? (
              <View pointerEvents="none" style={styles.badge}>
                <T variant="micro" color="#fff" style={styles.badgeText}>{badge > BADGE_MAX ? `${BADGE_MAX}+` : String(badge)}</T>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: SIDE },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end' },
  center: { alignItems: 'center', justifyContent: 'center', minHeight: touch.minTarget },
  button: { width: touch.minTarget, height: touch.minTarget, borderRadius: touch.minTarget, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: BADGE_OFFSET,
    right: BADGE_OFFSET,
    minWidth: BADGE,
    height: BADGE,
    borderRadius: BADGE,
    paddingHorizontal: BADGE_PAD,
    backgroundColor: INK.badge,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: `0 0 10px ${INK.badge}`,
  },
  badgeText: { fontSize: BADGE_TEXT, lineHeight: BADGE_TEXT + BADGE_LEADING, letterSpacing: 0 },
});
