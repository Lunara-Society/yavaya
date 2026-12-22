/**
 * The studio that whole machines stand in (motoScene, insideScene): a long lamp above on the left, one behind that draws the
 * edges, a cool strip on the right, a low one on the left, and a white wall behind whoever looks. GLSL, in view space.
 * `gloss` goes from chalk, 0, to a mirror, 1; `metal` from lacquer over a colour, 0, to bare metal, 1.
 */
export const STUDIO = /* glsl */ `
  /* One lamp of the studio, long as a door, seen in what shines. \`soft\` is how rough the thing is. */
  float lamp(vec3 R, vec3 D, vec3 along, vec2 size, float soft) {
    vec3 A = normalize(along - D * dot(along, D)), B = cross(D, A);
    float d = dot(R, D);
    vec2 q = abs(vec2(dot(R, A), dot(R, B))) / max(d, .08);
    return step(0., d) * smoothstep(size.x + soft, size.x - soft, q.x) * smoothstep(size.y + soft, size.y - soft, q.y);
  }
  /* \`seen\` is what it mirrors, \`warm\` how much of the big lamp it gets, \`up\` how much it looks at the ceiling. */
  vec3 studioLit(vec3 base, float gloss, float metal, vec3 N, vec3 V, vec2 sway, out vec3 seen, out float warm, out float up) {
    vec3 key = normalize(vec3(-.40 + sway.x * .55, .78, .48 + sway.y * .2)), rear = normalize(vec3(.12, .62, -.78)), cool = normalize(vec3(.95, .14, .26)), low = normalize(vec3(-.84, .05, .52)), wall = normalize(vec3(-.16, .16, .97));
    float soft = mix(.62, .022, gloss * gloss);
    vec3 R = reflect(-V, N);
    seen = mix(vec3(.006, .007, .010), vec3(.030, .035, .048), smoothstep(-.5, .9, R.y));
    seen += vec3(1.04, .93, .78) * lamp(R, key, vec3(1., 0., .1), vec2(1.05, .19), soft) * mix(.8, 9., gloss * gloss);
    seen += vec3(1.02, .92, .78) * lamp(R, rear, vec3(1., 0., 0.), vec2(1.5, .16), soft) * mix(.5, 5.5, gloss * gloss);
    seen += vec3(1., .82, .58) * lamp(R, low, vec3(0., 1., 0.), vec2(.62, .07), soft) * mix(.2, 3., gloss * gloss);
    seen += vec3(.42, .61, .90) * lamp(R, cool, vec3(0., 1., .1), vec2(.85, .10), soft) * mix(.3, 3.6, gloss * gloss);
    seen += vec3(.23, .22, .21) * smoothstep(.55, 1., dot(R, wall)) * mix(1.5, .8, gloss);
    seen += vec3(.20, .165, .12) * exp(-pow((R.y + .05) * mix(3., 15., gloss), 2.)) * (.35 + .65 * max(R.z, 0.));
    float edge = pow(1. - max(dot(N, V), 0.), 5.);
    vec3 mirror = mix(vec3(.045), base, metal);
    mirror += (1. - mirror) * edge * mix(.12, .85, gloss);
    warm = max(dot(N, key), 0.); up = N.y * .5 + .5;
    float cold = max(dot(N, cool), 0.), back = max(dot(N, rear), 0.);
    vec3 c = base * (1. - metal) * (.13 + .24 * up + .20 * max(N.z, 0.) + 1.35 * warm * vec3(1.1, .97, .80) + .42 * cold * vec3(.6, .8, 1.1) + .5 * back);
    return c + seen * mirror + base * metal * (.022 + .045 * up);
  }
  /* What the eye gets: bright things stay in colour, and it is written as a screen wants it. */
  vec3 developed(vec3 c) { return pow(max(c, 0.) / (1. + max(c.r, max(c.g, c.b)) * .22), vec3(1. / 2.2)); }
`;
