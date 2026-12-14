window.ENFLabArt=function(canvas,g){
 'use strict';
 const c=canvas.getContext('2d'),{PI,sin,cos,abs,min,max,floor,ceil,round,sqrt}=Math,tau=2*PI;
 const blue='#71c6ff',gold='#ffcc79',mint='#87edca',red='#ff817c',ice='#e5f5ff',dim='#9bbbd8';
 const clamp=(a,l=0,h=1)=>max(l,min(h,a)),mix=(a,b,t)=>a+(b-a)*t;
 const ease=(a,b,t)=>{let u=clamp((t-a)/(b-a));return u*u*(3-2*u)};
 const curve=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n,i));
 let scale=1,t=0,w=0,h=0,compact=false;
 function path(pts,col,width=1,alpha=1,fill){
  const a=c.globalAlpha;c.globalAlpha*=clamp(alpha);
  c.beginPath();c.moveTo(...pts[0]);
  for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(width){c.strokeStyle=col;c.lineWidth=width;c.stroke()}
  c.globalAlpha=a
 }
 function dot([x,y],r,col,alpha=1){
  const a=c.globalAlpha;c.globalAlpha*=clamp(alpha);
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.fill();c.globalAlpha=a
 }
 function glow([x,y],radius,col,a=1){
  const bg=c.createRadialGradient(x,y,0,x,y,radius);
  bg.addColorStop(0,col);bg.addColorStop(.34,col+'52');bg.addColorStop(1,col+'00');
  dot([x,y],radius,bg,a)
 }
 function bead(p,color=gold,r=4,a=1){glow(p,7*r,color,.53*a);dot(p,r,color,a);dot(p,r*.53,'#fffcde',a)}
 function wire(p,col=gold,f=1,a=1){
  path(p,col,14*f,a*.05);path(p,col,6*f,a*.2);path(p,col,2.1*f,a)
 }
 function text(str,x,y,col=ice,size=16,align='center',mono=false){
  if(c.globalAlpha<=.5)return;
  c.save();c.globalAlpha*=ease(.5,.79,c.globalAlpha);c.font=(mono?'500 ':'500 ')+max((compact?11:12)/scale,size)+'px '+(mono?'Consolas,monospace':'"Noto Sans TC","Microsoft JhengHei",sans-serif');
  c.textAlign=align;c.textBaseline='middle';c.lineWidth=4;c.strokeStyle='#05132abf';c.strokeText(str,x,y);
  c.fillStyle=col;c.fillText(str,x,y);c.restore()
 }
 const time=s=>String(floor(s/60)).padStart(2,'0')+':'+String(floor(s%60)).padStart(2,'0');
 const stars=curve(window.ENFQuality.compact()?176:399,(u,i)=>[sin(i*931.32)*.5,cos(i*125.73)*.5,(i*.618033)%1]);
 const ring=(r,start=0,end=tau,y=.999,rot=0)=>curve(142,u=>{
  const a=start+u*(end-start),x=r*cos(a),z=r*sin(a)*y;
  return [x*cos(rot)-z*sin(rot),z*cos(rot)+x*sin(rot)]
 });
 function surface(blend){
  const cut=ENF_LAB.cuts[g.cut],mesh=cut.mesh,hot=g.cut===1,mark=g.point?cut.peak:300;
  const open=g.gap*ease(-.59,-.015,g.p),turn=.32+g.mx*.07+sin(t*.38)*.014,tilt=.47+g.my*.078;
  const sx=sin(turn),cx=cos(turn),sy=sin(tilt),cy=cos(tilt);
  function P(u,z,e,side){
   let X=(u-.5)*542+side*open*26,Z=(z-.5)*258;
   const part=side*open;
   const y=e*145+part*9,depth=X*sx+Z*cx;
   const k=1530/(1530-depth*.58);
   return [k*(X*cx-Z*sx),k*(depth*sy+(68-y)*cy)-1]
  }
  const elev=(i,j)=>clamp((mesh[i][j]+49)/49);
  const at=(u,j)=>round(clamp(u)*(mesh.length-1));
  glow([0,0],306,'#186ec7',.16);
  for(let side of [-1,1]){
   let a=side===-1?0:.5,b=a+.5;
   const steps=compact?37:67,pts=[];
   for(let i=0;i<=steps;i++){
    const u=mix(a,b,i/steps),row=at(u),amp=mesh[row];
    const ridge=amp.indexOf(max(...amp));
    pts.push(P(u,ridge/56,elev(row,ridge),side));
    const line=curve(56,(z,j)=>P(u,z,elev(row,j),side));
    const floorPoly=[P(u,0,0,side),...line,P(u,1,0,side)];
    const tint=c.createLinearGradient(0,line[ridge][1],0,line[0][1]+74);
    tint.addColorStop(0,'#498cbb');tint.addColorStop(.28,'#155186');tint.addColorStop(1,'#071831');
    path(floorPoly,null,0,.88,tint);path(line,i%5?blue:ice,i%5?.85:1.2,i%5?.65:.78);
    if(i>0){
     const prev=u-.5/steps;
     for(let j=0;j<=56;j+=compact?5:3)path([P(prev,j/56,elev(at(prev),j),side),line[j]],blue,.8,.53)
    }
    if(hot&&((side<0&&i===steps)||(side>0&&i===0))){
     path(floorPoly,red,1.15,.53*open,'#a5363f');wire(line,red,1,.95*open)
    }
   }
   wire(pts,gold,1.18);
   const q=(t*.11+.34)%1;
   bead(pts[round(q*steps)],gold,3.4);
   path([P(a,1,0,side),P(b,1,0,side)],blue,1.2,.73)
  }
  const u=mark/600,side=u>.5?1:0,focus=P(u,.5,1.06,side);
  const col=g.point?gold:hot?red:blue;
  const slit=[P(u,0,1.27,side),P(u,1,1.27,side),P(u,1,0,side),P(u,0,0,side)];
  path(slit,col,1.3,.52,col+'44');wire([slit[0],slit[1]],col,.9);
  const left=clamp(focus[0],-228,218);
  path([focus,[focus[0],-155],[left,-174]],col,1.3,.86);bead(focus,col,5);
  text((g.point?'分數最高':hot?'已知接點':'對照位置')+'   '+time(mark),left,-201,col,20);
  const labelLeft=P(0,1,0,-1),labelRight=P(1,1,0,1);
  text('00:00',labelLeft[0]+3,labelLeft[1]+27,dim,16,'left',true);
  text('10:00',labelRight[0],labelRight[1]+30,dim,16,'right',true);
  text('頻譜能量  /  10 min',-222,205,dim,15,'center',true)
 }
 function experiment(){
  const exp=ENF_LAB.voice,run=exp.runs[g.strength],lev=g.strength/14;
  const slant=.074+g.mx*.035,depth=49+g.my*8;
  for(let part=0;part<2;part++){
   const y=part?114:-110,ink=part?gold:blue,track=part?run.dp:run.single[g.solo];
   function P(u,value,z=0){const x=(u-.5)*536+(z-.5)*56;return [x,y+x*slant-(z-.5)*depth-value*.173]}
   const plane=[P(0,0,1),P(1,0,1),P(1,0,0),P(0,0,0)];
   path(plane,ink,1,.54,part?'#2e2e32':'#0b3455');
   for(let j=0;j<=12;j++)path([P(j/12,0,0),P(j/12,0,1)],ink,.9,.28);
   for(let j=0;j<=4;j++)path([P(0,0,j/4),P(1,0,j/4)],ink,.8,.17);
   const graph=(values,z)=>values.map((v,i)=>P(i/(values.length-1),v,z));
   for(let j=0;j<8;j++)path(graph(track,j/7),ink,.85,.15);
   const line=graph(track,.5);
   path(graph(exp.truth,.5),ice,4.8,.72);
   wire(line,ink,1.03);
   const scan=(t*.09+.36)%1,at=round(scan*(line.length-1));
   path([P(scan,0,0),P(scan,0,1)],ice,1.1,.7);bead(line[at],ink,4);
   for(let i=0;i<lev*320;i++){
    const u=(i*.6134+t*.067)%1,j=round(u*(line.length-1)),v=.5+.5*sin(i*22.3+t*.3);
    const [a,b]=P(u,track[j],v);
    dot([a,b+sin(i*7.4+t*1.37)*19],1.1,ink,.56)
   }
   text(part?'六頻帶  /  動態規劃':'單頻帶  /  '+(g.solo+1)*60+' Hz',-286,y-110,ink,18,'left');
  }
  text('白線  ·  線圈參考',288,-220,ice,16,'right');
  text('00:00',-286,220,dim,16,'left',true);text('02:00',282,220,dim,16,'right',true);
  text('基頻偏差 ±400 mHz',0,222,dim,15,'center',true)
 }
 function dial(){
  const running=g.mode==='busy',success=g.mode==='ok',end=success||g.mode==='reject';
  const col=success?mint:g.mode==='reject'?'#ffb084':gold;
  const radius=compact?118:123;
  const angle=running?1.3*t:.32*t;
  const at=(a,r)=>[r*cos(a),r*sin(a)];
  glow([0,0],248,'#167bd6',.36);
  for(let side of [-1,1]){
   c.save();c.scale(side,1);
   const span=compact?218:229;
   const band=(u,z)=>[119+u*span,Math.pow(sin(u*PI),.91)*(66*sin(u*10+z*2.9-1.4*t+side)+26*sin(16*u+z*3.5-t))+(z-.5)*14*sin(u*PI)];
   const waves=compact?20:34;
   for(let j=0;j<=waves;j++){
    const z=j/waves;
    path(curve(compact?72:109,u=>band(u,z)),j===6?ice:blue,j===6?1.5:.87,j===6?.84:.19+z*.2)
   }
   const thread=curve(152,u=>[120+u*(span-1),47*sin(u*9+side*.7+t*1.65)*sin(u*PI)]);
   wire(thread,col,.86);
   for(let i=0;i<7;i++){
    let u=1-(i/7+t*(running?.43:.12))%1;
    const q=thread[round(u*152)];
    if(i%3===0)bead(q,col,2.6);else dot(q,1.8,col)
   }
   c.restore()
  }
  // Project three rings from different planes. Their back arcs go behind the clock face.
  const project=(a,j)=>{
   const r=166+j*17,tilt=.48+j*.22+.11*sin(t*.48+j),yaw=.36+sin(t*.3)*.19+j*.84;
   const x=r*cos(a),y=r*sin(a)*cos(tilt),z=r*sin(a)*sin(tilt),pers=650/(650-z);
   return [(x*cos(yaw)-y*sin(yaw))*pers,(x*sin(yaw)+y*cos(yaw))*pers,z]
  };
  function orbits(front){
   for(let j=0;j<3;j++){
    const points=curve(123,u=>project(u*PI+(front?0:PI),j));
    path(points,blue,j?1.1:1.45,front?.38:.26);
    const a=(angle*(1+j*.21)+j*2.08+.3)%tau,p=project(a,j);
    if(running){
     const ink=j===1?gold:blue;
     for(let k=0;k<32;k++){
      const arc=a-(32-k)*.037,tail=project(arc,j);
      if((tail[2]>=0)!==front)continue;
      const next=project(arc+.038,j),r=650/(650-tail[2]);
      path([tail,next],ink,2*r,(k+1)/35);
      path([tail,next],ink,7*r,(k+1)/245)
     }
     for(let k=0;k<44;k++){
      const point=project(k*tau/44+angle*.23,j);
      if((point[2]>=0)===front)dot(point,1.25+point[2]/330,ink,.52)
     }
    }
    if((p[2]>=0)===front)bead(p,j===1?col:blue,(front?3.6:2.5)*(running?1.5:1),.94)
   }
  }
  orbits(false);
  const glass=c.createRadialGradient(-32,-60,0,0,0,radius);
  glass.addColorStop(0,'#184d7a');glass.addColorStop(.5,'#0b2c4b');glass.addColorStop(.92,'#051b34');glass.addColorStop(1,'#103961');
  dot([0,0],radius,glass);
  for(let j=0;j<10;j++)path(curve(147,u=>at(u*tau,radius+5*sin(u*6*tau+t+j*.39)+4*cos(3*u*tau-t*.71))),blue,.84,.22);
  orbits(true);
  if(running){
   // Keep the time legible as the orbital sweeps pass in front of the dial.
   glow([0,0],110,'#061b34',.95);
   const head=angle*1.5-PI/2;
   path(ring(radius-22,head-1.12,head),col,2.1,.88);
   bead(at(head,radius-22),col,3.5)
  }
  for(let j=0;j<120;j++){
   const a=tau*j/120,major=j%10===0;
   path([at(a,radius+11),at(a,radius+(major?25:16))],major?col:blue,major?1.7:1,major?.9:.49)
  }
  path(ring(radius+30),blue,1.1,.34);path(ring(radius-16),blue,.92,.43);
  const sweep=angle-PI*.5;
  if(!end){
   for(let i=0;i<30;i++)path(ring(radius+30,sweep-(30-i)*.05,sweep-(29-i)*.05),col,2.6,(i+1)/30);
   bead(at(sweep,radius+30),col,4.9);
   path([at(sweep,80),at(sweep,134)],col,1.5,.83)
  }else{
   path(ring(radius+30),col,2.25,.91);bead([0,-radius-30],col,5)
  }
  const stamp=success?g.result.time.slice(11):running?time(g.elapsed):end?'— : —':'60 Hz';
  const desc=success?g.result.time.slice(0,10):running?'已用時間':end?'未能定位':'電網時鐘';
  text(desc,0,-48,ice,17);
  text(stamp,0,0,col,success?33:41,'center',true);
  text(end?(success?'定位成功':'需要複查'):running?g.short:'等待錄音',0,48,ice,16);
  if(running||end){
   const y=211;
   for(let i=0;i<5;i++){
    const x=(i-2)*43,active=i<=g.phase;
    if(i<4)path([[x,y],[x+43,y]],active&&i<g.phase?col:blue,1,.5);
    dot([x,y],i===g.phase?5.6:3.2,active?col:blue,active?1:.38)
   }
  }else text('ENF   /   60 · 120 · 180 · 240 · 300 · 360 Hz',0,217,dim,14,'center',true)
 }
 function draw(){
  const W=canvas.clientWidth,H=canvas.clientHeight;
  if(!W||!H)return;
  w=W;h=H;compact=w<510;t=g.t;
  const ratio=window.ENFQuality.pixels(w,h);
  if(canvas.width!==round(w*ratio)||canvas.height!==round(h*ratio)){canvas.width=round(w*ratio);canvas.height=round(h*ratio)}
  scale=min(w/(compact?692:715),h/510);
  c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);c.lineCap='round';c.lineJoin='round';
  c.fillStyle=blue;
  for(let [x,y,k] of stars){c.globalAlpha=.13+.29*k*(.6+.4*sin(k*12+t));c.fillRect((.5+x*.98)*w+g.mx*6*k,(.5+y*.98)*h+g.my*6*k,k+.5,k+.5)}
  c.globalAlpha=1;c.translate(w/2,h/2);c.scale(scale,scale);
  const p=g.p,a=ease(.2,.82,p),b=ease(1.2,1.82,p),enter=ease(-.87,0,p);
  function layer(v,s,rot,fn){
   if(v<.002)return;c.save();c.globalAlpha=v;c.rotate(rot);c.scale(s,s);fn();c.restore()
  }
  layer((1-a)*(.18+.82*enter),.78+.22*enter+a*.16,.45*(1-enter)-a*.19,surface);
  layer(a*(1-b),.84+.16*a-.23*b,(1-a)*.22+b*.44,experiment);
  const release=g.static||g.mode==='busy'?0:ease(0,.51,g.release);
  layer(b*(1-release),.42+.58*b,(1-b)*.52,dial);
  if(release>0&&g.result?.ok){
   const trace=g.result.overlay;
   const factor=102/max(20,...trace.map(row=>max(abs(row[1]),abs(row[2]))));
   for(const col of [1,2]){
    const line=trace.map((row,i)=>{
     const u=i/(trace.length-1),a=PI*u+(col-1)*PI;
     return [mix(153*cos(a),574*(u-.5),release),mix(153*sin(a),75-factor*row[col],release)]
    });
    wire(line,col===1?blue:gold,col===1?2.2:1.1,release);
    bead(line[round(release*(line.length-1))],col===1?blue:gold,3.7,release)
   }
  }
  // Unwind the idle clock into the minute study below the lab.
  if(release>0&&!g.result){
   const series=ENF_DATA[0].track;
   for(const side of [1,-1]){
    const line=curve(148,u=>{
     const a=PI*u+(side<0?PI:0);
     return [mix(153*cos(a),546*(u-.5),release),mix(153*sin(a),53-series[round(592*u)]*1.3+side*(1-release)*45,release)]
    });
    wire(line,side>0?blue:gold,1.5,release*(side>0?1:.84));bead(line[round(release*148)],gold,4,release)
   }
  }
  // Carry the energy ridge through the two traces and wind them into the dial.
  const mode=p<0?0:p<1?1:2,k=[enter,a,b][mode],intensity=sin(PI*k);
  if(intensity>.002)for(let sign of [-1,1]){
   const points=curve(156,u=>{
    const x=(u-.5)*551,f=ENF_LAB.cuts[g.cut].track[round(u*592)],y=-f*1.33+x*.095;
    const arc=u*tau+sign*PI*.5;
    if(!mode)return [x,mix(-162+32*sin(u*11+t),y,k)];
    if(mode===1)return [x,mix(y,y*.66+sign*107,k)];
    return [mix(x,152*cos(arc),k),mix(y*.66+sign*107,152*sin(arc),k)]
   });
   wire(points,sign>0?gold:blue,1,intensity);bead(points[round(k*156)],gold,4,intensity)
  }
 }
 return draw
};
