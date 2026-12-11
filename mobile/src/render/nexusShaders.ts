/**
 * The Nexus home's GPU materials (AX-04R, the owner's "Obsidian Gravity"
 * directive, chapters 03 to 07). Every piece of the home is drawn by one of
 * these, live, every frame; nothing is a picture of an interface.
 *
 * - NEXUS_STAGE_SKSL: the black room: the studio, steady light seams, two
 *   arches, a polished floor with a pool of light and her contact shadow.
 *   No particles, dust or floor patterns (the design standard, AX-D074).
 * - NEXUS_PORTAL_SKSL: a district portal of optical obsidian with a living
 *   scene inside. One continuous material with the seven states of
 *   chapter 07 driven by uniforms: dormant (active 0), awakening (circuit),
 *   materializing (materialize), active (active 1), interactive (press:
 *   a ripple from the exact contact point), transforming (open: six shards
 *   part and flare; pointy: the plate turns into a crystal) and dissolving
 *   (materialize run backwards). Reversible and interruptible: every state is
 *   a number the gravity engine springs toward.
 * - NEXUS_GLOBE_SKSL: the Atlas globe, a real map (Natural Earth) with
 *   Central America in polished gold, satin land, a thin atmosphere.
 * - NEXUS_ROXI_SKSL: Roxi as photographed, with a back light that finds her
 *   silhouette, an entrance that builds her from lines of light, and her
 *   reflection on the floor.
 *
 * Local units: a portal and the globe draw in a box of -110..110 by
 * -100..100; Roxi in her picture's own pixels.
 */

