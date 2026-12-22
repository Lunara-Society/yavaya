import { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text } from 'react-native';
import { useStill } from '../hub/feel';
import { styles as kit } from '../hub/kit';
import { ink } from '../hub/material';
import { SPEAK_ENGLISH as W } from '../words/english';

const LIGHT_MS = 320;
const REACH = 4;

/** One word of the phrase. It turns to gold when it was understood; when it was not, it says so with a line under it. Touched, it is heard alone. */
export function Word({ word, said, told, onPress }: { word: string; said: boolean; /** They have finished talking. */ told: boolean; onPress: () => void }) {
  const still = useStill();
  const light = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(light, { toValue: said ? 1 : 0, duration: still ? 0 : LIGHT_MS, useNativeDriver: true }).start();
  }, [light, said, still]);
  const missed = told && !said;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={missed ? W.missed(word) : word} hitSlop={REACH} onPress={onPress} style={({ pressed }) => pressed && kit.dim}>
      <Text style={[styles.word, missed && styles.missed]}>{word}</Text>
      <Animated.Text accessible={false} style={[styles.word, styles.gold, { opacity: light }]}>{word}</Animated.Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  word: { color: ink.title, fontFamily: 'serif', fontSize: 35, lineHeight: 46 },
  gold: { position: 'absolute', color: '#FFC553' },
  missed: { color: ink.ember, textDecorationLine: 'underline', textDecorationStyle: 'dotted' },
});
