import { PICTURE } from './places';

/**
 * What makes the city breathe (docs/LOOK.md, "Life"): one drawing over the still picture, made again some times a second. The
 * lake moves, the leaves answer a breath of wind, mist goes by, a light passes along a real street and is hidden by the houses
 * in front of it, and one window grows warmer now and then. One thing at a time, with quiet between them.
 *
 * It needs only the same picture that is already on the page and a small one that says, for each point, whether it is water
 * (red), whether the wind moves it (green) and how far it is (blue): tools/ciudad/derive.py. That distance goes in steps, which
 * is enough to know what stands in front of a light; the lake is flat, so its own comes from the camera and has none. Written by hand and without a
 * library, because all of it has to weigh less than one photograph.
 *
 * None of these lights is a person, a car or a sale. They are never counted and never said to be anything.
 */
export type View = { /** The part of the picture that is seen: left, top, width and height, as fractions of the whole. */ x: number; y: number; w: number; h: number };
/** `span`: which part of the whole picture's width these pictures have. */
export type Images = { picture: TexImageSource; facts: TexImageSource; span: readonly [number, number] };
type Light = { x: number; y: number; size: number; power: number; far: number; colour: readonly [number, number, number] };

const SPOTS = 5;
/** How near and how far the blue of the small picture goes, in metres, on a scale that gives most of it to what is near. */
export const [NEAREST, FARTHEST] = [90, 40_000];

const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}';
const FRAGMENT = `precision highp float;
varying vec2 v;
uniform sampler2D pic,facts;
uniform vec4 view;uniform vec2 span,lean;uniform float t,wind,mist;
uniform vec4 spot[${SPOTS}],tone[${SPOTS}];
const float R=${PICTURE.ratio.toFixed(5)};
vec2 at(vec2 p){return vec2((p.x-span.x)/(span.y-span.x),p.y);}
float far(float b){return ${NEAREST.toFixed(1)}*pow(${(FARTHEST / NEAREST).toFixed(4)},b);}
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=view.xy+v*view.zw;
  vec3 f=texture2D(facts,at(p)).rgb;float z=far(f.b);
  vec2 s=p-lean*(420./z-1.);
  f=texture2D(facts,at(s)).rgb;z=far(f.b);
  s=p-lean*(420./z-1.);
  float near=clamp(420./z,0.,3.);
  float flat_=150./max(.012,p.y*1.2117-.2873);
  float deep=log2(flat_);
  float water=f.r;
  vec2 q=vec2((s.x-.5)*(3.+2200./(flat_+260.)),deep*2.2);
  if(water>.06){
    float a=sin(q.x*9.+q.y*7.3+t*.9)+.8*sin(q.x*-5.2+q.y*12.1-t*.7)+.7*sin(q.x*21.-q.y*17.+t*1.5);
    float b=noise(vec2(q.x*5.,q.y*9.)+vec2(t*.07,-t*.16))-.5;
    s+=water*(a*.00046+b*.0036)*vec2(.35,1.)*(.3+.7*min(420./flat_,1.5));
  }
  vec2 g=vec2((s.x-.5)*z,z);
  float sway=f.g*(.25+wind)*(.7+near*.5)*step(.06,f.g);
  s.x+=sway*.00055*(sin(t*1.3+g.x*.06+g.y*.03)+.6*sin(t*2.9+g.x*.21));
  s.y+=sway*.00022*sin(t*1.7+g.x*.11);
  vec3 c=texture2D(pic,at(s)).rgb;
  if(water>.06)c*=1.+water*.3*(noise(vec2(q.x*12.,q.y*22.)+vec2(-t*.35,t*.5))-.42);
  vec2 k=vec2((p.x-.5)*6.,p.y*17.);
  float m=noise(k+vec2(t*.021,t*.006))*.62+noise(k*2.7-vec2(t*.017,0.))*.38;
  m=smoothstep(.42,.86,m)*smoothstep(.56,.4,p.y)*smoothstep(.17,.29,p.y)*mist;
  c=c*(1.-m*.3)+vec3(.04,.105,.11)*m;
  for(int i=0;i<${SPOTS};i++){
    vec4 l=spot[i];if(l.w<=.002)continue;
    vec2 e=(p-l.xy)*vec2(R,1.);float d=dot(e,e)/(l.z*l.z);if(d>60.)continue;
    float seen=smoothstep(-16.,-3.,z-tone[i].a);
    c+=tone[i].rgb*l.w*seen*(exp(-d*1.6)*1.15+exp(-sqrt(d)*1.5)*.26);
  }
  gl_FragColor=vec4(c,1.);
}`;

