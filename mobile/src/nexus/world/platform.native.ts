/** On the phone the room is drawn through expo-gl; react-three-fiber's native entry loads bundled images for it. */
import * as THREE from 'three';

export { Canvas, useFrame, useThree } from '@react-three/fiber/native';

export function loadTexture(mod: number): THREE.Texture {
  // The native entry patches TextureLoader to accept a bundled module id.
  const tex = new THREE.TextureLoader().load(mod as unknown as string);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
