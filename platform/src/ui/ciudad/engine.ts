import { NOISE } from './noise';
import { CAMERA, PICTURE } from './places';

/**
 * What draws the living city (docs/LOOK.md, "Life"): first the ground, which is the still picture given its depth again, and over
 * it what goes about in it (traffic.ts). Written by hand and without a library: all of it weighs less than one photograph.
 *
 * It needs the picture that is already on the page and two small ones from the workshop (tools/ciudad/derive.py):
 *
 *   facts  is it water, or a window (red: over six tenths, or under half), does the wind move it (green), how near is it (blue: one
 *          over its distance, so that the steps are finest where whoever leans sees them move most)
 *   form   the edges of everything in its light, and which way each wall and roof looks in its two colours
 *
 * With those, a light falls on the houses as it would on real ones, a wave runs over the real ground, and the near roofs pass
 * before the far ones when whoever looks moves. None of these lights is a person, a car or a sale that anybody counted.
 */
export type View = { /** The part of the picture that is seen: left, top, width and height, as fractions of the whole. */ x: number; y: number; w: number; h: number };
type Picture = HTMLImageElement | HTMLCanvasElement;
/** `span`: which part of the whole picture's width these pictures have. */
export type Images = { picture: Picture; facts: Picture; /** It may come later: without it nothing lights the houses, and the rest moves. */ form?: Picture | undefined; span: readonly [number, number] };
/** A light in the city, in metres (x to the east, y to the north, z up): how strong, how far it reaches, and its colour. */
export type Lamp = { at: readonly [number, number, number]; power: number; reach: number; colour: readonly [number, number, number] };
/** A wave over the ground: from where, how far its front has gone (`reached`), and how much of it is seen. */
export type Wave = { x: number; y: number; front: number; power: number };
/**
 * What is over the city at this hour (sky.ts). `moon`: where it is in the picture, half of its width, and how much of it is seen;
 * `side`: from where its light comes. `suns`: how much there is of each of the three suns that the city was drawn with, the one of the
 * morning, of noon and of the afternoon, and last how much of it is day at all, from 0 to 1. `light`: six colours one after the other:
 * what the sky gives to things, what the sun gives them, the sky high up, over the edge of the earth, and beside the sun; and then where
 * in the picture's width the sun is, how light it is, and how much is left of the lamps.
 */
export type Sky = { moon: readonly [number, number, number, number]; side: readonly [number, number, number]; suns: readonly [number, number, number, number]; light: readonly number[] };
/** One flat thing that stands in the city. `cell`: its place on the sheet, or null for a light. `turned`: the sheet has it looking the other way. */
export type Thing = { /** Its foot, in metres. */ at: readonly [number, number, number]; /** Width and height in metres, and how much of the height is under its foot. */ wide: number; tall: number; under: number; cell: readonly [number, number, number, number] | null; turned?: boolean; /** Red, green, blue and how much it covers. */ tone: readonly [number, number, number, number]; /** A light that lies on the street: along which way, in metres. */ along?: readonly [number, number]; kind?: 'light' | 'steam' | 'streak' | 'shade' | 'line' };

const LAMPS = 2;
/** From one over the distance to the blue of the small picture, and back: the nearest roof and the farthest sky. */
export const [NEAREST, FARTHEST] = [319, 40_000] as const;
const [IN, OUT] = [1 / NEAREST, 1 / FARTHEST];
/** What keeps its place when whoever looks moves, as one over its metres: between the cathedral and the market. What is nearer goes one way, and what is farther the other. */
export const STILL = 1 / 686;
const { at: AT, right: RIGHT, up: UP, ahead: AHEAD, zoom: K } = CAMERA;
const R = PICTURE.ratio;

/** A number as the drawing language wants it: always with its point. */
const f = (n: number) => { const s = n.toPrecision(7); return s.includes('.') || s.includes('e') ? s : `${s}.`; };
const v3 = (v: readonly number[]) => `vec3(${v.map(f).join(',')})`;

