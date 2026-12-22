import * as THREE from 'three';
import type { Gl } from './kit.ts';

/** A small picture already on the phone; or, in a browser, any picture it can draw. */
export type Picture = { localUri: string } | TexImageSource;

/** Straight to the graphics chip: the phone reads the file itself, without the picture passing through JavaScript. */
export function bringPicture(gl: Gl, renderer: THREE.WebGLRenderer, picture: Picture): { map: THREE.Texture; drop: () => void } {
  const texture = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture as TexImageSource);
  gl.generateMipmap(gl.TEXTURE_2D);
  ([[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const).forEach(([name, value]) => gl.texParameteri(gl.TEXTURE_2D, name, value));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  // three keeps its own account of what is bound, and has just been overtaken.
  renderer.resetState();
  return { map: new THREE.ExternalTexture(texture), drop: () => gl.deleteTexture(texture) };
}
