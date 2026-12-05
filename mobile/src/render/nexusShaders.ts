/**
 * The Nexus home's GPU materials (AX-04R, the owner's "Obsidian Gravity"
 * directive, chapters 03 to 07). Every piece of the home is drawn by one of
 * these, live, every frame; nothing is a picture of an interface.
 *
 * - NEXUS_STAGE_SKSL: the black room: light seams on the walls, two arches,
 *   a mirror floor with turning rings under Roxi, dust in the light.
 * - NEXUS_PORTAL_SKSL: a district portal of optical obsidian with a living
 *   scene inside. One continuous material with the seven states of
 *   chapter 07 driven by uniforms: dormant (active 0), awakening (circuit),
 *   materializing (materialize), active (active 1), interactive (press:
 *   a ripple from the exact contact point), transforming (open: six shards
 *   part and flare; pointy: the plate turns into a crystal) and dissolving
 *   (materialize run backwards). Reversible and interruptible: every state is
 *   a number the gravity engine springs toward.
 * - NEXUS_GLOBE_SKSL: the Atlas globe, a real map (Natural Earth) with
 *   Central America lit in gold, a tilted orbit ring and an atmosphere.
 * - NEXUS_ROXI_SKSL: Roxi as photographed, with a back light that finds her
 *   silhouette, an entrance that builds her from lines of light, and her
 *   reflection on the floor.
 *
 * Local units: a portal and the globe draw in a box of -110..110 by
 * -100..100; Roxi in her picture's own pixels.
 */