const COMMON = `precision highp float;
const float K=${f(K)},R=${f(R)};
const vec3 AT=${v3(AT)},RI=${v3(RIGHT)},UP=${v3(UP)},GO=${v3(AHEAD)};
float near(float b){return mix(${f(OUT)},${f(IN)},b);}
${NOISE}uniform sampler2D facts,soft;uniform vec2 span;uniform vec3 cam;uniform float t,still;
vec2 at(vec2 q){return vec2((q.x*K+.5-span.x)/(span.y-span.x),.5-q.y*K*R);}
vec2 moved(vec2 q){vec2 s=q,c=cam.xy-q*cam.z;for(int i=0;i<2;i++)s=q+c*(near(texture2D(soft,at(s)).b)-still);return s;}
`;
const VERTEX = 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}';
/**
 * `q`: where a point is seen, as how much to the right and up for each metre ahead. That is what the camera's own steps are counted in.
 *
 * What the small picture says of distance goes in steps: a grain as fine as a point of the screen hides them (`fine`), and for the
 * wave, where the ground is exactly is known from the ray alone (`G`). What has its own light already takes little from another
 * (`room`): without that, the square of the cathedral was a white stain under a finger. `open`: how much of the sky is seen, and not the
 * mountains: from nine places around, for the small picture is too coarse to cut their edge against a light sky.
 */