export const NEXUS_STAGE_SKSL = `
uniform shader backdrop;
uniform shader backdropSoft;
uniform float hasBackdrop;
uniform float2 size;
uniform float time;
uniform float3 accent;
uniform float focus;
uniform float horizon;
uniform float2 floorAt;
uniform float energy;
uniform float light;
uniform float seams;
uniform float floorAmt;
uniform float floorKind;
uniform float motes;
uniform float3 skyTop;
uniform float3 skyLow;
uniform float3 skyGlow;
uniform float skyGlowAmt;
uniform float skyLand;
uniform float focusPull;
uniform float introSky;
uniform float introRoom;
// The camera's drift as the ring turns (AX-D083), -1..1: the wall moves a little, the far view more.
uniform float drift;

const float3 GOLD = float3(1.0, 0.60, 0.14);
const float3 GOLD_HI = float3(1.0, 0.86, 0.50);
// The studio picture's own size, and its great arch in its pixels (AX-D078): the arch's circle
// (centre x, spring line, radius) and the far floor line where the corridor met the floor.
const float2 STUDIO = float2(720.0, 1560.0);
const float ARCH_X = 360.0;
const float ARCH_SPRING = 182.0;
const float ARCH_R = 143.0;
const float ARCH_FLOOR = 690.0;
const float HORIZON = 530.0;

float hash(float2 p) { p = fract(p * float2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float glowLine(float d, float w) { return exp(-(d * d) / (w * w)); }
float noise(float2 p) {
  float2 i = floor(p); float2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
float seg(float2 p, float2 a, float2 b) {
  float2 pa = p - a; float2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
  return length(pa - ba * h);
}

// A cone with a rounded summit: the height of a volcano's outline at x (studio pixels).
float cone(float x, float cx, float peak, float slope, float round) {
  float dx = x - cx;
  return peak + sqrt(dx * dx + round * round) * slope - round * slope;
}
// Soft layered noise for clouds and the plume (three octaves).
float fbm(float2 p) {
  return noise(p) * 0.55 + noise(p * 2.03 + 17.0) * 0.3 + noise(p * 4.1 + 31.0) * 0.15;
}
// The view through the arch (AX-D078, AX-D079): sky by the clock with slow clouds; Agua to the
// left of her, Fuego and Acatenango to the right, each with a lit and a shaded face and the dip
// of its crater; Fuego's slow plume; the hazy ridge and the dark valley in front. p in studio
// pixels. Everything moves slowly or not at all: drifting shapes, never points of light.
float3 view(float2 p) {
  float t = clamp((p.y - 40.0) / (HORIZON - 40.0), 0.0, 1.0);
  float3 sky = mix(skyTop, skyLow, t * t);
  float hz = (p.y - HORIZON) / 70.0;
  sky += skyGlow * skyGlowAmt * exp(-hz * hz) * 0.55;
  // Clouds: two thin bands drifting right, lit by the sky (white by day, orange at dusk, dim at night).
  float drift = time * 2.2;
  float band = smoothstep(120.0, 190.0, p.y) * smoothstep(380.0, 250.0, p.y);
  float c = fbm(float2((p.x - drift) * 0.007, p.y * 0.016));
  float cloud = smoothstep(0.44, 0.7, c) * band;
  float3 cloudCol = mix(skyLow, float3(1.0), 0.35 * skyLand) + skyGlow * skyGlowAmt * 0.25;
  sky = mix(sky, cloudCol * mix(0.35, 1.0, skyLand), cloud * 0.55);
  // Far ridge, hazy: low hills along the horizon.
  float ridge = HORIZON - 28.0 + 10.0 * noise(float2(p.x * 0.018, 3.0)) + 6.0 * noise(float2(p.x * 0.06, 7.0));
  // The volcanoes: Agua's single cone with a shallow crater; Fuego with its notch, Acatenango beside it.
  float agua = cone(p.x, 246.0, 312.0, 1.3, 7.0) + 3.0 * exp(-pow((p.x - 246.0) / 4.0, 2.0));
  float fu = cone(p.x, 470.0, 330.0, 1.35, 5.0) + 4.0 * exp(-pow((p.x - 470.0) / 3.0, 2.0));
  float aca = cone(p.x, 503.0, 322.0, 1.2, 7.0) + 2.0 * exp(-pow((p.x - 505.0) / 4.0, 2.0));
  float peaks = min(agua, min(fu, aca));
  float peakX = agua <= min(fu, aca) ? 248.0 : (fu <= aca ? 470.0 : 500.0);
  // Fuego's plume: a soft column from its crater, leaning with the wind and rising slowly.
  float above = 332.0 - p.y;
  float px = 470.0 + above * 0.42 + sin(time * 0.15 + above * 0.025) * 5.0;
  float pw = 6.0 + max(above, 0.0) * 0.26;
  float puff = fbm(float2((p.x - px) * 0.05, (p.y + time * 3.0) * 0.04));
  float plume = smoothstep(0.0, 6.0, above) * exp(-pow((p.x - px) / pw, 2.0)) * exp(-above / 190.0) * (0.6 + 0.5 * puff);
  float3 ash = mix(float3(0.42, 0.40, 0.40) * mix(0.25, 1.0, skyLand), skyGlow, 0.25 * skyGlowAmt);
  // Fuego's crater after dark (AX-D082): the real Fuego glows at night. A faint, steady haze of light
  // over the crater lights the underside of its plume; it fades out as the day comes. Wide and soft,
  // never a point of light, and it drifts only with the plume's own slow noise.
  float night = 1.0 - skyLand;
  float3 lava = float3(1.0, 0.36, 0.08);
  float fx = (p.x - 470.0) / 20.0;
  float craterGlow = night * exp(-fx * fx) * exp(-max(above, 0.0) / 34.0) * smoothstep(-3.0, 2.0, above) * (0.8 + 0.2 * puff);
  ash = mix(ash, lava * 0.55, night * exp(-max(above, 0.0) / 70.0) * 0.75);
  sky = mix(sky, ash, clamp(plume, 0.0, 1.0) * 0.85);
  sky += lava * craterGlow * 0.6;
  // The valley's hills in front, darkest.
  float hills = HORIZON + 34.0 + 14.0 * noise(float2(p.x * 0.025, 11.0)) + 5.0 * noise(float2(p.x * 0.09, 5.0));
  float3 haze = mix(skyLow, skyTop, 0.25);
  float3 farCol = mix(haze * 0.62, sky, 0.35);
  // Faces: the side toward the light (left by day) catches it, the other falls into shade.
  float lit = smoothstep(6.0, -6.0, p.x - peakX);
  float3 rock = mix(float3(0.16, 0.17, 0.19), skyLow * 0.5, 0.45);
  float3 volcCol = mix(skyLow * 0.1, rock * mix(0.55, 1.25, lit), skyLand);
  // Near the top the faces take a little of the horizon's warm light at dawn and dusk.
  volcCol += skyGlow * skyGlowAmt * 0.12 * lit * smoothstep(HORIZON, 330.0, p.y);
  // At night the crater's lip catches its own glow, just below the rim.
  volcCol += lava * night * 0.35 * exp(-fx * fx * 2.0) * exp(-max(p.y - 334.0, 0.0) / 9.0);
  float3 hillCol = mix(float3(0.010, 0.012, 0.016), float3(0.07, 0.09, 0.06), skyLand);
  float3 col = sky;
  col = mix(col, farCol, smoothstep(ridge - 1.0, ridge + 1.0, p.y));
  col = mix(col, volcCol, smoothstep(peaks - 1.0, peaks + 1.0, p.y));
  col = mix(col, hillCol, smoothstep(hills - 1.0, hills + 1.0, p.y));
  return col;
}

// (The floor's projections (routes, a dot map, waves) are gone: the design standard, AX-D074. The
// polished floor carries only light: the pool under her and her contact shadow.)

half4 main(float2 fc) {
  float2 uv = fc / size;
  float recede = 1.0 - 0.55 * horizon;
  float3 tint = mix(GOLD, accent, 0.35 * focus);
  float3 col = float3(0.010, 0.009, 0.012);
  // The monumental studio rendered in Blender (tools/blender/studio.py), lit by the studio's state; the
  // procedural seams and arches below step back so the architecture is not drawn twice.
  // The focus pull (AX-D079): while a world stands in front, the room behind falls slightly soft,
  // read from a blurred copy of the studio picture (one more texture read, no blur pass).
  // The drift (AX-D083): as the camera swings with the ring, the wall behind her slides a few points.
  float2 fb = float2(clamp(fc.x - drift * 9.0, 0.5, size.x - 0.5), fc.y);
  float3 bd = mix(float3(backdrop.eval(fb).rgb), float3(backdropSoft.eval(fb).rgb), focusPull * hasBackdrop);
  // Calmer walls (the owner, 5 Dec 2026): the studio's bright gold light bars are softened, more at
  // the sides than in the middle, so the worlds and Roxi carry the screen. Dark stone is untouched.
  float bright = dot(bd, float3(0.299, 0.587, 0.114));
  float sideness = smoothstep(0.10, 0.32, abs(uv.x - 0.5));
  // The calm pass (AX-D072): the light bars and the thin lines on the floor fall further, and the
  // cool blue-white bars turn to the champagne of the rest, so one warm light carries the room.
  bd *= mix(1.0, mix(0.36, 0.2, sideness), smoothstep(0.16, 0.62, bright));
  // The calm wall (AX-D078): the dark stone falls a little further too, so she stands out from it.
  bd *= mix(0.82, 1.0, smoothstep(0.12, 0.3, bright));
  bd = mix(bd, float3(1.0, 0.84, 0.62) * dot(bd, float3(0.299, 0.587, 0.114)) * 1.05, 0.55 * smoothstep(0.03, 0.25, bright));
  // The bright corridor behind her showed through the gap between her legs as a beige wedge: the
  // wall right behind her legs falls into shadow.
  float2 lg = (fc - float2(floorAt.x, floorAt.y - size.y * 0.18)) / float2(size.x * 0.1, size.y * 0.17);
  bd *= 1.0 - 0.72 * exp(-dot(lg, lg) * 1.1);
  // The window (AX-D078): the great arch opens onto the volcanoes of home. Seen through smoked
  // glass, darker toward the vault so the wordmark keeps its dark ground; the gold arch stays as
  // its frame. The polished floor in front of it holds a faint reflection of the view.
  float sc = max(size.x / STUDIO.x, size.y / STUDIO.y);
  float2 sp = (fb - (size - STUDIO * sc) * 0.5) / sc;
  // The volcanoes are far away, so they slide further than the arch around them.
  float2 vp = sp - float2(drift * 6.0, 0.0);
  float wx = sp.x - ARCH_X;
  float wr = ARCH_R - 5.0;
  float dArch = sp.y < ARCH_SPRING ? length(float2(wx, sp.y - ARCH_SPRING)) - wr : abs(wx) - wr;
  float inWin = smoothstep(1.5, -1.5, max(dArch, sp.y - ARCH_FLOOR)) * hasBackdrop;
  float vault = mix(0.30, 1.0, smoothstep(60.0, 300.0, sp.y));
  // The view is drawn only inside the window (the rest of the screen never pays for it).
  float3 seen = float3(0.0);
  if (inWin > 0.0) {
    seen = view(vp);
    // Soft focus for the view as well: two more looks a few pixels above and below, blended in.
    if (focusPull > 0.01) {
      seen = mix(seen, (view(vp + float2(0.0, 4.0)) + view(vp - float2(0.0, 4.0)) + seen) / 3.0, focusPull);
    }
  }
  seen *= 0.6 * vault;
  // The intro (AX-D079) lights the window before the room: walls and window take their own reveal.
  bd = mix(bd, seen * introSky, inWin);
  float3 winGlow = seen * introSky * inWin;
  float below = sp.y - ARCH_FLOOR;
  float inRefl = step(0.0, below) * smoothstep(1.5, -1.5, abs(wx) - wr) * hasBackdrop;
  float3 refl = float3(0.0);
  if (inRefl > 0.0 && below < 420.0) {
    refl = view(float2(sp.x, ARCH_FLOOR - below)) * 0.16 * exp(-below / 90.0) * inRefl * introSky;
  }
  // The window's light on the floor (AX-D079): a long soft patch falling toward the viewer and
  // widening with the perspective, in the colour of the sky; stronger by day, faint at night.
  float spread = wr + max(below, 0.0) * 0.5;
  float patch = step(0.0, below) * smoothstep(spread, spread * 0.6, abs(wx)) * exp(-below / 520.0) * smoothstep(0.0, 40.0, below);
  float3 skyLight = mix(skyLow, skyGlow, 0.5 * skyGlowAmt);
  float3 floorLight = skyLight * patch * mix(0.035, 0.11, skyLand) * introSky * hasBackdrop;
  // Sunbeams at the golden hours (AX-D083): soft shafts of the low sun falling from the window
  // across the room toward the viewer. They drift very slowly with the light, never flicker,
  // and are gone at midday and at night.
  float2 bv = sp - float2(ARCH_X, ARCH_SPRING + 40.0);
  float bang = atan(bv.x, max(bv.y, 1.0));
  float shafts = smoothstep(0.3, 0.8, noise(float2(bang * 7.0, time * 0.015)));
  float reach = smoothstep(0.0, 70.0, bv.y) * exp(-max(bv.y, 0.0) / 560.0) * smoothstep(0.95, 0.25, abs(bang));
  float golden = smoothstep(0.5, 0.9, skyGlowAmt) * smoothstep(0.1, 0.4, skyLand);
  float3 beams = mix(skyGlow, float3(1.0, 0.86, 0.62), 0.4) * shafts * reach * golden * 0.3 * introSky * hasBackdrop;
  bd += refl + floorLight + beams;
  winGlow += refl + floorLight + beams;
  col = mix(col, bd * mix(0.42, 1.08, clamp(light, 0.0, 1.2)) * mix(1.0, 0.55, horizon), hasBackdrop);
  float procedural = 1.0 - hasBackdrop * 0.85;
  float2 core = (fc - float2(size.x * 0.5, size.y * 0.47)) / size.y;
  col += GOLD * 0.10 * exp(-dot(core, core) * 9.0) * recede * light;
  // Light seams on the walls, leaning toward a vanishing point above her head; their strength is the studio's state.
  float lean = 0.42 - uv.y;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float side = i < 3 ? -1.0 : 1.0;
    float k = mod(fi, 3.0);
    float x0 = 0.5 + side * (0.30 + k * 0.075);
    float x = x0 + (0.5 - x0) * lean * 0.55;
    float d = (uv.x - x) * size.x;
    float env = smoothstep(0.02, 0.22, uv.y) * smoothstep(0.80, 0.50, uv.y);
    // Steady architectural light in the room's own gold: no flicker, no cyan (AX-D074).
    col += tint * glowLine(d, 1.2 + k) * env * (0.55 - k * 0.12) * recede * 0.4 * seams * procedural;
    col += tint * glowLine(d, 14.0) * env * 0.02 * recede * seams * procedural;
  }
  // Two arches overhead.
  for (int j = 0; j < 2; j++) {
    float fj = float(j);
    float2 a = (fc - float2(size.x * 0.5, size.y * (0.47 + fj * 0.02))) / float2(size.x * (0.52 + fj * 0.06), size.y * (0.40 + fj * 0.04));
    float upper = smoothstep(0.05, -0.25, a.y);
    col += tint * glowLine((length(a) - 1.0) * size.y * 0.4, 1.6) * upper * 0.18 * recede * seams * procedural;
  }
  // The floor: a pool of light under her, in the colour of the world she presents.
  float2 f = (fc - floorAt) / float2(size.x * 0.5, size.x * 0.13);
  float rr = length(f);
  float onFloor = smoothstep(floorAt.y - size.x * 0.20, floorAt.y - size.x * 0.05, fc.y);
  // The pool under her takes the colour of the world she presents (AX-D069).
  col += mix(GOLD_HI, accent, 0.55 * focus) * exp(-rr * rr * mix(18.0, 11.0, focus)) * 0.38 * onFloor * max(0.25, floorAmt);
  col += tint * exp(-rr * 2.2) * 0.10 * onFloor * light;
  // Her contact shadow (AX-D072): the polished floor darkens where her boots stand, so she stands on it.
  float2 sh = (fc - floorAt - float2(0.0, size.x * 0.004)) / float2(size.x * 0.15, size.x * 0.022);
  col *= 1.0 - 0.62 * exp(-dot(sh, sh) * 1.6);
  col *= mix(mix(0.55, 1.0, clamp(light, 0.0, 1.0)), 1.0, hasBackdrop);
  float2 v = uv - 0.5;
  col *= 1.0 - dot(v, v) * 1.1;
  // Before the room is lit (the intro), only the window and its light show.
  col = mix(winGlow * mix(0.42, 1.08, clamp(light, 0.0, 1.2)), col, introRoom);
  return half4(half3(col), 1.0);
}`;

