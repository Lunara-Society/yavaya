// GPU skinning in a single draw, plus the Guardian's wing mesh and sculpted head.
async function binary(url){
 const response=await fetch(url);
 if(!response.ok)throw Error(url);
 return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function picture(src){return new Promise((ok,bad)=>{let i=new Image();i.onload=()=>ok(i);i.onerror=bad;i.src=src})}
const common=`
uniform vec4 camera;
uniform vec4 view;
vec4 project(vec3 p){
  return vec4(camera.x+p.x*camera.z,camera.y+(p.z+.0835*p.y)*camera.w,p.y*.44,1.);
}
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.yzw,cross(q.yzw,v)+q.x*v);}
mat2 spin(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
`;
const vertexActor=common+`
layout(location=0) in vec3 pos;
layout(location=1) in vec3 norm;
layout(location=2) in float material;
layout(location=3) in vec2 uv;
layout(location=4) in vec3 indices;
layout(location=5) in vec2 weights;
layout(location=6) in vec3 smile;
layout(location=7) in vec3 brow;
layout(location=8) in vec3 glance;
layout(location=9) in vec3 lookUp;
layout(location=10) in vec3 jaw;
layout(location=11) in vec3 purse;
layout(location=12) in vec3 blink;
layout(location=13) in vec3 narrow;
uniform vec4 bone[120];
uniform vec4 face[2];uniform vec4 motion;
out vec3 normal;
out vec3 point;
out vec2 tex;
flat out int kind;
void main(){
 vec4 f=face[0],k=face[1];
 vec3 v=pos/19000.+(smile*f.x*(1.+.125*sin(1.4*motion.x)*sign(pos.x))+brow*f.y+glance*f.z+lookUp*f.w+jaw*k.x+purse*k.y+blink*k.z+narrow*k.w)/6200.;
 // Subtle tension at the leather waist and shoulder seams follows the breath and reach.
 if(material==0.&&v.z>.86&&v.z<1.29){
  float seam=smoothstep(.86,.98,v.z)*(1.-smoothstep(1.21,1.29,v.z));
  v+=norm*seam*(.0018*motion.y+.0012*motion.z*sin(v.z*119.+v.x*37.));
 }
 ivec3 id=ivec3(indices)*2;
 vec3 w=vec3(weights,1.-weights.x-weights.y);
 point=(turn(bone[id.x],v)+bone[id.x+1].xyz)*w.x;
 normal=turn(bone[id.x],norm)*w.x;
 if(w.y>0.){point+=(turn(bone[id.y],v)+bone[id.y+1].xyz)*w.y;normal+=turn(bone[id.y],norm)*w.y;}
 if(w.z>0.){point+=(turn(bone[id.z],v)+bone[id.z+1].xyz)*w.z;normal+=turn(bone[id.z],norm)*w.z;}
 tex=uv;kind=int(material);
 if(kind==0&&indices.x<4.&&v.x<-.041&&v.z>.913&&v.z<1.33){
  float revert=smoothstep(.913,.964,v.z)*smoothstep(.042,.062,-v.x);
  vec2 mapped=vec2(.456-.95*v.x,uv.y+.065*smoothstep(1.10,1.19,v.z));
  tex=mix(uv,mapped,revert);
 }
 gl_Position=project(point);
 if(motion.w>0.){
   gl_Position.y=2.*camera.y-gl_Position.y-.006;
   gl_Position.x+=.0026*sin(point.z*144.+motion.x*1.6);
 }
}`;
const fragmentActor=`
in vec2 tex;in vec3 normal;in vec3 point;flat in int kind;
uniform vec4 motion;uniform sampler2D atlas;uniform vec4 source;uniform vec4 sky;uniform vec4 emission;
out vec4 frag;
void main(){
 vec3 n=normalize(normal);
 vec3 c=texture(atlas,tex).rgb;
 float key=dot(n,vec3(-.33,-.76,.559));
 float rim=pow(1.-clamp(abs(n.y),0.,1.),3.);
 float glow=clamp(.87+.135*key,.52,1.02);
 if(kind==6){
  float wave=sin(650.*point.x+8.*sin(12.*point.z)+15.*point.z);
  c=vec3(.148,.091,.07)*(.82+.15*wave);glow=.78+.16*key;
 }
 if(kind==5){glow*=mix(.38,1.,smoothstep(.02,.73,abs(n.y)));}
 if(kind==7||kind==8){
  c=kind==7?vec3(.836,.567,.433):vec3(.84,.592,.506);
  glow=.605+.32*key;
 }
 if(kind==9)c=vec3(.998,.732,.32);
 if(kind==10)c=vec3(.071,.068,.075);
 if(kind==11)c=vec3(.053,.046,.04);
 float edge=kind==0?.16:kind==5?.12:.055;
 vec3 tint=mix(vec3(.60,.84,1.),vec3(1.,.64,.29),smoothstep(-.14,.18,point.x));
 float falloff=exp(-length((point-source.xyz)*vec3(4.8,1.5,4.8)));
 float impact=source.w*falloff;
 float leather=kind==0?1.:.23;
 float spec=pow(abs(dot(n,normalize(vec3(-.47,-.64,.56)))),19.);
 float back=pow(max(0.,dot(n,vec3(.90,.15,.36))),6.);
 c=c*glow*sky.w+rim*edge*tint*sky.w+sky.rgb*leather*(back*.20+spec*.049)*sky.w;
 c+=emission.rgb*(kind==7?.47:1.)*impact*(.69+.26*key)+sky.rgb*rim*.055*emission.w;
 vec3 L=normalize(source.xyz-point+vec3(.0001));
 float warm=pow(max(0.,dot(n,normalize(L+vec3(0.,-1.,0.)))),14.);
 c+=vec3(1.,.63,.23)*motion.z*falloff*(.26+.8*warm);
 c+=emission.rgb*(.15*rim+.063*max(dot(n,L),0.))*emission.w;
 if(motion.w>0.){
  float k=1.-smoothstep(.015,.235,point.z);
  if(k<.005)discard;
  frag=vec4(c*vec3(.67,.8,.91),k*.42);
 }else frag=vec4(c,1.);
}`;
const guardBase=common+`
uniform vec4 bird;uniform vec4 wing;uniform vec4 mood;
vec3 bank(vec3 p){p.xz=spin(wing.w)*p.xz;return bird.xyz+bird.w*p;}
`;
const vertexWing=guardBase+`
layout(location=0) in vec2 uv;
out vec2 tc;out float shine;
void main(){
 float d=abs(uv.x-.5)*1536.,y=uv.y*1024.-424.,s=sign(uv.x-.5),fold=wing.y;
 float k=smoothstep(120.,235.,d)*(1.-smoothstep(545.,752.,y+424.-d*.12));
 float a=clamp((d-140.)/621.,0.,1.),b=clamp((y+142.+147.*a)/523.,0.,1.);
 // Fan outer primaries at the tip. Offset each shaft around its own root.
 float vane=atan(y+108.,max(1.,d-212.))*10.;
 float shaft=floor(vane+.5);
 float outer=smoothstep(.48,.94,a)*k;
 float phase=wing.x-.89*a-.49*b+outer*.16*sin(shaft*1.73+s);
 float flick=outer*(1.-.82*fold)*sin(phase*1.3+shaft*.59);
 y+=13.*flick;d+=8.*outer*cos(phase+.31*shaft);
 vec3 p=vec3(d,0.,-y);
 vec3 v=vec3(d,63.-104.*cos(phase),-y);
 v.xz=spin((-.31*sin(phase)-.19*fold)*smoothstep(315.,690.,d))*(v.xz-vec2(418,112))+vec2(418,112);
 v.xy=spin(.55*cos(phase)+.63*fold)*(v.xy-vec2(124,0))+vec2(124,0);
 v.xz=spin(-.36*sin(wing.x)-.29*fold)*(v.xz-vec2(136,0))+vec2(136,0);
 v=mix(v,vec3(148.+.29*(d-142.)+.15*y,68.+.64*d,-.77*y-.84*(d-135.)),fold*fold);
 p=mix(p,v,k);
 p.x*=s;
 float tail=smoothstep(54.,490.,y);
 p.x+=tail*112.*sin(wing.z*2.3-y*.004);
 p.y+=flick*23.+tail*80.+28.*cos(phase)*k;
 p.z+=7.*sin(wing.z*3.)+tail*75.*fold;
 p.y-=68.*(1.-smoothstep(40.,273.,d));
 gl_Position=project(bank(p/1536.));
 float glint=exp(-abs(a-fract(wing.z*.61+.13*s)*1.68+.27)*18.);
 tc=uv;shine=k*glint*(.6+1.3*mood.w)*(.83+.17*cos(shaft*2.1))+1.+.08*sin(phase)+.30*k*exp(-abs(fract(wing.z*.43)*1.6-a)*11.)+.12*wing.y;
}`;
const fragmentWing=`
in vec2 tc;in float shine;out vec4 frag;uniform sampler2D plumage;
void main(){
 if(tc.y<.302&&abs(tc.x-.5)<.167-.131*tc.y)discard;
 vec4 c=texture(plumage,tc);if(c.a<.32)discard;
 frag=vec4(c.rgb*shine+vec3(1.,.56,.12)*max(0.,shine-1.35)*.31,1.);
}`;
const vertexHead=guardBase+`
layout(location=0) in vec3 pos;layout(location=1) in vec3 norm;layout(location=2) in vec3 tint;
out vec3 col;
void main(){
 vec3 p=pos/31000.,n=norm;
 p.yz=spin(mood.y)*p.yz;n.yz=spin(mood.y)*n.yz;
 p.xy=spin(mood.x)*p.xy;n.xy=spin(mood.x)*n.xy;
 p.xz=spin(mood.z)*p.xz;
 col=tint*(.62+.43*abs(dot(n,vec3(-.38,-.72,.59))))+pow(abs(dot(n,vec3(.32,-.66,.68))),15.)*.28;
 gl_Position=project(bank(vec3(0.,-.074,.155)+p*.122));
}`;
const fragmentHead=`in vec3 col;out vec4 frag;void main(){frag=vec4(col,1.);}`;
async function renderer(canvas){
 const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,depth:true,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 unavailable');
 const [mesh,crest,actorImage,eagle]=await Promise.all([binary('actor.bin'),binary('crest.bin'),picture('portrait.webp'),picture('guardian.webp')]);
 function program(vs,fs){
  const p=gl.createProgram();
  for(const [source,kind] of [[vs,gl.VERTEX_SHADER],[fs,gl.FRAGMENT_SHADER]]){
   const shader=gl.createShader(kind);
   gl.shaderSource(shader,'#version 300 es\nprecision highp float;\nprecision highp int;\n'+source);
   gl.compileShader(shader);
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
   gl.attachShader(p,shader);
  }
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(p);
  const at={};
  return {use(){gl.useProgram(p);gl.bindVertexArray(vao)},u(name,value){
   gl.uniform4fv(at[name]??(at[name]=gl.getUniformLocation(p,name)),value);
  }};
 }
 function texture(image){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.generateMipmap(gl.TEXTURE_2D);return t;
 }
 function buffer(a,index=false){
  const target=index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
  gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,a,gl.STATIC_DRAW);
 }
 function attr(i,n,k,stride,offset,unit=false){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,k,unit,stride,offset)}
 const a=program(vertexActor,fragmentActor),tex=texture(actorImage),[verts,indices]=new Uint32Array(mesh,0,2);
 buffer(new Uint8Array(mesh,8,verts*48));buffer(new Uint32Array(mesh,8+48*verts),true);
 const U=gl.UNSIGNED_BYTE;
 attr(0,3,gl.SHORT,48,0);attr(1,3,gl.BYTE,48,6,true);attr(2,1,U,48,9);
 attr(3,2,gl.UNSIGNED_SHORT,48,10,true);attr(4,3,U,48,14);attr(5,2,U,48,17,true);
 for(let i=0;i<8;i++)attr(6+i,3,gl.BYTE,48,24+i*3);
 const b=program(vertexWing,fragmentWing),gold=texture(eagle),grid=[],tri=[];
 for(let y=0;y<=56;y++)for(let x=0;x<=84;x++){
  grid.push(x/84,y/56);const i=y*85+x;
  if(x*y)tri.push(i-86,i-85,i-1,i-1,i-85,i);
 }
 buffer(new Float32Array(grid));buffer(new Uint16Array(tri),true);attr(0,2,gl.FLOAT,8,0);
 const c=program(vertexHead,fragmentHead);
 buffer(new Uint8Array(crest));attr(0,3,gl.SHORT,12,0);attr(1,3,gl.BYTE,12,6,true);attr(2,3,U,12,9,true);
 gl.enable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
 return function draw(rig,f){
  gl.viewport(0,0,canvas.width,canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const {x,y,w,h,scale}=f,cam=[x*2/w-1,1-y*2/h,2*scale/w,2*scale/h];
  a.use();gl.bindTexture(gl.TEXTURE_2D,tex);a.u('camera',cam);a.u('face[0]',rig.face);a.u('bone[0]',rig.skin);
  for(const key of ['source','sky','emission'])a.u(key,f[key]);
  const motion=[f.wing[2],Math.sin(f.wing[2]*1.53),f.catchLight||0,0];
  a.u('motion',motion);
  gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_INT,0);
  if(!f.lite){
   motion[3]=1;a.u('motion',motion);
   gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,canvas.width,Math.max(0,Math.floor(canvas.height*(h-y)/h)));
   gl.drawElements(gl.TRIANGLES,indices,gl.UNSIGNED_INT,0);
   gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
  }
  for(const p of [b,c]){
   p.use();p.u('camera',cam);p.u('bird',f.bird);p.u('wing',f.wing);p.u('mood',f.mood);
   if(p===b){gl.bindTexture(gl.TEXTURE_2D,gold);gl.drawElements(gl.TRIANGLES,tri.length,gl.UNSIGNED_SHORT,0)}
   else gl.drawArrays(gl.TRIANGLES,0,crest.byteLength/12);
  }
 };
}
