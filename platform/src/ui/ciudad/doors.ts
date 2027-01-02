import { ears } from './ears';
import { feel } from './felt';
import { NOISE } from './noise';
import { MINIATURE, MINIATURE_WIDTH } from './places';

/**
 * The door of light (docs/LOOK.md, "Doors"): whoever goes into a place, from wherever on the site, sees a door of Granada open where
 * they touched. Its light falls on the page, the place is built inside it out of cubes of light, and they walk through: when the
 * light goes, the same building stands at the head of the page that they asked for.
 *
 * It hurries nobody and delays nobody. The page is asked for at the same moment as always, by the same link, and the door only
 * stands open for as long as that takes; nothing under it stops answering. After a few doors they open faster. Whoever asked for
 * less movement, here or in their telephone, whoever saves data, and a telephone that cannot draw it, go in as they always did.
 */
type Shape = { /** The middle of its threshold, on the screen. */ x: number; y: number; /** Half of its width, and how tall it is up to where the arch begins. */ w: number; h: number };
type Box = { x: number; y: number; w: number; h: number };
/** Milliseconds: it opens, they walk through, the light goes. The first times, and once it is known. */
const [FIRST, KNOWN] = [[440, 430, 400], [270, 320, 300]] as const;
const ENOUGH = 3;
/** With no page by then, the door closes by itself: the connection is slow, and the page has its own way of saying it. */
const PATIENCE = 2600;
/** Points drawn at most: a whole screen, for a second, on a telephone of any price. */
const POINTS = 1_100_000;

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a*2.-1.,0.,1.);}';
/**
 * Inside the arch, the other side: the night, its ground and the place that is built on it (`built`), behind two leaves of wood
 * with its light on their edge (`open`). Outside, the page in the dark and what the door throws on it. Then its edge, which burns,
 * with threads that do not keep still; what is passed by on the way in (`go`); and the light that goes as a paper burns (`gone`).
 */
