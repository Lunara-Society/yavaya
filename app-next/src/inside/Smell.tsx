import { StyleSheet, Text, View } from 'react-native';
import { failed } from '../alerts/health';
import { press } from '../hub/feel';
import { Gold, Rise, Room, styles as kit } from '../hub/kit';
import { ink, recess, words } from '../hub/material';
import { callShort } from '../hub/outside';
import { useTown } from '../hub/PlaceField';
import { countryOf } from '../salud/emergencyNumbers';
import { INSIDE as W } from '../words/inside';

/**
 * It smells of gas. Nothing to wait for and nothing to turn: what to do in five lines, and the fire brigade under the thumb.
 */
const FIRE = 'Bomberos';
export function Smell({ onBack }: { onBack: () => void }) {
  const [town] = useTown();
  const { urgent } = countryOf(town?.code);
  const fire = urgent.find(({ who }) => who.startsWith(FIRE));
  const { number } = fire ?? urgent[0]!;
  const dial = async () => { press(); if (!(await callShort(number))) failed('no dialler', 'inside'); };
  return (
    <Room title={W.smellTitle} line={W.smellLine} onBack={onBack} footer={<Gold label={fire ? W.fire(number) : W.urgent(number)} icon="phone" onPress={() => void dial()} />}>
      {W.smell.map((step, i) => (
        <Rise key={step.say} order={i} style={styles.step}>
          <View style={[recess, styles.count]}><Text style={styles.number}>{i + 1}</Text></View>
          <View style={[kit.grow, styles.said]}>
            <Text style={words.heading}>{step.say}</Text>
            {'more' in step ? <Text style={words.soft}>{step.more}</Text> : null}
          </View>
        </Rise>
      ))}
    </Room>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  count: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: ink.ember },
  number: { fontFamily: 'serif', fontSize: 20, color: ink.ember },
  said: { gap: 3 },
});
