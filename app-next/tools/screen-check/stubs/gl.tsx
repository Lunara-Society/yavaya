import { useEffect, useRef } from 'react';
export type ExpoWebGLRenderingContext = WebGL2RenderingContext & { endFrameEXP: () => void };
/** A browser's canvas in place of the phone's GL view, with the same two moments: born, and one frame done. */
export function GLView({ onContextCreate, style }: { onContextCreate: (gl: ExpoWebGLRenderingContext) => void; style: { width: number; height: number } & object }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    el.width = style.width * devicePixelRatio;
    el.height = style.height * devicePixelRatio;
    const gl = el.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }) as ExpoWebGLRenderingContext;
    gl.endFrameEXP = () => undefined;
    // The phone reads a photo's file by its name; here it is a picture that was already loaded under that name.
    const draw = gl.texImage2D.bind(gl) as (...args: unknown[]) => void;
    gl.texImage2D = ((...args: unknown[]) => { const last = args.at(-1) as { localUri?: string } | null; draw(...args.slice(0, -1), last?.localUri ? (globalThis as unknown as { PICTURES: Map<string, unknown> }).PICTURES.get(last.localUri) : last); }) as typeof gl.texImage2D;
    onContextCreate(gl);
  }, []);
  return <canvas ref={canvas} style={{ width: style.width, height: style.height, pointerEvents: 'none', display: 'block' }} />;
}
