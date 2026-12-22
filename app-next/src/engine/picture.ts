import * as THREE from 'three';
import type { Gl } from './kit.ts';

/** A small picture already on the phone; or, in a browser, any picture it can draw. */
export type Picture = { localUri: string } | TexImageSource;

/** Straight to the graphics chip: the phone reads the file itself, without the picture passing through JavaScript. */
export function bringPicture(gl: Gl, renderer: THREE.WebGLRenderer, picture: Picture): { map: THREE.Texture; drop: () => void } {
  const texture = gl.createTexture();
  // three keeps an account of what is bound, so it is asked to do it. (Its resetState() would forget all of it, but it looks
  // for the canvas behind the context, and a phone has none: the page went black.)
  const state = renderer.state as unknown as { activeTexture: (slot: number) => void; bindTexture: (kind: number, texture: WebGLTexture) => void; unbindTexture: () => void; pixelStorei: (name: number, value: number | boolean) => void };
  state.activeTexture(gl.TEXTURE0);
  state.bindTexture(gl.TEXTURE_2D, texture);
  state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  state.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture as TexImageSource);
  gl.generateMipmap(gl.TEXTURE_2D);
  ([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const).forEach(([name, value]) => gl.texParameteri(gl.TEXTURE_2D, name, value));
  state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  state.unbindTexture();
  return { map: new THREE.ExternalTexture(texture), drop: () => gl.deleteTexture(texture) };
}