export const NEXUS_PORTAL_SKSL = `
uniform shader image;
uniform float time;
uniform float3 accent;
uniform float2 parallax;
uniform float active;
uniform float circuit;
uniform float materialize;
uniform float3 press;
uniform float pressAge;
uniform float open;
uniform float pointy;
uniform float fog;

const float3 GOLD = float3(1.0, 0.70, 0.26);
const float3 GOLD_DEEP = float3(0.50, 0.24, 0.04);

float hash(float2 p) { p = fract(p * float2(127.1, 311.7)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(float2 p) {
  float2 i = floor(p); float2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1.0, 0.0)), f.x), mix(hash(i + float2(0.0, 1.0)), hash(i + float2(1.0, 1.0)), f.x), f.y);
}
// Signed distance to a hexagon with level top and bottom, apothem r (after Inigo Quilez).
float sdHex(float2 p, float r) {
  const float3 k = float3(-0.866025404, 0.5, 0.577350269);
  p = abs(p);
  p -= 2.0 * min(dot(k.xy, p), 0.0) * k.xy;
  p -= float2(clamp(p.x, -k.z * r, k.z * r), r);
  return length(p) * sign(p.y);
}
// The plate: a wide, level hexagon that turns into a pointy crystal as 'pointy' rises.
float plate(float2 p) {
  float a = pointy * 0.5235988;
  float2 q = float2(cos(a) * p.x + sin(a) * p.y, -sin(a) * p.x + cos(a) * p.y);
  q.x /= mix(1.32, 1.0, pointy);
  return sdHex(q, mix(60.0, 78.0, pointy)) - 6.0;
}

half4 main(float2 p) {
  // Transforming: six shards part along the plate's spokes.
  float sector = floor((atan(p.y, p.x) + 3.14159265) / 1.0471976);
  float mid = (sector + 0.5) * 1.0471976 - 3.14159265;
  float2 pp = p - float2(cos(mid), sin(mid)) * open * 26.0;
  float d = plate(pp);
  float inside = smoothstep(1.2, -1.2, d);
  // Materializing: the plate assembles where the noise is below the threshold.
  float n = noise(pp * 0.07 + 3.0);
  float m = materialize * 1.25 - 0.1;
  float built = smoothstep(m, m - 0.08, n);
  float front = smoothstep(m - 0.08, m, n) * smoothstep(m + 0.06, m, n);
  // Interactive: a ripple of light from the exact contact point.
  float2 tp = pp - press.xy;
  float td = length(tp);
  float wave = exp(-pow((td - pressAge * 260.0) * 0.06, 2.0)) * exp(-pressAge * 2.5) * press.z;
  float2 bend = td > 0.001 ? tp / td * wave * 6.0 : float2(0.0);
  // The scene inside: parallax against the motion and a slow breath.
  float zoom = 1.04 + 0.02 * sin(time * 0.3);
  float2 sp = (pp + bend) / zoom - parallax * 10.0;
  float rimT = smoothstep(-26.0, 0.0, d);
  float2 disp = (pp / max(length(pp), 1.0)) * rimT * 2.2;
  float3 scene = float3(image.eval(sp + disp).r, image.eval(sp).g, image.eval(sp - disp).b);
  // Smoked obsidian: a dormant plate keeps its scene deep inside the glass.
  float3 col = scene * mix(0.16, 1.0, active);
  col = mix(col, col * float3(0.55, 0.52, 0.60) + float3(0.012, 0.010, 0.016), (1.0 - active) * 0.6);
  col *= mix(1.0, 0.42, smoothstep(10.0, 70.0, pp.y));
  float sheen = clamp(1.0 - abs((pp.x * 0.6 + pp.y) / 140.0 + 0.55 - 0.08 * sin(time * 0.25)) * 3.0, 0.0, 1.0);
  col += float3(1.0) * sheen * sheen * 0.06 * (0.4 + active);
  col += mix(accent, float3(1.0), 0.3) * rimT * rimT * rimT * 0.12 * active;
  // The metal bevel: a hairline lit top left, deep bottom right.
  float bevel = smoothstep(2.4, 0.0, abs(d + 1.6));
  float lit = clamp(0.5 - (pp.x * 0.4 + pp.y) / 180.0, 0.0, 1.0);
  // Gold marks the plate in front of her only; the others keep a thin obsidian-glass edge (owner's review, AX-D060).
  float3 glassEdge = float3(0.30, 0.30, 0.33) * (0.5 + lit);
  col = mix(col, mix(glassEdge, mix(GOLD_DEEP, GOLD, lit) * 1.3, active * active), bevel * 0.9);
  col += accent * smoothstep(1.0, 0.0, abs(d + 9.0)) * 0.14 * active * active;
  // (The circuitry lightning that ran over the plates is gone: owner's review, AX-D060.)
  col += mix(accent, float3(1.0), 0.5) * wave * 0.6;
  col += mix(GOLD, float3(1.0), 0.4) * front * 2.0 * inside;
  col += float3(1.0, 0.9, 0.7) * open * 0.5;
  col = mix(col, float3(0.02, 0.02, 0.03), fog * 0.6);
  float a = inside * built * (1.0 - fog * 0.4);
  return half4(half3(min(col * a, float3(1.0))), clamp(a, 0.0, 1.0));
}`;

