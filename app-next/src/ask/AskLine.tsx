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
export function AskLine({ onPress, short = false, direct=false, call }: { onPress: () => void; short?: boolean; direct?:boolean; call?:()=>void }) {
  const voice = canHear();
  return (
    <View style={[recess, styles.line]}>
      <Pressable accessibilityRole="button" accessibilityLabel={ASK.title} onPressIn={tap}
        onPress={() => onPress()} style={({pressed}) => [styles.ask, short && styles.compact, pressed && styles.down]}>
        <Icon name="search" size={20} tint={ink.gold} weight={1.9} />
        <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}
          style={[styles.text, short && styles.small]}>{direct?'Buscar en Yavaya':ASK.title}</Text>
        {!voice && !call && <Icon name="next" size={17} tint={ink.soft} />}
      </Pressable>
      {(voice || !!call) && <Pressable accessibilityRole="button" accessibilityLabel={voice?'Dictarle a Roxi': 'Llamar a Roxi'}
        accessibilityHint={voice?'Revisá el texto antes de buscar.':H.speak} onPressIn={tap}
        onPress={() => { if (voice) { speakFirst(); onPress(); } else call?.(); }} style={({pressed}) => [styles.voice, pressed && styles.down]}>
        <View style={[gold, styles.mic]}><Icon name={voice?'mic':'phone'} size={19} tint={ink.onGold} weight={2}/>
          <Text maxFontSizeMultiplier={1.2} style={styles.roxi}>Roxi</Text></View>
      </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 1, borderRadius: 28,
    backgroundImage: 'linear-gradient(170deg, #23201D 0%, #101013 64%, #181716 100%)',
    boxShadow: 'inset 0 0 0 1px rgba(226,196,133,0.27), inset 0 1px 0 rgba(255,238,196,0.11)' },
  ask: { flex: 1, height: 48, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 16, paddingRight: 12 },
  compact: { gap: 7, paddingLeft: 11, paddingRight: 8 },
  voice: { minWidth: 84, paddingRight:4, height: 52, alignItems: 'center', justifyContent: 'center' },
  mic: { height: 46, minWidth: 82, paddingHorizontal:11, gap:5, flexDirection:"row", borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  roxi: {fontSize:15,fontWeight:'700',color:ink.onGold},
  small: { fontSize: 15 },
  down: { opacity: .76 },
  text: { flex: 1, fontSize: 16, fontWeight: '600', color: ink.title },
});
