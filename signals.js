window.ENFSignals=function(A){
 'use strict';
 const {c,state:g,cos,sin,PI,tau,rad,abs,min,max,round,floor,clamp,mix,ease,ice,blue,amber,dim,night,path,dot,glow,ring,text,wire,pulse,curve,rand}=A;
 const spray=Array.from({length:window.ENFQuality.compact()?3900:14500},()=>[rand(),rand(),rand()-.5,rand()]);
 function wave(u,z,t){
  const x=u-.5;
  let burst=.4+.6*(.5+.5*sin(12.1*x+sin(7*z+t*.82)+t*.9));
  const r=sin(16*x+5*z-t*1.26+.5*sin(26*x+5*z+t))+cos(24*x-3*z+t)*.32+sin(43*x+8*z-t)*.11;
  return (r*burst*145-23)*sin(PI*u)**.65
 }
 function voice(){
  let {p,dx,dy,t,probe,compact}=g;
  let lift=ease(5.13,5.79,p),T=t*(1-lift)+4*lift;
  const open=g.spread?1:probe?.88:0;
  const focus=probe?clamp(probe[0],-240,240):0;
  const offset=g.paused?open:g.openness??0;
  g.openness=mix(offset,open,.14);
  function field(x,z,j=0){
   let X=(x-.5)*768,Y=wave(x,z,T)+j*56,Z=(z-.5)*360;
   let ry=.31+dy*.13+lift*.49;
   let distance=Z*cos(ry)-Y*sin(ry),k=1040/(1040-distance);
   const hole=Math.exp(-((X-focus)**2)/(g.spread?41000:16000));
   Y=Y*cos(ry)+Z*sin(ry)+g.openness*hole*(z>.49?149:-149);
   const bands=(round(5*z)-2.5)*79;
   return [mix((X+dx*Z*.23)*k,(x-.5)*540,lift),mix(Y*k+15,bands+X*.10+Y*.10,lift)]
  }
  const track=curve(190,u=>[(u-.5)*698,17+23*sin(u*tau*2+t*.74)+10*cos(u*tau*3.5-t*.7)]);
  let N=compact?27:62,count=compact?min(3900,spray.length):spray.length;
  glow(0,20,350,'#1260bf',.29);
  for(let half=0;half<2;half++){
   if(half){
    wire(track,1,2.6);pulse(...track[round(190*((t*.13+.45)%1))],1,4);
   }
   for(let j=0;j<N/2;j++){
    let z=half*.5+j/N;
    const pts=curve(125,u=>field(u,z));
    if(half===1)path([...pts,...curve(125,u=>field(1-u,z+.036))],null,0,.24*(1-g.openness),'#041e49');
    path(pts,j%6===0?'#b5efff':'#4dadec',j%6===0?1.35:.76,.21+z*.22)
   }
   let base=c.globalAlpha;
   for(let j=half*count/2;j<(half+1)*count/2;j++){
    const [x,z0,f,b]=spray[j],z=z0*.5+half*.5;
    const [X,Y]=field(x,z,f*b);
    c.globalAlpha=base*(.36+.54*b);
    c.fillStyle=b>.78?'#c6ebff':b>.28?'#62bfff':'#3680de';
    const r=1+b*1.44+z*.6;
    c.fillRect(X,Y,r,r)
   }
   c.globalAlpha=base
  }
  if(!compact&&lift<.4){
   text('人聲',-278,-214,blue,15);
   text('電網訊號',235,207,amber,15)
  }
 }
 function layers(){
  const {p,t,dx,dy,data:d,band,compact}=g;
  const split=ease(5.24,5.91,p),merge=ease(6.21,6.79,p);
  const lineSlope=(.123+dx*.044)*(1-merge);
  const count=compact?150:296;
  const scale=band<0?.071:.097;
  function L(i,u,hz=0,v=0){
   let x=(u-.5)*495+(v-.5)*49;
   let y=(i-2.5)*79*split*(1-merge)+lineSlope*x+(.5-v)*27+6+dy*8;
   const z=(i-2.5)*.023*(1-merge);
   return [x*(1+z)+15,y-hz*scale-(band===i?4:0)]
  }
  for(let i=0;i<6;i++){
   const f=d.bands[i],chosen=band===i,ok=d.snr[i]>=10&&d.std[i]<=150;
   const color=chosen?amber:!ok?'#a1acc9':blue,shade=band<0||chosen?1:.25;
   const live=curve(count,(u,k)=>{
    const ix=round(u*(f.length-1)),[x,y]=L(i,u,f[ix],.52);
    return [mix(x,550*(u-.5),merge),mix(y,-d.track[ix]*2.28,merge)]
   });
   const panel=[L(i,0,0,1),L(i,1,0,1),L(i,1),L(i,0)];
   const back=c.createLinearGradient(...panel[0],...panel[1]);
   back.addColorStop(0,chosen?'#795126':'#0c4278');back.addColorStop(.76,'#102a4c');back.addColorStop(1,'#11253d');
   path(panel,color,chosen?1.85:1.1,.82*shade,back);
   for(let j=1;j<13;j++)path([L(i,j/13,0,0),L(i,j/13,0,1)],color,.7,.21*shade);
   for(let j=1;j<=5&&merge<.24;j++){
    const y=j/6;
    path(curve(count,u=>L(i,u,f[round(u*(f.length-1))],y)),color,.6,.24*shade)
   }
   path(live,color,chosen?2.45:1.6,shade);
   const t0=((t*.081+i*.12)%1);
   dot(...live[round(t0*count)],chosen?4:2.6,chosen?'#fff1b0':ice,shade);
   const [x,y]=L(i,0,0,.5);
   if(merge<.26&&split>.63)text('h'+(i+1),x-39,y,color,18,'center',true)
  }
  if(merge<.25)text(d.start.slice(11)+'   /   10 min',10,267,dim,15,'center',true)
 }
 function timeline(data,x1,x2,y,amp){
  const n=data.length;
  return data.map((v,i)=>[x1+(x2-x1)*i/(n-1),y-v*amp])
 }
 function trace(){
  const {p,t,data:d,method,dy,compact}=g,a=ease(6.21,6.79,p),b=ease(7.2,7.85,p);
  const depth=(1-a)*45;
  c.save();
  c.translate(0,dy*7*a);c.rotate(-b*.48);
  for(let j=0;j<11;j++)path([[-275+j*55,-160],[-275+j*55,160]],blue,1.05,.16);
  for(let j=-2;j<=2;j++){
   path([[-275,68.4*j],[275,68.4*j]],blue,1,j?.2:.56);
   if(!compact)text(-j*30,-294,68.4*j,dim,14,'right',true)
  }
  for(let j=0;j<2;j++){
   let series=j?d.track:d.fused;
   if(method&&j!==method-1)continue;
   const data=timeline(series,-275,275,(j-.5)*depth,2.28);
   const q=round(((.4+t*.044)%1)*(d.points-1));
   if(!j){
    path(data,blue,6,.88);dot(...data[q],5,ice)
   }else{wire(data,1,2.15);pulse(...data[q],1,3)}
  }
  text('00:00',-272,188,dim,15,'left',true);text('10:00',272,188,dim,15,'right',true);
  text('相對各自平均值的偏差（mHz）',0,compact?-187:-194,dim,15);
  if(method!==2)text('加權中位數',method?0:-116,239,blue,16);
  if(method!==1)text('動態規劃',method?0:116,239,amber,16);
  c.restore()
 }
 function tunnel(){
  const {p,t,data:d,hour,compact}=g;
  const travel=ease(8.28,9.54,p),end=ease(9.24,9.85,p);
  const shift=(travel*5.1+t*.19)%1;
  const color='#5ebeff';
  const arc=(a,r)=>[r*cos(a)+sin(a*3+t*.2)*r*.013,r*sin(a)];
  glow(0,0,240,'#1970dc',.45);glow(0,0,90,'#60bbff',.36);
  // Time slices are projected onto the walls of a cylindrical passage.
  for(let j=0;j<64;j++){
   let a=j*tau/64+t*.014;
   const line=curve(33,v=>arc(a+.44*(1-v),34+pow2(v)*650));
   path(line,color,j%4?1:1.65,j%4?.17:.36)
  }
  for(let i=16;i>=0;i--){
   const z=i+1-shift+.32;
   const r=630/z;
   if(r>690)continue;
   const alpha=min(1,r/150)*clamp((650-r)/150);
   ring(0,0,r,color,.51*alpha,1.6);
   ring(0,0,r+4,color,.19*alpha,.9);
   const j=clamp(hour+i-2,0,d.passages.length-1),v=d.passages[j][1];
   const track=curve(v.length-1,(u,k)=>arc(u*tau+z*.09,r*(1-v[k]*.0019)));
   path(track,'#98d6ff',1.5,alpha*.79);
   const start=.18*i-.37*t;
   ring(0,0,r+6,i%3?blue:amber,alpha,.95,1,0,start,start+.64);
   if(i<8)dot(...arc(start,r+6),2.6,ice,alpha);
  }
  const sample=d.passages[hour],ref=sample[1];
  const W=mix(compact?284:306,compact?283:309,end);
  c.save();
  const glass=c.createLinearGradient(-W,0,W,0);
  glass.addColorStop(0,'#06132100');glass.addColorStop(.13,'#061729e6');glass.addColorStop(.91,'#061729df');glass.addColorStop(1,'#06132100');
  c.fillStyle=glass;c.fillRect(-W-30,-121,W*2+60,242);
  const amp=mix(1.24,1.56,end),base=29*(1-end);
  path(timeline(ref,-W,W,-17*(1-end),amp),blue,2.3,.98*(1-end));
  wire(timeline(d.track,-W,W,base,amp));
  const scan=(t*.24+.42)%1,xi=(scan*2-1)*W;
  path([[xi,-86],[xi,86]],amber,1,.68);
  pulse(xi,base-d.track[round(scan*(d.points-1))]*amp,.9,3);
  c.globalAlpha*=1-ease(9.25,9.48,p);
  text('線圈  '+g.stamp,0,-163,ice,19);
  text('錄音  '+d.start.slice(11),0,162,amber,19);
  c.restore()
 }
 function pow2(x){return x*x}
 function ridge(d,k,w){
  // Unfold the aligned recording into the same frequency surface as the results.
  const yaw=-.38*k,elev=.46*k,width=w*1.6,depth=width*.403;
  const rows=d.terrain;
  const strands=rows.map((row,i)=>{
   const x=i/(rows.length-1)-.5,ix=round((x+.5)*(d.points-1));
   return row.map((value,j)=>{
    const z=(j/(row.length-1)-.5)*depth;
    const X=x*width*cos(yaw)+sin(yaw)*z,Z=-sin(yaw)*x*width+cos(yaw)*z;
    const y=Z*sin(elev)-(clamp((value+50)/50)-.5)*width*.257*cos(elev);
    return [mix(x*w*2,X,k),mix(-d.track[ix]*1.56,y+49,k)]
   })
  });
  for(let i=0;i<strands.length;i++)path(strands[i],blue,1,.55*k);
  for(let j=0;j<rows[0].length;j+=2)path(strands.map(row=>row[j]),blue,.9,.34*k);
  const pts=strands.map((row,i)=>row[rows[i].indexOf(max(...rows[i]))]);
  wire(pts,k,2.65);pulse(...pts[round((pts.length-1)*k)],k,4)
 }
 function lock(){
  const {p,t,data:d,compact,exit}=g,align=ease(9.24,9.85,p);
  const w=compact?283:309;
  c.save();c.globalAlpha*=1-exit;
  const r=206+sin(t*.7)*3;
  ring(0,0,r,blue,.28,1);ring(0,0,r+20,blue,.27,1);ring(0,0,r+47,blue,.14,1);
  for(let j=0;j<120;j++){
   let a=j*tau/120,R=r+20,L=j%10?6:17;
   path([[R*cos(a),R*sin(a)],[(R-L)*cos(a),(R-L)*sin(a)]],j%10?blue:amber,1.1,j%10?.29:.88)
  }
  ring(0,0,r+20,amber,.86,1.7,1,0,-PI*.94,-PI*.5);
  pulse(0,-r-20,1,4.1);
  const top=-17*(1-align),bot=29*(1-align),amp=mix(1.24,1.56,align);
  const width=mix(compact?284:306,w,align);
  path(timeline(d.ref,-width,width,top,amp),blue,5.8,.97);
  const wave=timeline(d.track,-width,width,bot,amp);
  wire(wave,1,2.55);pulse(...wave[round(((t*.071+.5)%1)*(wave.length-1))],1,3.5);
  c.globalAlpha*=ease(9.51,9.79,p);
  text(d.start.slice(0,10).replaceAll('-','.'),0,-156,ice,18,'center',true);
  text(d.start.slice(11),0,-109,amber,47,'center',true);
  text('4 / 4   軌跡一致',0,145,'#8fe7c7',18)
  c.restore();
  if(exit>0)ridge(d,exit,w)
 }
 return {voice,layers,trace,tunnel,lock}
};
