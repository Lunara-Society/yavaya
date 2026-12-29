import { VideoView } from 'expo-video';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useEntranceFilm } from './useEntranceFilm';
import { useOpeningHaptics } from './openingHaptics';
import { openingFit } from './openingScore';

const FILM = require('../../assets/districts/nexus/roxi-opening.mp4');

type Props = { active: boolean; sound: boolean; cut: () => void; mark: () => void };

/** The closing shutter and sound are in the film. Reveal the ready home at playToEnd. */
export function RoxiOpening({active, sound, cut, mark}: Props) {
  const {width, height} = useWindowDimensions();
  const {player, firstFrame, painted} = useEntranceFilm(FILM, active, sound, cut);
  // Start the window once per visible film. Failed loads, preloading in the
  // background and returning from a phone lock must not advance the clock.
  const marked = useRef(false);
  useEffect(() => {
    if (!active || !painted || marked.current) return;
    marked.current = true;
    mark();
  }, [active, painted, mark]);
  useOpeningHaptics(player, active && painted);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView"
    contentFit={openingFit(width,height)} onFirstFrameRender={firstFrame} style={StyleSheet.absoluteFill} />;
}
