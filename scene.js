(()=>{
'use strict';
const $=id=>document.getElementById(id),intro=$('intro'),stage=$('stage'),sky=$('dust'),face=$('orbit'),ctx=face.getContext('2d');
const TAU=Math.PI*2,{sin,cos,min,max,pow,abs,sqrt}=Math;
const clamp=x=>min(1,max(0,x)),ease=x=>clamp(x)**2*(3-2*clamp(x)),mix=(a,b,t)=>a+(b-a)*t;
let w=0,h=0,ratio,clock=0,dx=0,dy=0,tx=0,ty=0,last=0,scrollPos=0,live=0,req;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const journey=window.ENFJourney(wake);
let locationInStory=0,previousY=0,storyHeight=0,headerHeight=0;
let paused=reduced.matches,gl,program,buffer,uniforms,small=false;
let seed=721;
function random(){seed=seed*16807%2147483647;return seed/2147483647}
const quality=window.ENFQuality;
const pointCount=quality.compact()?(quality.limited?16000:20480):118000;
const points=new Float32Array(pointCount*4);
for(let i=0;i<points.length;i+=4){points[i]=random()*2-1;points[i+1]=random();points[i+2]=random();points[i+3]=random()}
function initGL(){
 try{
  gl=sky.getContext('webgl',{alpha:true,antialias:false,premultipliedAlpha:true,depth:false,preserveDrawingBuffer:false,powerPreference:'low-power'});
  if(!gl)return;
  function shader(type,src){
   const s=gl.createShader(type); gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s
  }
  program=gl.createProgram();
  const vert=`
  precision highp float;
  attribute vec4 a;
  uniform vec4 u;
  uniform vec4 v;
  varying vec4 tint;
  void main(){
   float X=a.x*1.28,z=a.y,clock=u.x,s=u.y;
   float t=clock*.32;
   float field=sin(X*4.4+z*3.8+t)*.091+sin(X*8.1-z*2.7+1.1+t*.65)*.055+cos(X*2.6-z*6.4-t*.72)*.067;
   float blur=(a.z-.5)*(.010+pow(a.w,8.)*.26);
   float slope=smoothstep(.06,.89,abs(X));
   float Y=.699+field*(.29+.88*slope)+(.5-z)*.164-.103*slope+blur;
   float Z=(z-.5)*.46+cos(X*2.5+z*2.5+t)*.06;
   float amp=a.w*.6+.4;
   vec3 p=vec3(X*u.z*.5,Y-.5,Z);
   float az=X*2.58+3.14159;
   float rad=u.w+field*.15+(z-.5)*.045+blur*.6;
   vec3 loop=vec3(rad*sin(az),rad*cos(az)-.01,(z-.5)*.24+field*.9);
   p=mix(p,loop,s);
   float ry=v.x*.068+sin(t)*.027;
   float rx=v.y*.042+s*.24;
   p.xz=mat2(cos(ry),sin(ry),-sin(ry),cos(ry))*p.xz;
   p.yz=mat2(cos(rx),sin(rx),-sin(rx),cos(rx))*p.yz;
   float inv=1.78/(1.78-p.z);
   vec2 uv=vec2(p.x/u.z,-p.y)*2.*inv;
   gl_Position=vec4(uv,0.,1.);
   gl_PointSize=max(1.0,(.85+a.w*a.w*1.7)*inv*v.z);
   float bright=(.38+.62*pow(.5+.5*cos(z*15.+sin(4.*X+t)*2.1),3.))*(.42+.58*slope);
   float glow=bright*amp*(.72+.28*sin(a.z*81.+clock*.8))*v.w;
   tint=vec4(mix(vec3(.16,.49,1.),vec3(.68,.91,1.),pow(a.w,12.)),glow*.86);
  }`;
  const frag=`precision mediump float; varying vec4 tint;
  void main(){float dist=length(gl_PointCoord-.5)*2.;float a=tint.a*(1.-smoothstep(.05,1.,dist));gl_FragColor=vec4(tint.rgb*a,a);}`;
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('WebGL unavailable');
  gl.useProgram(program);buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  const p=gl.getAttribLocation(program,'a');gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,4,gl.FLOAT,false,0,0);
  uniforms=['u','v'].map(key=>gl.getUniformLocation(program,key));gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 }catch(e){gl=null}
}
initGL();
sky.addEventListener('webglcontextlost',event=>{event.preventDefault();gl=null;wake()});
sky.addEventListener('webglcontextrestored',()=>{initGL();resize()});
function resize(){
 const before=h;
 w=stage.clientWidth;h=stage.clientHeight;small=quality.compact();
 const nextHeight=intro.offsetHeight,nextHeader=document.querySelector('header').offsetHeight;
 if(before&&nextHeight!==storyHeight&&previousY>=intro.offsetTop&&previousY<intro.offsetTop+storyHeight-before){
  window.scrollTo({top:intro.offsetTop+scrollPos*(nextHeight-h),behavior:'instant'});
 }
 storyHeight=nextHeight;headerHeight=nextHeader;
 ratio=quality.pixels(w,h);
 for(const el of [sky,face]){
  const W=Math.round(w*ratio),H=Math.round(h*ratio);
  if(el.width!==W||el.height!==H){el.width=W;el.height=H}
 }
 if(gl)gl.viewport(0,0,sky.width,sky.height);
 ctx.setTransform(ratio,0,0,ratio,0,0);onScroll();
}
function stroke(p,col,width=1,alpha=1){
 ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
 ctx.strokeStyle=col;ctx.globalAlpha=alpha;ctx.lineWidth=width;ctx.stroke();ctx.globalAlpha=1
}
function halo(x,y,r,c,a){
 let g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,'rgba('+c+','+a+')');g.addColorStop(.23,'rgba('+c+','+a*.42+')');g.addColorStop(1,'rgba('+c+',0)');
 ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function fleck(x,y,r,col,a){ctx.fillStyle=col;ctx.globalAlpha=a;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill();ctx.globalAlpha=1}
function stars(t,zoom){
 let n=small?380:1250;
 ctx.fillStyle='#97c6ff';
 for(let i=0;i<n;i++){
  const a=points[i*4],b=points[i*4+1],c=points[i*4+2],f=points[i*4+3],near=.5/(1.14-c*.53);
  const k=(1+zoom*.31)*near;
  const x=(.5+a*k)*w+dx*28*(c-.4)+sin(t*.125+16*b)*9;
  const y=(.5+(b-.5)*k*2)*h+dy*24*(c-.4)+cos(t*.1+13*a)*10;
  const r=.4+1.9*pow(f,14);
  ctx.globalAlpha=(.21+.11*sin(a*15+t*.58)+.49*pow(f,12));
  ctx.fillRect(x,y,r,r);
  if(f>.991)halo(x,y,8,'82,168,255',.26)
 }ctx.globalAlpha=1;
}
function dial(t,s,R,cy){
 ctx.save();ctx.translate(w/2+dx*R*.032,cy+dy*R*.02);
 const initial=.35+.65*s,tilt=(1-s)*.04+dy*.064*(1-s);
 ctx.scale(1,cos(tilt));ctx.rotate(dx*.023);
 const steel='#8cbfe9',gold='#f1c277';
 function arc(r,a,b,width,color,alpha){
  ctx.beginPath();ctx.arc(0,0,r,a,b);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();ctx.globalAlpha=1;
 }
 arc(R,0,TAU,1,steel,.18+initial*.16);
 arc(R*.94,0,TAU,.75,steel,.11+initial*.12);
 arc(R*1.052,0,TAU,.7,steel,.10+.15*s);
 arc(R*1.21,0,TAU,.72,steel,.11);
 ctx.setLineDash([1.5,5]);arc(R*1.125,0,TAU,1,steel,.23);ctx.setLineDash([]);
 const cnt=small?120:240;
 for(let i=0;i<cnt;i++){
  const a=TAU*i/cnt,hr=i%(cnt/12)===0,minute=i%(cnt/60)===0;
  const d=hr?.043:minute?.022:.010;
  const col=hr?gold:steel;
  stroke([cos(a)*R*.989,sin(a)*R*.989,cos(a)*R*(.989-d),sin(a)*R*(.989-d)],col,hr?1.5:.9,(hr?.62:minute?.48:.32)*(.68+.32*s));
  if(hr)fleck(cos(a)*R*1.052,sin(a)*R*1.052,i%(cnt/4)===0?2.1:1.1,gold,.88);
 }
 for(let i=0;i<4;i++){
  let a=i*TAU/4+t*.042+.3;
  arc(R*1.052,a,a+.22,.8,steel,.58);
  arc(R*1.21,a+.04,a+.2,1,steel,.18);
 }
 const A=t*.112-.98+TAU*s*.45;
 for(let k=0;k<38;k++)arc(R,A-k*.028-.028,A-k*.028,1.45,gold,(1-k/38)*.93);
 let X=cos(A)*R,Y=sin(A)*R;
 halo(X,Y,27,'255,170,59',.64);fleck(X,Y,2.8,'#ffe5a1',1);
 // The hand is only visible once the introductory type has receded.
 if(s>.15){
  arc(R*.89,0,TAU,1,steel,s*.32);
  stroke([cos(A)*R*.68,sin(A)*R*.68,cos(A)*R*.964,sin(A)*R*.964],gold,1.4,s*.87);
 }
 ctx.restore();
}
function ribbons(t,s,R,cy){
 const mobile=w<560,spread=mobile?.66:1;
 const N=small?146:256;
 const zBase=mobile?.702:.673;
 const center=w/2;
 let T=t*.205;
 const gamma=ctx.createLinearGradient(0,0,w,0);
 gamma.addColorStop(0,'#ffb94b');gamma.addColorStop(.26,'#ffe5a0');gamma.addColorStop(.48,'#ffba49');gamma.addColorStop(.73,'#ffedc2');gamma.addColorStop(1,'#f4ab36');
 // Ribbons are sampled as continuous spatial curves, then bent into an orbit by scrolling.
 function point(u,z,amber){
  let x=u*2-1,wing=ease((abs(x)-(mobile?.29:.15))/.68),offset=z-.5;
  let dep=.15*sin(4.3*x+2*z+T)+offset*.19;
  let Z=1/(1-dep*.32);
  let X=(x*1.2*w*.5+dx*dep*95)*Z+center;
  const band=(.25+wing*.90)*spread;
  let crest=amber?(.107*sin(x*6.62+T+.65+offset*1.05)+.048*sin(x*10.5+1.32-T*.77-offset*1.34)):
     (.104*sin(5.3*x+z*2.3-T-.87)+.071*sin(x*8.94-z*4.1+T*1.26)+.038*cos(x*2.82-z*4.6+T));
  let y=(zBase-.090*wing+crest*band+offset*(amber?.016:.096))*h+dy*dep*62;
  let Y=(y-h*.5)*Z+h*.5;
  if(s>0){
   let a=(x*Math.PI+Math.PI*.5)+.18*z;
   let r=R*(1.04+offset*.13+crest*(amber?.41:.72)*Math.sin(Math.PI*u));
   X=mix(X,center+cos(a)*r+dx*dep*52,s);
   Y=mix(Y,cy+sin(a)*r+dy*dep*56,s);
  }
  return [X,Y];
 }
 const n=small?24:43;
 for(let j=0;j<n;j++){
  let p=[];const z=j/(n-1);
  for(let i=0;i<=N;i++){const pt=point(i/N,z,false);p.push(pt[0],pt[1])}
  stroke(p,'#60baff',.75,(.07+.19*pow(cos(z*7.5+T),6))*(1-s*.46))
  if(j===Math.floor(n*.53))stroke(p,'#91d7ff',1.38,.68)
 }
 const count=gl?(small?850:2600):(small?3700:13800);
 ctx.fillStyle='#7dbfff';
 for(let k=0;k<count;k++){
  let j=k*4+5400,pt=point(points[j]*.5+.5,points[j+1],false);
  let q=points[j+2],l=points[j+3];
  ctx.globalAlpha=.18+q*.56;let size=.6+q*q*1.38;
  ctx.fillRect(pt[0],pt[1]+(l-.5)*(10+q*q*h*.071),size,size);
 }
 ctx.globalAlpha=1;
 let reveal=ease((t-.04)/1.46);
 if(paused||live>.025)reveal=1;
 for(let j=0;j<10;j++){
  let p=[];
  for(let i=0;i<=N;i++){const pt=point(.5+(i/N-.5)*reveal,j/9,true);p.push(pt[0],pt[1])}
  if(j===4){
   stroke(p,'#ed9027',18,.043);stroke(p,'#ffab30',8,.10);stroke(p,'#ffc35a',4,.22);stroke(p,gamma,1.8,1);
  }else stroke(p,gamma,.72,(j===8||j===0)?.57:.21);
 }
 for(let i=0;i<(small?280:750);i++){
  let j=20004+i*4,q=points[j+2],l=points[j+3],u=(points[j+1]+t*.013)%1;
  if(abs(u-.5)>reveal*.5)continue;
  let [x,y]=point(u,.42+points[j]*.32,true);
  y+=(l-.5)*h*(.012+.12*q*q*q);
  fleck(x,y,q>.96?1.45:.69,'#ffcc76',.24+q*.65);
 }
 let [x,y]=point(mix(.5,.758+.054*sin(t*.22),reveal),4/9,true);
 halo(x,y,54,'255,163,42',.55);halo(x,y,18,'255,189,72',.86);fleck(x,y,3.7,'#fffbd1',1);
}
function render(){
 const playhead=live;
 live=clamp(playhead/.92);
 const home=1-ease((playhead-.67)/.29);
 const scope=1+ease((playhead-.62)/.44)*.21;
 for(const el of [sky,face]){
  el.style.opacity=home;el.style.visibility=home?'visible':'hidden';
  el.style.transform=home&&home<1?'scale('+scope+')':'none';
 }
 for(const el of [$('explore'),document.querySelector('.edgeinfo'),document.querySelector('.sideindex')]){
  el.style.opacity=home;
  el.style.visibility=home>.025?'visible':'hidden';
 }
 $('wordmark').style.visibility=home>.01?'visible':'hidden';
 $('dialText').style.visibility=home>.01?'visible':'hidden';
 if(home>0){
 const s=ease((live-.04)/.45),z=ease((live-.72)/.28);
 const cy=h*(.47+s*.02);
 let R=min(h*.369,w*.34);
 if(w<590)R=min(w*.463,h*.353);
 R*=1-s*(small?.045:.097)+z*.045;
 ctx.clearRect(0,0,w,h);
 if(gl&&!gl.isContextLost()){
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform4f(uniforms[0],clock,s,w/h,R/h);gl.uniform4f(uniforms[1],dx,dy,ratio,small?.79:1.04);
  gl.drawArrays(gl.POINTS,0,Math.min(pointCount,small?20480:Math.round(w*h*.096)));
 }
 stars(clock,z);
 ctx.globalCompositeOperation='lighter';
 halo(.16*w,h*.58,h*.30,'14,78,151',.19);halo(.82*w,h*.62,h*.34,'16,85,169',.17);
 ctx.globalCompositeOperation='source-over';
 dial(clock,s,R,cy);
 ribbons(clock,s,R,cy);
 let fade=ease((live-.035)/.23);
 $('wordmark').style.opacity=1-fade;
 $('wordmark').style.transform='translateY(-50%) scale('+(1+fade*.105)+')';
 $('dialText').style.opacity=ease((live-.39)/.105)*(1-ease((playhead-.64)/.17));
 $('dialText').setAttribute('aria-hidden',String(live<.39||home<.35));
 $('dialText').style.transform='translateY(-50%) scale('+(1+z*.06)+')';
 $('bar').style.width=(8+9*live)+'%';
 }else $('dialText').setAttribute('aria-hidden','true');
 live=playhead;
 journey.render({p:playhead,w,h,t:clock,dx,dy,ratio,paused,exit:paused?0:ease((window.scrollY-intro.offsetTop-storyHeight+h)/(.31*h))});
}
function wake(){if(!req&&!document.hidden)req=requestAnimationFrame(tick)}
function tick(now){
 req=0;
 let dt=min(.065,(now-last)/1000);
 const active=$('home').getBoundingClientRect().bottom>0||intro.getBoundingClientRect().top<h&&intro.getBoundingClientRect().bottom>0;
 if(!active||document.hidden)return;
 const run=!paused&&!$('notes').open;
 if(dt<quality.interval()&&run&&last>0){req=requestAnimationFrame(tick);return}
 last=now;
 if(run)clock+=dt;
 let k=run?1-Math.exp(-dt*8):1;
 dx+=((paused?0:tx)-dx)*k;dy+=((paused?0:ty)-dy)*k;
 const target=paused?(locationInStory<.74?(locationInStory>.35?.52:0):Math.round(locationInStory)):locationInStory;
 if(abs(live-locationInStory)>1.4||dt>=.065)live=target;
 live+=(target-live)*(run?1-Math.exp(-dt*17):1);
 if(abs(live-target)<.001)live=target;
 render();
 if(run&&!req)req=requestAnimationFrame(tick);
}
function onScroll(){
 if(!h)return;
 const y=previousY=window.scrollY,rect=intro.getBoundingClientRect();
 scrollPos=clamp(-rect.top/max(1,storyHeight-h));
 const openingHeight=$('home').offsetHeight;
 const inOpening=y<openingHeight;
 // Keep the resolved clock visible while the desk moves into view.
 locationInStory=inOpening?.58*clamp(y/max(1,openingHeight-h)):1+scrollPos*9;
 if((live<.74)!==inOpening)live=locationInStory;
 if(!live||!locationInStory||abs(live-locationInStory)>.95)live=locationInStory;
 const links=[...document.querySelectorAll('#menu a')];
 let selected=links.filter(a=>$(a.hash.slice(1)).getBoundingClientRect().top<=h*.32).pop()||links[0];
 if(y+innerHeight>=document.documentElement.scrollHeight-2)selected=links.at(-1);
 for(const a of links)if(a===selected)a.setAttribute('aria-current','location');else a.removeAttribute('aria-current');
 if(selected.id!=='navTech')$('chapterList').hidden=true;
 if($('chapterList').hidden)$('chapters').setAttribute('aria-expanded','false');
 if(inOpening||rect.top<h&&rect.bottom>0)wake();
}
const toggle=$('toggle'),menu=$('menu');
function closeNav(){menu.classList.remove('opened');toggle.setAttribute('aria-expanded','false')}
toggle.onclick=()=>{toggle.setAttribute('aria-expanded',String(menu.classList.toggle('opened')))};
document.addEventListener('click',e=>{if(!toggle.contains(e.target))closeNav()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.classList.contains('opened')){closeNav();toggle.focus()}});
new ResizeObserver(onScroll).observe(document.querySelector('main'));
function setMotion(){
 const btn=$('motion');
 btn.title=paused?'播放動畫':'暫停動畫';btn.setAttribute('aria-label',btn.title);
 btn.querySelector('use').setAttribute('href',paused?'#play':'#pause');
 document.body.classList.toggle('paused',paused);wake();
}
$('motion').onclick=()=>{paused=!paused;setMotion()};
reduced.addEventListener('change',()=>{paused=reduced.matches;setMotion()});
let audio,gain,sounding=false;
function hush(){
 if(audio&&gain)gain.gain.setTargetAtTime(0,audio.currentTime,.045);
 sounding=false;setSound()
}
function setSound(){
 const a=$('audio');a.setAttribute('aria-pressed',sounding);
 $('tone').textContent=sounding?'關閉示意音':'試聽 60 Hz 純音';
 a.title=sounding?'關閉示意音':'播放 60 Hz 示意音';a.setAttribute('aria-label',a.title);
 a.querySelector('use').setAttribute('href',sounding?'#sound':'#silent');
 a.querySelector('span').textContent=sounding?'60 Hz':'聲音關閉';
}
$('audio').onclick=async()=>{
 if(sounding){hush();return}
 try{
  if(!audio){
   audio=new (window.AudioContext||window.webkitAudioContext)();
   const tone=audio.createOscillator();tone.type='sine';tone.frequency.value=60;
   gain=audio.createGain();gain.gain.value=0;tone.connect(gain).connect(audio.destination);tone.start()
  }
  await audio.resume();gain.gain.setTargetAtTime(.046,audio.currentTime,.12);sounding=true;setSound();
 }catch(e){$('audio').title='瀏覽器無法播放示意音';$('audio').querySelector('span').textContent='聲音無法播放'}
};
$('about').onclick=()=>{$('notes').showModal();wake()};
$('notes').onclose=wake;
$('notes').onclick=e=>{if(e.target===$('notes')){let b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)e.target.close()}};
window.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){tx=2*e.clientX/w-1;ty=2*e.clientY/h-1;}},{passive:true});
window.addEventListener('scroll',onScroll,{passive:true});
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hush();else wake()});
// A deep link opens directly on its subject. Play the camera path for adjacent steps.
window.addEventListener('pageshow',onScroll);
document.addEventListener('click',event=>{
 const link=event.target.closest('a[href^="#"]');
 if(link?.id==='explore')document.documentElement.classList.remove('smooth');
 if(!link||event.metaKey||event.ctrlKey||event.defaultPrevented)return;
 const el=$(link.hash.slice(1));
 document.documentElement.classList.toggle('smooth',link.id!=='explore'&&!link.closest('header')&&!paused&&!!el&&abs(el.getBoundingClientRect().top)<h*1.56);
},true);
window.addEventListener('hashchange',onScroll);setMotion();resize();
})();