export class City {
  private readonly gl: WebGLRenderingContext;
  private readonly where: Record<string, WebGLUniformLocation | null> = {};
  private readonly lights = new Float32Array(SPOTS * 4);
  private readonly tones = new Float32Array(SPOTS * 4);
  private readonly textures: WebGLTexture[] = [];
  /** Where whoever looks leans to: a finger, a pointer or the telephone in the hand. */
  lean: [number, number] = [0, 0];
  wind = 0;
  mist = 1;

  private constructor(readonly canvas: HTMLCanvasElement, gl: WebGLRenderingContext) { this.gl = gl; }

  /** Null where the telephone cannot: then the still picture is the city, and nothing is missing from the page. */
  static on(canvas: HTMLCanvasElement, images: Images): City | null {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const city = new City(canvas, gl);
    return city.ready(images) ? city : null;
  }

  private ready(images: Images): boolean {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(kind);
      if (!shader) return false;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const name of ['pic', 'facts', 'view', 'span', 'lean', 't', 'wind', 'mist', 'spot', 'tone']) this.where[name] = gl.getUniformLocation(program, name);
    gl.uniform1i(this.where.pic!, 0); gl.uniform1i(this.where.facts!, 1);
    this.show(images);
    return gl.getError() === gl.NO_ERROR;
  }

  /** Another size of the same pictures: the whole city, when somebody wants to walk through it. */
  show({ picture, facts, span }: Images): void {
    const { gl } = this;
    [picture, facts].forEach((image, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      if (this.textures[i]) gl.deleteTexture(this.textures[i]!);
      const texture = gl.createTexture();
      this.textures[i] = texture;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      for (const [what, how] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    });
    gl.uniform2f(this.where.span!, span[0], span[1]);
  }

  /** The widest picture this telephone takes. */
  get widest(): number { return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number; }

  size(width: number, height: number): void {
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  draw(seconds: number, view: View, lights: readonly Light[]): void {
    const { gl, where } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform4f(where.view!, view.x, view.y, view.w, view.h);
    gl.uniform2f(where.lean!, this.lean[0], this.lean[1]);
    gl.uniform1f(where.t!, seconds); gl.uniform1f(where.wind!, this.wind); gl.uniform1f(where.mist!, this.mist);
    this.lights.fill(0);
    lights.slice(0, SPOTS).forEach(({ x, y, size, power, far, colour }, i) => { this.lights.set([x, y, size, power], i * 4); this.tones.set([...colour, far], i * 4); });
    gl.uniform4fv(where.spot!, this.lights); gl.uniform4fv(where.tone!, this.tones);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  end(): void { this.textures.forEach((texture) => this.gl.deleteTexture(texture)); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** Real streets of the centre of Granada as they run through the picture: corners in thousandths of it, and how far each one is, in metres (tools/ciudad/streets.py). */
export const STREETS: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[649, 320, 1494], [646, 322, 1446], [640, 327, 1369], [635, 331, 1311], [628, 336, 1252], [621, 340, 1198], [611, 346, 1130], [596, 354, 1057], [577, 363, 981], [548, 374, 898], [496, 387, 820], [465, 387, 822], [443, 390, 805], [422, 399, 761], [420, 404, 741], [407, 412, 705], [407, 414, 698], [423, 425, 657], [419, 429, 641], [411, 435, 624], [351, 465, 541], [256, 509, 453], [110, 576, 364], [87, 601, 339], [-11, 645, 303]],
  [[673, 378, 878], [628, 399, 764], [560, 431, 637], [468, 474, 521], [305, 551, 393], [-19, 703, 265]],
  [[500, 457, 561], [545, 443, 600], [561, 446, 590], [605, 447, 587], [714, 471, 527], [837, 504, 462], [1004, 548, 397]],
  [[986, 633, 311], [810, 574, 366], [651, 530, 421], [522, 493, 482]],
  [[864, 422, 666], [858, 441, 606], [850, 467, 537], [838, 499, 471], [826, 532, 418], [810, 574, 366], [781, 680, 279], [723, 772, 230], [616, 946, 174]],
  [[990, 756, 238], [793, 682, 277], [755, 677, 280], [619, 626, 317]],
  [[367, 600, 340], [277, 655, 295], [27, 820, 211]],
];

/** Warm by day's end, mint for the one that only draws the line of a street. */
const [GOLD, MINT] = [[1, 0.72, 0.34], [0.3, 1, 0.86]] as const;

/** Where something is along a street, from 0 to 1. Corners are far apart where the street is far away, so it goes by metres and not by corners. */
function along(street: (typeof STREETS)[number], how: number): { x: number; y: number; far: number } {
  const lengths = street.slice(1).map(([x, y, far], i) => { const [a, b, before] = street[i]!; const mid = (far + before) / 2; return Math.hypot((x - a) * 1.4, (y - b) * 2) * mid; });
  let left = how * lengths.reduce((sum, one) => sum + one, 0);
  for (let i = 0; i < lengths.length; i += 1) {
    if (left <= lengths[i]! || i === lengths.length - 1) { const k = Math.min(1, left / lengths[i]!); const [a, b] = [street[i]!, street[i + 1]!]; const mix = (n: 0 | 1 | 2) => a[n] + (b[n] - a[n]) * k; return { x: mix(0) / 1000, y: mix(1) / 1000, far: mix(2) }; }
    left -= lengths[i]!;
  }
  return { x: 0, y: 0, far: 1 };
}

type Event = { kind: 'street' | 'window' | 'gust'; from: number; lasts: number; street?: number; back?: boolean; at?: readonly [number, number, number] };
/** In and out softly: nothing here appears or stops at once. */
const breath = (k: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, k))) ** 2;

