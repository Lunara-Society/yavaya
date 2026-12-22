import { useEffect, useRef } from 'react';
export type ExpoWebGLRenderingContext = WebGL2RenderingContext & { endFrameEXP: () => void };
/** A browser's canvas in place of the phone's GL view, with the same two moments: born, and one frame done. */
export function GLView({ onContextCreate, style }: { onContextCreate: (gl: ExpoWebGLRenderingContext) => void; style: { width: number; height: number; transform?: Array<{ scale: number }> } & object }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // A phone whose graphics are too old (`flat`): nothing can be made on what it gives.
    if ((globalThis as { PLAN?: { flat?: boolean } }).PLAN?.flat) { onContextCreate({} as ExpoWebGLRenderingContext); return; }
    const el = canvas.current!;
    el.width = style.width * devicePixelRatio;
    el.height = style.height * devicePixelRatio;
    const gl = el.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: true }) as ExpoWebGLRenderingContext;
    gl.endFrameEXP = () => undefined;
    // Behind a phone's context there is no canvas: whoever asks for it has to fail here too.
    Object.defineProperty(gl, 'canvas', { value: undefined });
    // The phone reads a photo's file by its name; here it is a picture that was already loaded under that name.
    const draw = gl.texImage2D.bind(gl) as (...args: unknown[]) => void;
    gl.texImage2D = ((...args: unknown[]) => {
      const last = args.at(-1) as { localUri?: string } | null;
      if (!last?.localUri) return draw(...args);
      const picture = (globalThis as unknown as { PICTURES: Map<string, unknown> }).PICTURES.get(last.localUri);
      if (!(picture instanceof Promise)) return draw(...args.slice(0, -1), picture);
      // Still being read: it is put in its place as soon as it is there.
      const place = gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      void picture.then((ready: unknown) => {
        const before = gl.getParameter(gl.TEXTURE_BINDING_2D);
        gl.bindTexture(gl.TEXTURE_2D, place);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        draw(...args.slice(0, -1), ready);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.bindTexture(gl.TEXTURE_2D, before);
      });
    }) as typeof gl.texImage2D;
    onContextCreate(gl);
  }, []);
  return <canvas ref={canvas} style={{ width: style.width, height: style.height, pointerEvents: 'none', display: 'block', transformOrigin: 'top left', transform: `scale(${style.transform?.[0]?.scale ?? 1})` }} />;
}
