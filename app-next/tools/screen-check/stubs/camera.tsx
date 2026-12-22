import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';

/** A camera pointed at a table with something on it; it "records" until it is told to stop. */
const TABLE = 'radial-gradient(ellipse 30% 13% at 50% 43%, #7E3B22 0%, #A9552E 55%, #5C2816 100%, transparent 101%), radial-gradient(ellipse 38% 17% at 50% 45%, #F1E4C9 0%, #D9C49B 84%, #A98F62 100%, transparent 101%), linear-gradient(180deg, #6D7B78 0%, #8B8674 34%, #8A5F3C 36%, #5E3A21 100%)';
export const CameraView = forwardRef(function CameraView({ style, onCameraReady }: { style?: object; onCameraReady?: () => void }, ref) {
  const stop = useRef<() => void>(() => undefined);
  useImperativeHandle(ref, () => ({ recordAsync: () => new Promise((resolve) => { stop.current = () => resolve({ uri: 'file:///cache/film.mp4' }); }), stopRecording: () => stop.current() }));
  useEffect(() => { onCameraReady?.(); }, [onCameraReady]);
  return <View style={[style, { backgroundImage: TABLE } as object]} />;
});
const granted = () => [{ granted: true, canAskAgain: true }, async () => ({ granted: true })];
export const useCameraPermissions = granted, useMicrophonePermissions = granted;