const GROUND = `${COMMON}varying vec2 v;
uniform sampler2D pic,form,dia,soles;
uniform vec4 view,wave,moon,suns;uniform vec3 side,light[6];uniform float wind,mist,rich,dark,head,woke;
uniform vec4 lamp[${LAMPS}],tone[${LAMPS}];
void main(){
  vec2 p=view.xy+v*view.zw,s=moved(vec2((p.x-.5)/K,(.5-p.y)/K/R));
  vec3 f=texture2D(facts,at(s)).rgb;
  float i=near(f.b),z=1./i,y=.5-s.y*K*R,water=smoothstep(.55,.8,f.r);
  vec2 q0=s;float flat_=AT.z/max(.012,-(GO.z+s.y*UP.z)),wet=1.;
  if(water>.3){
    vec2 w=vec2(s.x*(2.8+2100./(flat_+260.)),log2(flat_)*2.2);
    float a=sin(w.x*9.+w.y*7.3+t*.9)+.8*sin(w.x*-5.2+w.y*12.1-t*.7)+.7*sin(w.x*21.-w.y*17.+t*1.5),b=noise(vec2(w.x*5.,w.y*9.)+vec2(t*.07,-t*.16))-.5;
    s+=water*(a*.0005+b*.004)*vec2(.35,-.75)*(.3+.7*min(686./flat_,1.5));
    wet=1.+.6*water*(noise(vec2(w.x*13.,w.y*26.)+vec2(-t*.35,t*.5))-.42);
  }
  vec2 g=vec2(s.x*z,z);
  float sway=f.g*(.25+wind)*(.7+min(3.,686.*i)*.5)*step(.06,f.g);
  s.x+=sway*.0006*(sin(t*1.3+g.x*.06+g.y*.03)+.6*sin(t*2.9+g.x*.21));
  s.y-=sway*.00017*sin(t*1.7+g.x*.11);
  vec3 c=texture2D(pic,at(s)).rgb*wet*(1.-dark);
  float x=s.x*K+.5,shines=moon.w*(.5+.5*side.z),up=max(0.,.25-y),day=0.,k=0.,bare=0.;
  vec3 G=AT+flat_*(GO+q0.x*RI+q0.y*UP),low=light[3],heaven=mix(low,light[2],smoothstep(0.,.23,up))+light[4]*exp(-abs(x-light[5].x)*1.05-up*7.);
  if(suns.w>.003)day=suns.w*smoothstep(0.,.45,woke-min(3.6,log(1.+length(G.xy-vec2(8.,-4.))/55.)));
  if(water>.01){
    float d=(x-moon.x)*6.5;k=noise(vec2(s.x*(2.8+2100./(flat_+260.))*46.,log2(flat_)*160.)+vec2(t*.5,-t*1.1));
    c+=water*vec3(.95,.9,.68)*shines*(1.-day)*(exp(-d*d)+exp(-d*d*.1)*.3)*(smoothstep(.45,1.,k)*.75+.045);
  }
  if(day>.003){
    vec3 b=texture2D(dia,at(s)).rgb,w=texture2D(soles,at(s)).rgb;bare=smoothstep(.945,.985,min(w.r,min(w.g,w.b)));b*=b*(b*.3053+.6822)+.0125;w*=w*6.;
    vec3 l=b*(light[0]+light[1]*dot(w,suns.xyz));l=pow(clamp(l*(l*2.51+.03)/(l*(l*2.43+.59)+.14),0.,1.),vec3(.4545));
    if(water>.01){
      float far=.2+.42*smoothstep(450.,4600.,flat_),d=(x-light[5].x)*3.4;
      vec3 lake=mix(mix(vec3(.02,.2,.26),vec3(.05,.33,.38),k)*(.2+.8*light[5].y),heaven*.97,far)*(.95+.1*k)*mix(1.,wet,.35);
      l=mix(l,lake+light[1]*smoothstep(.72,1.,k)*exp(-d*d)*.3*(suns.x+suns.z),water);
    }
    l=mix(l,mix(light[2],low,.34+.3*light[5].y)+light[4]*.3,.8*(1.-exp(-max(0.,z-500.)/8200.)))*(1.-dark*.85);
    c=mix(c,sqrt(l*l+c*c*light[5].z),day);
  }
  if(rich>.5){
    vec3 m=texture2D(form,at(q0)).rgb;float l=dot(m,vec3(.299,.587,.114));
    vec2 n=vec2(m.b-l,m.r-l)*vec2(4.361,5.511);float e=clamp((l-.235)*1.875,0.,1.)*smoothstep(2300.,800.,z)*(1.-.62*step(.06,f.g)),nz=sqrt(max(0.,1.-dot(n,n)));
    float wall=1.-smoothstep(.3,.6,abs(n.y*UP.z-nz*GO.z));
    float fine=1./(i+(hash(gl_FragCoord.xy*.717)-.5)*.7*${f((IN - OUT) / 255)});
    vec3 P=vec3(s*fine,fine),W=AT+P.x*RI+P.y*UP+P.z*GO;
    float room=1.-.72*smoothstep(.22,.85,max(c.r,c.g));
    for(int j=0;j<${LAMPS};j++){
      if(lamp[j].w<=.003)continue;
      vec3 to=lamp[j].xyz-P;float d=length(to),near_=1./(1.+d*d/(tone[j].a*tone[j].a));
      c+=tone[j].rgb*lamp[j].w*near_*near_*(max(0.,dot(vec3(n,-nz),to/d))*.92+.08)*(.16+c*1.15)*room;
    }
    if(wave.w>.003){
      vec2 w=mix(W.xy,G.xy,smoothstep(3.4,1.8,abs(W.z)));
      float r=length(w-wave.xy),k=wave.z-log(1.+r/55.),in_=smoothstep(0.,.07,k)*smoothstep(1.25,.25,k)*wave.w;
      vec2 o=abs(fract(w/16.)-.5);float floor_=(1.-wall)*smoothstep(.5-.00018*min(z,900.),.5,max(o.x,o.y))*step(z,1500.);
      vec3 line=mix(vec3(.21,.96,.82),vec3(1.,.77,.33),smoothstep(.7,.0,k));
      c=mix(c,c*.13+line*(e*1.45+floor_*.16+.035),in_);
      float d=abs(k)*(r+55.);
      c+=vec3(1.,.82,.46)*wave.w*(exp(-d*d/(11.+z*z*9e-5))*mix(.95,.5,smoothstep(450.,900.,z))+exp(-abs(k)*16.)*.16)*(.7+e);
    }
  }
  float high=smoothstep(.335,.16,y),open=0.;
  if(high>.01&&f.b<.16){
    vec2 w=vec2(s.x*3.1+t*.0052,y*9.5);float a=noise(w)*.55+noise(w*2.3+vec2(t*.011,3.))*.29+noise(w*5.1-vec2(t*.016,0.))*.16;
    float cap=exp(-pow((s.x-.16-.02*sin(t*.05))*3.4,2.)-pow((y-.135)*15.,2.));
    float cloud=smoothstep(.5-.2*cap,.86-.1*cap,a)*high*mist*smoothstep(.0,.05,y);
    float lit=smoothstep(.5,.9,noise(w*2.3+vec2(t*.011,3.)-vec2(.12,.2)));
    c=mix(c,vec3(.032,.083,.094)+vec3(.05,.085,.085)*lit,cloud*.72*(1.-day));
    if(f.b<.006){vec2 b=vec2(s.x,y*.72)*150.,h=floor(b);float k=hash(h);if(k>.965){vec2 d=fract(b)-.5-(vec2(hash(h+7.),hash(h+3.))-.5)*.7;c+=vec3(.72,.9,.95)*(1.-cloud)*(1.-day)*(1.-.5*shines)*exp(-dot(d,d)*mix(260.,90.,fract(k*91.)))*(.22+.2*sin(t*(.6+k)+k*400.))*high;}}
    open=bare;if(day<.5&&moon.w>.01){float n=0.;for(int i=0;i<9;i++){float j=float(i);n+=texture2D(facts,at(s+vec2(mod(j,3.)-1.,floor(j/3.)-1.)*.0017)).b;}open=smoothstep(.0165,.0075,n/9.);}
    vec3 puff=mix(low,vec3(1.,.985,.96),.2+.7*light[5].y)*(.84+.16*lit)+light[4]*.5*exp(-abs(x-light[5].x));
    c=mix(c,mix(heaven,puff,cloud*.85*smoothstep(.07,.16,y)),open*day);c=mix(c,puff,cloud*cap*.5*(1.-open)*day);
  }
  float under=max(0.,1.-v.y/max(.001,head*(1.-.35*day)));c=mix(c,vec3(.008,.024,.024),under<.54?under*1.02:.55+(under-.54)*.98);
  if(moon.w>.003){
    vec2 o=vec2(x-moon.x,(moon.y-y)/R)/moon.z;float r=length(o),rise=smoothstep(.15,.235,moon.y);
    vec3 n=vec3(o,sqrt(max(0.,1.-r*r))),own=mix(vec3(1.,.96,.83),vec3(1.,.63,.33),rise);
    float lit=smoothstep(-.03,.22,dot(n,side)),face=.74+.5*noise(o*1.6+4.)-.34*noise(o*3.7+9.);
    c=mix(c,c*mix(.8,1.,day)+own*face*(lit+.035*(1.-day))*(1.-.62*day),smoothstep(1.05,.95,r)*open*moon.w);
    c+=mix(vec3(.56,.63,.54),own*.6,rise)*shines*(1.-day)*(exp(-max(0.,r-.8)*1.1)*.26+exp(-r*.2)*.13)*(.3+.7*open)*high;
  }
  if(p.y>.17&&p.y<.56&&day<.99){
    vec2 m=vec2((p.x-.5)*6.,p.y*17.);float veil=noise(m+vec2(t*.021,t*.006))*.62+noise(m*2.7-vec2(t*.017,0.))*.38;
    veil=smoothstep(.42,.86,veil)*smoothstep(.56,.4,p.y)*smoothstep(.17,.29,p.y)*mist*(1.-day);
    c=c*(1.-veil*.3)+vec3(.04,.105,.11)*veil;
  }
  gl_FragColor=vec4(c,1.);
}`;
const STAND = `precision highp float;
attribute vec2 a,b;attribute vec4 c;attribute vec2 d;
uniform vec4 view;
varying vec2 uv,p;varying vec4 tone;varying vec2 how;
void main(){p=a;uv=b;tone=c;how=d;vec2 v=(a-view.xy)/view.zw;gl_Position=vec4(v.x*2.-1.,1.-v.y*2.,0.,1.);}`;
/** What hides a thing is what is drawn at its point of the screen, and not what would be there with the camera at rest. `how`: how near it is, and what it is: 0 from the sheet, 1 a light, 2 steam, 3 a light on the water, 4 a window whose light was put out, 5 a street that is lit. */
const THINGS = `${COMMON}varying vec2 uv,p;varying vec4 tone;varying vec2 how;
uniform sampler2D sheet;
void main(){
  vec3 f=texture2D(facts,at(moved(vec2((p.x-.5)/K,(.5-p.y)/K/R)))).rgb;
  if(how.y>3.5&&how.y<4.5){float a=smoothstep(.07,.3,f.r)*tone.a;gl_FragColor=vec4(vec3(.012,.022,.026)*a,a);return;}
  float seen=smoothstep(-2.3,-.9,(how.x-near(f.b))*${f(255 / (IN - OUT))});
  if(how.y>4.5)seen=max(seen,tone.a);
  if(seen<.01)discard;
  if(how.y<.5){gl_FragColor=texture2D(sheet,uv)*vec4(tone.rgb*tone.a,tone.a)*seen;return;}
  vec2 o=uv*2.-1.;
  if(how.y>4.5){gl_FragColor=vec4(tone.rgb*(exp(-o.x*o.x*60.)+exp(-o.x*o.x*6.)*.42)*seen,0.);return;}
  if(how.y<1.5){float r=dot(o,o);gl_FragColor=vec4(tone.rgb*(exp(-r*7.)*.95+exp(-r*2.2)*.2)*smoothstep(1.,.6,r)*seen,0.);return;}
  if(how.y<2.5){
    float up=1.-uv.y;vec2 w=vec2(o.x*1.6+sin(up*4.-t*.7)*.3*up,up*2.2-t*.34);
    float a=noise(w*1.7+tone.a*40.)*.6+noise(w*4.1)*.4;a=smoothstep(.38,.85,a)*smoothstep(1.,.15,abs(o.x)/(.28+up*.72))*smoothstep(0.,.14,up)*smoothstep(1.,.3,up);
    gl_FragColor=vec4(tone.rgb,1.)*a*.34*seen;return;
  }
  float a=smoothstep(1.,.0,abs(o.x+.5*sin(uv.y*26.-t*3.1)*uv.y*.5))*smoothstep(1.,.1,uv.y)*(.55+.45*noise(vec2(uv.y*17.-t*2.2,t*.4)));
  gl_FragColor=vec4(tone.rgb*a*seen,0.);
}`;