export const NEXUS_STAGE_SKSL = `
uniform shader backdrop;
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

const float3 GOLD = float3(1.0, 0.60, 0.14);
const float3 GOLD_HI = float3(1.0, 0.86, 0.50);
const float3 CYAN = float3(0.30, 0.62, 1.0);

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
bool is(float k) { return abs(floorKind - k) < 0.5; }

// The floor as a temporary projection surface (Omnis 04). q: the floor ellipse as a unit disc.
float projection(float2 q, float px) {
  float v = 0.0;
  if (is(2.0)) {
    // Commerce: a field of product cells, a few lit with their specification lines, and a slow scan.
    float2 g = q * float2(5.0, 3.2);
    float2 c = fract(g) - 0.5;
    float2 id = floor(g);
    float d = max(abs(c.x), abs(c.y));
    float box = glowLine((d - 0.40) * px * 0.25, 1.1);
    float lit = step(0.72, hash(id + floor(time * 0.25)));
    float spec = lit * glowLine((c.y + 0.12) * px * 0.3, 0.9) * step(abs(c.x), 0.26) + lit * glowLine((c.y - 0.05) * px * 0.3, 0.9) * step(abs(c.x + 0.08), 0.18);
    float scan = glowLine((q.x - (fract(time * 0.12) * 2.4 - 1.2)) * px * 0.4, 6.0);
    v = box * (0.35 + lit * 0.65) + spec * 0.8 + scan * box * 0.8;
  } else if (is(3.0)) {
    // Mobility: routes across the city with light travelling along them.
    for (int k = 0; k < 3; k++) {
      float fk = float(k);
      float y = sin(q.x * (2.2 + fk * 0.9) + fk * 1.7) * (0.28 - fk * 0.05) + (fk - 1.0) * 0.32;
      float line = glowLine((q.y - y) * px * 0.35, 1.2);
      float run = smoothstep(0.82, 1.0, fract(q.x * 1.5 - time * (0.35 + fk * 0.1) + fk * 0.33));
      v += line * (0.45 + run * 1.6);
    }
  } else if (is(4.0)) {
    // Homes: an architectural floor plan, walls with door gaps, drawn in thin light.
    float2 g = q * float2(3.0, 2.0) + 0.5;
    float2 c = fract(g);
    float2 id = floor(g);
    float wallX = glowLine(min(c.x, 1.0 - c.x) * px * 0.32, 0.9) * step(0.35, hash(id + 2.0));
    float wallY = glowLine(min(c.y, 1.0 - c.y) * px * 0.32, 0.9) * step(0.3, hash(id + 5.0));
    float door = step(abs(c.y - 0.5), 0.14) + step(abs(c.x - 0.5), 0.14);
    float ticks = glowLine(min(c.x, 1.0 - c.x) * px * 0.32, 0.6) * step(0.92, fract(c.y * 10.0));
    v = (wallX + wallY) * (1.0 - clamp(door, 0.0, 1.0) * 0.85) + ticks * 0.4;
  } else if (is(5.0)) {
    // Communities: people as nodes, joined by photonic threads, with light passing between them.
    float2 g = q * float2(4.0, 2.6);
    float2 id = floor(g);
    for (int ox = -1; ox <= 1; ox++) {
      for (int oy = -1; oy <= 1; oy++) {
        float2 cid = id + float2(float(ox), float(oy));
        float2 pA = cid + 0.2 + 0.6 * float2(hash(cid), hash(cid + 3.1));
        float2 cB = cid + float2(1.0, 0.0);
        float2 pB = cB + 0.2 + 0.6 * float2(hash(cB), hash(cB + 3.1));
        float2 cC = cid + float2(0.0, 1.0);
        float2 pC = cC + 0.2 + 0.6 * float2(hash(cC), hash(cC + 3.1));
        v += glowLine(length(g - pA) * px * 0.08, 1.6) * 1.2;
        float pulse = 0.5 + 0.5 * sin(time * 1.4 + hash(cid) * 6.28);
        v += glowLine(seg(g, pA, pB) * px * 0.08, 0.7) * (0.25 + 0.35 * pulse);
        v += glowLine(seg(g, pA, pC) * px * 0.08, 0.7) * (0.2 + 0.3 * (1.0 - pulse));
      }
    }
  } else if (is(6.0)) {
    // Atlas: a dot-matrix map with its meridians.
    float2 g = q * float2(14.0, 8.0);
    float2 c = fract(g) - 0.5;
    float land = step(0.46, noise(floor(g) * 0.35 + float2(3.0, 1.0)));
    v = land * glowLine(length(c) * px * 0.06, 1.3) * 0.9;
    v += glowLine(abs(fract(q.x * 3.0) - 0.5) * px * 0.25, 0.7) * 0.25 + glowLine(abs(fract(q.y * 2.0) - 0.5) * px * 0.25, 0.7) * 0.25;
  } else if (is(7.0)) {
    // Rest and care: slow waves, like breath on still water.
    float r = length(q);
    v = (0.5 + 0.5 * sin(r * 16.0 - time * 0.7)) * smoothstep(1.0, 0.2, r) * 0.45;
  }
  return v;
}

half4 main(float2 fc) {
  float2 uv = fc / size;
  float recede = 1.0 - 0.55 * horizon;
  float3 tint = mix(GOLD, accent, 0.35 * focus);
  float3 col = float3(0.010, 0.009, 0.012);
  // The monumental studio rendered in Blender (tools/blender/studio.py), lit by the studio's state; the
  // procedural seams and arches below step back so the architecture is not drawn twice.
  float3 bd = float3(backdrop.eval(fc).rgb);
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
    float flick = 0.75 + 0.25 * sin(time * (0.7 + k * 0.31) + fi * 2.1);
    float3 c = (i == 2 || i == 5) ? CYAN : tint;
    col += c * glowLine(d, 1.2 + k) * env * flick * (0.55 - k * 0.12) * recede * 0.4 * seams * procedural;
    col += c * glowLine(d, 14.0) * env * 0.02 * recede * seams * procedural;
  }
  // Two arches overhead.
  for (int j = 0; j < 2; j++) {
    float fj = float(j);
    float2 a = (fc - float2(size.x * 0.5, size.y * (0.47 + fj * 0.02))) / float2(size.x * (0.52 + fj * 0.06), size.y * (0.40 + fj * 0.04));
    float upper = smoothstep(0.05, -0.25, a.y);
    col += tint * glowLine((length(a) - 1.0) * size.y * 0.4, 1.6) * upper * 0.18 * recede * seams * procedural;
  }
  // The floor: its rings, and the district's projection; with nothing to show it returns to darkness.
  float2 f = (fc - floorAt) / float2(size.x * 0.5, size.x * 0.13);
  float rr = length(f);
  float ang = atan(f.y, f.x);
  float onFloor = smoothstep(floorAt.y - size.x * 0.20, floorAt.y - size.x * 0.05, fc.y);
  float ringAmt = is(1.0) ? floorAmt : floorAmt * 0.15;
  for (int r = 0; r < 4; r++) {
    float fr = float(r);
    float dir = mod(fr, 2.0) * 2.0 - 1.0;
    float sg = fract(ang / 6.2831853 * (6.0 + fr * 4.0) + time * (0.04 - fr * 0.008) * dir);
    float dash = smoothstep(0.0, 0.06, sg) * smoothstep(0.75, 0.62, sg);
    float3 c = mod(fr, 2.0) < 0.5 ? tint : CYAN;
    float line = glowLine((rr - (0.30 + fr * 0.22)) * size.x * 0.5, 1.3 + fr * 0.4);
    col += c * line * mix(0.35, 1.0, dash) * (0.9 - fr * 0.15) * (0.7 + 0.6 * energy) * ringAmt;
  }
  float2 fq = (fc - floorAt) / float2(size.x * 0.62, size.x * 0.2);
  float rq = length(fq);
  float projecting = (floorAmt > 0.01 && !is(1.0)) ? 1.0 : 0.0;
  if (rq < 1.05 && projecting > 0.5) {
    float edge = smoothstep(1.0, 0.45, rq);
    col += mix(tint, accent, 0.55) * projection(fq, size.x) * edge * floorAmt * 1.15;
  }
  col += GOLD_HI * exp(-rr * rr * 18.0) * 0.55 * onFloor * max(0.25, floorAmt) * (1.0 - projecting * 0.6);
  col += tint * exp(-rr * 2.2) * 0.10 * onFloor * light;
  float below = fc.y - (floorAt.y - size.x * 0.25);
  if (below > 0.0) {
    float depth = 60.0 / (below + 6.0);
    float gx = abs(fract((fc.x - size.x * 0.5) * depth * 0.02) - 0.5);
    float gz = abs(fract(depth * 1.5 - time * 0.05) - 0.5);
    col += tint * (smoothstep(0.48, 0.5, gx) + smoothstep(0.47, 0.5, gz)) * smoothstep(0.0, 120.0, below) * 0.05 * recede * floorAmt;
  }
  // Dust in the light: one mote per cell, drifting up, twinkling.
  float2 cell = floor(fc / 34.0);
  float h = hash(cell);
  float2 mote = (cell + float2(hash(cell + 7.1), fract(hash(cell + 3.3) - time * 0.02 * (0.5 + h)))) * 34.0;
  float tw = 0.5 + 0.5 * sin(time * (1.0 + h * 2.0) + h * 40.0);
  float2 dm = fc - mote;
  col += mix(GOLD_HI, CYAN, step(0.8, h)) * exp(-dot(dm, dm) / 2.2) * tw * step(0.55, h) * 0.9 * motes;
  col *= mix(mix(0.55, 1.0, clamp(light, 0.0, 1.0)), 1.0, hasBackdrop);
  float2 v = uv - 0.5;
  col *= 1.0 - dot(v, v) * 1.1;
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
  // Particles gathering from outside while the plate materializes or dissolves.
  float2 pc = floor(pp / 9.0);
  float ph = hash(pc + 1.7);
  float spark = step(0.86, ph) * smoothstep(0.35, 0.0, length(fract(pp / 9.0) - 0.5)) * (1.0 - materialize) * materialize * 4.0;
  float3 add = mix(GOLD, accent, ph) * spark * smoothstep(-2.0, 12.0, d) * smoothstep(60.0, 0.0, d);
  float aAdd = clamp(max(add.r, max(add.g, add.b)), 0.0, 1.0);
  return half4(half3(min(col * a + add, float3(1.0))), clamp(a + aAdd * 0.6, 0.0, 1.0));
}`;

