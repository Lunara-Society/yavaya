import { VideoView } from 'expo-video';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useEntranceFilm } from './useEntranceFilm';
import { useOpeningHaptics } from './openingHaptics';
import { openingFit } from './openingScore';

const FILM = require('../../assets/districts/nexus/roxi-opening.mp4');

type Props = { active: boolean; sound: boolean; cut: () => void };

/** The closing shutter and sound are in the film. Reveal the ready home at playToEnd. */
export function RoxiOpening({active, sound, cut}: Props) {
  const {width, height} = useWindowDimensions();
  const {player, firstFrame, painted} = useEntranceFilm(FILM, active, sound, cut);
  useOpeningHaptics(player, active && painted);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView"
    contentFit={openingFit(width,height)} onFirstFrameRender={firstFrame} style={StyleSheet.absoluteFill} />;
}