/** Where a point of the city is for the camera: to the right, up and ahead, in metres. */
export function toCamera([x, y, z]: readonly [number, number, number]): [number, number, number] {
  const d = [x - AT[0], y - AT[1], z - AT[2]] as const;
  const along = (v: readonly [number, number, number]) => d[0] * v[0] + d[1] * v[1] + d[2] * v[2];
  return [along(RIGHT), along(UP), along(AHEAD)];
}
/** Where a point of the city falls in the picture when the camera has moved `cam` metres, and how far it is. */
export function see(at: readonly [number, number, number], cam: readonly [number, number, number] = [0, 0, 0], still = STILL): { x: number; y: number; far: number } {
  const [right, up, far] = toCamera(at);
  const k = 1 / far - still;
  const [qx, qy] = [right / far, up / far];
  return { x: 0.5 + (qx - (cam[0] - qx * cam[2]) * k) * K, y: 0.5 - (qy - (cam[1] - qy * cam[2]) * k) * K * R, far };
}
/** The point of the city that is seen at a place of the picture, so many metres ahead. */
export function pointAt(x: number, y: number, far: number): [number, number, number] {
  const [qx, qy] = [(x - 0.5) / K, (0.5 - y) / K / R];
  return [0, 1, 2].map((i) => AT[i]! + far * (AHEAD[i]! + qx * RIGHT[i]! + qy * UP[i]!)) as [number, number, number];
}
/** The point of the ground that is seen at a place of the picture, when the camera has moved `cam` metres. Above the horizon there is none. */
export function groundAt(x: number, y: number, cam: readonly [number, number, number] = [0, 0, 0], still = STILL): [number, number] | null {
  const [qx, qy] = [(x - 0.5) / K, (0.5 - y) / K / R];
  // Where the picture says what is seen there depends on how near it is, and how near it is on where: three turns are enough.
  let [sx, sy, far] = [qx, qy, 0];
  for (let i = 0; i < 3; i += 1) {
    const falls = AHEAD[2] + sy * UP[2];
    if (falls > -0.02) return null;
    far = -AT[2] / falls;
    const k = 1 / far - still;
    [sx, sy] = [qx + (cam[0] - qx * cam[2]) * k, qy + (cam[1] - qy * cam[2]) * k];
  }
  const [east, north] = pointAt(0.5 + sx * K, 0.5 - sy * K * R, far);
  return [east, north];
}

