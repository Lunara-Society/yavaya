// Compiles every SYNAPSE shader with Skia's own compiler (CanvasKit) and renders
// reference frames, so a shader error is found here and never on a phone.
//   node tools/synapse/check-shaders.mjs <out-dir>
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHADERS } from '../../src/render/shaders.ts';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? join(here, 'out');
mkdirSync(out, { recursive: true });
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js');
const CK = await CanvasKitInit({ locateFile: (f) => require.resolve(`canvaskit-wasm/bin/full/${f}`) });

let failed = 0;
const effects = {};
for (const [name, src] of Object.entries(SHADERS)) {
  let err = '';
  const e = CK.RuntimeEffect.Make(src, (m) => (err += m));
  if (!e) { failed += 1; console.log(`FAIL ${name}\n${err}`); } else { effects[name] = e; console.log(`ok   ${name}`); }
}
if (failed) process.exit(1);

const W = 360, H = 360;
function render(name, effect, uniforms, child) {
  const surface = CK.MakeSurface(W, H);
  const canvas = surface.getCanvas();
  canvas.clear(CK.BLACK);
  const shader = child ? effect.makeShaderWithChildren(uniforms, [child]) : effect.makeShader(uniforms);
  const paint = new CK.Paint(); paint.setShader(shader);
  canvas.drawRect(CK.LTRBRect(0, 0, W, H), paint);
  const img = surface.makeImageSnapshot();
  writeFileSync(join(out, `${name}.png`), img.encodeToBytes());
  surface.delete();
}
const accent = [0.25, 0.84, 0.61];
render('atmosphere', effects.ATMOSPHERE_SKSL, [W, H, 3.0, ...accent, 0.4, 0.2, -0.1, 0.1, 1]);
render('edge', effects.EDGE_SKSL, [W, H, 18, 0.3, -0.2, ...accent, 1, 0.5, 0]);
render('object', effects.OBJECT_SKSL, [W, H, 1.0, 0.6, 0.35, ...accent, 1, 72, 0.25]);
render('awaken', effects.AWAKEN_SKSL, [W, H, 2.0, 0.8, 0.7, 0.72, 0.64, 1.0]);
// Aether glass (AX-04): at rest, a district card (accent-tinted edge), focused, and pressed (highlight under the finger).
const champagneLit = [0.886, 0.761, 0.478];
for (const [label, tint, focus, press, acc] of [
  ['rest', 0, 0, [0, 0, 0], champagneLit],
  ['district', 0.5, 0, [0, 0, 0], accent],
  ['focus', 0, 1, [0, 0, 0], champagneLit],
  ['pressed', 0, 0, [0.2, -0.3, 1], champagneLit],
]) render(`aether-glass-${label}`, effects.AETHER_GLASS_SKSL, [W, H, 18, ...acc, tint, focus, ...press]);
const roxi = CK.MakeImageFromEncoded(readFileSync(join(here, '../../assets/roxi/roxi-face.webp')));
const child = roxi
  ? roxi.makeShaderOptions(CK.TileMode.Decal, CK.TileMode.Decal, CK.FilterMode.Linear, CK.MipmapMode.None, CK.Matrix.scaled(W / roxi.width(), H / roxi.height()))
  : null;
