(()=>{
'use strict';
const $=id=>document.getElementById(id);
const graph=$('graph'),canvas=$('dataPlot'),c=canvas.getContext('2d'),tip=$('tip'),tabs=[...document.querySelectorAll('.tabs button')];
const {min,max,cos,sin,abs,round,floor}=Math;
const clamp=(x,a=0,b=1)=>min(b,max(a,x));
const cases=window.ENF_DATA;
let d=cases[0],mode=0,is3=true,yaw=-.38,elev=.46,drag=null,pointer=null,focus=null,w,h,tiny,hit=[],pending=0;
const blue='#7ecbff',gold='#ffcd75',ice='#dcecfb',muted='#a7bed4',grid='rgba(129,181,232,.19)',dim='#1b3e63';
const pad=n=>String(n).padStart(2,'0');
const time=secs=>pad(floor(secs/60))+':'+pad(floor(secs%60));
const sec=n=>{let a=String(new Date(Date.parse(d.origin.replace(' ','T')+'Z')+n*1000).toISOString());return a.slice(5,10).replace('-','/')+' '+a.slice(11,19)};
const available=i=>d.snr[i]>=10&&d.std[i]<=150;
const names=['頻譜地形','全段搜尋','軌跡疊圖','諧波體檢'];
const hiNames=['相對能量','相關係數','頻率偏差','訊噪比'];
function info(){
 $('time').textContent=d.start.slice(11);
 $('date').textContent=d.start.slice(0,10).replaceAll('-','.');
 $('duration').textContent=d.seconds/60+' 分鐘';
 $('usable').textContent=d.snr.filter((s,i)=>available(i)).length+' / 6';
 $('coeff').textContent=d.peaks[0].r.toFixed(3);$('coeff2').textContent=d.peaks[1].r.toFixed(3);
 $('verdict').textContent='四次比對都找到同一個時間。這次共檢查了 '+d.positions.toLocaleString('en-US')+' 個可能的起點。';
 $('specs').textContent=d.name+'　｜　'+d.rate.toLocaleString('en-US')+' Hz　｜　'+d.points+' 幀　｜　線圈參考時段　'+d.origin.slice(5,16).replace('-','/')+' 至 '+d.end.slice(5,16).replace('-','/');
 const rows=$('rows');rows.replaceChildren();
 $('votes').replaceChildren();
 d.votes.forEach(v=>{
  const tr=$('votes').insertRow();
  [v.method==='dp'?'動態規劃':'加權中位數',v.window+' 秒',v.start.slice(11),v.correlation.toFixed(4),v.margin.toFixed(4),v.level_mHz.toFixed(3)+' mHz'].forEach(val=>tr.insertCell().textContent=val);
 });
 d.snr.forEach((s,i)=>{
  let tr=rows.insertRow();
  ['h'+(i+1),60*(i+1)+' Hz',s.toFixed(1)+' dB',d.std[i].toFixed(1)+' mHz',d.edge[i].toFixed(1)+'%',d.weights[i].toFixed(2)+'%',available(i)?'可用':'未通過'].forEach(val=>tr.insertCell().textContent=val);
  if(!available(i))tr.lastElementChild.className='exclude';
 });
}
function switchPlot(reset){
 if(reset){yaw=mode===0?-.38:-.30;elev=mode===0?.46:.39}
 pointer=focus=drag=null;
 tabs.forEach((el,i)=>el.setAttribute('aria-pressed',mode===i));
 $('is3').setAttribute('aria-pressed',is3);$('is2').setAttribute('aria-pressed',!is3);
 $('restore').hidden=!is3;graph.classList.toggle('three',is3);
 const labels=[
  [['grad','能量 −50 至 0 dB']],
  [['','動態規劃'],['warm','加權中位數']],
  [['','線圈參考'],['warm','錄音軌跡']],
  [['','可用'],['warm','門檻 10 dB']]
 ];
 $('legend').innerHTML=labels[mode].map(([klass,s])=>'<span><i class="'+klass+'"></i>'+s+'</span>').join('');
 const captions=[
  '將六個諧波換算到基頻，觀察 10 分鐘內的能量分布。'+(is3?'金線標出各時段的能量峰值。':'顏色越亮，該頻率的相對能量越高。'),
  '每 5 分鐘保留最高的相關係數。兩種方法的最高點都落在 '+d.start.slice(11)+'，動態規劃的次佳位置為 '+d.peaks[0].runner.toFixed(3)+'。',
  '錄音與參考各自扣除平均頻率後，比較同一時段的變化。'+(is3?'兩條曲線分開排列，方便觀察。':'兩條線幾乎重合，可移到線上查看差值。'),
  '錄音需有訊噪比至少 10 dB、標準差不超過 150 mHz 的諧波。'+(available(3)?'這段錄音的六個諧波都可用。':'第四諧波未通過，另外五個可用。')
 ];
 $('guide').textContent=captions[mode];$('hint').textContent=is3?'拖曳旋轉 · 點選讀值':'移動或點選讀值';
 canvas.setAttribute('aria-label',names[mode]+'，'+(is3?'立體視圖。方向鍵旋轉，Home 重設。':'平面視圖。左右鍵移動游標。')+' 顯示'+hiNames[mode]);
 draw();
}
let near=!('IntersectionObserver' in window);
function redraw(){if(near&&!pending)pending=requestAnimationFrame(draw)}
if(!near)new IntersectionObserver(([entry])=>{
 near=entry.isIntersecting;
 if(near)redraw()
},{rootMargin:'420px 0px'}).observe(graph);
function path(pts,color,width=1,fill=false,dashes=[]){
 if(!pts.length)return;
 c.beginPath();for(let pt of pts)c.lineTo(pt[0],pt[1]);
 if(fill){c.closePath();c.fillStyle=fill;c.fill()}
 if(width){c.lineWidth=width;c.strokeStyle=color;c.setLineDash(dashes);c.stroke();c.setLineDash([])}
}
function dot(x,y,r,color){
 c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function label(s,x,y,color=muted,size=13,align='center',halo=true){
 c.font='400 '+size+'px "Segoe UI","Noto Sans TC","Microsoft JhengHei",sans-serif';
 c.textBaseline='middle';c.textAlign=align;
 const wid=c.measureText(s).width;
 x=clamp(x,align==='left'?2:align==='right'?wid+2:wid/2+2,align==='left'?w-wid-2:align==='right'?w-2:w-wid/2-2);
 if(halo){c.strokeStyle='#071829e0';c.lineWidth=4;c.strokeText(s,x,y)}
 c.fillStyle=color;c.fillText(s,x,y);
}
const palette=[[11,30,57],[18,57,104],[31,96,162],[58,166,220],[138,218,255],[255,228,159]];
function energy(db,a=1){
 const k=clamp((db+50)/50)*4.99999,i=floor(k),t=k-i;
 const co=palette[i].map((v,j)=>round(v*(1-t)+palette[i+1][j]*t));
 return 'rgba('+co.join(',')+','+a+')'
}
const table=Array.from({length:501},(_,i)=>energy(-50+i/10));
const ramp=db=>table[clamp(round((db+50)*10),0,500)];
function findPeak(row){let high=0;row.forEach((v,i)=>{if(v>row[high])high=i});return high}
function at(pts,text){hit.push([pts[0],pts[1],text])}
const fieldLabel=(i,j)=>'錄音 '+time(d.frameTimes[i])+(d.frameTimes[i]%1?'.5':'')+'　'+(j*12.5-400).toFixed(1)+' mHz'+String.fromCharCode(10)+'相對能量  '+d.terrain[i][j].toFixed(2)+' dB';
const seriesLabel=i=>'錄音 '+time(i+d.offset)+String.fromCharCode(10)+'線圈  '+d.ref[i].toFixed(2)+' mHz'+String.fromCharCode(10)+'錄音  '+d.track[i].toFixed(2)+' mHz'+String.fromCharCode(10)+'相差  '+abs(d.track[i]-d.ref[i]).toFixed(2)+' mHz';
const peakLabel=(i,j)=>{let a=d.peaks[j].envelope[i];return (j?'加權中位數':'動態規劃')+'  r = '+a[1].toFixed(4)+String.fromCharCode(10)+sec(a[0])};
const qualityLabel=i=>'h'+(i+1)+'　'+60*(i+1)+' Hz　'+(available(i)?'可用':'未通過')+String.fromCharCode(10)+'訊噪比  '+d.snr[i].toFixed(1)+' dB'+String.fromCharCode(10)+'標準差  '+d.std[i].toFixed(1)+' mHz'+String.fromCharCode(10)+'平均權重  '+d.weights[i].toFixed(2)+'%';
function flat(){
 const left=tiny?39:52,right=w-(tiny?12:27),bottom=h-42,top=43;
 const width=right-left,height=bottom-top;
 const low=[-400,-.2,-80,0][mode],high=[400,1,80,60][mode];
 const x=q=>left+q*width,y=q=>bottom-height*(q-low)/(high-low);
 const base=mode===1?d.window-600:600;
 const num=mode===3?6:(tiny?4:6);
 const unit=['相對 60 Hz 的偏差（mHz）','相關係數 r','頻率偏差（mHz）','訊噪比（dB）'][mode];
 label(unit,left,16,ice,13,'left');
 if(mode===0){
  const m=d.terrain.length,n=d.terrain[0].length;
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
   c.fillStyle=ramp(d.terrain[i][j]);
   c.fillRect(x(i/m),top+height*(n-1-j)/n,width/m+.6,height/n+.6);
    at([x((i+.5)/m),top+height*(n-j-.5)/n],()=>fieldLabel(i,j))
  }
 }
 let ticks=mode===1?6:4;
 for(let k=0;k<=ticks;k++){
  let v=low+k*(high-low)/ticks;
  path([[left,y(v)],[right,y(v)]],grid,1);label((abs(v)<.000001?0:v).toFixed(mode===1?1:0),left-9,y(v),muted,12,'right',false)
 }
 if(mode!==3)for(let i=0;i<=num;i++){
  let p=i/num,loc=x(p);
  path([[loc,top],[loc,bottom]],grid,.8);
  label(mode===1?round(p*base/3600)+' h':time(round(p*600)),loc,bottom+19,muted,12,'center',false)
 }
 if(mode===1){
  for(let j=1;j>=0;j--){
   const series=d.peaks[j].envelope,pts=[];
   for(let i=0;i<series.length;i++){
    if(!series[i])continue;
    const pt=[x(series[i][0]/base),y(clamp(series[i][1],-.2,1))];pts.push(pt);at(pt,()=>peakLabel(i,j))
   }
   if(!j){
    let g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,'#4497e260');g.addColorStop(1,'#4497e208');
    path([[pts[0][0],bottom],...pts,[pts[pts.length-1][0],bottom]],null,0,g)
   }
   path(pts,j?'#ffbe66ac':blue,j?1.6:1.23);
  }
  const peak=d.peaks[0],px=x(peak.time/base),py=y(peak.r);
  path([[left,y(peak.runner)],[right,y(peak.runner)]],'#e9eff7a0',1,false,[4,4]);
  path([[px,bottom],[px,py]],gold,1.45,false,[2,3]);dot(px,py,4.7,gold);
  label(d.start.slice(11)+'  ·  '+peak.r.toFixed(3),right,16,gold,13,'right')
 }else if(mode===2){
  for(let j=0;j<2;j++){
   let series=j?d.track:d.ref;
   const pts=series.map((v,i)=>[x((i+d.offset)/600),y(v)]);
   path(pts,j?gold:blue,j?1.6:4.1);
   if(j)pts.forEach((pt,i)=>at(pt,()=>seriesLabel(i)));
  }
 }else if(mode===3){
  for(let i=0;i<6;i++){
   let a=x((i+.5)/6),b=y(d.snr[i]),bw=width/10;
   const g=c.createLinearGradient(0,b,0,bottom);g.addColorStop(0,available(i)?blue:'#adacbe');g.addColorStop(1,dim);
   c.fillStyle=g;c.fillRect(a-bw/2,b,bw,bottom-b);label(d.snr[i].toFixed(1),a,b-12,ice,13);label('h'+(i+1),a,bottom+19);
   at([a,b],()=>qualityLabel(i))
  }
  path([[left,y(10)],[right,y(10)]],gold,1.4,false,[4,4])
 }
}
function space(){
 const sx=sin(yaw),cx=cos(yaw),se=sin(elev),ce=cos(elev);
 const width=mode===0&&!tiny?3.15:2.25,depth=mode===0?1.27:mode===3?.74:1.13,alt=mode===0?.81:.89;
 const rw=abs(cx)*width+abs(sx)*depth,rh=(abs(sx)*width+abs(cx)*depth)*se+alt*ce;
 const scale=min((w-(tiny?60:106))/rw,(h-62)/rh);
 // Orthographic projection of a rotating 3D domain. Depth determines back-to-front draw order.
 function P(x,v,z){
  x=(x-.5)*width;z=(z-.5)*depth;
  const horizontal=cx*x+sx*z,away=-sx*x+cx*z;
  return [w/2+horizontal*scale,h*.48+(away*se-(v-.50)*alt*ce)*scale,away]
 }
 const xnear=sx<=0?1:0,znear=cx>=0?1:0;
 const ordered=arr=>arr.sort((a,b)=>a[2]-b[2]);
 const seq=(n,axis)=>Array.from({length:n},(_,i)=>axis>0?i:n-i-1);
 for(let i=0;i<=12;i++)path([P(i/12,0,0),P(i/12,0,1)],grid,.8);
 for(let j=0;j<=8;j++)path([P(0,0,j/8),P(1,0,j/8)],grid,.8);
 const T=mode===0?d.terrain.length:0,n=T?d.terrain[0].length:0;
 if(mode===0){
  const pts=d.terrain.map((row,i)=>row.map((v,j)=>P(i/(T-1),clamp((v+50)/50),j/(n-1))));
  const cells=[];
  for(let i=0;i<T-1;i++)for(let j=0;j<n-1;j++)cells.push([i,j,pts[i][j][2]]);
  const inside=(a,b,p)=>((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))>=0;
  let foremost=null;
  for(const [i,j] of ordered(cells)){
   const v=d.terrain[i][j],v2=d.terrain[i+1][j+1],shade=(v+v2)/2;
   const col=energy(shade*.91-6.5);
   const quad=[pts[i][j],pts[i+1][j],pts[i+1][j+1],pts[i][j+1]];
   if(pointer){
    const side=inside(quad[0],quad[1],pointer);
    if(inside(quad[1],quad[2],pointer)===side&&inside(quad[2],quad[3],pointer)===side&&inside(quad[3],quad[0],pointer)===side)foremost=[i,j];
   }
   path(quad,col,1,col);
   path([quad[0],quad[3]],'rgba(127,213,255,.59)',tiny?.6:.85);
   path([quad[0],quad[1]],'rgba(122,212,255,.32)',.72);
  }
  let ridge=d.terrain.map((row,i)=>pts[i][findPeak(row)]);
  c.shadowBlur=9;c.shadowColor='#f6ac49';path(ridge,gold,2.25);c.shadowBlur=0;
  if(foremost){
    const [ii,jj]=foremost;
    for(const i of [ii,ii+1])for(const j of [jj,jj+1])at(pts[i][j],()=>fieldLabel(i,j));
  }else if(pointer)for(let i=0;i<T;i++)for(let j=0;j<n;j++)at(pts[i][j],()=>fieldLabel(i,j));
  const ends=[P(xnear,0,0),P(xnear,0,1)];
  if(!tiny&&abs(sx)>.25&&abs(cx)>.42){
   ends.forEach((pt,k)=>label((k?'＋':'−')+'400 mHz',pt[0]+(cx*(xnear-.5)>0?15:-15),pt[1]-13,muted,12));
  }
 }else if(mode<3){
  const area=mode===1,base=area?d.window-600:600;
  for(let j of seq(2,cx)){
   const z=j?.78:.22;
   const ser=area?d.peaks[j].envelope:j?d.track:d.ref;
   const pts=[];
   for(let i=0;i<ser.length;i++) {
    if(ser[i]===null)continue;
    const a=area?ser[i][0]:i+d.offset;
    const value=area?clamp((ser[i][1]+.2)/1.2):clamp((ser[i]+65)/130);
    const p=P(a/base,value,z);pts.push(p);at(p,()=>area?peakLabel(i,j):seriesLabel(i));
   }
   let color=j?gold:blue;
   let g=c.createLinearGradient(0,h*.15,0,h*.88);
   g.addColorStop(0,j?'#f5b65e72':'#49a0ed88');g.addColorStop(1,'#0f2e4d0f');
   path([P(0,0,z),...pts,P(1,0,z)],null,0,g);
   path(pts,color,area?1.19:2.05);
   if(area){
    let b=d.peaks[j],p=P(b.time/base,(b.r+.2)/1.2,z);
    dot(p[0],p[1],4.4,color);path([p,P(b.time/base,0,z)],color,1,false,[3,4]);
    label(b.r.toFixed(3),p[0],p[1]-16,color)
   }
  }
 }else{
  for(let i of seq(6,-sx)){
   let x=(i+.5)/6,dh=d.snr[i]/60,xl=x-.052,xr=x+.052;
   const front=znear?.78:.22,back=1-front,side=xnear?xr:xl;
   const col=available(i)?blue:'#9fa4bc';
   const gradient=c.createLinearGradient(0,P(x,dh,front)[1],0,P(x,0,front)[1]);gradient.addColorStop(0,available(i)?'#459ddd':'#657488');gradient.addColorStop(1,'#102e4d');
   path([P(xl,0,front),P(xr,0,front),P(xr,dh,front),P(xl,dh,front)],'#4a87b5',.8,gradient);
   path([P(side,0,front),P(side,0,back),P(side,dh,back),P(side,dh,front)],'#4786b9',.9,'#194873');
   path([P(xl,dh,front),P(xr,dh,front),P(xr,dh,back),P(xl,dh,back)],col,.8,col);
   let pt=P(x,dh,.5);at(pt,()=>qualityLabel(i));
   if(abs(cx)>.52){label(d.snr[i].toFixed(1),pt[0],pt[1]-18,ice,13);let foot=P(x,0,znear);label('h'+(i+1),foot[0],foot[1]+15,muted,12)}
  }
  path([P(0,10/60,znear),P(1,10/60,znear)],gold,1.3,false,[4,4])
 }
 if(mode!==3&&abs(cx)>.35){
  let count=tiny||abs(cx)<.7?2:4;
  for(let i=0;i<=count;i++){
   const p=P(i/count,0,znear);
   label(mode===1?round(48*i/count)+' h':time(600*i/count),p[0],p[1]+17,muted,12)
  }
 }
}
function readout(){
 tip.hidden=true;
 if((!pointer&&focus==null)||!hit.length)return;
 let which=0,dist=Infinity;
 if(focus!=null)which=round(focus*(hit.length-1));
 else hit.forEach((pt,i)=>{
  const x=pt[0]-pointer[0],y=pt[1]-pointer[1],dis=x*x+(is3||mode===0?1:mode===3?0:.004)*y*y;
  if(dis<dist){dist=dis;which=i}
 });
 const [x,y,fn]=hit[which];
 if(is3&&dist>4900&&focus==null)return;
 if(!is3&&mode!==0)path([[x,42],[x,h-42]],'#b9d7f6a0',1,false,[3,3]);
 dot(x,y,5,'#06121e');dot(x,y,3,gold);
 tip.textContent=fn();tip.hidden=false;
 const width=tip.offsetWidth,height=tip.offsetHeight;
 tip.style.top=clamp(y-height-11,2,h-height-2)+'px';
 tip.style.left=clamp(x+width+18<w?x+13:x-13-width,1,w-width-1)+'px';
}
function draw(){
 pending=0;if(!near)return;w=graph.clientWidth;h=graph.clientHeight;tiny=w<480;
 if(w<2||h<2)return;
 const px=window.ENFQuality.pixels(w,h,true);
 if(canvas.width!==round(w*px)||canvas.height!==round(h*px)){canvas.width=round(w*px);canvas.height=round(h*px)}
 c.setTransform(px,0,0,px,0,0);c.clearRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
 hit=[];
 if(is3)space();else flat();readout()
}
function loc(e){let rect=canvas.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top]}
canvas.onpointerdown=e=>{
 const p=loc(e);pointer=p;focus=null;
 if(is3){canvas.setPointerCapture(e.pointerId);drag={p,yaw,elev}}
 redraw();
};
canvas.onpointermove=e=>{
 const p=loc(e);focus=null;
 if(drag){
   const dx=p[0]-drag.p[0],dy=p[1]-drag.p[1];
   if(abs(dx)+abs(dy)>3){
    drag.moved=true;pointer=null;yaw=drag.yaw+dx*4.1/w;elev=clamp(drag.elev+dy*2/h,.12,1.3)
   }
 }else pointer=p;
 redraw();
};
canvas.onpointerup=e=>{if(drag&&!drag.moved)pointer=loc(e);drag=null;redraw()};
canvas.onpointerleave=e=>{if(!drag&&e.pointerType!=='touch'){pointer=null;redraw()}};
canvas.onpointercancel=()=>{drag=pointer=null;redraw()};
canvas.onblur=()=>{focus=pointer=null;redraw()};
canvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','Escape'].includes(e.key))return;
 e.preventDefault();pointer=null;
 if(e.key==='Home')return switchPlot(true);
 if(e.key==='Escape'){focus=null;redraw();return}
 if(is3){
  if(e.key==='ArrowLeft')yaw-=.13;if(e.key==='ArrowRight')yaw+=.13;
  if(e.key==='ArrowUp')elev=clamp(elev+.09,.12,1.3);if(e.key==='ArrowDown')elev=clamp(elev-.09,.12,1.3)
 }else{
  let k=mode===0?65:1;
  if(mode===0&&['ArrowUp','ArrowDown'].includes(e.key))k=1;
  let sign=e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1;
  focus=focus==null?(sign>0?0:1):clamp(focus+k*sign/(hit.length-1))
 }
 redraw()
};
tabs.forEach((btn,i)=>{btn.onclick=()=>{mode=i;is3=i===0||i===3;switchPlot(true)}});
$('is3').onclick=()=>{is3=true;switchPlot(false)};
$('is2').onclick=()=>{is3=false;switchPlot(false)};
$('restore').onclick=()=>switchPlot(true);
$('sample').onchange=e=>{d=cases[+e.target.value];info();switchPlot(false)};
$('download').onclick=()=>{
 const blob=new Blob([JSON.stringify(d,null,2)],{type:'application/json;charset=utf-8'});
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='enf-'+d.start.slice(11).replaceAll(':','')+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
};
new ResizeObserver(redraw).observe(graph);info();switchPlot(true);
})();
