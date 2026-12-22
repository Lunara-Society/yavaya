import * as THREE from 'three';
import { makeRenderer, type Gl } from './kit.ts';

/** A picture made only by a shader, filling the view: water, sky, a flame. */
const VERTEX = /* glsl */ `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }`;

export function makeQuad<U extends Record<string, THREE.IUniform>>(gl: Gl, width: number, height: number, fragment: string, uniforms: U) {
  const renderer = makeRenderer(gl, width, height);
  const aspect = { value: width / height };
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: `varying vec2 at;\nuniform float aspect;\n${fragment}`, uniforms: { ...uniforms, aspect }, depthTest: false, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.Camera();
  return {
    renderer,
    uniforms,
    draw: () => renderer.render(scene, camera),
    resize(w: number, h: number) { aspect.value = w / h; renderer.setSize(w, h, false); },
    dispose() { mesh.geometry.dispose(); material.dispose(); renderer.dispose(); },
  };
}