const DOOR = `precision highp float;
uniform vec2 size,foot,arch;uniform vec4 box;uniform float scale,open,go,gone,built,t,dark;uniform sampler2D pic;
${NOISE}
const vec3 GOLD=vec3(1.,.69,.27),HOT=vec3(1.,.93,.78),MINT=vec3(.21,.96,.82);
void main(){
  vec2 p=vec2(gl_FragCoord.x/scale,size.y-gl_FragCoord.y/scale),q=vec2(p.x-foot.x,foot.y-p.y);
  float w=arch.x,h=arch.y,d=q.y>h?length(q-vec2(0.,h))-w:abs(q.x)-w,edge=q.y<0.?length(vec2(max(abs(q.x)-w,0.),q.y)):abs(d);
  vec3 c;float a;
  if(max(d,-q.y)<0.){
    a=1.;
    float one=min(size.x,size.y*.62),v=(box.y+box.w-p.y)/one,x=(p.x-box.x-box.z*.5)/one;
    c=vec3(.008,.026,.029)+vec3(.02,.13,.13)*exp(-abs(v-.01)*5.5)+GOLD*.16*exp(-length(vec2(x*.9,v-.06))*4.2);
    if(v<-.004){float z=.09/(-v+.012);vec2 g=abs(fract(vec2(x*z*4.,z*1.6-t*.5-go*2.4))-.5);c+=MINT*.34*smoothstep(.46,.5,max(g.x,g.y))*exp(v*5.)*smoothstep(0.,.05,-v)*exp(-z*.16);}
    vec2 u=(p-box.xy)/box.zw;
    if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){
      vec4 b=texture2D(pic,u);vec2 cell=floor(u*vec2(34.,34.*box.w/box.z));
      float when=(1.-u.y)*.6+hash(cell)*.3,is=smoothstep(when,when+.1,built);
      vec2 e=abs(fract(u*vec2(34.,34.*box.w/box.z))-.5);
      c=mix(c,b.rgb+c*(1.-b.a),is)+mix(MINT,HOT,is)*b.a*is*(1.-is)*(1.4+5.*smoothstep(.36,.5,max(e.x,e.y)));
    }
    float l=abs(q.x)-w*open;
    if(l>0.){
      float u=l/(w*(1.-open)+.01);vec2 k=abs(vec2(u,fract(q.y/(h*.5)))-.5);float line=smoothstep(.035,.0,abs(max(k.x*1.08,k.y)-.39));
      c=vec3(.07,.043,.022)*(1.15-u*.6)*(.8+.4*noise(vec2(u*9.,q.y*.04)))+GOLD*line*.34+HOT*exp(-l*.16)*(.35+open);
    }
    c+=GOLD*exp(-edge*.06)*.5*(1.-go);
  }else{
    float far=max(0.,-q.y),beam=step(q.y,0.)*smoothstep(1.,.25,abs(q.x)/(w*open*(1.+far*.011)+8.))*exp(-far*.0085)*open*(.8+.3*noise(vec2(q.x*.04,far*.018-t*.9))),halo=exp(-edge*.021)*open;
    c=GOLD*(beam*.5+halo*.34);
    a=dark*(1.-.7*(1.-go)*min(1.,beam+halo*.7));
  }
  float n=noise(q*.045-vec2(0.,t*2.4)),m=noise(q*.1+vec2(7.,-t*3.7)),on=smoothstep(0.,.12,open)*(1.-go*.55);
  float up=smoothstep(-5.,2.,q.y);
  c+=on*(HOT*exp(-edge*.95)*1.25*up+GOLD*(exp(-abs(d-(n-.5)*36.)*.42)*.85+exp(-edge*.1)*.5)*up+MINT*exp(-abs(d+(m-.5)*44.)*.55)*.5*up);
  if(go>.01&&go<.99){
    vec2 r=p-box.xy-box.zw*vec2(.5,.8);float l=length(r)/size.x,s=noise(vec2(atan(r.y,r.x)*25.,l*1.4-t*6.));
    c+=mix(GOLD,MINT,step(.5,noise(vec2(atan(r.y,r.x)*5.,3.))))*smoothstep(.66,.95,s)*smoothstep(.3,1.1,l)*go*(1.-go)*2.3+GOLD*go*(1.-go)*.22;
  }
  if(gone>0.){
    float g=gone*1.75-noise(p*.011)*.5-noise(p*.04+9.)*.25-length(p-size*vec2(.5,.62))/length(size)*.55,stay=smoothstep(.14,0.,g);
    c=c*stay+GOLD*exp(-abs(g-.07)*17.)*(1.-gone)*1.1;a*=stay;
  }
  gl_FragColor=vec4(c,a);
}`;
const NUMBERS = ['open', 'go', 'gone', 'built', 't', 'dark'] as const;
type Now = Record<(typeof NUMBERS)[number], number>;

const soft = (k: number): number => { const one = Math.min(1, Math.max(0, k)); return one * one * (3 - 2 * one); };
const mix = (from: number, to: number, k: number): number => from + (to - from) * k;
/** Which place a link goes into, if it goes into one: its first page, and not the ones behind it. */
const houseOf = (path: string): keyof typeof MINIATURE | null => { const key = path.replace(/^\/en(?=\/)/, '').slice(1); return Object.keys(MINIATURE).includes(key) ? (key as keyof typeof MINIATURE) : null; };

/** Draws one door on a paper of its own, over everything. It is kept for the next one. */
class Door {
  readonly paper = document.createElement('canvas');
  private readonly at: Record<string, WebGLUniformLocation | null> = {};
  private constructor(private readonly gl: WebGLRenderingContext) {}

