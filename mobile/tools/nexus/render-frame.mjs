// Renders the Nexus home's GPU layer off the phone with Skia's own compiler
// (CanvasKit), driven by the real gravity engine, so its look can be checked
// on every change. Words, bars and buttons are React Native and not drawn here.
//   node tools/nexus/render-frame.mjs <out-dir> [seconds] [mode]
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NEXUS_SHADERS } from '../../src/render/nexusShaders.ts';
import { BODY, M, MAT, MODE_CODE, PLATE, makeWorld, stageOf, step } from '../../src/nexus/gravity.ts';
import { PORTALS } from '../../src/nexus/portals.ts';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const assets = join(here, '../../assets/nexus');
const out = process.argv[2] ?? join(here, 'out');
const seconds = Number(process.argv[3] ?? 3);
const mode = process.argv[4] ?? 'nexus';
mkdirSync(out, { recursive: true });
const CK = await (require('canvaskit-wasm/bin/full/canvaskit.js'))({ locateFile: (f) => require.resolve(`canvaskit-wasm/bin/full/${f}`) });
const fx = Object.fromEntries(Object.entries(NEXUS_SHADERS).map(([k, src]) => [k, CK.RuntimeEffect.Make(src, (e) => console.log(k, e))]));
const img = (p) => CK.MakeImageFromEncoded(readFileSync(p));
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

const W = 390, H = 844, DPR = 2, TOP = 100, BOTTOM = 112;
const st = stageOf(W, H, TOP, BOTTOM);
const n = PORTALS.length;
const w = makeWorld(n, st);
w.mode = MODE_CODE[mode];
for (let f = 0; f < seconds * 60; f += 1) step(w, n, st, 1 / 60, false);

const surface = CK.MakeSurface(W * DPR, H * DPR);
const c = surface.getCanvas();
c.scale(DPR, DPR);
const paintWith = (shader) => { const p = new CK.Paint(); p.setShader(shader); return p; };
const linear = (image, m) => image.makeShaderOptions(CK.TileMode.Decal, CK.TileMode.Decal, CK.FilterMode.Linear, CK.MipmapMode.None, m);

const focusAccent = w.focus >= 0 ? rgb(PORTALS[w.focus].accent) : [1, 0.6, 0.14];
c.drawRect(CK.LTRBRect(0, 0, W, H), paintWith(fx.NEXUS_STAGE_SKSL.makeShader([W, H, w.t, ...focusAccent, w.focus >= 0 ? 1 : 0, w.mode === 1 ? 1 : 0, st.roxiX, st.floorY, 0.3])));

const globeMap = img(join(assets, 'globe.png'));
const globeAt = w.mode === 1 ? { x: W / 2, y: st.cy - 10, s: 1.9 } : { x: W - 74, y: TOP + 62, s: 0.6 };
c.save(); c.translate(globeAt.x, globeAt.y); c.scale(globeAt.s, globeAt.s);
c.drawRect(CK.LTRBRect(-110, -100, 110, 100), paintWith(fx.NEXUS_GLOBE_SKSL.makeShaderWithChildren([w.t, -1.62 + 0.55 * Math.sin(w.t * 0.12), 0.4], [linear(globeMap, CK.Matrix.identity())])));
c.restore();

const plates = PORTALS.map((p) => img(join(assets, 'portals', `${p.id}.webp`)));
const drawPortal = (i) => {
  const b = i * BODY, m = i * MAT;
  const [x, y, , s, a] = w.bodies.slice(b, b + 5);
  if (a < 0.02) return;
  const im = plates[i];
  const k = Math.max(PLATE.w / im.width(), PLATE.h / im.height());
  const local = CK.Matrix.multiply(CK.Matrix.translated(-im.width() * k / 2, -im.height() * k / 2), CK.Matrix.scaled(k, k));
  const u = [w.t, ...rgb(PORTALS[i].accent), (x - W / 2) / W, 0, w.mats[m + M.active], w.mats[m + M.circuit], w.mats[m + M.materialize], 0, 0, 0, 9, w.mats[m + M.open], w.mats[m + M.pointy], w.mats[m + M.fog]];
  const p = paintWith(fx.NEXUS_PORTAL_SKSL.makeShaderWithChildren(u, [linear(im, local)]));
  p.setAlphaf(Math.min(1, a));
  c.save(); c.translate(x, y); c.scale(st.unit * s, st.unit * s);
  c.drawRect(CK.LTRBRect(-110, -100, 110, 100), p);
  c.restore();
};
const order = PORTALS.map((_, i) => i).sort((a, b) => w.bodies[a * BODY + 2] - w.bodies[b * BODY + 2]);
order.filter((i) => w.bodies[i * BODY + 2] < 0).forEach(drawPortal);

const roxi = img(join(assets, 'roxi.webp'));
const k = st.roxiH / roxi.height();
const x0 = st.roxiX - (roxi.width() * k) / 2;
const roxiShader = (mirror) => fx.NEXUS_ROXI_SKSL.makeShaderWithChildren([roxi.width(), roxi.height(), w.t, 1, 0.72, 0.3, 0.8, 1, mirror], [linear(roxi, CK.Matrix.identity())]);
const roxiAlpha = { nexus: 1, atlas: 0.55, directo: 0.3 }[mode];
for (const mirror of [1, 0]) {
  c.save();
  c.translate(x0, st.floorY);
  c.scale(k, mirror ? -k : k);
  c.translate(0, -roxi.height());
  const p = paintWith(roxiShader(mirror)); p.setAlphaf(roxiAlpha);
  c.drawRect(CK.LTRBRect(0, 0, roxi.width(), roxi.height()), p);
  c.restore();
}
order.filter((i) => w.bodies[i * BODY + 2] >= 0).forEach(drawPortal);

const file = join(out, `nexus-${mode}-${seconds}s.png`);
writeFileSync(file, surface.makeImageSnapshot().encodeToBytes());
console.log(file, 'focus', w.focus >= 0 ? PORTALS[w.focus].id : 'none');
