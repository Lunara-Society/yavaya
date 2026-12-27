import { useEventListener } from 'expo';
import { VideoView } from 'expo-video';
import { useEntranceFilm } from './useEntranceFilm';
import { useLayoutEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

const FILM = require('../../assets/districts/nexus/obsidiana.mp4');

type Props = {
  active: boolean;
  sound: boolean;
  awaken: () => void;
  finish: () => void;
  skip: () => void;
};

/** The player clock drives the rail and the transition back to the live stage, even after a screen lock. */
export function Obsidiana({active, sound, awaken, finish, skip}: Props) {
  const {player, firstFrame} = useEntranceFilm(FILM, active, sound, finish);
  const [bounds, measure] = useState({width:0, height:0});
  const width = Math.min(bounds.width, bounds.height * 9 / 16);
  const lit = useRef(false);
  const fading = useRef(false);
  const light = useRef(new Animated.Value(1)).current;
  useLayoutEffect(() => {
    player.timeUpdateEventInterval = .06;
    return () => light.stopAnimation();
  }, [player, light]);
  useEventListener(player, 'timeUpdate', ({currentTime}) => {
    if (!active) return;
    if (!lit.current && currentTime >= 7.6) {
      lit.current = true;
      awaken();
    }
    if (!fading.current && currentTime >= 11.76) {
      fading.current = true;
      Animated.timing(light, {toValue: 0, duration: 180, useNativeDriver: true}).start();
    }
  });
  return <Pressable style={StyleSheet.absoluteFill} onLayout={({nativeEvent:{layout}})=>measure({width:layout.width, height:layout.height})}
    accessible={false} onPress={skip}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.studio, styles.center, {opacity: light}]}>
      <VideoView player={player} nativeControls={false} surfaceType="textureView"
        contentFit="contain" onFirstFrameRender={firstFrame}
        style={StyleSheet.absoluteFill} />
      {width>0 && <View style={[styles.frame,{width,height:width*16/9}]}>
        <View style={[styles.edge,styles.left]}/><View style={[styles.edge,styles.right]}/>
        <View style={styles.base}/>
      </View>}
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({
  studio:{backgroundColor:'#000'},
  center:{alignItems:'center',justifyContent:'center'},
  frame:{flexDirection:'row',justifyContent:'space-between'},
  edge:{width:'13%'},
  base:{position:'absolute',bottom:0,left:0,right:0,height:'6%',
    backgroundImage:'linear-gradient(0deg, #000000 0%, rgba(0,0,0,0) 100%)'},
  left:{backgroundImage:'linear-gradient(90deg, #000000 0%, rgba(0,0,0,0) 100%)'},
  right:{backgroundImage:'linear-gradient(270deg, #000000 0%, rgba(0,0,0,0) 100%)'},
});
