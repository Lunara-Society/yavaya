import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';

/** A camera pointed at a table with something on it, or at what the plan says (`view`: one picture, or many, thirty a second from when it begins to look); it "records" until it is told to stop. */
const TABLE = 'radial-gradient(ellipse 30% 13% at 50% 43%, #7E3B22 0%, #A9552E 55%, #5C2816 100%, transparent 101%), radial-gradient(ellipse 38% 17% at 50% 45%, #F1E4C9 0%, #D9C49B 84%, #A98F62 100%, transparent 101%), linear-gradient(180deg, #6D7B78 0%, #8B8674 34%, #8A5F3C 36%, #5E3A21 100%)';
const FRAME_MS = 1000 / 30;
const seen = (): string[] => [(globalThis as { PLAN?: { view?: string | string[] } }).PLAN?.view ?? []].flat();
/** What it sees, as pictures that were brought before they are needed. */
function Seen({ pictures }: { pictures: string[] }) {
  const began = useRef(Date.now());
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (pictures.length < 2) return undefined;
    const clock = setInterval(() => setNow(Math.min(pictures.length - 1, Math.floor((Date.now() - began.current) / FRAME_MS))), FRAME_MS / 2);
    return () => clearInterval(clock);
  }, [pictures]);
  return <img src={pictures[now]} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />;
}
export const CameraView = forwardRef(function CameraView({ style, onCameraReady }: { style?: object; onCameraReady?: () => void }, ref) {
  const pictures = useRef(seen()).current;
  const stop = useRef<() => void>(() => undefined);
  useImperativeHandle(ref, () => ({ recordAsync: () => new Promise((resolve) => { stop.current = () => resolve({ uri: 'file:///cache/film.mp4' }); }), stopRecording: () => stop.current() }));
  useEffect(() => { onCameraReady?.(); }, [onCameraReady]);
  return pictures.length ? <View style={[style, { overflow: 'hidden' } as object]}><Seen pictures={pictures} /></View> : <View style={[style, { backgroundImage: TABLE } as object]} />;
});
const granted = () => [{ granted: true, canAskAgain: true }, async () => ({ granted: true })];
export const useCameraPermissions = granted, useMicrophonePermissions = granted;
