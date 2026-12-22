import { Pressable, StyleSheet, Text, View } from 'react-native';
import { press } from '../hub/feel';
import { styles as kit } from '../hub/kit';
import { ink, words } from '../hub/material';
import { MOTO as W } from '../words/moto';
import { PAINTS, paintsOf, type Paint } from './bikes';

/** Its colour, chosen from chips of real paint: lacquer with the light of a workshop on it. */
export function PaintChips({ value, onChange }: { value: Paint; onChange: (paint: Paint) => void }) {
  return (
    <View style={kit.field}>
      <View style={styles.top}><Text style={[words.label, kit.grow]}>{W.paint}</Text><Text style={words.body}>{W.paints[value]}</Text></View>
      <View style={styles.row}>
        {paintsOf.map((paint) => {
          const [lit, body, dark] = PAINTS[paint].chip;
          const on = paint === value;
          return (
            <Pressable key={paint} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={W.paints[paint]} hitSlop={3} onPress={() => { press(); onChange(paint); }}
              style={[styles.chip, { backgroundColor: body, backgroundImage: `linear-gradient(152deg, ${lit} 0%, ${body} 34%, ${body} 58%, ${dark} 100%)` }, on && styles.on]} />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { flexGrow: 1, flexBasis: '21%', height: 46, borderRadius: 13, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -2px 3px rgba(0,0,0,0.45), 0 6px 12px rgba(0,0,0,0.45)' },
  on: { boxShadow: `inset 0 1px 0 rgba(255,255,255,0.42), inset 0 -2px 3px rgba(0,0,0,0.45), 0 0 0 2px #04060A, 0 0 0 4px ${ink.gold}, 0 8px 14px rgba(0,0,0,0.5)` },
});
