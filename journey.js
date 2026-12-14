window.ENFJourney=function(wake){
 'use strict';
 const $=id=>document.getElementById(id),stage=$('journey'),canvas=$('cinema'),zone=$('stageZone'),c=canvas.getContext('2d');
 const {sin,cos,PI,abs,min,max,round,floor}=Math,tau=2*PI,rad=PI/180;
 const clamp=(x,a=0,b=1)=>max(a,min(x,b)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=(a,b,p)=>{let v=clamp((p-a)/(b-a));return v*v*(3-2*v)};
 const ice='#d9f1ff',blue='#71c7ff',amber='#ffcc76',dim='#89aecf',night='#061831';
 const copies=[...stage.querySelectorAll('.copy')],ids=['experiment',...copies.map(el=>el.dataset.stop),'userGuide'];
 const menu=$('chapterList'),chapter=$('chapters');
 const state={t:0,s:1,p:1,w:0,h:0,x:0,y:0,dx:0,dy:0,paused:false,compact:false,band:-1,method:0,longitude:0,latitude:0,spin:0,tip:0,spread:false,flux:true,probe:null,hour:0,manual:false,coilAngle:0,data:window.ENF_DATA[0],drag:null};
 const labels=['開場','專題簡介','電網頻率','台灣電網','室內收音','人聲干擾','諧波拆解','重建軌跡','拾音線圈','時間隧道','最佳比對','使用指南'];
 let current=-1;
 const buttons=[],stops=[];
 function menuOpen(v){
  menu.hidden=!v;chapter.setAttribute('aria-expanded',v);
  if(v){
   const id=ids[current];
   menu.querySelectorAll('a').forEach(a=>{if(a.hash==='#'+id)a.setAttribute('aria-current','step');else a.removeAttribute('aria-current')});
  }
 }
 chapter.onclick=()=>menuOpen(menu.hidden);
 document.addEventListener('click',event=>{if(!chapter.contains(event.target)&&(!menu.contains(event.target)||event.target.closest('a,button')))menuOpen(false)});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!menu.hidden){menuOpen(false);chapter.focus()}
 });
 $('chapterNotes').onclick=()=>$('about').click();
 $('tone').onclick=()=>$('audio').click();
 $('locate').onclick=()=>{
  state.spin=state.tip=0;
  document.documentElement.classList.add('smooth');
  if(location.hash==='#taiwan')$('taiwan').scrollIntoView();
  else location.hash='taiwan';
  wake()
 };
 $('resetMap').onclick=()=>{state.spin=state.tip=0;wake()};
 $('part').onclick=()=>{state.spread=!state.spread;$('part').setAttribute('aria-pressed',state.spread);$('part').textContent=state.spread?'恢復人聲':'撥開聲浪';wake()};
 $('flux').onclick=()=>{state.flux=!state.flux;$('flux').setAttribute('aria-pressed',state.flux);$('flux').textContent=state.flux?'隱藏磁場':'顯示磁場';wake()};
 const hr=$('hour');
 function passage(i){
  const a=state.data.passages;
  state.hour=clamp(i,0,a.length-1);hr.max=a.length-1;hr.value=state.hour;
  const t=new Date(Date.parse(state.data.origin.replace(' ','T')+'Z')+a[state.hour][0]*3600000).toISOString();
  const str=t.slice(5,10).replace('-','/')+'  '+t.slice(11,16);
  $('stamp').textContent=str;hr.setAttribute('aria-valuetext',str);state.stamp=str
 }
 hr.oninput=()=>{state.manual=true;passage(+hr.value);wake()};
 function selectBand(i){
  state.band=i;
  buttons.forEach((el,j)=>el.setAttribute('aria-pressed',j===i));
  const d=state.data;
  $('bandInfo').textContent=i<0?'點選任一頻率，查看訊噪比與標準差。':
   'h'+(i+1)+'　訊噪比 '+d.snr[i].toFixed(1)+' dB　標準差 '+d.std[i].toFixed(1)+' mHz　'+(d.snr[i]>=10&&d.std[i]<=150?'可用':'未通過')+'　· 再按一次看全部';
  wake()
 }
 for(let i=0;i<6;i++){
  let b=document.createElement('button');b.textContent=(i+1)*60+' Hz';b.onclick=()=>selectBand(i===state.band?-1:i);
  $('bands').append(b);buttons.push(b)
 }
 const methods=Array.from($('methods').children);
 methods.forEach((el,i)=>el.onclick=()=>{state.method=i;methods.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));wake()});
 copies.forEach((copy,index)=>{
  let n=index+1,marker=document.createElement('div');marker.id=ids[n];marker.className='sceneAnchor';marker.style.top=((n-1)*10)+'%';marker.setAttribute('aria-hidden','true');
  $('intro').append(marker);
  let link=document.createElement('a'),label=document.createElement('span');
  link.href='#'+ids[n];label.textContent=labels[n];link.setAttribute('aria-label',labels[n]);link.append(label);
  $('stops').append(link);stops.push(link);copy.hidden=true;
 });
 $('sample').addEventListener('change',e=>{state.data=window.ENF_DATA[+e.target.value];selectBand(state.band);passage(state.hour);wake()});
 passage(0);selectBand(-1);
 function switchTo(n){
  if(n===current)return;
  const was=current;current=n;state.probe=null;state.drag=null;
  if(n!==9)state.manual=false;
  stage.hidden=n===0;
  for(let i=0;i<10;i++){
   copies[i].hidden=i!==n-1;
   const el=stops[i];
   el.classList.toggle('seen',i<n-1);
   if(i===n-1)el.setAttribute('aria-current','step');else el.removeAttribute('aria-current')
  }
  if(!menu.hidden)menuOpen(true);
  if(!n)return;
  if(was===6&&n!==6)state.band=-1;
  if(n===6)selectBand(state.band);
  $('backStep').href='#'+ids[n-1];$('forwardStep').href='#'+ids[n+1];
  $('forwardStep').textContent=n===10?'使用指南':'下一幕';
  zone.dataset.type=({2:'earth',3:'map',5:'voice',6:'layers',8:'coil'})[n]||'none';
 }
 function mouse(e){let b=canvas.getBoundingClientRect();return [(e.clientX-b.left-state.x)/state.s,(e.clientY-b.top-state.y)/state.s]}
 zone.onpointerdown=e=>{
  const [x,y]=mouse(e);state.drag={x,y,lon:state.longitude,lat:state.latitude,spin:state.spin,tip:state.tip,coil:state.coilAngle};
  if(current===5)state.probe=[x,y];
  zone.setPointerCapture(e.pointerId);wake()
 };
 zone.onpointermove=e=>{
  let d=state.drag,[x,y]=mouse(e);
  if(current===5)state.probe=[x,y];
  if(d){
   if(current===2){state.longitude=d.lon-(x-d.x)*.28;state.latitude=clamp(d.lat+(y-d.y)*.20,-86,46)}
   if(current===3){state.spin=clamp(d.spin+(x-d.x)*.003,-.65,.65);state.tip=clamp(d.tip+(y-d.y)*.003,-.26,.38)}
   if(current===8)state.coilAngle=clamp(d.coil+(x-d.x)*.004,-.58,.9)
  }
  if(d||current===5)wake()
 };
 zone.onpointerup=e=>{
  const [x,y]=mouse(e);
  if(current===6&&state.drag){
   const i=round((y-6-state.dy*8-(x-15)*(.123+state.dx*.044))/79+2.5);
   if(i>=0&&i<6)selectBand(i===state.band?-1:i)
  }
  state.drag=null;state.probe=null;wake()
 };
 zone.onpointerleave=zone.onpointercancel=()=>{state.probe=state.drag=null;wake()};
 // All painters share the same camera space, in logical units centered on the subject.
 function path(pts,color,width=1,alpha=1,fill=null,target=c){
  if(!pts.length)return;
  let a=target.globalAlpha;target.globalAlpha*=clamp(alpha);target.beginPath();
  target.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)target.lineTo(pts[i][0],pts[i][1]);
  if(fill){target.closePath();target.fillStyle=fill;target.fill()}
  if(width){target.strokeStyle=color;target.lineWidth=width;target.stroke()}
  target.globalAlpha=a
 }
 function dot(x,y,r,col,alpha=1){
  const a=c.globalAlpha;c.globalAlpha*=clamp(alpha);c.fillStyle=col;
  c.beginPath();c.arc(x,y,max(.01,r),0,tau);c.fill();c.globalAlpha=a
 }
 function glow(x,y,r,col,alpha=1){
  const a=c.globalAlpha;c.globalAlpha*=clamp(alpha);
  let g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(.29,col+'60');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=a
 }
 function ring(x,y,r,col,a=1,lw=1,ys=1,rot=0,start=0,end=tau){
  const b=c.globalAlpha;c.globalAlpha*=clamp(a);c.beginPath();c.ellipse(x,y,max(.001,r),max(.001,r*ys),rot,start,end);c.strokeStyle=col;c.lineWidth=lw;c.stroke();c.globalAlpha=b
 }
 function text(str,x,y,col=ice,size=16,align='center',mono=false){
  c.font='500 '+max(size,(state.compact?11.5:12.5)/state.s)+'px '+(mono?'Consolas,monospace':'"Noto Sans TC","Microsoft JhengHei",sans-serif');
  c.textAlign=align;c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#041528bf';c.strokeText(str,x,y);c.fillStyle=col;c.fillText(str,x,y)
 }
 function wire(line,a=1,width=2){
  path(line,'#ff880a',14,a*.05);path(line,'#ffaf31',6,a*.18);path(line,amber,width,a)
 }
 function pulse(x,y,a=1,r=4){
  glow(x,y,r*7,'#ffab3d',a*.72);dot(x,y,r,amber,a);dot(x,y,r*.65,'#fff5cf',a)
 }
 function curve(n,f){let a=[];for(let i=0;i<=n;i++)a.push(f(i/n,i));return a}
 let seed=5302;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 const specks=Array.from({length:1100},()=>[rand()-.5,rand()-.5,rand(),rand()]);
 const api={c,state,cos,sin,PI,tau,rad,abs,min,max,round,floor,clamp,mix,ease,ice,blue,amber,dim,night,path,dot,glow,ring,text,wire,pulse,curve,rand};
 // Construct each geometry set just before its first scene.
 let world,signals;
 const {overview,room,coil}=window.ENFObjects(api);
 const geo=key=>()=>{world??=window.ENFWorld(api);world[key]()};
 const signal=key=>()=>{signals??=window.ENFSignals(api);signals[key]()};
 const views=[null,overview,geo('earth'),geo('taiwan'),room,signal('voice'),signal('layers'),signal('trace'),coil,signal('tunnel'),signal('lock')];
 function frame(n,amount,incoming){
  if(amount<=.001||n<1||n>10)return;
  const k=1-amount;
  c.save();c.globalAlpha=amount;
  const zoom=incoming?[0,-.25,-.24,-.41,-.32,-.24,-.05,0,-.32,-.44,0]:
                        [0,.14,.22,.11,.1,0,0,-.18,.39,.02,0];
  const scale=1+k*zoom[n];
  if(n<6||n===8||n===9&&incoming)c.translate(0,(incoming?12:-10)*k);
  c.scale(scale,scale);
  views[n]();c.restore()
 }
 function handoff(from,b){
  const k=sin(PI*b);
  if(from<1||k<.003||from===9||from===6)return;
  const d=state.data,theta=tau*b,t=state.t;
  const around=(u,r,aspect=1,turn=0)=>[r*cos(u*tau+turn),r*aspect*sin(u*tau+turn)];
  let strands=from===5?6:1;
  for(let i=0;i<strands;i++){
   const samples=state.compact?98:180;
   const strand=curve(samples,u=>{
    const j=round(u*(d.points-1)),x=u*2-1,signal=d.track[j];
    const wave=[344*x,17+23*sin(u*tau*2+t*.74)+10*cos(u*tau*3.5-t*.7)];
    const band=[249*x+15,(i-2.5)*79+x*30-d.bands[i][j]*.071+6];
    let a,bp;
    switch(from){
     case 1:a=[210*x,12*sin(tau*u*2)];bp=around(u,255,.85,-PI/2);break;
     case 2:a=around(u,31,1,theta);bp=around(u,210,.79,theta);break;
     case 3:a=[-58+x*24,-90+55*x];bp=[-219+212*u,-70+165*sin(PI*u*.8)];break;
     case 4:a=[-112+253*u,-65+14*sin(20*u-t*2)];bp=wave;break;
     case 5:a=wave;bp=band;break;
     case 7:a=[275*x,-2.28*signal];bp=around(u,160,.76,theta);break;
     case 8:a=around(u,147,.9,theta);bp=around(u,355,1,theta);break;
    }
    return [mix(a[0],bp[0],b),mix(a[1],bp[1],b)]
   });
   if(strands>1)path(strand,i===2?amber:blue,1.5,.79*k);else wire(strand,.96*k,2.3);
   pulse(...strand[round(samples*b)],k,strands>1?3.5:5.5)
  }
 }
 let layoutWidth,layoutHeight,heights=[];
 // A change in text or controls can alter the available illustration area.
 const invalidate=new MutationObserver(()=>{heights=[]});
 copies.forEach(el=>invalidate.observe(el,{childList:true,subtree:true,characterData:true}));
 function copyBottom(i){
  const el=copies[clamp(i,1,10)-1];
  if(heights[i])return heights[i];
  if(!el.hidden)return heights[i]=el.offsetTop+el.offsetHeight+6;
  el.hidden=false;heights[i]=el.offsetTop+el.offsetHeight+6;el.hidden=true;
  return heights[i]
 }
 function render(args){
  Object.assign(state,args);
  let {p,w,h,t,dx,dy,ratio,paused}=args;
  if(p<.665){switchTo(0);return}
  const n=clamp(floor(p+.5),1,10),compact=(w<=880||w/h<=.9)&&!(h<=580&&w>h);
  if(p>=2.82)state.longitude=state.latitude=0;
  switchTo(n);
  const copy=copies[n-1];
  const appear=ease(.665,.98,p),delta=abs(n-p),fade=1-.29*ease(.27,.51,delta);
  stage.style.opacity=appear;
  copy.style.opacity=n===1&&p<=1?ease(.76,.92,p):fade;
  copy.style.transform='translateY(calc('+(compact?'0%':'-50%')+' + '+((n-p)*(compact?6:26))+'px))';
  const cw=round(w*ratio),ch=round(h*ratio);
  if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch}
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';
  const from=floor(p),blend=ease(.20,.80,p-from);
  if(w!==layoutWidth||h!==layoutHeight){layoutWidth=w;layoutHeight=h;heights=[]}
  let top=0;
  if(compact){
   top=copyBottom(n);
   if(from>=1&&from<10&&blend>0&&blend<1)top=mix(copyBottom(from),copyBottom(from+1),blend);
  }
  const available=max(80,h-top-64);
  const S=compact?min(w*.94/680,available/580):min(w*.55/735,(h*.77)/610);
  const X=w*(compact?.5:.695),Y=compact?top+available*.51:h*(.492+.13*state.exit);
  Object.assign(state,{x:X,y:Y,s:S,compact});
  if(n===9&&!state.manual){
   const hour=round(47*ease(8.62,9.4,p));
   if(state.hour!==hour)passage(hour)
  }
  if(compact)zone.style.top=top+'px';else zone.style.removeProperty('top');
  const depth=ease(8,9,p)*(1-ease(9.5,10,p));
  glow(X,Y,max(100,S*434),'#124776',.5);
  c.fillStyle='#acdcff';
  for(let i=0;i<(compact?65:210);i++){
   let [u,v,a,b]=specks[i],k=1+depth*((a+t*.08)%1)*.78;
   c.globalAlpha=(.06+.36*b)*(.74+.26*sin(t*.8+b*60));
   const x=w*.5+u*w*k+dx*a*16+sin(t*.13+b*17)*6,y=h*.5+v*h*k+dy*a*16;
   c.fillRect(x,y,.55+a*a*1.25,.55+a*a*1.25)
  }
  c.globalAlpha=1;c.save();c.translate(X,Y);c.scale(S,S);
  if(from===0)frame(1,appear,true);
  else{
   frame(from,1-blend,false);frame(from+1,blend,true);
   handoff(from,blend)
  }
  c.restore()
 }
 return {render}
};
