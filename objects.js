window.ENFObjects=function(A){
 'use strict';
 const {c,state:g,cos,sin,PI,tau,rad,abs,min,max,round,floor,clamp,mix,ease,ice,blue,amber,dim,night,path,dot,glow,ring,text,wire,pulse,curve,rand}=A;
 function overview(){
  let {p,t,dx,dy}=g;
  const fly=ease(1.16,1.77,p),open=ease(.68,1.02,p);
  let diag=1-fly;
  for(let k=0;k<3;k++){
   const q=(k-1),shift=diag*open;
   c.save();
   c.translate(q*67*shift+dx*8,q*170*shift+dy*8+sin(t*.74+k)*6);
   c.rotate(-.095*diag+dx*.036);
   const f=1.035+q*.065;
   c.scale(f,f);
   const plate=[[-234,-60],[200,-80],[240,56],[-192,77]];
   const glass=c.createLinearGradient(-200,-80,200,76);
   glass.addColorStop(0,'#18476c');glass.addColorStop(.48,'#092745');glass.addColorStop(1,'#102d49');
   path(plate.map(v=>[v[0],v[1]+6]),'#427296',.75,.9,'#092139');
   path(plate,'#5595be',1.25,.95,glass);
   path([plate[0],plate[1]],'#9bdfff',1.3,.86);
   const points=curve(155,u=>{
    let pos=round((g.data.track.length-1)*u);
    return [-195+225*u,-g.data.track[pos]*.65+(k===2?0:3)-7*u]
   });
   for(let i=0;i<6;i++)path(points.map(v=>[v[0]+i*1.3,v[1]+i*3.6]),blue,.8,.22);
   if(k===0){
    wire(points);pulse(...points[round((.53+.38*sin(t*.6))*(points.length-1))])
   }else if(k===1){
    const mid=round(points.length*.5);path(points.slice(0,mid),blue,2);
    path(points.slice(mid+3).map(v=>[v[0],v[1]-15]),blue,2);path([[-80,-46],[-80,45]],'#ff7876',2);
    dot(-80,0,4,'#ff7876')
   }else{
    path(points,blue,5);wire(points,1,2);pulse(-15,points[124][1],1,3)
   }
   text(['提取訊號','斷點示意','比對時間'][k],124,-8,ice,21);
   text(['ENF','SPLICE','MATCH'][k],124,22,amber,14,'center',true);
   c.restore()
  }
  ring(0,0,280,blue,.16,1);ring(0,0,300,blue,.18,1,.76,-.58,.3,3.2)
 }
 // The desktop, microphone grille and desk lamp use the same pinhole camera.
 function room(){
  const {p,t,dx,dy}=g,near=ease(4.18,4.86,p);
  const yaw=-.34+dx*.105+.28*near,tilt=.34+dy*.06-.16*near;
  let ca=cos(yaw),sa=sin(yaw),ct=cos(tilt),st=sin(tilt);
  const P=(x,y,z)=>{
   x-=near*136;y+=near*65;
   let a=x*ca+z*sa,b=-x*sa+z*ca;
   const factor=(1+near*1.9)*1140/(1140-b*ct+y*st);
   return [a*factor,(y*ct+b*st)*factor+35]
  };
  const surface=(pts,col,fill,alpha=1,width=1.3)=>path(pts.map(q=>P(...q)),col,width,alpha,fill);
  const seg=(a,b,col=blue,opacity=.72,size=1.2)=>path([P(...a),P(...b)],col,size,opacity);
  const circle=(x,y,z,r)=>curve(72,u=>P(x+cos(tau*u)*r,y,z+sin(tau*u)*r));
  const disk=(x,y,z,r,col=blue,fill='#0c2943',alpha=1)=>path(circle(x,y,z,r),col,1.5,alpha,fill);
  function shell(x,z,a,b,r1,r2,fill,stroke){
   let u=circle(x,a,z,r1),v=circle(x,b,z,r2);
   let points=[...u.slice(0,37),...v.slice(0,37).reverse()];
   path(points,stroke,1,1,fill);disk(x,a,z,r1,stroke,fill)
  }
  surface([[-292,-226,-166],[254,-226,-166],[254,122,-166],[-292,122,-166]],'#44678a','#0e2946',.5);
  surface([[-292,-226,-166],[-292,-226,160],[-292,122,160],[-292,122,-166]],'#527c99','#0c3355',.42);
  for(let j=0;j<13;j++){
   seg([-292+j*45,-226,-165],[-292+j*45,122,-165],blue,.12,.8);
   seg([-292,-226+j*28,-165],[254,-226+j*28,-165],blue,.12,.8)
  }
  surface([[-267,-123,-163],[-201,-123,-163],[-201,-47,-163],[-267,-47,-163]],dim,'#162f47');
  for(let i=0;i<2;i++)seg([-245+22*i,-102,-160],[-245+22*i,-84,-160],ice,.9,3);
  surface([[-280,97,-126],[258,97,-126],[258,97,132],[-280,97,132]],'#699bc2','#103055',.86);
  surface([[-280,97,132],[258,97,132],[258,112,132],[-280,112,132]],blue,'#0c2a4a',.93);
  for(let x of [-254,233])for(let z of [-90,109])seg([x,112,z],[x,195,z],blue,.57,4);
  for(let j=0;j<=10;j++)seg([-280+j*53,96,132],[-280+j*53,96,-126],blue,.2,.7);
  const plug=curve(65,u=>P(-233+u*55+sin(PI*u)*26,-94+186*(sin(u*PI*.5)),u*131-159));
  wire(plug,.82,2.2);
  // A lit, articulated lamp.
  disk(-158,93,-5,58);shell(-158,-5,82,94,52,56,'#1a4163',blue);
  for(let z of [-11,1]){
   seg([-159,83,z],[-214,-56,z],blue,1,5);
   seg([-214,-56,z],[-114,-161,z],blue,1,5)
  }
  for(let [x,y] of [[-214,-56],[-114,-161]])dot(...P(x,y,0),7,amber);
  const lamp=P(-108,-95,0);
  let lit=c.createLinearGradient(0,lamp[1],0,lamp[1]+170);
  lit.addColorStop(0,'#ffcf7844');lit.addColorStop(1,'#ffb75a02');
  surface([[-172,-99,0],[-63,-99,0],[-25,95,0],[-207,95,0]],amber,lit,.95,.5);
  shell(-115,0,-149,-96,26,65,'#274f71',blue);
  disk(-115,-95,0,64,amber,'#efbc66',.87);
  glow(...lamp,83,'#f5ae4b',.38);
  // A round-ended condenser mic with a woven grille.
  const x=134,z=25;
  shell(x,z,84,95,56,60,'#1b466e',blue);
  seg([x,84,z],[x,2,z],ice,1,6);
  const bracket=curve(42,u=>P(x-66*cos(u*PI),-58+74*sin(u*PI),z));
  path(bracket,blue,5);path(bracket,ice,1.2);
  const shaft=c.createLinearGradient(P(x-51,-60,z)[0],0,P(x+51,-60,z)[0],0);
  shaft.addColorStop(0,'#122a42');shaft.addColorStop(.33,'#356b8f');shaft.addColorStop(.75,'#0c253b');shaft.addColorStop(1,'#173d63');
  shell(x,z,-122,-21,45,45,shaft,blue);
  for(let j=0;j<20;j++){
   const y=-21-j*7,extent=y<-119?sqrtSafe(45*45-(y+119)**2):45;
   path(circle(x,y,z,extent),blue,1.1,.65)
  }
  for(let j=0;j<21;j++){
   const a=j/20*PI;
   path(curve(30,u=>{
    const y=-21-u*143,r=y<-119?sqrtSafe(45*45-(y+119)**2):45;
    return P(x+r*cos(a),y,z+r*sin(a))
   }),ice,.85,.55);
  }
  function sqrtSafe(a){return Math.sqrt(max(a,0))}
  pulse(...P(x,-50,z+46),.93,2.3);
  for(let j=0;j<4;j++){
   const u=(t*.55+j/4)%1;
   ring(lamp[0]+u*110,lamp[1]+u*21,23+u*80,amber,1-u,1.35,.42,1.54)
  }
  let signal=curve(112,u=>P(-104+238*u,-95+22*u+14*sin(20*u-t*2),0+z*u));
  wire(signal);pulse(...signal[floor(((t*.29)%1)*112)]);
 }
 function coil(){
  let {t,dx,dy,p,coilAngle}=g;
  const turn=ease(8.11,8.78,p);
  const yaw=mix(.96+.10*sin(.43*t)+dx*.13+coilAngle,0,turn);
  const tilt=mix(-.31+dy*.1,0,turn);
  let sy=sin(yaw),cy=cos(yaw),st=sin(tilt),ct=cos(tilt);
  const P=(r,u,z)=>{
   let x=cos(u)*r,y=sin(u)*r,X=cy*x+sy*z,Z=-sy*x+cy*z;
   const factor=970/(970-Z*ct-y*st)*(1+turn*.52);
   return [X*factor,(ct*y-st*Z)*factor]
  };
  const field=front=>{
   if(!g.flux)return;
   for(let i=0;i<21;i++){
    let a=tau*i/21+t*.058;
    if((cos(a)<0)!==front)continue;
    let line=curve(100,u=>{
     const v=tau*u;
     return P(143+129*cos(v),a,233*sin(v))
    });
    path(line,blue,1,front?.36:.48);dot(...line[floor(((t*.155+i*.057)%1)*100)],2.5,ice,.76);
   }
  };
  glow(0,0,287,'#e58e39',.125);
  field(false);
  const wires=[];
  for(let j=0;j<36;j++){
   const z=(j-17.5)*5.25;
   for(let m=0;m<2;m++){
    const line=curve(76,u=>P(147+3*sin(PI*j/36),PI*(u+m-.5),z+u*2.62));
    wires.push({z:z*cy+(m?1:-1)*sy*147,line,m});
   }
  }
  wires.sort((a,b)=>a.z-b.z);
  for(const part of wires){
   let l=part.line;
   path(l,'#4c261e',7,1);
   path(l,part.m?'#c17840':'#975532',5.2,.99);
   path(l.map(([x,y])=>[x-1.13,y-1.2]),part.m?'#ffc587':'#e2a069',1.6,.95);
   path(l.slice(17,40),part.m?'#ffe1ac':'#ffcd95',1,.78);
  }
  field(true);
  const wireEnd=P(147,PI*.34,-91);
  let line=curve(66,u=>[mix(wireEnd[0],-314,u),wireEnd[1]+sin(u*PI*.83)*76+u*14*sin(22*u-t*2)]);
  wire(line,.95,2);pulse(...line[floor(((t*.34)%1)*66)],1,3.6)
 }
 return {overview,room,coil}
};