export const NEXUS_GLOBE_SKSL = `
uniform shader map;
uniform float time;
uniform float spin;
uniform float energy;

// Champagne instead of electric blue (AX-D072): the globe belongs to the same warm light as the room.
const float3 PALE = float3(0.93, 0.80, 0.58);
const float3 GOLD = float3(1.0, 0.72, 0.25);
const float R = 70.0;

half4 main(float2 p) {
  float r = length(p);
  float3 col = float3(0.0);
  float a = 0.0;
  if (r < R) {
    float z = sqrt(R * R - r * r);
    float3 n = float3(p.x, -p.y, z) / R;
    float t = 0.32;
    float3 q = float3(n.x, n.y * cos(t) - n.z * sin(t), n.y * sin(t) + n.z * cos(t));
    float lon = atan(q.x, q.z) + spin;
    float lat = asin(clamp(q.y, -1.0, 1.0));
    float2 uv = float2(fract(lon / 6.2831853 + 0.5) * 1024.0, (0.5 - lat / 3.14159265) * 512.0);
    half4 t4 = map.eval(uv);
    // Obsidian sea, satin champagne land, Central America in polished gold, lit from the upper left
    // like the room (AX-D074): solid surfaces, no dot matrix, no grid, nothing pulsing.
    float3 L = normalize(float3(-0.55, 0.6, 0.58));
    float diffuse = 0.22 + 0.78 * max(dot(n, L), 0.0);
    float spec = pow(max(dot(reflect(-L, n), float3(0.0, 0.0, 1.0)), 0.0), 36.0);
    col = float3(0.030, 0.024, 0.017) * diffuse;
    col += PALE * float(t4.r) * 0.42 * diffuse;
    col += GOLD * float(t4.g) * (0.75 + 0.25 * energy) * diffuse;
    col += float3(1.0, 0.94, 0.82) * spec * (0.18 + 0.5 * float(t4.g));
    float fres = pow(1.0 - n.z, 3.0);
    col += PALE * fres * 0.35;
    a = 0.9 + 0.1 * fres;
  }
  // A thin atmosphere at the edge, falling off quickly (the wide halo and the orbit ring are gone, AX-D074).
  float halo = exp(-pow((r - R) * 0.32, 2.0)) * 0.14;
  col += PALE * halo;
  a = max(a, halo);
  return half4(half3(min(col, float3(1.0))), a);
}`;

