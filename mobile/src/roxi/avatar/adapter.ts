/**
 * The one interface between the 3D room and Roxi's body. The room places her
 * and says what she is doing; the avatar decides how its body shows it. Her
 * photograph (puppet.ts) and a rigged glTF body (skeletal.ts) both answer it,
 * so either can stand in the room without the room changing.
 */
import type * as THREE from 'three';
import type { Act } from '../behavior.ts';
import type { Mind } from '../../nexus/roxiPuppet.ts';
import type { AvatarManifest } from './manifest.ts';

/** What drives her this frame (roxi/behavior.ts): her act, her state of mind, the room clock. */
export type Drive = { t: number; dt: number; act: Act; mind: Mind; still: boolean };

export interface AvatarAdapter {
  readonly manifest: AvatarManifest;
  /** Her body in the scene graph; the room adds it once. */
  readonly object: THREE.Object3D;
  /**
   * Stand with her feet at `feet`, `height` room units tall. `opacity` 0..1
   * fades her; `materialize` 0..1 is how far she has formed from light.
   */
  place(feet: THREE.Vector3, height: number, opacity: number, materialize: number): void;
  /** Move her body for this frame. */
  drive(d: Drive): void;
  dispose(): void;
}