/** Cells in the whole picture's width, for what moves the city with whoever looks. */
const CELLS = 160;
/**
 * How near everything is, without its edges: the nearest of what is around each place, and then smoothed. It is by this that the
 * picture moves. Moved by the exact distances, a tree was torn into threads at 10 m; by these, what is beside a roof goes with it.
 */
function softly(facts: Picture, wide: number): HTMLCanvasElement {
  const paper = document.createElement('canvas');
  const [w, h] = [Math.round(CELLS * wide), Math.round(CELLS / R)];
  paper.width = w; paper.height = h;
  const brush = paper.getContext('2d', { willReadFrequently: true })!;
  brush.imageSmoothingQuality = 'high';
  brush.drawImage(facts, 0, 0, w, h);
  const points = brush.getImageData(0, 0, w, h);
  let now = Float32Array.from({ length: w * h }, (_, i) => points.data[i * 4 + 2]!);
  const around = (how: (all: number[]) => number) => { now = now.map((_, i) => { const all: number[] = []; for (const y of [-1, 0, 1]) for (const x of [-1, 0, 1]) all.push(now[Math.min(h - 1, Math.max(0, Math.floor(i / w) + y)) * w + Math.min(w - 1, Math.max(0, (i % w) + x))]!); return how(all); }); };
  around((all) => Math.max(...all));
  for (let i = 0; i < 2; i += 1) around((all) => all.reduce((sum, one) => sum + one, 0) / 9);
  now.forEach((near, i) => points.data.fill(near, i * 4, i * 4 + 3));
  brush.putImageData(points, 0, 0);
  return paper;
}

