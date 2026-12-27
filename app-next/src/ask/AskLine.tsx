import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tap } from '../hub/feel';
import { Icon } from '../hub/icons';
import { gold, ink, recess } from '../hub/material';
import { canHear } from '../hub/senses';
import { ASK } from '../words/ask';
import { H } from '../words/hubs';
import { speakFirst } from './aloud';

// A changing example next to Mirador looked like an actual search result.
// Keep examples in Ask, where a person can explicitly choose and edit one.
export function AskLine({ onPress, short = false }: { onPress: () => void; short?: boolean }) {
  const voice = canHear();
  return (
    <View style={[recess, styles.line]}>
      <Pressable accessibilityRole="button" accessibilityLabel={ASK.title} onPressIn={tap}
        onPress={() => onPress()} style={({pressed}) => [styles.ask, short && styles.compact, pressed && styles.down]}>
        <Icon name="search" size={20} tint={ink.gold} weight={1.9} />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}
          style={[styles.text, short && styles.small]}>{ASK.title}</Text>
        {!voice && <Icon name="next" size={17} tint={ink.soft} />}
      </Pressable>
      {voice && <Pressable accessibilityRole="button" accessibilityLabel={H.speak} onPressIn={tap}
        onPress={() => { speakFirst(); onPress(); }} style={({pressed}) => [styles.voice, pressed && styles.down]}>
        <View style={[gold, styles.mic]}><Icon name="mic" size={21} tint={ink.onGold} weight={2} /></View>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 1, borderRadius: 25,
    backgroundImage: 'linear-gradient(170deg, #141820 0%, #080B10 64%, #101116 100%)',
    boxShadow: 'inset 0 0 0 1px rgba(226,196,133,0.27), inset 0 1px 0 rgba(255,238,196,0.11)' },
  ask: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 16, paddingRight: 12 },
  compact: { gap: 7, paddingLeft: 11, paddingRight: 8 },
  voice: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mic: { width: 39, height: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  small: { fontSize: 15 },
  down: { opacity: .76 },
  text: { flex: 1, fontSize: 16, fontWeight: '600', color: ink.title },
});
