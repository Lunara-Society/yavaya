import { StyleSheet, Text, View } from 'react-native';
import { ink, words } from '../hub/material';
import { FURNITURE as W } from '../words/furniture';
import { VARA, type Plank } from './lumber';

/** Every board from the yard as a bar, with the letters to pencil on it in the order they are sawn. The bars are to scale. */
const LONGEST = 6;
const CM = 100;
/** A piece shorter than this part of the bar has no room for its length: the letter is enough, the list says the rest. */
const NARROW = 0.13;
const TALL: Record<Plank['stock']['key'], number> = { board: 46, post: 34, batten: 24 };

export function Cuts({ planks }: { planks: readonly Plank[] }) {
  const longest = Math.min(LONGEST, Math.max(...planks.map(({ varas }) => varas)));
  return (
    <View style={styles.all}>
      {planks.map((plank, i) => {
        const whole = plank.varas * VARA;
        return (
          <View key={i} accessible accessibilityLabel={W.plank(plank.stock.key, plank.varas, plank.cuts.map(({ letter, long }) => `${letter} ${Math.round(long * CM)}`).join(', '))} style={styles.one}>
            <Text style={words.label}>{W.plank(plank.stock.key, plank.varas, '').replace(': ', '')}</Text>
            <View style={[styles.bar, { height: TALL[plank.stock.key], width: `${(plank.varas / longest) * CM}%` }]}>
              {plank.cuts.map(({ letter, long }, j) => (
                <View key={j} style={[styles.cut, { flex: long / whole }]}>
                  <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.letter}>{letter}{long / (longest * VARA) > NARROW ? <Text style={styles.long}>{`  ${Math.round(long * CM)}`}</Text> : null}</Text>
                </View>
              ))}
              <View style={{ flex: Math.max(0, plank.left) / whole }} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 14 },
  one: { gap: 5 },
  bar: { flexDirection: 'row', borderRadius: 4, overflow: 'hidden', backgroundColor: 'rgba(120,84,48,.20)', boxShadow: 'inset 0 0 0 1px rgba(214,170,110,.22)' },
  cut: { justifyContent: 'center', alignItems: 'center', borderRightWidth: 2, borderRightColor: '#04060A', backgroundImage: 'linear-gradient(180deg, #A9743F 0%, #8A5A2D 46%, #6E4521 100%)' },
  letter: { fontSize: 15, fontWeight: '700', color: '#1A0F05', fontVariant: ['tabular-nums'] },
  long: { fontSize: 13, fontWeight: '500' },
});
