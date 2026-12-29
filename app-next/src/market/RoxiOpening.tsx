import { useEventListener } from 'expo';
import { VideoView } from 'expo-video';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useEntranceFilm } from './useEntranceFilm';
import { useOpeningHaptics } from './openingHaptics';
import { openingFit, studioCue } from './openingScore';

const FILM = require('../../assets/districts/nexus/roxi-opening.mp4');

type Props = { active: boolean; sound: boolean; cut: () => void; mark: () => void; prepare:()=>void; reveal:()=>void };

/** The closing shutter and sound are in the film. Hand control back at playToEnd. */
export function RoxiOpening({active, sound, cut, mark, prepare, reveal}: Props) {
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
  // Drive all three cues from decoded time even when the motor is off.
  // The last few frames are black, but the impact sound is still playing.
  const cue = useRef(0);
  useLayoutEffect(()=>{
    if (!active || !painted) return;
    player.timeUpdateEventInterval=.04;
    return ()=>{player.timeUpdateEventInterval=0;};
  },[player,active,painted]);
  useEventListener(player,'timeUpdate',({currentTime})=>{
    if (!active || !painted || !player.playing) return;
    const next=studioCue(currentTime);
    if (next<=cue.current) return;
    if (!cue.current) prepare();
    if (next===2) reveal();
    cue.current=next;
  });
  useOpeningHaptics(player, active && painted);
  return <VideoView player={player} nativeControls={false} surfaceType="textureView"
    contentFit={openingFit(width,height)} onFirstFrameRender={firstFrame} style={StyleSheet.absoluteFill} />;
}
