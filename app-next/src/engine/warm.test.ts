import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { warmUp } from './warm.ts';

const paint = (name: string) => new THREE.ShaderMaterial({ fragmentShader: name, vertexShader: '' });
const thing = (name: string) => { const mesh = new THREE.Mesh(new THREE.BufferGeometry(), paint(name)); mesh.name = name; return mesh; };

/** A renderer that only writes down what it was shown, and whether it was wiped away. */
function pretend(onScreen = () => true) {
  const pictures: string[][] = [];
  const camera = new THREE.Camera();
  const seen = (scene: THREE.Object3D) => { const names: string[] = []; scene.traverseVisible((node) => { if (node.name && node.layers.test(camera.layers)) names.push(node.name); }); return names; };
  const warming = warmUp((scene) => { pictures.push(seen(scene)); }, () => { pictures.at(-1)!.push('wiped'); }, onScreen);
  return { pictures, warming, show: (scene: THREE.Object3D) => warming.draw(scene, camera) };
}

test('each of the first pictures makes one paint, and the first one that is kept has them all', () => {
  const scene = new THREE.Scene();
  scene.add(thing('sky'), thing('wall'), thing('wall'), thing('stone'));
  const { pictures, warming, show } = pretend();
  show(scene);
  assert.equal(warming.cold(), true);
  show(scene);
  show(scene);
  assert.equal(warming.cold(), false);
  show(scene);
  assert.deepEqual(pictures, [['sky', 'wiped'], ['sky', 'wall', 'wall', 'wiped'], ['sky', 'wall', 'wall', 'stone'], ['sky', 'wall', 'wall', 'stone']]);
});

test('what hangs from something that waits is not hidden with it, and nobody is left hidden', () => {
  const scene = new THREE.Scene();
  const late = thing('late');
  late.add(thing('early'));
  scene.add(thing('early'), late);
  const { pictures, show } = pretend();
  show(scene);
  assert.deepEqual(pictures[0], ['early', 'early', 'wiped']);
  assert.equal(late.layers.mask, 1);
});

test('a paint that comes later does not make the scene disappear again', () => {
  const scene = new THREE.Scene();
  scene.add(thing('one'));
  const { pictures, show } = pretend();
  show(scene);
  scene.add(thing('two'));
  show(scene);
  assert.deepEqual(pictures, [['one'], ['one', 'two']]);
});

test('a picture that is made once for later use is whole the first time', () => {
  const scene = new THREE.Scene();
  scene.add(thing('a'), thing('b'));
  const { pictures, show } = pretend(() => false);
  show(scene);
  assert.deepEqual(pictures, [['a', 'b']]);
});
