import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { qrPath } from './qrCode';

/** A code set into the slab on its own piece of paper: cameras need the light border around it. */
export function Qr({ text, side, label }: { text: string; side: number; label: string }) {
  const { size, path } = useMemo(() => qrPath(text), [text]);
  const border = side * 0.075;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.paper, { width: side, height: side, padding: border, borderRadius: side * 0.07 }]}>
      <Svg width={side - border * 2} height={side - border * 2} viewBox={`0 0 ${size} ${size}`}><Path d={path} fill="#15110A" /></Svg>
    </View>
  );
}

const styles = StyleSheet.create({ paper: { backgroundColor: '#F7F2E6', boxShadow: '0 14px 24px rgba(0,0,0,0.55), inset 0 0 18px rgba(148,116,58,0.12)' } });
