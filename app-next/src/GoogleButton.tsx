import { Image, Pressable, StyleSheet, Text } from 'react-native';
import { google, radius } from './design/tokens';
import { S } from './strings';

/** Google's own "G", cut unchanged from its pre-approved dark button (signin-assets.zip, 4x). */
const G_LOGO = require('../assets/google/google-g.png');

/** Pressed: the same dimming Android uses for a touched button; Google's colours stay as they are. */
const PRESSED_OPACITY = 0.85;

type Props = { onPress: () => void };

/** "Continuar con Google": straight to Google's sign-in in the phone's browser. */
export function GoogleButton({ onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={S.googleSignIn}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Image source={G_LOGO} style={styles.logo} accessibilityIgnoresInvertColors />
      <Text style={styles.text}>{S.googleSignIn}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: google.height,
    flexDirection: 'row',
    alignItems: 'center',
    gap: google.logoGap,
    paddingLeft: google.padStart,
    paddingRight: google.padEnd,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: google.stroke,
    backgroundColor: google.fill,
  },
  pressed: { opacity: PRESSED_OPACITY },
  logo: { width: google.logo, height: google.logo },
  text: { color: google.text, fontSize: google.fontSize, lineHeight: google.lineHeight, fontWeight: '500' },
});
