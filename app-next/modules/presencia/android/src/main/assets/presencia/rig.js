// Model space is in metres, Z up. Quaternions are [w,x,y,z] from the bind pose.
const V=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],D=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],K=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.sqrt(dot(a,a)),unit=a=>K(a,1/Math.max(len(a),1e-7));
const mix=(a,b,p)=>a+(b-a)*p,lerp=(a,b,p)=>V(a,K(D(b,a),p)),sat=x=>Math.max(0,Math.min(1,x));
const ramp=(x,a,b)=>{let u=sat((x-a)/(b-a));return u*u*(3-2*u)};
const bell=(x,a,b)=>Math.exp(-(((x-a)/b)**2));
const qnorm=a=>{let k=1/Math.max(1e-8,Math.hypot(...a));return a.map(x=>x*k)};
const qmul=([w,x,y,z],[a,b,c,d])=>[w*a-x*b-y*c-z*d,w*b+x*a+y*d-z*c,w*c-x*d+y*a+z*b,w*d+x*c-y*b+z*a];
const inv=([w,x,y,z])=>[w,-x,-y,-z];
function rot(q,p){let v=q.slice(1),s=K(cross(v,p),2);return V(p,V(K(s,q[0]),cross(v,s)))}
function axis(i,a){const q=[Math.cos(a*.5),0,0,0];q[i+1]=Math.sin(a*.5);return q}
function swing(a,b){a=unit(a);b=unit(b);return qnorm([1+dot(a,b),...cross(a,b)])}
function blend(a,b,t){const s=a.reduce((v,x,i)=>v+x*b[i],0)<0?-1:1;return qnorm(a.map((x,i)=>mix(x,b[i]*s,t)))}
const look=(yaw,pitch,tilt)=>qmul(axis(2,yaw),qmul(axis(0,pitch),axis(1,tilt)));
const DELTA=[1,0,0,0];
class Rig {
 constructor({joints,poses}){
  this.list=joints;this.poses=poses;this.j={};this.skin=new Float32Array(60*8);
  joints.forEach((b,i)=>{
   let parent=b.p=joints[b.parent];b.local=parent?qmul(inv(parent.q),b.q):b.q;
   b.len=len(b.dir);this.j[b.name]=b;b.k=i;
  });
  this.finger={};
  for(const s of ['L','R']){
   let offset=[0,0,0],q=poses[s];
   for(let k=1;k<=3;k++){
    let b=this.j['Index'+k+'.'+s];
    if(k===1)offset=rot(q[b.p.name],b.offset);
    offset=V(offset,rot(q[b.name],b.dir));
   }
   this.finger[s]=offset;
  }
  this.gaze=[0,0,0];this.head=[0,0,0];this.target=[-.25,0,1.16];this.nextBlink=1.74;this.blinkAt=-2;this.serial=0;
 }
 // Two-bone analytic reach with a moving pole, no changes in upper/lower limb lengths.
 solve(up,low,end,goal,pole,w){
  let A=this.j[up],B=this.j[low],C=this.j[end],v=D(goal,A.h);
  const a=A.len,b=B.len,d=Math.min(a+b-.0004,Math.max(Math.abs(a-b)+.001,len(v)));
  const n=unit(v),f=unit(D(pole,K(n,dot(n,pole)))),l=(d*d+a*a-b*b)/(2*d);
  const mid=V(K(n,l),K(f,Math.sqrt(Math.max(0,a*a-l*l))));
  let turn=(joint,dir)=>qmul(swing(rot(joint.q,joint.dir),dir),joint.q);
  A.r=blend(A.r,turn(A,mid),w);
  B.h=V(A.h,rot(A.r,B.offset));
  B.r=blend(qmul(A.r,B.local),turn(B,D(K(n,d),mid)),w);
  C.h=V(B.h,rot(B.r,C.offset));
 }
 pose(t,dt,s){
  const {reach,side,target,step,hold,attention,express,talk,purse,point}=s;
  const j=this.j,sin=Math.sin,breathe=sin(t*1.66+.28*sin(t*.67));
  const weight=sin(t*.71+.38*sin(t*.53)),shift=sin(t*.94+.6);
  const aim=target[0],h=target[2];
  const seek=[mix(.39*hold*attention,Math.max(-.59,Math.min(.59,aim*1.48)),point),
   mix(-.155*hold*attention,Math.max(-.48,Math.min(.23,(h-1.436)*.88)),point),0];
  if(!point&&!hold){seek[0]=-.21*bell(t%13,6.4,.84)+.19*bell(t%13,10.2,.78);seek[1]=.09*bell(t%13,10.3,.78)}
  this.gaze=lerp(this.gaze,seek,1-Math.exp(-dt*19));
  this.head=lerp(this.head,this.gaze,1-Math.exp(-dt*6.9));
  this.target=lerp(this.target,target,1-Math.exp(-dt*24));
  if(t>this.nextBlink){this.blinkAt=t;this.serial++;this.nextBlink=t+2.6+1.52*(1+sin(5.17*this.serial))}
  let blink=ramp(t-this.blinkAt,0,.057)*ramp(t-this.blinkAt,.205,.092);
  const [yaw,pitch]=this.head;
  const mods={Chest:look(yaw*.125,.012*breathe-.074*reach-.014*express,.015*weight),
    Spine:look(.009*weight,-.017*step+.004*breathe,.009*shift),
    Neck:look(yaw*.23,-pitch*.265,.009*weight),
    Head:look(yaw*.48,-pitch*.52+.011*shift+.034*talk,.031*shift+.043*express+.035*yaw),
    'Clavicle.R':look(.08*(side==='R'?reach:0),0,.012*breathe),
    'Clavicle.L':look(-.065*Math.max(hold,side==='L'?reach:0),0,-.01*breathe)};
  for(const [k,ss] of ['R','L'].entries()){
   mods['Hair.'+ss]=axis(1,.018*sin(t*2.83+k)+.014*shift-yaw*.12);
   mods['HairTip.'+ss]=axis(1,.029*sin(t*2.83+k-.84)+.023*weight-yaw*.09);
  }
  const rise=ramp(step,0,1),trailing=ramp(step,.48,1),lead=ramp(step,0,.55);
  for(const b of this.list){
   const p=b.p;
   b.h=p?V(p.h,rot(p.r,b.offset)):b.offset;
   b.r=p?qmul(p.r,b.local):b.local;
   if(b.name==='Pelvis'){
    b.h=V(b.h,[.010*weight+.013*sin(step*6.28)-.018*hold+.02*aim*reach,-.207*rise,-.011*rise-.007*sin(Math.PI*lead)+.0014*breathe]);
    b.r=qmul(look(-.037*weight-.066*sin(step*6.28),0,-.014*weight),b.r);
   }
   if(mods[b.name])b.r=qmul(mods[b.name],b.r);
  }
  for(const ss of ['R','L']){
   const d=ss==='R'?-1:1,append='.'+ss;
   const stride=ss==='R'?lead:trailing;
   let f=j['Foot'+append],lift=Math.sin(stride*Math.PI);
   this.solve('Thigh'+append,'Shin'+append,'Foot'+append,
    [d*.118,.014-(ss==='R'?.26:.175)*stride,.133+.042*lift], [d*.12,-1,0],1);
   f.r=qmul(axis(0,-.105*lift),f.q);
   let toe=j['Toe'+append];toe.h=V(f.h,rot(f.r,toe.offset));toe.r=qmul(f.r,toe.local);
   let wrist=j['Hand'+append],shoulder=j['UpperArm'+append];
   const up=ss===side?reach:0,give=ss==='L'?hold*(1-up):0;
   const idle=V(wrist.h,[d*.004*shift,.012*sin(t*1.7+d)-.035*lift,.003*breathe]);
   let goal=lerp(idle,[.217+.006*weight,-.38-.18*rise,1.072+.004*breathe],give);
   const tip=this.finger[ss],dis=D(this.target,V(shoulder.h,tip));
   const rad=Math.min(.388,Math.hypot(dis[0],dis[2])),factor=rad/Math.max(.0001,Math.hypot(dis[0],dis[2]));
   const depth=Math.sqrt(Math.max(.012,.443**2-rad*rad));
   const dest=V(shoulder.h,[dis[0]*factor,-depth,dis[2]*factor]);
   goal=lerp(goal,dest,up);
   const action=Math.max(up,give);
   this.solve('UpperArm'+append,'Forearm'+append,'Hand'+append,goal,
     [d*mix(.53,.38,give),.045,-1],.14+.86*action);
   for(const bone of this.list){
    if(!this.poses[ss][bone.name])continue;
    if(bone!==wrist)bone.h=V(bone.p.h,rot(bone.p.r,bone.offset));
    let q=qmul(bone.p.r,bone.local);
    if(give>0)q=blend(q,this.poses.palm[bone.name],give);
    bone.r=blend(q,this.poses[ss][bone.name],up);
   }
  }
  for(const b of this.list){
   const off=D(b.h,rot(b.r,b.base)),i=b.k*8;
   this.skin.set(b.r,i);this.skin.set(off,i+4);
  }
  let idx=j['Index3.'+side];
  this.tip=V(idx.h,rot(idx.r,idx.dir));
  this.palm=j['Middle1.L'].h;this.perch=j['UpperArm.L'].h;
  this.face=[.135+.84*express+.082*weight,.09+.42*point+.064*shift,
    this.gaze[0]*1.19+.033*sin(t*2.72),this.gaze[1]*1.56,
    talk,purse,blink,.13*express+.055*(1+breathe)];
 }
}
