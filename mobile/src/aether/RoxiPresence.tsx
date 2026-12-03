import { useEffect, useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { roxiMedia, type RoxiClip } from './assets';
import { GOLD } from './ui';

const CROSSFADE_MS = 260;
const HALO_OPACITY = 0.34;
const HALO_RY = 0.42;
const HALO_CY = 0.56;
const HALO_MID = 0.34 / 3;
const HALF = 0.5;
const CLIPS: readonly RoxiClip[] = ['idle', 'talk', 'present'];

/** True once the player has a picture to show (a codec the device lacks stays false: the poster shows instead). */
function useReady(player: VideoPlayer | null): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!player) return;
    setReady(player.status === 'readyToPlay');
    const sub = player.addListener('statusChange', ({ status }) => setReady(status === 'readyToPlay'));
    return () => sub.remove();
  }, [player]);
  return ready;
}

/** A looping, muted player for one clip: her voice comes from the conversation, never from the clip. */
function useClip(clip: RoxiClip, playing: boolean): { player: VideoPlayer | null; ready: boolean } {
  const media = roxiMedia(clip);
  const source = media?.video ?? null;
  const player = useVideoPlayer(source);
  const ready = useReady(source ? player : null);
  useEffect(() => {
    if (!source) return;
    Object.assign(player, { loop: true, muted: true, audioMixingMode: 'mixWithOthers' });
    if (playing) player.play();
    else player.pause();
  }, [player, playing, source]);
  return { player: source ? player : null, ready };
}

function Layer({ visible, children }: { visible: boolean; children: ReactNode }) {
  const style = useAnimatedStyle(() => ({ opacity: withTiming(visible ? 1 : 0, { duration: CROSSFADE_MS }) }), [visible]);
  return <Animated.View style={[StyleSheet.absoluteFill, style]} pointerEvents="none">{children}</Animated.View>;
}

/**
 * Roxi as a filmed presence (assets/aether/roxi: her idle, talking and
 * presenting clips on black). Each clip loops muted and is composited with a
 * screen blend, so the black around her disappears into the scene; the clip
 * in use crossfades in. Under it, her poster frame; with no clip and no poster
 * the caller's fallback (her hologram) takes her place. A soft gold halo of
 * light stands behind her (the owner: her glow is gold).
 */
export function RoxiPresence({ clip, width, height, paused = false, halo = true, fallback }: {
  clip: RoxiClip;
  width: number;
  height: number;
  paused?: boolean;
  halo?: boolean;
  fallback: ReactNode;
}) {
  const idle = useClip('idle', !paused && clip === 'idle');
  const talk = useClip('talk', !paused && clip === 'talk');
  const present = useClip('present', !paused && clip === 'present');
  const players: Record<RoxiClip, { player: VideoPlayer | null; ready: boolean }> = { idle, talk, present };
  const wanted = players[clip].player ? clip : 'idle';
  const poster = roxiMedia(clip)?.poster ?? roxiMedia('idle')?.poster ?? null;
  const anyVideo = CLIPS.some((c) => players[c].player !== null);

  return (
    <View style={{ width, height }} pointerEvents="none">
      {halo ? (
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="roxi-halo" cx="0.5" cy={HALO_CY} rx="0.5" ry={HALO_RY}>
              <Stop offset="0" stopColor={GOLD.mid} stopOpacity={HALO_OPACITY} />
              <Stop offset="0.6" stopColor={GOLD.deep} stopOpacity={HALO_MID} />
              <Stop offset="1" stopColor={GOLD.deep} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Ellipse cx={width * HALF} cy={height * HALO_CY} rx={width * HALF} ry={height * HALO_RY} fill="url(#roxi-halo)" />
        </Svg>
      ) : null}
      {poster ? <Image source={poster} style={[StyleSheet.absoluteFill, styles.screen]} resizeMode="contain" /> : null}
      {!poster && !anyVideo ? fallback : null}
      {CLIPS.map((c) => {
        const { player, ready } = players[c];
        if (!player) return null;
        return (
          <Layer key={c} visible={ready && c === wanted}>
            <VideoView player={player} style={[StyleSheet.absoluteFill, styles.screen]} contentFit="contain" nativeControls={false} surfaceType="textureView" allowsPictureInPicture={false} />
          </Layer>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Her clips and posters sit on black: a screen blend lets the scene show where the black was.
  screen: { mixBlendMode: 'screen' },
});
