import { VideoView } from 'expo-video';
import { StyleSheet } from 'react-native';
import { useEntranceFilm } from './useEntranceFilm';

const FILM = require('../../assets/districts/nexus/roxi-opening.mp4');

type Props = { active: boolean; sound: boolean; cut: () => void };

/** The last video frame is the gold pulse. Cut on playToEnd, never on a mount timer. */
export function RoxiOpening({active, sound, cut}: Props) {
  const {player, firstFrame} = useEntranceFilm(FILM, active, sound, cut);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView"
    contentFit="contain" onFirstFrameRender={firstFrame} style={StyleSheet.absoluteFill} />;
}