/** What happens in the city: one thing, then quiet, then another. `windows`: lit windows of the picture that may grow warmer. */
export class Hours {
  private now: Event | null = null;
  private next = 2.2;
  constructor(private readonly windows: ReadonlyArray<readonly [number, number, number]>, private readonly chance: () => number = Math.random) {}

  /** What there is at this moment, in the part that is seen. */
  at(seconds: number, view: View): { lights: Light[]; wind: number } {
    if (!this.now && seconds >= this.next) this.now = this.begin(seconds, view);
    const event = this.now;
    if (!event) return { lights: [], wind: 0 };
    const k = (seconds - event.from) / event.lasts;
    if (k >= 1) { this.now = null; this.next = seconds + 2.5 + this.chance() * 5; return { lights: [], wind: 0 }; }
    if (event.kind === 'gust') return { lights: [], wind: breath(k) * 1.5 };
    if (event.kind === 'window') { const [x, y, far] = event.at!; return { lights: [{ x, y, far: far - 12, size: 0.0115 * Math.min(1.6, 420 / far), power: breath(k) * 0.55, colour: GOLD }], wind: 0 }; }
    const { x, y, far } = along(STREETS[event.street!]!, event.back ? 1 - k : k);
    const size = 0.0042 * Math.min(2.1, Math.max(0.42, 420 / far));
    return { lights: [{ x, y: y - 0.0016 * (420 / far), far, size, power: Math.min(1, k * 9, (1 - k) * 9) * 0.95, colour: event.street === 0 ? MINT : GOLD }], wind: 0 };
  }

  private begin(seconds: number, view: View): Event {
    const roll = this.chance();
    if (roll < 0.2) return { kind: 'gust', from: seconds, lasts: 5 + this.chance() * 3 };
    const here = this.windows.filter(([x, y]) => x > view.x + 0.02 && x < view.x + view.w - 0.02 && y > view.y && y < view.y + view.h * 0.8);
    if (roll < 0.46 && here.length) return { kind: 'window', from: seconds, lasts: 6 + this.chance() * 4, at: here[Math.floor(this.chance() * here.length)]! };
    const street = Math.floor(this.chance() * STREETS.length);
    return { kind: 'street', from: seconds, lasts: 9 + this.chance() * 7, street, back: this.chance() < 0.5 };
  }
}
