import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makeSkeletalAvatar } from '../../../mobile/src/roxi/avatar/skeletal.ts';
import type { AvatarManifest } from '../../../mobile/src/roxi/avatar/manifest.ts';

const manifest: AvatarManifest = {
  id: 'test-mannequin', kind: 'gltf-skeletal', identity: 'interim', asset: 'test-mannequin.glb', height: 1.75,
  clips: { idle: 'Idle', speaking: 'Talk', examining: 'Look' }, bones: { head: 'Head' },
};
const W = 1600, H = 900;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.setScissorTest(true);
document.body.appendChild(renderer.domElement);
const camera = new THREE.PerspectiveCamera(30, (W / 4) / (H / 2), 0.1, 50);
camera.position.set(0.35, 1.25, 3.1);
camera.lookAt(0, 1.05, 0);
const states = [
  { label: 'idle', act: 'idle', mind: { look: 0, nodAt: -100, engage: 0 } },
  { label: 'looks right', act: 'attending', mind: { look: 1, nodAt: -100, engage: 1, body: 1 } },
  { label: 'examining', act: 'examining', mind: { look: 0, nodAt: -100, engage: 1, hold: 1 } },
  { label: 'speaking', act: 'speaking', mind: { look: -0.5, nodAt: -100, engage: 1, body: 0 } },
] as const;
const deg = (r: number) => Math.round((r * 180) / Math.PI * 10) / 10;
async function run() {
  const out: unknown[] = [];
  const q = new URLSearchParams(location.search);
  const files = [q.get('a') ?? 'test-mannequin.glb', q.get('b') ?? 'test-mannequin.opt.glb'];
  for (let row = 0; row < files.length; row++) {
    const buf = await (await fetch(files[row])).arrayBuffer();
    for (let col = 0; col < states.length; col++) {
      const gltf = await new GLTFLoader().parseAsync(buf.slice(0), '');
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(row ? '#14110c' : '#0c0f14');
      scene.add(new THREE.HemisphereLight('#fff1d6', '#2a1f14', 1.8));
      const key = new THREE.DirectionalLight('#ffe2b0', 2.4); key.position.set(-2, 4, 3); scene.add(key);
      const avatar = makeSkeletalAvatar(manifest, gltf);
      scene.add(avatar.object);
      avatar.place(new THREE.Vector3(0, 0, 0), 1.75, 1, 1);
      const s = states[col];
      // Two seconds of her behaviour at 60 fps: idle first, then the state's act (so a crossfade happens).
      for (let i = 0; i < 120; i++) {
        const t = i / 60;
        avatar.drive({ t, dt: 1 / 60, act: i < 30 ? 'idle' : s.act, mind: i < 30 ? { look: 0, nodAt: -100, engage: 0 } : s.mind, still: false });
      }
      avatar.object.updateMatrixWorld(true);
      const head = gltf.scene.getObjectByName('Head')!;
      const e = new THREE.Euler().setFromQuaternion(head.quaternion, 'YXZ');
      const wq = head.getWorldQuaternion(new THREE.Quaternion());
      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(wq);
      out.push({ file: files[row], state: s.label, playing: avatar.playing(), headLocalYawDeg: deg(e.y), headLocalPitchDeg: deg(e.x),
        faceDir: fwd.toArray().map((v) => Math.round(v * 100) / 100), bodyYawDeg: deg(avatar.object.children[0].rotation.y) });
      const x = col * (W / 4), y = (1 - row) * (H / 2);
      renderer.setViewport(x, y, W / 4, H / 2); renderer.setScissor(x, y, W / 4, H / 2);
      renderer.render(scene, camera);
      avatar.dispose();
    }
  }
  (window as any).RESULT = out;
}
run().catch((e) => { (window as any).RESULT = { error: String(e && e.stack || e) }; });
