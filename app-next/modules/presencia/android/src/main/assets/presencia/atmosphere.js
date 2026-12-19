const PI=Math.PI,T=2*Math.PI,{sin,cos,exp,pow}=Math;
let seed=10179;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const dust=Array.from({length:414},()=>[rand(),rand(),rand(),rand(),rand(),rand()]);
const amber='#ffc067',ice='#77d5fc';
const glowMaps=new Map();
function glow(c,x,y,r,color,a,h=r){
 if(a<.004||r<.1||h<.1)return;
 if(!glowMaps.has(color)){
  const s=document.createElement('canvas');s.width=s.height=220;
  const g=s.getContext('2d'),l=g.createRadialGradient(110,110,0,110,110,110);
  for(const [k,m] of [[0,'ff'],[.11,'b2'],[.29,'65'],[.53,'2c'],[.78,'0a'],[1,'00']])l.addColorStop(k,color+m);
  g.fillStyle=l;g.fillRect(0,0,220,220);glowMaps.set(color,s);
 }
 c.globalAlpha=sat(a);c.drawImage(glowMaps.get(color),x-r,y-h,2*r,2*h);c.globalAlpha=1;
}
function arc(c,x,y,w,h,col,a,line=.7,rot=0,from=0,to=T){
 if(w<=.01||h<=.01||a<=0)return;
 c.beginPath();c.ellipse(x,y,w,h,rot,from,to);
 c.globalAlpha=sat(a);c.strokeStyle=col;c.lineWidth=line;c.stroke();c.globalAlpha=1;
}
function flare(c,x,y,size,col,alpha){
 glow(c,x,y,size*1.9,col,.21*alpha);
 glow(c,x,y,size*.56,col,.69*alpha);
 glow(c,x,y,size*1.53,'#ffdda7',.84*alpha,1.45);
 glow(c,x,y,1.35,'#ffdda7',alpha,size*.54);
 glow(c,x,y,size*.19,'#fff4da',alpha);
}
function cosmos(c,t,f){
 const {x,y,w,h,scale:u,age,open,awake,impact,climate,skyColor,accent,lite}=f;
 const rise=awake*.97+.03*open,travel=age<0?0:ramp(age,1.12,3);
 c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
 glow(c,x,y-1.03*u,u*1.16,skyColor,.11+rise*.075,u*1.32);
 glow(c,x+u*.275,y-1.36*u,u*.63,amber,.09+impact*.16);
 glow(c,x-u*.22,y-.79*u,u*.74,accent,(.035+.06*open)*rise,u*.97);
 glow(c,x,y+2,u*.95,skyColor,.23+impact*.23,u*.125);
 // A shallow shaft between the palm, floor and surrounding dust.
 if(open>0&&!lite){
  const power=.055+.2*f.catchLight;
  const foot=f.objectX;
  glow(c,foot,y+1,.4*u,accent,power*1.38,12);
  for(let k=0;k<5;k++){
   const bend=.037*u*sin(t*.43+k*8),wide=.025*u*(1+k*.65);
   const mist=c.createLinearGradient(0,f.objectY,0,y);
   mist.addColorStop(0,accent+'05');mist.addColorStop(.65,accent+'25');mist.addColorStop(1,accent+'02');
   c.fillStyle=mist;c.globalAlpha=power;c.beginPath();c.moveTo(foot,f.objectY);
   c.lineTo(foot+bend-wide,y);c.lineTo(foot+bend+wide,y);c.fill();
  }
  c.globalAlpha=1;
 }
 // An open horizon and two reflected pools under the boots.
 for(let d of [-1,1]){
  const a=x+d*u*.119,v=y+u*.032;
  c.globalCompositeOperation="source-over";glow(c,a,y+.014*u,u*.19,"#000000",.89,u*.041);c.globalCompositeOperation="lighter";
  glow(c,a,v,u*.074,'#aba1a1',.16,u*.21);
  glow(c,a,y+u*.018,u*.11,amber,.2+impact*.2,3);
 }
 for(let i=0;i<6;i++){
  const phase=(t*.165+i/6)%1,R=u*(.20+.60*phase);
  arc(c,x,y-u*.013,R,R*.103,skyColor,.12*(1-phase)*(rise+.14),.64);
 }
 if(impact>0)arc(c,x,y,u*(.2+.82*(1-impact)),u*(.03+.082*(1-impact)),amber,impact*.55,1.15);
 // Sheet of stardust at several depths, moving independently around the camera.
 const amount=lite?120:dust.length,polar=travel*1.25+t*.015;
 for(let i=0;i<amount;i++){
  let [a,b,k,v,p,q]=dust[i];
  let z=(k+t*.012)%1,rad=(.20+z*.89)*u;
  let ang=a*T+polar*(.44+p*.51),xx=x+cos(ang)*rad,yy=y-u*.817+sin(ang)*rad*.83+(b-.5)*u*.98;
  if(i%3===0){yy=y-u*.707+sin(ang)*rad*.29+(v-.5)*.21*u+(xx-x)*.27;xx+=u*.11*shifted(t,k)}
  if(xx<-8||xx>w+8||yy<0||yy>y+5)continue;
  let vis=(.3+rise*.64)*(.54+.42*sin(p*7+t*(.55+v)))*ramp(z,0,.15)*ramp(z,1,.9);
  const color=q<.36?amber:q<.73?skyColor:'#f9e9dc';
  const size=.34+1.73*z*p;
  c.fillStyle=color;c.globalAlpha=sat(vis);c.fillRect(xx,yy,size,size);
  if(p>.9&&!lite)glow(c,xx,yy,size*5,color,.40*vis);
 }
 c.globalAlpha=1;
 if(climate===1||climate===2){
  for(let i=0;i<(lite?36:100);i++){
   let [a,b,d,p]=dust[i],rain=climate===1;
   let Y=(b+t*(rain?.64+d:.044+p*.055))%1,X=rain?(a+1-Y*.116)%1:(a+t*.21+sin(6*Y)*.038)%1;
   if(rain){
    c.strokeStyle='#a5d9fd';c.globalAlpha=.05+.17*d;c.lineWidth=.59;
    c.beginPath();c.moveTo(X*w,Y*y);c.lineTo(X*w-1.4*d,Y*y+12*d);c.stroke();
    if(Y>.95)arc(c,X*w,y+9*p,20*(Y-.95)*10,15*(Y-.95),ice,.25);
   }else{c.save();c.translate(X*w,Y*y);c.rotate(t*2+p*6);glow(c,0,0,2+d*5,amber,.6,1.38);c.restore()}
  }
 }
 c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
function shifted(t,k){return sin(t*.18+k*6.28)}
function universe(c,x,y,age,size,color,lite){
 const a=age-1.14;
 if(a<=0||a>3.56)return;
 const power=ramp(a,3.56,1.12),r=size*(1-(1-sat(a/1.76))**3);
 for(let j=0;j<3;j++){
  let k=(a-.15*j);
  if(k>0){
   const radius=size*(1-exp(-k*1.2))*.95;
   arc(c,x,y,radius,radius*(1-.18*j),j==0?'#fff0be':color,.48*exp(-k*1.4),1-j*.18,-.33);
  }
 }
 for(let i=0;i<(lite?94:295);i++){
  const [p,b,d,q,k,h]=dust[i],angle=p*T+a*(.13+.44*b),z=r*(.13+d*.88);
  const X=x+cos(angle)*z,Y=y+sin(angle)*z*.77-(k-.4)*a*22;
  if(X<0||X>c.canvas.width||Y<0)continue;
  const len=1+16*exp(-a*3.0)*h;
  c.globalAlpha=sat(power*(.26+q*.79));
  c.strokeStyle=i%5===0?ice:i%2===0?'#fff1cc':amber;c.lineWidth=.4+q;
  c.beginPath();c.moveTo(X,Y);c.lineTo(X+len*cos(angle),Y+len*sin(angle));c.stroke();
  if(h>.77)glow(c,X,Y,4+q*6,amber,power*.66);
 }
 c.globalAlpha=1;
}
function object(c,t,f){
 const {objectX:x,objectY:y,diameter:d,model,tint,turn,development:a,lite}=f;
 if(!model||a<0)return;
 const {sheet,count,glyph}=model,m=ramp(a,.46,1.3),r=d*.5;
 const spin=turn+Math.max(0,a)*.113+.38*(1-exp(-a*2.8));
 const i=Math.floor((spin%1+1)%1*count*count),q=sheet.width/count;
 const bottom=y+.45*d;
 glow(c,x,y,d,tint,.20*m);glow(c,x,bottom,r,tint,.72*m,6.3);
 c.save();c.translate(x,bottom);c.scale(.5+.5*m,.27+.73*m);
 for(let k=0;k<4;k++)arc(c,0,-k*1.23,r*(.93-k*.10),r*(.19-k*.017),tint,(.52-.08*k)*m,.72,.02,spin*6+k,spin*6+5.12+k);
 c.globalAlpha=m;
 const growing=sat(a/.92),cut=d*(1-growing);
 if(growing>0){
  c.save();c.beginPath();c.rect(-r,-.945*d+cut,d,d);c.clip();
  c.drawImage(sheet,(i%count)*q,Math.floor(i/count)*q,q,q,-r,-.945*d,d,d);
  c.restore();
 }
 if(a<1.35)glow(c,0,-.945*d+cut,r*1.3,'#fff0ba',.95*ramp(a,1.35,.8),5);
 c.restore();c.globalCompositeOperation='lighter';
 for(let i=0;i<(lite?18:56);i++){
  const [p,b,k,l]=dust[i],h=(a*(.25+.44*b)+p)%1;
  const phi=i*2.4+a*(.87+k*.76);
  const X=x+cos(phi)*r*(1.01+.27*h),Y=bottom-h*d*.88+r*.165*sin(phi);
  c.globalAlpha=m*sin(h*PI)*(.22+.65*l);c.fillStyle=tint;c.fillRect(X,Y,k+.62,k+.68);
 }
 c.globalAlpha=1;
 if(glyph===1){ // ECG signal, timed to the heart.
  c.strokeStyle='#c2ffff';c.lineWidth=1.08;c.globalAlpha=.8*m;c.beginPath();
  for(let k=0;k<80;k++){
   const u=k/80,z=(u-t*.54+200)%1;
   c.lineTo(x+(u-.5)*d*1.23,y+d*.13+d*(.09*bell(z,.4,.042)-.26*bell(z,.46,.017)+.12*bell(z,.51,.023)));
  }c.stroke();
 }else if(glyph===2||glyph===5){
  for(let i=0;i<2;i++)arc(c,x,y,r*1.17,r*.31,tint,.52*m,.68,-.36+i*.6,spin*8+i,spin*8+2.72+i);
 }else if(glyph===3||glyph===4||glyph===0){
  for(let i=0;i<4;i++){
   let u=(t*.48+i/4)%1;
   glow(c,x+.73*r*sin(i*5.5+1),bottom-u*.95*d,1.35,tint,.5*m*sin(u*PI),.28*d);
  }
 }
 c.globalAlpha=1;c.globalCompositeOperation='source-over';
}
function foreground(c,t,f){
 const {w,h,age,open,impact,tip,marker,point,reach,diameter,accent,lite,birdXY,wing}=f;
 c.clearRect(0,0,w,h);
 c.globalCompositeOperation='lighter';
 const [X,Y]=marker,[x,y]=tip;
 const idle=(age<0?1:0),alpha=Math.max(point,idle);
 if(alpha>0){
  const r=Math.min(26,w*.063),v=1+.15*sin(t*3.9);
  glow(c,X,Y,74,amber,.19*alpha);
  for(let i=0;i<3;i++)arc(c,X,Y,r*(.65+.37*i)*v,r*(.65+.37*i)*v,amber,alpha*(.75-.25*i),.72,t*.7+i,0,i===0?T:4.82);
  for(let j=0;j<18;j++){
   let ang=j*2.4+t*(.48+(j%5)*.13);
   glow(c,X+r*v*cos(ang)*(1+j%4*.082),Y+r*v*sin(ang),1.92,amber,.83*alpha);
  }
  flare(c,X,Y,r*1.27,amber,alpha);
 }
 if(reach>.035){
  glow(c,x,y,45,amber,.26*reach);
  flare(c,x,y,23+impact*53,amber,reach);
  if(Math.hypot(X-x,Y-y)>5){
   for(let j=0;j<47;j++){
    let p=(j/47+t*1.7)%1;
    let th=sin(p*PI)*sin(p*11+t*3.5);
    glow(c,mix(x,X,p)+th*7,mix(y,Y,p)+th*7,2+3*sin(PI*p),amber,.67*reach*point);
   }
  }
 }
 if(impact>.01)flare(c,X,Y,99,amber,impact*.91);
 universe(c,X,Y,age,Math.max(w,h)*.89,amber,lite);
 if(f.echo>0)universe(c,X,Y,f.echo,Math.min(w,h)*.9,accent,lite);
 if(wing[1]<.89)for(let i=0;i<20;i++){
  let v=(t*1.24+dust[i][0])%1;
  glow(c,birdXY[0]+(dust[i][1]-.5)*.34*w,birdXY[1]+v*w*.25,2+dust[i][2]*4,amber,sin(v*PI)*.48*(1-wing[1]));
 }
 c.globalCompositeOperation='source-over';
 if(open>0&&f.development>0){
  const rise=ramp(f.development,0,.72);
  if(rise<1){
   c.globalCompositeOperation='lighter';
   for(let i=0;i<68;i++){
    const u=sat(rise-i*.006);
    let x=mix(f.from,w*.87,u)-sin(PI*u)*w*.125,y=mix(h*.89,f.objectY+.35*diameter,u);
    glow(c,mix(x,f.objectX,u*u)+sin(15*u+i)*i*.12,y,16-i*.20,accent,(1-i/68)*sin(PI*u));
   }
   c.globalCompositeOperation='source-over';
  }
  object(c,t,f);
 }
}
