import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { View } from 'react-native';

/**
 * A camera pointed at a table with something on it, or at what the plan says. `view` is one picture, or many, thirty a second from when
 * it begins to look (with `order`, which of them comes when: most are seen more than once). It "records" until it is told to stop, and
 * reads the code of `reads` after so many milliseconds.
 */
type Look = { pictures: string[]; order?: number[] };
type Plan = { view?: string | string[] | Look; reads?: { after: number; data: string } };
const plan = (): Plan => (globalThis as { PLAN?: Plan }).PLAN ?? {};
const TABLE = 'radial-gradient(ellipse 30% 13% at 50% 43%, #7E3B22 0%, #A9552E 55%, #5C2816 100%, transparent 101%), radial-gradient(ellipse 38% 17% at 50% 45%, #F1E4C9 0%, #D9C49B 84%, #A98F62 100%, transparent 101%), linear-gradient(180deg, #6D7B78 0%, #8B8674 34%, #8A5F3C 36%, #5E3A21 100%)';
const FRAME_MS = 1000 / 30;
const seen = (): Look => { const { view } = plan(); return view && typeof view === 'object' && !Array.isArray(view) ? view : { pictures: [view ?? []].flat() }; };
/** What it sees, as pictures that were brought before they are needed. */
function Seen({ pictures, order }: Look) {
  const began = useRef(Date.now());
  const [now, setNow] = useState(0);
  const last = (order ?? pictures).length - 1;
  useEffect(() => {
    if (last < 1) return undefined;
    const clock = setInterval(() => setNow(Math.min(last, Math.floor((Date.now() - began.current) / FRAME_MS))), FRAME_MS / 2);
    return () => clearInterval(clock);
  }, [last]);
  return <img src={pictures[order?.[now] ?? now]} decoding="sync" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />;
}
type Props = { style?: object; onCameraReady?: () => void; onBarcodeScanned?: (code: { data: string }) => void };
export const CameraView = forwardRef(function CameraView({ style, onCameraReady, onBarcodeScanned }: Props, ref) {
  const view = useRef(seen()).current;
  const stop = useRef<() => void>(() => undefined);
  const read = useRef(onBarcodeScanned);
  read.current = onBarcodeScanned;
  useImperativeHandle(ref, () => ({ recordAsync: () => new Promise((resolve) => { stop.current = () => resolve({ uri: 'file:///cache/film.mp4' }); }), stopRecording: () => stop.current() }));
  useEffect(() => { onCameraReady?.(); }, [onCameraReady]);
  useEffect(() => {
    const { reads } = plan();
    if (!reads) return undefined;
    const clock = setTimeout(() => read.current?.({ data: reads.data }), reads.after);
    return () => clearTimeout(clock);
  }, []);
  return view.pictures.length ? <View style={[style, { overflow: 'hidden' } as object]}><Seen {...view} /></View> : <View style={[style, { backgroundImage: TABLE } as object]} />;
});
const granted = () => [{ granted: true, canAskAgain: true }, async () => ({ granted: true })];
export const useCameraPermissions = granted, useMicrophonePermissions = granted;
