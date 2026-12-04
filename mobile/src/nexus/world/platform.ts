/** The web build draws the room with react-three-fiber's DOM canvas. */
import { Asset } from 'expo-asset';
import * as THREE from 'three';

export { Canvas, useFrame, useThree } from '@react-three/fiber';

export function loadTexture(mod: number, onError: (e: unknown) => void): THREE.Texture {
  const tex = new THREE.TextureLoader().load(Asset.fromModule(mod).uri, undefined, undefined, onError);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