  static make(): Door | null {
    const paper = document.createElement('canvas');
    const gl = paper.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
    const it = gl?.createProgram();
    if (!gl || !it) return null;
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, DOOR]] as const) { const one = gl.createShader(kind); if (!one) return null; gl.shaderSource(one, source); gl.compileShader(one); gl.attachShader(it, one); }
    gl.linkProgram(it);
    if (!gl.getProgramParameter(it, gl.LINK_STATUS)) return null;
    gl.useProgram(it);
    const door = new Door(gl);
    Object.assign(door, { paper });
    for (const name of ['size', 'foot', 'arch', 'box', 'scale', ...NUMBERS]) door.at[name] = gl.getUniformLocation(it, name);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [what, how] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, what, how);
    paper.setAttribute('aria-hidden', 'true');
    paper.className = 'cy-portal';
    return door;
  }

  /** The building, or nothing yet. */
  show(building: HTMLImageElement | null): void {
    const { gl } = this;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    if (building) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, building);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }

  draw({ x, y, w, h }: Shape, box: Box, now: Now): void {
    const { gl, at, paper } = this;
    const [wide, tall] = [window.innerWidth, window.innerHeight];
    const scale = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(POINTS / (wide * tall)));
    const [pw, ph] = [Math.round(wide * scale), Math.round(tall * scale)];
    if (paper.width !== pw || paper.height !== ph) { paper.width = pw; paper.height = ph; }
    gl.viewport(0, 0, pw, ph);
    // Measured as on a telephone, whatever the screen: its threads and the burning of the light are as large beside it there as here.
    const u = Math.min(wide, tall * 0.62) / 412;
    gl.uniform2f(at.size!, wide / u, tall / u); gl.uniform1f(at.scale!, scale * u);
    gl.uniform2f(at.foot!, x / u, y / u); gl.uniform2f(at.arch!, w / u, h / u); gl.uniform4f(at.box!, box.x / u, box.y / u, box.w / u, box.h / u);
    for (const name of NUMBERS) gl.uniform1f(at[name]!, now[name]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

/** Where the building stands at the head of the page that was asked for: as it is drawn there, and not the room that it has. */
function standsAt(house: string): Box | null {
  const image = document.querySelector<HTMLImageElement>(`.cy-head[data-house="${house}"] picture img`);
  if (!image) return null;
  const room = image.getBoundingClientRect();
  const tall = MINIATURE[house as keyof typeof MINIATURE];
  const k = Math.min(room.width / MINIATURE_WIDTH, room.height / tall);
  // In its room it is kept to the right and on the ground (ciudad.css, .cy-head img).
  return { x: room.right - MINIATURE_WIDTH * k, y: room.bottom - tall * k, w: MINIATURE_WIDTH * k, h: tall * k };
}

/** From here on, the links that go into a place have a door. Returns what takes them away. `still`: whoever looks has asked for quiet. */
export function doors(still: () => boolean): () => void {
  let [door, frame, times] = [undefined as Door | null | undefined, 0, 0];
  const buildings = new Map<string, HTMLImageElement>();
  const bring = (house: string) => {
    if (buildings.has(house)) return;
    const image = new Image();
    image.onerror = () => { if (!image.src.endsWith('.webp')) image.src = `/ciudad/lugar-${house}.webp`; };
    image.src = `/ciudad/lugar-${house}.avif`;
    buildings.set(house, image);
  };
  const wanted = (event: Event): { link: HTMLAnchorElement; house: keyof typeof MINIATURE } | null => {
    const link = (event.target as Element).closest?.('a');
    if (!link || link.target || link.origin !== location.origin || link.hasAttribute('download')) return null;
    // While the city is walked through, a name only shows its place (explore.tsx).
    if (link.matches('.cy-tag') && link.closest('.is-walking')) return null;
    const house = houseOf(link.pathname);
    return house && link.pathname !== location.pathname ? { link, house } : null;
  };
  const near = (event: Event) => { const it = wanted(event); if (it && !still()) bring(it.house); };

  const close = () => { cancelAnimationFrame(frame); frame = 0; door?.paper.remove(); };
  const press = (event: MouseEvent) => {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || still()) return;
    const it = wanted(event);
    if (!it) return;
    if (door === undefined) door = Door.make();
    if (!door) return;
    close(); bring(it.house);
    open(door, it.link, it.house);
  };

  const open = (it: Door, link: HTMLAnchorElement, house: keyof typeof MINIATURE) => {
    const [wide, tall] = [window.innerWidth, window.innerHeight];
    /** It begins on the ground of its place, under what was touched. */
    const mark = link.closest('li')?.querySelector<HTMLElement>('.cy-foot, picture') ?? link.closest('.cy-walk')?.querySelector<HTMLElement>('.cy-rising') ?? link;
    const from = mark.getBoundingClientRect();
    const begins = { x: from.left + from.width / 2, y: mark.matches('.cy-foot') ? from.top + from.height / 2 : from.bottom };
    const w = Math.min(wide * 0.3, tall * 0.17);
    const h = w * 1.35;
    const rests: Shape = { x: Math.min(wide - w - 14, Math.max(w + 14, begins.x)), y: Math.min(tall - 84, Math.max(h + w + 76, begins.y + 40)), w, h };
    const building = buildings.get(house)!;
    const shape = MINIATURE[house] / MINIATURE_WIDTH;
    const inside = (door_: Shape): Box => { const width = door_.w * 1.74; return { x: door_.x - width / 2, y: door_.y - door_.h * 0.2 - width * shape, w: width, h: width * shape }; };
    const [opens, walks, goes] = times >= ENOUGH ? KNOWN : FIRST;
    times += 1;
    let [began, last, through, leaves, built, dark, shown] = [0, 0, 0, 0, 0, 0.74, false];
    it.show(null);
    document.body.append(it.paper);
    ears.hear?.('door'); feel('door', link.pathname);
    const turn = (now: number) => {
      began ||= now; last ||= now;
      const since = now - began;
      const wait = now - last; last = now;
      if (!shown && building.complete && building.naturalWidth) { shown = true; it.show(building); }
      if (shown) built = Math.min(1, built + wait / (opens * 1.25));
      // The page that they asked for is here, and its head is drawn.
      const here = houseOf(location.pathname) === house;
      if (!through && here && since > opens) through = now;
      if (!through && since > PATIENCE) { leaves ||= now; if (now - leaves > 240) { close(); return; } }
      // The page under it has changed already: it is not to be seen before they have walked in.
      dark += ((here ? 0.96 : 0.74) - dark) * Math.min(1, wait / 90);
      const go = through ? soft((now - through) / walks) : 0;
      const gone = through ? Math.min(1, Math.max(0, now - through - walks * 0.82) / goes) : 0;
      if (gone >= 1) { close(); return; }
      const grown = soft(since / (opens * 0.7));
      // To walk through it is to come so near that it is larger than the screen.
      const large = 1 + go ** 2 * (Math.hypot(wide, tall) / w) * 1.5;
      const now_: Shape = { x: mix(mix(begins.x, rests.x, grown), wide / 2, go), y: mix(mix(begins.y, rests.y, grown), tall, go) + (large - 1) * h * 0.55, w: w * mix(0.12, 1, grown) * large, h: h * mix(0.3, 1, grown) * large };
      const ends = (through && here && standsAt(house)) || { x: wide * 0.1, y: tall * 0.5 - wide * 0.4 * shape, w: wide * 0.8, h: wide * 0.8 * shape };
      const starts = inside(rests);
      const box = { x: mix(starts.x, ends.x, go), y: mix(starts.y, ends.y, go), w: mix(starts.w, ends.w, go), h: mix(starts.h, ends.h, go) };
      it.draw(now_, box, { open: soft((since - opens * 0.3) / (opens * 0.7)) * 0.97 * (leaves ? 1 - soft((now - leaves) / 240) : 1), go, gone: leaves ? Math.min(0.99, (now - leaves) / 240) : gone, built: built * 1.05, t: since / 1000, dark: dark * soft(since / 160) });
      frame = requestAnimationFrame(turn);
    };
    frame = requestAnimationFrame(turn);
  };

  document.addEventListener('pointerdown', near, { capture: true, passive: true });
  document.addEventListener('click', press, true);
  window.addEventListener('popstate', close); window.addEventListener('pageshow', close);
  return () => {
    close();
    document.removeEventListener('pointerdown', near, true); document.removeEventListener('click', press, true);
    window.removeEventListener('popstate', close); window.removeEventListener('pageshow', close);
  };
}