export const NEXUS_GLOBE_SKSL = `
uniform shader map;
uniform float time;
uniform float spin;
uniform float energy;

const float3 CYAN = float3(0.35, 0.70, 1.0);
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
    float2 dg = fract(uv / 5.0) - 0.5;
    float dots = smoothstep(0.34, 0.14, length(dg));
    float shade = 0.35 + 0.65 * n.z;
    col = float3(0.010, 0.035, 0.09) * shade;
    col += CYAN * float(t4.r) * (0.25 + dots * 0.75) * shade;
    col += GOLD * float(t4.g) * (0.7 + 0.3 * dots) * (1.05 + 0.25 * sin(time * 2.0)) * (0.8 + 0.4 * energy);
    float gx = abs(fract(lon / 0.5235988) - 0.5);
    float gy = abs(fract(lat / 0.5235988 + 0.5) - 0.5);
    col += CYAN * max(smoothstep(0.47, 0.5, gx), smoothstep(0.47, 0.5, gy)) * 0.22 * shade;
    float fres = pow(1.0 - n.z, 3.0);
    col += CYAN * fres * 0.9;
    a = 0.88 + 0.12 * fres;
  }
  float halo = exp(-pow((r - R) * 0.12, 2.0)) * 0.6 + exp(-max(r - R, 0.0) * 0.05) * 0.14 * step(R, r);
  col += CYAN * halo;
  a = max(a, halo);
  // The orbit: a tilted ring whose far half passes behind the globe, a light running on it.
  float2 e = float2(p.x, (p.y - p.x * 0.10 - 4.0) / 0.27);
  float er = length(e);
  float far = (r < R && e.y < 0.0) ? 0.0 : 1.0;
  float ring = exp(-pow((er - R * 1.30) * 0.30, 2.0)) * far;
  float run = fract(atan(e.y, e.x) / 6.2831853 - time * 0.07);
  float runner = exp(-run * 18.0) * ring;
  col += GOLD * (ring * 0.75 + runner * 1.5);
  a = max(a, clamp(ring * 0.8 + runner, 0.0, 1.0));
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

half4 main(float2 p) {
  half4 c = image.eval(p);
  float aL = float(image.eval(p + float2(-5.0, 4.0)).a);
  float aR = float(image.eval(p + float2(5.0, 4.0)).a);
  float ca = float(c.a);
  float edge = clamp(ca * 2.0 - aL - aR, 0.0, 1.0);
  float3 col = float3(c.rgb) + rimColor * edge * rim * 0.9 * ca;
  float y = p.y / size.y;
  // Her entrance: lines of light build her from the head down.
  float m = materialize * 1.12;
  float built = smoothstep(m, m - 0.05, y);
  float scan = exp(-pow((y - m + 0.025) * 60.0, 2.0));
  float lines = 0.6 + 0.4 * sin(p.y * 1.4 + time * 6.0);
  float a = ca * built;
  col = col * built + rimColor * scan * lines * ca * 1.5 * step(materialize, 0.999);
  if (mirror > 0.5) {
    float fade = smoothstep(0.55, 1.0, y) * 0.22;
    col *= fade * 0.7;
    a *= fade;
  }
  return half4(half3(min(col, float3(1.0))), clamp(a, 0.0, 1.0));
}`;

export const NEXUS_SHADERS = { NEXUS_STAGE_SKSL, NEXUS_PORTAL_SKSL, NEXUS_GLOBE_SKSL, NEXUS_ROXI_SKSL } as const;
