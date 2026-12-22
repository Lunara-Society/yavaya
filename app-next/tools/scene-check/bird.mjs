// The bird that carries a hug: standing, and at eight moments of its beat.
export const size = [1200, 760];
export const entry = `
import { makeQuad } from './quad.ts';
import { BIRD } from './bird.ts';
const gl = document.getElementById('c').getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true, premultipliedAlpha: true });
const FRAGMENT = BIRD + \`
  uniform float day, start;
  void main() {
    vec2 p = vec2(at.x * 3., at.y * 1.9);
    vec2 cell = floor(p / vec2(1., .95)); vec2 q = (fract(p / vec2(1., .95)) - .5) * vec2(1., .95) * 6.4;
    float n = cell.x + (1. - cell.y) * 3.;
    vec3 sun = mix(vec3(0.), vec3(1.10, .92, .68), day), air = mix(vec3(.05, .07, .11), vec3(.37, .44, .47) * 1.3, day);
    vec3 c = mix(vec3(.05, .07, .13), vec3(.45, .62, .72), day);
    float e = 6.4 / 400. * 1.2;
    vec4 b = n < .5 && start < 1. ? perched(q + vec2(-.2, -.2), e, sun, air) : flying(q + vec2(-.4, 0.), e, (n + start) * 1.047, sun, air);
    c = mix(c, b.rgb, b.a);
    gl_FragColor = vec4(pow(c, vec3(.8)), 1.);
  }\`;
const quad = makeQuad(gl, ${size[0]}, ${size[1]}, FRAGMENT, { day: { value: 1 }, start: { value: 0 } });
window.scene = { frame: () => quad.draw() };
window.look = (day, start) => { quad.uniforms.day.value = day; quad.uniforms.start.value = start; quad.draw(); };
`;
export const shots = {
  '1-day': (run) => run(() => window.look(1, 0)),
  '2-night': (run) => run(() => window.look(0.12, 1)),
};
