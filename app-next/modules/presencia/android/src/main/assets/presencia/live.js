'use strict';
const districts=[
 ['mercado','Mercadito','#77edee',6],['salud','Salud','#83fbef',6],['yavayago','YavayaGo','#f8bc61',4],
 ['santuario','Santuario','#ffcd80',4],['movilidad','Movilidad','#ff7663',4],['servicios','Servicios','#9ce1ff',4],
 ['trabajo','Trabajo','#ffd394',6],['comunidad','Comunidad','#91efdf',4],['animales','Animales','#ffe5a2',4],
 ['violeta','Espacio Violeta','#f2a3ff',4],['hogar','Hogar','#ffcc98',6],['aprender','Aprender','#dfe4ff',4],
 ['negocios','Negocios','#99ccff',4],['campo','Campo','#c4ed84',6],['barrio','Barrio','#edb781',4],['diaspora','Diáspora','#94d2ff',6]
];
const $=id=>document.getElementById(id),body=document.body,cl=body.classList;
const send=(name,key='')=>{
 if(location.hostname==='presencia.invalid')fetch('event?name='+name+'&key='+key,{cache:'no-store'}).catch(()=>{});
 else if(window.onSceneEvent)window.onSceneEvent(name,key);
};
const bg=$('space').getContext('2d'),fg=$('light').getContext('2d');
const sample=url=>fetch(url).then(r=>r.arrayBuffer());
let ctx,voice,engine,vol,stopped=false;
function unlock(){
 if(!ctx)return;
 if(ctx.state==='suspended')ctx.resume().catch(()=>{});
}
function soundOn(enable){
 cl.toggle('muted',!enable);$('audio').setAttribute('aria-label',enable?'Silenciar':'Activar sonido');
 if(vol)vol.gain.setTargetAtTime(enable?.68:0,ctx.currentTime,.022);
}
function tone(notes,amount=1){
 if(!ctx||ctx.state!=='running'||cl.contains('muted'))return;
 for(const [hz,offset,sustain,amp,bend] of notes){
  const at=ctx.currentTime+offset;
  let src=ctx.createOscillator(),gain=ctx.createGain();
  src.frequency.setValueAtTime(hz,at);src.frequency.exponentialRampToValueAtTime(bend||hz,at+sustain);
  gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(amp*amount,at+.032);
  gain.gain.exponentialRampToValueAtTime(.0001,at+sustain);
  src.connect(gain);gain.connect(vol);src.start(at);src.stop(at+sustain+.03);
 }
}
function welcome(){
 if(!voice||!ctx||cl.contains('muted'))return;
 const a=ctx.createBufferSource();a.buffer=voice;a.connect(vol);a.start();
}
let sustained=0,raf=0;
let ready=false,active=true,animated=true,t=0,start=-1,again=-100,birdAt=-100,phase=.2;
let now=0,held=false,drag=false,pointerId=-1,touch=[.22,.405],side='R',cycleSide='R',goLive=false,hit=false,spoken=false;
let marker=[0,0],picker=null,quiet=0,surprise=-100,showUntil=0,openedAt=-100,from=0,rotation=0;
let map={},models={},user={},selected=0,mode=0,lite=false,low=0,lastFrame,lastClimate=-10;
let w,h,dpr,headHeight,dockHeight,renderFrame;
function size(){
 w=innerWidth;h=innerHeight;
 headHeight=document.querySelector('header').getBoundingClientRect().bottom;
 dockHeight=$('dock').offsetHeight;
 dpr=Math.min(devicePixelRatio||1,lite?1.16:2.35,Math.sqrt((lite?470000:1260000)/Math.max(1,w*h)));
 for(const name of ['roxi','space','light']){
  const c=$(name);c.width=Math.max(1,Math.round(w*dpr));c.height=Math.max(1,Math.round(h*dpr));
 }
 bg.setTransform(dpr,0,0,dpr,0,0);fg.setTransform(dpr,0,0,dpr,0,0);
}
function note(message,seconds=2.3){
 $('notice').textContent=message;$('notice').classList.add('show');showUntil=t+seconds;
}
function show(i,notify=true){
 if(!districts[i])return;
 quiet=t;selected=i;rotation=0;openedAt=t;
 const [id,title]=districts[i];
 const el=map[id];
 if(el)from=el.getBoundingClientRect().left+w/6;
 for(const [k,b] of Object.entries(map))b.setAttribute('aria-pressed',String(k===id));
 $('visit').textContent='Ver '+title;
 if(notify){
  send('choose',id);tone([[392,0,.7,.06],[587.3,.06,1.2,.04],[784,.13,1.2,.025]]);
 }
 if(!models[id])picture('mundos/'+id+'.webp').then(sheet=>{
  models[id]={sheet,count:districts[i][3],glyph:({salud:1,diaspora:2,trabajo:3,hogar:4,yavayago:5,campo:0})[id]??6};
 }).catch(()=>{if(selected===i)note('Abrí el distrito para verlo.')});
}
function lineUp(){
 const el=map[districts[selected][0]];
 if(!el)return;
 const box=el.getBoundingClientRect();
 if(box.left< -1||box.right>w+1)$('rail').scrollLeft=Math.max(0,el.offsetLeft-w/3);
}
function apply(input){
 const prev=active;user=input;active=!!input.active;
 soundOn(input.sound);
 if(!active){cancelAnimationFrame(raf);held=false;drag=false;pointerId=-1;if(ctx)ctx.suspend().catch(()=>{});}
 else if(!prev){now=0;unlock();if(ready&&animated){cancelAnimationFrame(raf);raf=requestAnimationFrame(loop)}}
 if(input.lite&&!lite){lite=true;size()}
 const i=districts.findIndex(d=>d[0]===input.key);
 if(i>=0&&selected!==i&&(!ready||!goLive||input.key!==apply.lastKey)){selected=i;if(ready){show(i,false);lineUp()}}
 apply.lastKey=input.key;
 if(input.skip&&!goLive&&ready)finish(true);
 if(goLive&&input.place&&input.place!==apply.place)note(input.place);
 apply.place=input.place;
}
window.receive=apply;
if(window.pending)apply(window.pending);
function finish(skip=false){
 if(goLive)return;
 if(skip){start=t-9;hit=true;spoken=true;}
 cl.remove('busy','speaking');cl.add('live');
 goLive=true;quiet=t;show(selected,false);lineUp();
 if(user.first||user.place)note([user.first?'Hola, '+user.first:'',user.place||''].filter(Boolean).join('  ·  '),3.1);
 send('live',districts[selected][0]);
}
function touchPoint(e){
 return [sat(e.clientX/w),sat(e.clientY/h)];
}
function pointer(e){
 if(!ready||!active||pointerId!==-1||!e.isPrimary)return;
 pointerId=e.pointerId;$('stage').setPointerCapture(pointerId);
 unlock();quiet=t;
 if(goLive&&lastFrame){
  const {objectX,objectY,diameter,birdXY}=lastFrame;
  if(Math.hypot(e.clientX-objectX,e.clientY-objectY)<diameter*.58){
   drag=true;picker={x:e.clientX,turn:rotation};return;
  }
  if(Math.hypot(e.clientX-birdXY[0],e.clientY-birdXY[1])<w*.12){
   birdAt=t;tone([[884,0,.75,.06,1210],[1568,.12,1.24,.034,1056]]);return;
  }
 }
 if(goLive&&t-again<1.55){pointerId=-1;return}
 touch=touchPoint(e);held=true;
 if(start<0&&!goLive){start=t;side=touch[0]<.5?'R':'L';cl.add('busy');
  tone([[170,0,1.6,.065,392],[523.25,.10,1.3,.065],[784,.27,.92,.044]]);}
 else if(goLive&&t-again>1.55){
  again=t;cycleSide=touch[0]<.5?'R':'L';
  tone([[220,0,.91,.078,392],[782,.23,1,.052]]);
 }
}
function release(e){
 if(e.pointerId!==pointerId)return;
 if(drag&&Math.abs(picker.x-e.clientX)<7&&e.type==='pointerup')send('show',districts[selected][0]);
 held=false;drag=false;pointerId=-1;quiet=t;
}
$('stage').addEventListener('pointerdown',pointer);
$('stage').addEventListener('pointermove',e=>{
 if(pointerId!==e.pointerId)return;
 quiet=t;
 if(drag)rotation=picker.turn+(e.clientX-picker.x)/Math.max(72,w*.33);
 else if(held)touch=touchPoint(e);
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])$('stage').addEventListener(name,release);
$('contact').onclick=e=>{
 if(e.detail!==0||!ready)return;
 unlock();quiet=t;
 if(start<0&&!goLive){start=t;cl.add('busy')}else if(goLive)again=t;
};
$('weather').onclick=()=>{quiet=t;mode=(mode+1)%3;lastClimate=t;note(['Luz según la hora','Lluvia','Brisa dorada'][mode]);};
$('audio').onclick=()=>{unlock();quiet=t;soundOn(cl.contains('muted'));send('audio',cl.contains('muted')?'off':'on')};
$('exit').onclick=()=>send('exit');
$('atlas').onclick=()=>send('atlas');
$('studio').onclick=()=>send('studio');
$('visit').onclick=()=>send('show',districts[selected][0]);
$('rail').addEventListener('scroll',()=>quiet=t);
function frame(t,dt){
 if(t>showUntil)$('notice').classList.remove('show');
 const age=goLive?t-start:start<0?-1:t-start,echo=t-again;
 if(!hit&&age>=1.14){
  hit=true;send('hit');
  tone([[97,0,1.47,.32,44],[220,.024,2.8,.095],[329.6,.08,2.5,.074],[440,.12,2.9,.065],[659.25,.225,3,.042],[1318.5,.30,2.2,.029]]);
 }
 if(!spoken&&age>=2.17){
  spoken=true;welcome();cl.add('speaking');$('kicker').textContent='';$('line').textContent='Bienvenido a Yavaya.';$('hint').textContent='';
 }
 if(!goLive&&age>=4.43)finish();
 if(held&&goLive&&echo>7)held=false;
 if(goLive&&age>8.0&&!frame.hinted){
  frame.hinted=true;
  if(t-quiet>3.25&&t-birdAt>6)note('Tocá al Guardián para verlo volar',3.3);
 }
 if(goLive&&t-quiet>=30&&!held&&!drag){surprise=t;quiet=t;birdAt=t;}
 const speak=age-2.17,voiceActive=age>2&&age<4.16;
 const talk=voiceActive?.37*bell(speak,.435,.089)+.41*bell(speak,.63,.06)+.33*bell(speak,.8,.085)+.49*bell(speak,.938,.075)+.54*bell(speak,1.168,.104)+.48*bell(speak,1.426,.045)+.43*bell(speak,1.56,.049)+.58*bell(speak,1.72,.06):0;
 const open=ramp(age,3.96,5.12),awake=ramp(age,1.04,2.87),step=ramp(age,.105,1.17);
 const action=goLive?echo:age;
 const fingerDown=held&&(!goLive?age<2.5:echo<7);
 sustained=mix(sustained,fingerDown?1:0,1-exp(-dt*8));
 const activation=goLive?.82:1.14;
 const point=ramp(action,0,.24)*Math.max(sustained,ramp(action,activation+1.01,activation+.40));
 const reach=ramp(action,goLive?.115:.315,activation)*Math.max(sustained,ramp(action,activation+1.44,activation+.49));
 const impact=bell(age,1.22,.25)+bell(echo,.85,.23);
 const targetSide=goLive?cycleSide:side;
 const desired=targetSide==='L'?open*(1-reach):open;
 const hold=desired*ramp(age,4.09,5.19);
 const floor=mix(h-Math.max(96,h*.178),h-dockHeight-Math.max(12,h*.025),open);
 const scale=Math.max(1,Math.min(w*.955,(floor-headHeight-h*.033)/1.62))*(.923+.077*step);
 const x=w*.5-.048*w*open;
 const example=[x-.26*scale,floor-1.105*scale];
 marker=age<0?example:[w*touch[0],h*touch[1]];
 if(age<0){$('contact').style.left=marker[0]+'px';$('contact').style.top=marker[1]+'px'}
 const target=[(marker[0]-x)/scale,0,(floor-marker[1])/scale+.055];
 const attentive=Math.max(ramp(t-openedAt,0,.39)*ramp(t-openedAt,2.31,1.4),drag?1:0,.76*bell((t-quiet)%9,6.8,.75));
 const express=ramp(age,.23,2.34)*(.90-.47*open)+.28*bell(echo,1.18,.7)+.38*bell(t-surprise,1.29,.87);
 engine.pose(t,dt,{reach,side:targetSide,target,step,hold,attention:attentive,express,talk,purse:bell(speak,.932,.067)*.48,point});
 const project=p=>[x+scale*p[0],floor-scale*(p[2]+p[1]*.0835)];
 const tip=project(engine.tip),[palmX,palmY]=project(engine.palm);
 const diameter=Math.min(w*.306,scale*.41);
 const objectX=Math.min(w-diameter*.554,palmX+.017*scale);
 const objectY=palmY-.545*diameter+sin(t*2.45)*2;
 const [id,,accent]=districts[selected],tint=accent;
 const model=models[id],development=Math.min(t-openedAt,age-4.63)-.14;
 const launch=t-birdAt,flutter=ramp(launch,0,.67)*ramp(launch,3.2,2.45);
 const crossing=ramp(age,1.65,3.44);
 const glide=ramp(age,.47,1.43)*ramp(age,4.18,3.33);
 const fly=Math.max(glide,flutter),flex=Math.max(reach*.44,fly);
 phase+=dt*(1.27+fly*10.1+reach*1.2);
 const bank=.053*sin(t*1.96)+fly*.18*sin(4*action);
 const [bx,by,bz]=lerp(engine.perch,engine.j['UpperArm.R'].h,crossing);
 // Keep the wing plane behind the eyes on every departure, including a second tap
 // while Roxi is leaning forward. Compensate the camera elevation in Z.
 const span=1-2*crossing,behind=sin(PI*crossing);
 const clearance=.48*ramp(fly,.01,.52)+.18*behind;
 const bird=[mix(bx+.047*span,(.263+.019*sin(t*2.82))*span,fly),by-.087+clearance,
  mix(bz+.109+.003*sin(t*2.9),1.479+.04*sin(t*3.68)+.133*behind,fly)-.0835*clearance,.368+fly*.052];
 const wing=[phase,.87-.83*flex+.045*sin(t*1.74),t,bank];
 const mood=[-.55*span+.32*sin(t*1.17)+point*(.6*touch[0]-.41),.079*sin(2.1*t)+point*(touch[1]-.2)*.8,.077*sin(2*t),0];
 const hour=new Date().getHours(),golden=hour>=5&&hour<9||hour>=16&&hour<19;
 const skyColor=mode===1?'#4096c7':mode===2||golden?'#f5a855':hour<5||hour>=19?'#5955ba':'#4dacc7';
 const sky=mode===1?[.35,.65,1]:golden||mode===2?[1,.61,.27]:[.47,.69,.94];
 const aura=accent.slice(1).match(/../g).map(c=>parseInt(c,16)/255);
 const light=reach>.18?engine.tip:hold>.25?engine.palm:[-.28,-.24,1.14];
 const f={x,y:floor,w,h,scale,age,open,awake,impact,tip,marker,reach,point,echo:echo<4?echo+.32:0,
  diameter,objectX,objectY,model,tint,turn:rotation,development:development-(1-hold)*.44,from,accent,lite,climate:mode,skyColor,
  bird,wing,mood,birdXY:project(bird),sky:[...sky,(.91+.15*ramp(age,0,1)+impact*.16)*(.54+.46*ramp(t,0,.7))],
  source:[...light,.115+impact*.76+.20*reach+.103*hold],emission:[...(reach>.18||hold<.25?[1,.60,.16]:aura),open]};
 if(targetSide==='L'&&reach>.29)f.development=-1;
 if(goLive&&echo<1.3&&echo>=.82&&!frame.answered){
  frame.answered=true;send('hit');
  tone([[196,0,.75,.16,74],[587,.04,1.36,.065],[880,.13,1.37,.027]]);
 }
 if(echo<.5)frame.answered=false;
 cosmos(bg,t,f);renderFrame(engine,f);foreground(fg,t,f);
 lastFrame=f;
}
function fail(e){if(stopped)return;stopped=true;console.error(String(e));send('failed')}
function loop(ms){
 if(!active||!animated||stopped)return;
 const raw=now?Math.max(.001,(ms-now)/1000):.016;
 if(raw<.014){raf=requestAnimationFrame(loop);return}
 if(raw>.05&&t>1){if(++low>24&&!lite){lite=true;size()}}else low=Math.max(0,low-1);
 now=ms;let dt=Math.min(.14,raw);t+=dt;
 try{frame(t,dt)}catch(e){fail(e);return}
 raf=requestAnimationFrame(loop);
}
async function begin(){
 let audio=Promise.resolve();
 try{
  ctx=new AudioContext();vol=ctx.createGain();vol.connect(ctx.destination);
  soundOn(user.sound!==false);
  audio=sample('bienvenido.mp3').then(b=>ctx.decodeAudioData(b)).then(b=>{voice=b}).catch(()=>{});
 }catch{}
 for(let i=0;i<districts.length;i++){
  const [id,title,,n]=districts[i],b=document.createElement('button');
  b.className='district';map[id]=b;
  let icon=document.createElement('span');icon.className='icon';icon.style.backgroundImage='url(mundos/'+id+'.webp)';
  icon.style.backgroundSize=100*n+'%';icon.style.backgroundPosition=n===6?'0% 0%':'0% 66.6667%';
  b.append(icon,document.createTextNode(title));
  b.onclick=()=>{unlock();if(i===selected)send('show',id);else show(i)};
  $('rail').append(b);
 }
 $('roxi').addEventListener('webglcontextlost',()=>fail('GL context lost'));
 const [skeleton,draw]=await Promise.all([fetch('skeleton.json').then(r=>r.json()),renderer($('roxi')),audio]);
 engine=new Rig(skeleton);renderFrame=draw;
 size();show(selected,false);lineUp();window.addEventListener('resize',size);
 frame(.01,.01);cl.add('ready');ready=true;send('ready');
 if(user.skip)finish(true);
 if(active)raf=requestAnimationFrame(loop);
}
begin().catch(fail);