export const NEXUS_ROXI_SKSL = `
uniform shader image;
uniform float2 size;
uniform float time;
uniform float3 rimColor;
uniform float rim;
uniform float materialize;
uniform float mirror;
uniform float shadow;

half4 main(float2 p) {
  half4 c = image.eval(p);
  float ca = float(c.a);
  // No coloured edge (AX-D082): the owner asked for none. rimColor and rim stay declared so every
  // caller's uniforms still match; they no longer change her picture.
  float3 col = float3(c.rgb);
  float y = p.y / size.y;
  // Her entrance (AX-D080): she comes into view from the head down through a soft edge, the
  // same in 2D and 3D. No line of light: on the phone it took the world's colour and read as neon.
  float m = materialize * 1.14;
  float built = smoothstep(m, m - 0.14, y);
  float a = ca * built;
  col = col * built;
  if (shadow > 0.0) {
    // Her shadow from the window behind her (AX-D083): her silhouette laid on the floor toward the
    // viewer, darkest at her boots and thinning toward her head. Only alpha: the floor goes darker.
    float foot = mix(0.12, 1.0, smoothstep(0.2, 1.0, y));
    return half4(0.0, 0.0, 0.0, clamp(ca * built * foot * shadow, 0.0, 1.0));
  }
  if (mirror > 0.5) {
    // Her reflection in the polished floor (AX-D072): clearer than before, fading with distance.
    float fade = smoothstep(0.5, 1.0, y) * 0.32;
    col *= fade * 0.85;
    a *= fade;
  }
  return half4(half3(min(col, float3(1.0))), clamp(a, 0.0, 1.0));
}`;

export const NEXUS_SHADERS = { NEXUS_STAGE_SKSL, NEXUS_PORTAL_SKSL, NEXUS_GLOBE_SKSL, NEXUS_ROXI_SKSL } as const;
