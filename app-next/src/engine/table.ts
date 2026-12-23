import * as THREE from 'three';
import { damp, disposeTree, makeRenderer, type Gl } from './kit.ts';
import { makeOrbit } from './orbit.ts';

/** A table with a model on it, seen from its edge: the camera, the turning and the drawing that every small model shares. */
type View = { fov?: number; far: number; high?: number; turn?: number; tilt?: number; widest?: number; lowest?: number; highest?: number };

/** Puts the camera where a film wants it, in the measures of the model. */
export type Operator = (camera: THREE.PerspectiveCamera) => void;

export function makeTable(gl: Gl, width: number, height: number, { fov = 28, far, high = 0.2, ...limits }: View) {
  const renderer = makeRenderer(gl, width, height);
  const scene = new THREE.Scene();
  const table = new THREE.Group();
  scene.add(table);
  const camera = new THREE.PerspectiveCamera(fov, width / height, 0.05, 60);
  const orbit = makeOrbit(limits);
  const eye = { far: far * 1.12, high };
  const goal = { far, high };
  const spot = new THREE.Vector3();
  let operator: Operator | null = null;
  return {
    table,
    orbit,
    /** Gives the camera to somebody who films (tools/studio), and back to the finger with null. */
    film(next: Operator | null) { operator = next; if (next) { table.rotation.y = 0; next(camera); } },
    /** Steps back or closer, and looks higher or lower, without a jump. */
    look(next: { far?: number; high?: number }) { Object.assign(goal, next); },
    draw(dt: number) {
      if (operator) { operator(camera); renderer.render(scene, camera); return; }
      const { turn, tilt } = orbit.step(dt);
      eye.far = damp(eye.far, goal.far, 3, dt);
      eye.high = damp(eye.high, goal.high, 3, dt);
      table.rotation.y = turn;
      camera.position.set(0, eye.high + Math.sin(tilt) * eye.far, Math.cos(tilt) * eye.far);
      camera.lookAt(0, eye.high, 0);
      renderer.render(scene, camera);
    },
    /** For a finger that points at something. */
    camera,
    /** Where one looks from. */
    eye: () => camera.position,
    /** Where a point of the model is on the view, 0 to 1. */
    project(x: number, y: number, z: number) {
      table.updateMatrixWorld();
      table.localToWorld(spot.set(x, y, z));
      spot.project(camera);
      return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
    },
    resize(w: number, h: number) { camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setSize(w, h, false); },
    dispose() { disposeTree(scene); renderer.dispose(); },
  };
}
