import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet } from 'react-native';

/**
 * Keeps the screen on while it is on the page: hands that press on a wound cannot touch a phone that goes dark. A film
 * keeps it on for as long as it plays, so this is one: black, silent, and too small to be seen.
 */
const FILM = require('../../assets/sound/despierta.mp4');

export function Awake() {
  const player = useVideoPlayer(FILM, (film) => {
    film.loop = true;
    film.muted = true;
    film.audioMixingMode = 'mixWithOthers';
    film.keepScreenOnWhilePlaying = true;
    film.play();
  });
  return <VideoView player={player} nativeControls={false} surfaceType="textureView" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.speck} />;
}

const styles = StyleSheet.create({ speck: { position: 'absolute', width: 2, height: 2, opacity: 0.02 } });