const KINDS = { light: 1, steam: 2, streak: 3, shade: 4, line: 5 } as const;
/** Numbers for each corner of a thing: where (2), where on the sheet (2), colour (4), how near and what it is (2). */
const EACH = 10;
const MOST = 900;
/** The corners of each of the two triangles that make a thing, and where the corners of what lies on the street are: along it, and across. */
const TWO = [0, 1, 2, 0, 2, 3] as const;
const LYING = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const;

type Program = { it: WebGLProgram; where: Record<string, WebGLUniformLocation | null> };

export class City {
  private readonly gl: WebGLRenderingContext;
  private ground!: Program;
  private things!: Program;
  private whole!: WebGLBuffer;
  private corners!: WebGLBuffer;
  private readonly numbers = new Float32Array(MOST * 6 * EACH);
  private readonly box = new Float32Array(16);
  private readonly textures: (WebGLTexture | undefined)[] = [];
  private sheet = false;
  private formed = false;
  private sunny = false;
  private readonly lit = new Float32Array(LAMPS * 4);
  private readonly tones = new Float32Array(LAMPS * 4);
  /** How far the camera has moved from where the picture was taken, in metres: to the right, up and ahead. */
  cam: [number, number, number] = [0, 0, 0];
  /** How near is what keeps its place, as one over its metres. */
  still = STILL;
  wind = 0;
  mist = 1;
  /** How much of the city's own light is held back, so that another is seen: none of it is 0. */
  dark = 0;
  /** Everything there is, or only what a telephone with little strength can draw. */
  rich = true;
  wave: Wave = { x: 0, y: 0, front: 0, power: 0 };
  sky: Sky = { moon: [0, 0, 1, 0], side: [0, 0, 1], suns: [0, 0, 0, 0], light: Array.from({ length: 18 }, () => 0) };
  /** Which cut of the pictures it has: the end of their name. */
  part = '';
  /** How far the wave that wakes the city has gone: the day comes with it. */
  woke = 99;
  /** How far down the shade under the header goes, of the whole height that is seen: the moon is over it, and that is why it is drawn here. */
  head = 0;
  lamps: Lamp[] = [];

