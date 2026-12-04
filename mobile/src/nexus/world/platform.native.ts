/** On the phone the room is drawn through expo-gl; react-three-fiber's native entry loads bundled images for it. */
import { Asset } from 'expo-asset';
import * as THREE from 'three';

export { Canvas, useFrame, useThree } from '@react-three/fiber/native';

/**
 * expo-gl decodes only PNG and JPEG. Any other picture decodes to nothing, and
 * the empty pointer crashes the graphics driver (app 0.7.0), so it is refused
 * here, where the room can still fall back to its 2D stage (AX-D052).
 */
const DECODABLE: ReadonlySet<string> = new Set(['png', 'jpg', 'jpeg']);

export function loadTexture(mod: number, onError: (e: unknown) => void): THREE.Texture {
  const type = (Asset.fromModule(mod).type ?? '').toLowerCase();
  if (!DECODABLE.has(type)) throw new Error(`expo-gl cannot decode a .${type} picture; use PNG or JPEG`);
  // The native entry patches TextureLoader to accept a bundled module id.
  const tex = new THREE.TextureLoader().load(mod as unknown as string, undefined, undefined, onError);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