const names = ['particles', 'data', 'fragments', 'light', 'mesh', 'wave', 'molecular'];
for (let t = 0; t < 7; t += 1) for (const p of [0.35, 0.7]) {
  render(`recon-${t}-${names[t]}-${Math.round(p * 100)}`, effects.RECON_SKSL, [W, H, p, t, 1.2, 4, 0.5, 0.5, ...accent, 1], child);
}
// Phone-sized frames of the environment and of Roxi's hologram (her picture and depth map as the two children).
function renderPhone(name, effect, uniforms, children = []) {
  const PW = 390, PH = 844;
  const surface = CK.MakeSurface(PW, PH);
  const canvas = surface.getCanvas();
  canvas.clear(CK.BLACK);
  // Synapse draws her over the atmosphere; the Aether look (AX-04) is absolute black.
  if (name.startsWith('roxi') && !name.includes('aether')) {
    const bg = new CK.Paint();
    bg.setShader(effects.ATMOSPHERE_SKSL.makeShader([PW, PH, 4.0, 0.72, 0.64, 1.0, 1.0, 0, 0, 0.25, 1]));
    canvas.drawRect(CK.LTRBRect(0, 0, PW, PH), bg);
  }
  const shader = children.length ? effect.makeShaderWithChildren(uniforms, children) : effect.makeShader(uniforms);
  const paint = new CK.Paint(); paint.setShader(shader);
  canvas.drawRect(CK.LTRBRect(0, 0, PW, PH), paint);
  writeFileSync(join(out, `${name}.png`), surface.makeImageSnapshot().encodeToBytes());
  surface.delete();
}
renderPhone('phone-atmosphere-neutral', effects.ATMOSPHERE_SKSL, [390, 844, 6.0, 0.61, 0.79, 1.0, 0.0, 0, 0, 0.25, 1]);
renderPhone('phone-atmosphere-mercadito', effects.ATMOSPHERE_SKSL, [390, 844, 6.0, ...accent, 1.0, 0, 0, 0.25, 1]);
const figure = CK.MakeImageFromEncoded(readFileSync(join(here, '../../assets/roxi/roxi.webp')));
const depthImg = CK.MakeImageFromEncoded(readFileSync(join(here, '../../assets/roxi/roxi-depth.webp')));
if (figure && depthImg) {
  // Her box: 82% of the screen's height, centred, as RoxiScreen places her.
  const bh = 844 * 0.62, bw = bh * (figure.width() / figure.height()), bx = (390 - bw) / 2, by = 110;
  const fit = (img) => img.makeShaderOptions(CK.TileMode.Decal, CK.TileMode.Decal, CK.FilterMode.Linear, CK.MipmapMode.None,
    CK.Matrix.multiply(CK.Matrix.translated(bx, by), CK.Matrix.scaled(bw / img.width(), bh / img.height())));
  for (const [label, level, state, form] of [['resting', 0.0, 0, 1], ['speaking', 0.8, 3, 1], ['forming', 0.0, 0, 0.55]]) {
    renderPhone(`roxi-holo-${label}`, effects.ROXI_HOLO_SKSL, [390, 844, bx, by, bw, bh, 7.3, level, state, form, 0, 0, 0], [fit(figure), fit(depthImg)]);
    // The Aether look (AX-04): champagne light instead of violet and cyan.
    renderPhone(`roxi-holo-aether-${label}`, effects.ROXI_HOLO_SKSL, [390, 844, bx, by, bw, bh, 7.3, level, state, form, 0, 0, 1], [fit(figure), fit(depthImg)]);
  }
}
// Aether light ribbons and sparkles (the rebuilt interface): gold over no art (base on), tinted per district,
// a still frame, and the sparkle layer alone; each at phone size, as the scenes draw them.
const gold = [0.941, 0.573, 0.047];
const tints = { gold, movilidad: [0.31, 0.83, 0.94], salud: [0.55, 0.94, 0.84], diaspora: [0.31, 0.69, 0.64], campo: [0.87, 0.88, 0.48] };
for (const [label, tint] of Object.entries(tints)) {
  for (const t of [3.0, 11.5]) renderPhone(`aether-ribbons-${label}-t${Math.round(t)}`, effects.AETHER_RIBBONS_SKSL, [390, 844, t, ...tint, 1.0, 1.0, 1.0, 0.37]);
}
renderPhone('aether-ribbons-gold-overart', effects.AETHER_RIBBONS_SKSL, [390, 844, 6.0, ...gold, 1.0, 0.0, 0.0, 0.37]);
renderPhone('aether-sparkle-gold', effects.AETHER_SPARKLE_SKSL, [390, 844, 4.0, ...gold, 1.0]);
{
  // The two layers together, as one scene canvas draws them.
  const PW = 390, PH = 844;
  const surface = CK.MakeSurface(PW, PH);
  const canvas = surface.getCanvas();
  canvas.clear(CK.BLACK);
  for (const [effect, uniforms] of [[effects.AETHER_RIBBONS_SKSL, [PW, PH, 7.0, ...gold, 1.0, 1.0, 1.0, 0.37]], [effects.AETHER_SPARKLE_SKSL, [PW, PH, 7.0, ...gold, 1.0]]]) {
    const paint = new CK.Paint(); paint.setShader(effect.makeShader(uniforms));
    canvas.drawRect(CK.LTRBRect(0, 0, PW, PH), paint);
  }
  writeFileSync(join(out, 'aether-scene-gold.png'), surface.makeImageSnapshot().encodeToBytes());
  surface.delete();
}
console.log(`frames in ${out}`);
