window.ENFWorld=function(A){
 'use strict';
 const {c,state:g,cos,sin,PI,tau,rad,abs,min,max,round,floor,clamp,mix,ease,ice,blue,amber,dim,night,path,dot,glow,ring,text,wire,pulse,curve,rand}=A;
 const data=window.ENF_GEO,mask=atob(data.land),height=atob(data.heights);
 function unit(lon,lat){
  let u=lon*rad,v=lat*rad;return [cos(v)*sin(u),sin(v),cos(v)*cos(u)]
 }
 const coasts=[];
 const light=window.ENFQuality.compact();
 const skip=light?3:1;
 let total=0;
 for(let j=0;j<mask.length;j++){
  let v=mask.charCodeAt(j);while(v){total++;v&=v-1}
 }
 const dots=new Float32Array(Math.ceil(total/skip)*4);
 let index=0,land=0;
 const sx=new Float32Array(720),cx=new Float32Array(720);
 for(let i=0;i<720;i++){const lon=(i*.5-179.75)*rad;sx[i]=sin(lon);cx[i]=cos(lon)}
 for(let j=0;j<360;j++){
  const lat=(89.75-j*.5)*rad,cv=cos(lat),sv=sin(lat);
  for(let i=0;i<720;i++){
   if(!(mask.charCodeAt(90*j+(i>>3))&(128>>(i%8))))continue;
   if(land++%skip)continue;
   dots[index++]=cv*sx[i];dots[index++]=sv;dots[index++]=cv*cx[i];dots[index++]=rand()
  }
 }
 for(const line of data.shore){
  const part=[];
  for(let i=0;i<line.length;i+=2)part.push(unit(line[i]/10,line[i+1]/10));
  coasts.push(part);
 }
 const graticules=[];
 for(let lat=-75;lat<=75;lat+=15)graticules.push(curve(144,u=>unit(u*360,lat)));
 for(let lon=-180;lon<180;lon+=15)graticules.push(curve(75,u=>unit(lon,u*180-90)));
 const globeTW=unit(120.96,23.67);
 function earth(){
  const {p,t,dx,dy,compact}=g,enter=ease(1.18,2,p),fly=ease(2.18,2.80,p);
  const r=244*(1+fly*1.1);
  const longitude=g.longitude-360*round(g.longitude/360);
  const lon=mix(166-39*enter+longitude+sin(t*.16)*4-dx*3,121,fly)*rad;
  const lat=mix(15+g.latitude+dy*2,23.65,fly)*rad;
  const si=sin(lon),co=cos(lon),sl=sin(lat),cl=cos(lat);
  const hit=p=>{
   let x=p[0]*co-p[2]*si,v=p[2]*co+p[0]*si;
   return [x*r,(v*sl-p[1]*cl)*r,v*cl+p[1]*sl]
  };
  c.save();
  const atm=c.createRadialGradient(0,0,r*.91,0,0,r*1.24);
  atm.addColorStop(0,'#2d84dd00');atm.addColorStop(.29,'#3292ec58');atm.addColorStop(.4,'#2a81d82d');atm.addColorStop(1,'#1a73d600');
  dot(0,0,r*1.24,atm);
  const sea=c.createRadialGradient(-r*.48,-r*.48,0,0,0,r);
  sea.addColorStop(0,'#124474');sea.addColorStop(.4,'#0b2a51');sea.addColorStop(.9,'#041930');sea.addColorStop(.977,'#10355d');sea.addColorStop(1,'#4a96c688');
  dot(0,0,r,sea);
  c.save();c.beginPath();c.arc(0,0,r,0,tau);c.clip();
  function sphereLines(fragments,color,width,opacity){
   c.save();c.beginPath();c.strokeStyle=color;c.lineWidth=width;c.globalAlpha*=opacity;
   for(const part of fragments){
    let last=false;
    for(const v of part){
     let [x,y,z]=hit(v);
     if(z<0){last=false;continue}
     if(last)c.lineTo(x,y);else c.moveTo(x,y);last=true
    }
   }
   c.stroke();c.restore()
  }
  sphereLines(graticules,'#7ac7ff',.9,.23);
  c.save();const base=c.globalAlpha,step=compact&&!light?8:4;
  c.fillStyle='#82cdff';
  for(let i=0;i<dots.length;i+=step){
   let x=dots[i]*co-dots[i+2]*si,v=dots[i+2]*co+dots[i]*si;
   const z=v*cl+dots[i+1]*sl;if(z<.012)continue;
   let y=v*sl-dots[i+1]*cl,n=dots[i+3];
   let size=(light?2.25:compact?2:1.38)*(.65+z*.42+n*.42)*(1+fly*.75);
   c.globalAlpha=base*(.28+.47*z)*(.44+.56*n);
   c.fillRect(x*r-size*.5,y*r-size*.5,size,size)
  }
  c.restore();sphereLines(coasts,'#9cdfef',1,.67);
  const nightshade=c.createLinearGradient(-r*.7,-r*.55,r*.89,r*.45);
  nightshade.addColorStop(0,'#118eea0c');nightshade.addColorStop(.47,'#00142e07');nightshade.addColorStop(1,'#000711df');dot(0,0,r,nightshade);
  c.restore();
  ring(0,0,r,'#addefd',.8,1.6);ring(0,0,r*1.023,'#80caff',.19,1);
  ring(0,0,r*1.08,'#78b9ff',.18,1);
  ring(0,0,r*1.08,amber,.85,2,1,0,t*.16-.7,t*.16-.51);
  for(let j=0;j<3;j++){
   const a=t*.17+j*2.04,b=.15+j*.093,tilt=-.42+j*.25;
   const orbit=u=>[r*1.29*(cos(u)*cos(tilt)-sin(u)*b*sin(tilt)),r*1.29*(cos(u)*sin(tilt)+sin(u)*b*cos(tilt))];
   const pts=curve(128,u=>orbit(PI*u));
   path(pts,j===2?amber:blue,1,j===2?.46:.32);
   if(sin(a)>0)dot(...orbit(a),2.5,j===2?amber:ice)
  }
  const [tx,ty,z]=hit(globeTW);
  if(z>0){
   let phase=(t*.4)%1;
   ring(tx,ty,7+phase*26,amber,1-phase,1.6);ring(tx,ty,11,amber,.77,1);pulse(tx,ty,1,4.2);
   if(fly<.55){
    const sign=tx>100?-1:1,offset=compact?90:68;
    const yy=ty<-120?ty+offset:ty-offset;
    path([[tx,ty],[tx+sign*53,yy],[tx+sign*128,yy]],amber,1.1,.8);
    text('台灣',tx+sign*94,yy-18,amber,18)
   }
  }
  c.restore()
 }
 const tw=data.tw,outline=[];
 for(let i=0;i<tw.length;i+=2)outline.push([tw[i],tw[i+1]]);
 const terrain=[];
 for(let j=0;j<177;j++){
  const row=[];
  for(let i=0;i<101;i++){
   const v=height.charCodeAt(101*j+i);
   if(v)row.push([120+i*.02,25.36-j*.02,v-1]);
  }
  if(row.length)terrain.push(row)
 }
 const city=[
 ['台北',121.54,25.05,1,-25],['新竹',120.96,24.81,-1,-26],['台中',120.67,24.15,-1,-9],['台南',120.22,22.99,-1,-4],
 ['高雄',120.32,22.63,-1,23],['花蓮',121.60,23.98,1,-2],['台東',121.14,22.76,1,20]
 ];
 const landCanvas=document.createElement('canvas');
 let landKey='';
 function taiwan(){
  const {p,t,dx,dy,compact}=g;
  const enter=ease(2.23,2.81,p),zoom=ease(3.2,3.8,p);
  const angle=g.spin+round(dx*70)/1000-.27*(1-enter)+zoom*.32;
  const tilt=.65+g.tip+round(dy*50)/1000+.31*(1-enter);
  const s=(compact?167:180)*(.65+.35*enter)*(1+zoom*1.9);
  let ca=cos(angle),sa=sin(angle),st=sin(tilt),ct=cos(tilt);
  function proj(lon,lat,up=0){
   const x=(lon-121)*.917,y=23.61-lat;
   let v=y*ca+x*sa;
   const scale=s*3.85/(3.85-v*.24*st-up*.19*ct);
   return [(x*ca-y*sa)*scale,(v*ct-up*st)*scale]
  }
  c.save();
  const focus=proj(120.67,24.15);
  c.translate(-focus[0]*zoom,-focus[1]*zoom);
  const line=outline.map(a=>proj(...a));
  glow(0,0,330,'#1f64b2',.42);
  for(let j=-5;j<=5;j++){
   path([proj(119,23.6+j*.37,-.2),proj(123,23.6+j*.37,-.2)],blue,.8,.11);
   path([proj(121+j*.38,21.55,-.2),proj(121+j*.38,25.64,-.2)],blue,.8,.11)
  }
  for(let j=1;j<=3;j++)ring(0,5,141+j*65,blue,.15,1,.64,angle);
  // Cache the relief independently of the moving pulses when the view is still.
  function relief(ctx){
  const stroke=(pts,col,lw,a,fill)=>path(pts,col,lw,a,fill,ctx);
  for(let layer=10;layer>=1;layer--)stroke(outline.map(v=>proj(...v,-layer*.017)),layer===10?blue:'#175789',.95,layer===10?.72:.75,'#082242');
  stroke(line,blue,2,.92,'#0e4267');
  const last=new Map();
  for(const row of terrain){
   let strip=[],heights=[],prev;
   function drawStrip(){
    if(strip.length<2)return;
    const col=ctx.createLinearGradient(strip[0][0]-1,0,strip[strip.length-1][0]+1,0);
    for(let i=0;i<heights.length;i+=2){
     let m=heights[i];col.addColorStop(i/(heights.length-1),m>140?'#b6edff':m>75?'#75ceff':m>25?'#4dace9':'#2885c0')
    }
    const base=strip.map(pt=>[pt[0],pt[1]+6]).reverse();
    stroke([...strip,...base],null,0,.95,'#0b3151');
    stroke(strip,col,1.28,.93);
   }
   for(const [lon,lat,v] of row){
    if(prev&&lon-prev>.032){drawStrip();strip=[];heights=[]}
    const pt=proj(lon,lat,v*.00143);
    strip.push(pt);heights.push(v);prev=lon;
    const past=last.get(lon);
    if(past&&abs(past[1]-pt[1])<12)stroke([past,pt],blue,.63,.58);
    last.set(lon,pt)
   }
   drawStrip()
  }
  stroke(line,'#8ce8ff',1.75,.89);
  }
  if(enter===1&&!zoom&&!g.drag){
   const size=round(760*min(g.ratio*g.s*1.25,2.24));
   const key=[angle,tilt,s,size].join('/');
   if(landKey!==key){
    if(landCanvas.width!==size||landCanvas.height!==size)landCanvas.width=landCanvas.height=size;
    const layer=landCanvas.getContext('2d');
    layer.setTransform(size/760,0,0,size/760,size/2,size/2);
    layer.clearRect(-380,-380,760,760);
    layer.lineCap=layer.lineJoin='round';relief(layer);landKey=key;
   }
   c.drawImage(landCanvas,-380,-380,760,760);
  }else relief(c);
  const pts=city.map(a=>proj(a[1],a[2],.038));
  const phase=(t*.47)%1;
  for(const [a,b] of [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,4],[5,2],[3,6]]){
   const start=pts[a],end=pts[b],height=abs(start[1]-end[1])*.13+15;
   const route=curve(40,u=>[mix(start[0],end[0],u)-sin(PI*u)*15,mix(start[1],end[1],u)-sin(PI*u)*height]);
   wire(route,.83,1.6);dot(...route[floor(phase*40)],2.2,'#fff5c8')
  }
  pts.forEach(([x,y],i)=>{
   pulse(x,y,1,4.4);ring(x,y,7+phase*20,amber,(1-phase)*.95,1.2);
   if(zoom>.3)return;
   const side=city[i][3],X=side*(compact?238:249),Y=y+city[i][4];
   path([[x,y],[x+side*30,Y],[X-side*13,Y]],'#88c6ee',1,.85);
   text(city[i][0],X,Y,ice,17,side===1?'left':'right')
  });
  c.restore()
 }
 return {earth,taiwan}
};