  private constructor(readonly canvas: HTMLCanvasElement, gl: WebGLRenderingContext) { this.gl = gl; }

  /** Null where the telephone cannot: then the still picture is the city, and nothing is missing from the page. */
  static on(canvas: HTMLCanvasElement, images: Images): City | null {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true });
    if (!gl) return null;
    const city = new City(canvas, gl);
    return city.ready(images) ? city : null;
  }

  private make(vertex: string, fragment: string, names: string): Program | null {
    const { gl } = this;
    const it = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind);
      if (!shader) return null;
      gl.shaderSource(shader, source); gl.compileShader(shader); gl.attachShader(it, shader);
    }
    gl.linkProgram(it);
    if (!gl.getProgramParameter(it, gl.LINK_STATUS)) return null;
    return { it, where: Object.fromEntries(names.split(' ').map((name) => [name, gl.getUniformLocation(it, name)])) };
  }

  private ready(images: Images): boolean {
    const { gl } = this;
    const ground = this.make(VERTEX, GROUND, 'pic facts form soft view span cam still t wind mist rich dark wave lamp tone moon side suns light head woke dia soles');
    const things = this.make(STAND, THINGS, 'sheet facts soft view span cam still t');
    if (!ground || !things) return false;
    [this.ground, this.things] = [ground, things];
    this.whole = gl.createBuffer(); this.corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.whole);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferData(gl.ARRAY_BUFFER, this.numbers.byteLength, gl.DYNAMIC_DRAW);
    gl.useProgram(ground.it); gl.uniform1i(ground.where.pic!, 0); gl.uniform1i(ground.where.facts!, 1); gl.uniform1i(ground.where.form!, 2); gl.uniform1i(ground.where.soft!, 4); gl.uniform1i(ground.where.dia!, 5); gl.uniform1i(ground.where.soles!, 6);
    gl.useProgram(things.it); gl.uniform1i(things.where.sheet!, 3); gl.uniform1i(things.where.facts!, 1); gl.uniform1i(things.where.soft!, 4);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.show(images);
    return gl.getError() === gl.NO_ERROR;
  }

  private texture(place: number, image: Picture, clear = false): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + place);
    if (this.textures[place]) gl.deleteTexture(this.textures[place]!);
    const texture = gl.createTexture();
    this.textures[place] = texture;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, clear);
    const kind = clear ? gl.RGBA : gl.RGB;
    for (const [what, how] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, clear ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
    gl.texImage2D(gl.TEXTURE_2D, 0, kind, kind, gl.UNSIGNED_BYTE, image);
    if (clear) gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Another size of the same pictures: the whole city, when somebody wants to walk through it. */
  show({ picture, facts, form, span }: Images): void {
    const { gl } = this;
    this.sunny = false;
    [picture, facts, form].forEach((image, i) => image && this.texture(i, image));
    this.formed = Boolean(form);
    this.texture(4, softly(facts, span[1] - span[0]));
    for (const { it, where } of [this.ground, this.things]) { gl.useProgram(it); gl.uniform2f(where.span!, span[0], span[1]); }
  }

  /** The shape of the houses, when it comes after the rest. */
  shape(form: Picture): void { this.texture(2, form); this.formed = true; }

  /** The same city by day, in two pictures (tools/ciudad/day.py): in the light of the sky, and what each of the three suns gives. Until they are here it stays at night. */
  sunshine(base: Picture, suns: Picture): void { this.texture(5, base); this.texture(6, suns); this.sunny = true; }

  /** The sheet with the cars, the carriages and the people: its sides are powers of two, so that from far they do not flicker. */
  people(sheet: Picture): void { this.texture(3, sheet, true); this.sheet = true; }

  /** The widest picture this telephone takes. */
  get widest(): number { return this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number; }

  size(width: number, height: number): void {
    const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  draw(seconds: number, view: View, things: readonly Thing[]): void {
    const { gl, ground, cam, wave } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.disable(gl.BLEND);
    gl.useProgram(ground.it);
    gl.uniform4f(ground.where.view!, view.x, view.y, view.w, view.h);
    gl.uniform3f(ground.where.cam!, ...cam); gl.uniform1f(ground.where.still!, this.still);
    gl.uniform1f(ground.where.t!, seconds); gl.uniform1f(ground.where.wind!, this.wind); gl.uniform1f(ground.where.mist!, this.mist); gl.uniform1f(ground.where.rich!, this.rich && this.formed ? 1 : 0); gl.uniform1f(ground.where.dark!, this.dark);
    gl.uniform4f(ground.where.wave!, wave.x, wave.y, wave.front, wave.power);
    gl.uniform4f(ground.where.moon!, ...this.sky.moon); gl.uniform3f(ground.where.side!, ...this.sky.side); gl.uniform4f(ground.where.suns!, this.sky.suns[0], this.sky.suns[1], this.sky.suns[2], this.sunny ? this.sky.suns[3] : 0); gl.uniform3fv(ground.where.light!, this.sky.light as number[]); gl.uniform1f(ground.where.head!, this.head); gl.uniform1f(ground.where.woke!, this.woke);
    this.lit.fill(0);
    this.lamps.slice(0, LAMPS).forEach(({ at, power, reach, colour }, i) => { this.lit.set([...toCamera(at), power], i * 4); this.tones.set([...colour, reach], i * 4); });
    gl.uniform4fv(ground.where.lamp!, this.lit); gl.uniform4fv(ground.where.tone!, this.tones);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.whole);
    gl.enableVertexAttribArray(0); for (const i of [1, 2, 3]) gl.disableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.stand(seconds, view, things);
  }

  private stand(seconds: number, view: View, things: readonly Thing[]): void {
    const { gl, numbers, box, cam } = this;
    const { it, where } = this.things;
    let n = 0;
    for (const thing of things) {
      if (n >= MOST) break;
      if (thing.cell && !this.sheet) continue;
      const { x, y, far } = see(thing.at, cam, this.still);
      const scale = K / far;
      const [w, h] = [thing.wide * scale, thing.tall * scale * R];
      if (far < 200 || x + w < view.x || x - w > view.x + view.w || y - h > view.y + view.h || y + h < view.y) continue;
      const [u0, t0, u1, t1] = thing.cell ?? [0, 0, 1, 1];
      const [left, right] = thing.turned ? [u1, u0] : [u0, u1];
      const kind = thing.cell ? 0 : KINDS[thing.kind ?? 'light'];
      if (thing.along) {
        // It lies on the street: its four corners are points of the ground.
        const [ax, ay] = thing.along;
        const half = thing.wide / 2 / (Math.hypot(ax, ay) || 1);
        for (const [i, [a, b]] of LYING.entries()) { const p = see([thing.at[0] + ax * a - ay * half * b, thing.at[1] + ay * a + ax * half * b, thing.at[2]], cam, this.still); box.set([p.x, p.y, (b + 1) / 2, (a + 1) / 2], i * 4); }
      } else {
        const [top, foot] = [y - h * (1 - thing.under), y + h * thing.under];
        box.set([x - w / 2, top, left, t0, x + w / 2, top, right, t0, x + w / 2, foot, right, t1, x - w / 2, foot, left, t1]);
      }
      let i = n * 6 * EACH;
      for (const k of TWO) {
        for (let j = 0; j < 4; j += 1) { numbers[i + j] = box[k * 4 + j]!; numbers[i + 4 + j] = thing.tone[j]!; }
        numbers[i + 8] = 1 / far; numbers[i + 9] = kind;
        i += EACH;
      }
      n += 1;
    }
    if (!n) return;
    gl.enable(gl.BLEND);
    gl.useProgram(it);
    gl.uniform4f(where.view!, view.x, view.y, view.w, view.h); gl.uniform3f(where.cam!, ...cam); gl.uniform1f(where.still!, this.still); gl.uniform1f(where.t!, seconds);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.corners);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, numbers.subarray(0, n * 6 * EACH));
    for (const [i, [size, from]] of ([[2, 0], [2, 2], [4, 4], [2, 8]] as const).entries()) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, EACH * 4, from * 4); }
    gl.drawArrays(gl.TRIANGLES, 0, n * 6);
  }

  end(): void { this.textures.forEach((texture) => texture && this.gl.deleteTexture(texture)); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
