/* 把手機錄音（M4A、AAC）轉成分析程式讀得懂的 WAV，全程在這個瀏覽器內完成。
   iPhone 的無損 M4A（ALAC）只有 Safari 讀得了，所以在這裡自行解碼；其他格式交給瀏覽器解碼。 */
(()=>{
'use strict';
const RATE=8000,unreadable='無法讀取這份音檔。檔案可能不完整，或這個瀏覽器不支援它的格式。請重新匯出，或先轉成 WAV 再試。';
/* Standalone worker: ALAC in MP4 → low-pass, decimate → 24-bit mono WAV. */
function decoder(){
 'use strict';
 const fail=message=>{throw Error(message)},damaged='音檔內容不完整，請重新匯出。';
 const tag=(v,k)=>k+4<=v.byteLength?String.fromCharCode(v.getUint8(k),v.getUint8(k+1),v.getUint8(k+2),v.getUint8(k+3)):'';
 function boxes(v,k,end){
  const list=[];
  while(k+8<=end){
   let n=v.getUint32(k),head=8;
   if(n===1){n=v.getUint32(k+8)*2**32+v.getUint32(k+12);head=16}else if(n===0)n=end-k;
   if(n<head)break;
   if(k+n>end)fail(damaged);
   list.push({id:tag(v,k+4),start:k+head,end:k+n});k+=n
  }
  return list
 }
 const child=(v,box,...path)=>path.reduce((b,id)=>b&&boxes(v,b.start,b.end).find(x=>x.id===id),box);
 // Sample table → configuration and the byte range of every packet.
 function packets(v){
  const moov=boxes(v,0,v.byteLength).find(b=>b.id==='moov');
  for(const trak of moov?boxes(v,moov.start,moov.end).filter(b=>b.id==='trak'):[]){
   const stbl=child(v,trak,'mdia','minf','stbl'),stsd=stbl&&child(v,stbl,'stsd');
   if(!stsd||tag(v,stsd.start+12)!=='alac')continue;
   let k=stsd.start+16;
   while(k+36<=stsd.end&&!(tag(v,k+4)==='alac'&&v.getUint32(k)>=36))k++;
   if(k+36>stsd.end)fail(damaged);
   const c=k+12,config={frame:v.getUint32(c),bits:v.getUint8(c+5),pb:v.getUint8(c+6),mb:v.getUint8(c+7),kb:v.getUint8(c+8),channels:v.getUint8(c+9),rate:v.getUint32(c+20)};
   const size=child(v,stbl,'stsz'),map=child(v,stbl,'stsc'),wide=child(v,stbl,'co64'),off=wide||child(v,stbl,'stco');
   if(!size||!map||!off)fail(damaged);
   const same=v.getUint32(size.start+4),count=v.getUint32(size.start+8),list=[];
   const chunks=v.getUint32(off.start+4),runs=v.getUint32(map.start+4);
   for(let run=0,i=0;run<runs;run++){
    const at=map.start+8+run*12,first=v.getUint32(at),each=v.getUint32(at+4),next=run+1<runs?v.getUint32(at+12):chunks+1;
    for(let chunk=first;chunk<next&&i<count;chunk++){
     const p=off.start+8+(chunk-1)*(wide?8:4);
     let pos=wide?v.getUint32(p)*2**32+v.getUint32(p+4):v.getUint32(p);
     for(let j=0;j<each&&i<count;j++,i++){
      const n=same||v.getUint32(size.start+12+i*4);
      if(pos+n>v.byteLength)fail(damaged);
      list.push([pos,n]);pos+=n
     }
    }
   }
   if(!list.length)fail(damaged);
   return {config,list}
  }
  fail(damaged)
 }
 // Apple Lossless frame decoder (adaptive Golomb code, adaptive FIR predictor, stereo unmix).
 function alac({frame,bits,pb,mb,kb,channels}){
  if(!(frame>0&&frame<=65536&&[16,20,24,32].includes(bits)&&channels>=1&&channels<=2))fail('這份無損 M4A 的格式不支援，請轉成 WAV。');
  const bank=[0,1].map(()=>new Int32Array(frame)),low=new Int32Array(frame*2),out=[0,1].map(()=>new Int32Array(frame));
  const wb=2**kb-1;
  let d=new Uint8Array(0),pos=0;
  const peek=p=>{const k=p>>3,r=p&7,x=d[k]<<24|d[k+1]<<16|d[k+2]<<8|d[k+3];return (r?x<<r|d[k+4]>>(8-r):x)>>>0};
  const take=n=>{if(!n)return 0;const x=peek(pos)>>>(32-n);pos+=n;return x};
  const signed=n=>take(n)<<(32-n)>>(32-n);
  function residual(o,n,width,scale){
   let mean=mb,zero=0,c=0;
   while(c<n){
    let k=Math.min(31-Math.clz32((mean>>9)+3),kb),x=peek(pos),q=Math.clz32(~x);
    if(q>=9){pos+=9;q=take(width)}
    else{
     pos+=q+1;
     if(k!==1){const t=(x<<(q+1))>>>(32-k);pos+=k-1;q*=2**k-1;if(t>=2){q+=t-1;pos++}}
    }
    const u=q+zero;
    o[c++]=u&1?-((u+1)/2):u/2;
    mean=q>65535?65535:scale*u+mean-((scale*mean)>>9);
    zero=0;
    if(mean<128&&c<n){
     zero=1;k=Math.clz32(mean)-24+((mean+16)>>6);x=peek(pos);q=Math.clz32(~x);
     if(q>=9){pos+=9;q=take(16)}
     else{
      const m=(2**k-1)&wb,t=(x<<(q+1))>>>(32-k);
      pos+=q+1+k;q=q*m+t-1;if(t<2){q-=t-1;pos--}
     }
     if(c+q>n)fail(damaged);
     o.fill(0,c,c+q);c+=q;
     if(q>=65535)zero=0;
     mean=0
    }
   }
  }
  function predict(o,n,coef,order,width,den){
   const s=32-width,half=den?1<<(den-1):0;
   if(!order)return;
   if(order===31){for(let j=1;j<n;j++)o[j]=(o[j]+o[j-1])<<s>>s;return}
   for(let j=1;j<=order&&j<n;j++)o[j]=(o[j]+o[j-1])<<s>>s;
   for(let j=order+1;j<n;j++){
    const top=o[j-order-1];
    let sum=half,e=o[j];
    for(let k=0;k<order;k++)sum=(sum+Math.imul(coef[k],o[j-1-k]-top))|0;
    o[j]=(e+top+(sum>>den))<<s>>s;
    if(e>0)for(let k=order-1;k>=0&&e>0;k--){const x=top-o[j-1-k],g=Math.sign(x);coef[k]-=g;e-=(order-k)*((g*x)>>den)}
    else if(e<0)for(let k=order-1;k>=0&&e<0;k--){const x=top-o[j-1-k],g=Math.sign(x);coef[k]+=g;e-=(order-k)*((-g*x)>>den)}
   }
  }
  return bytes=>{
   d=new Uint8Array(bytes.length+16);d.set(bytes);pos=0;
   let total=0;
   for(;pos<bytes.length*8;){
    const id=take(3);
    if(id===7)break;
    if(id===4){take(4);const align=take(1);let n=take(8);if(n===255)n+=take(8);if(align)pos=(pos+7)&~7;pos+=n*8;continue}
    if(id===6){let n=take(4);if(n===15)n+=take(8)-1;pos+=n*8;continue}
    if(id!==0&&id!==1&&id!==3)fail(damaged);
    const ch=id===1?2:1;
    take(4);take(12);
    const partial=take(1),spare=take(2)*8,raw=take(1),n=partial?take(32):frame;
    if(n>frame)fail(damaged);
    let mixBits=0,mixRes=0,shift=0;
    if(raw){for(let i=0;i<n;i++)for(let c=0;c<ch;c++)bank[c][i]=signed(bits)}
    else{
     shift=spare;
     const width=bits-shift+ch-1,heads=[];
     mixBits=take(8);mixRes=signed(8);
     for(let c=0;c<ch;c++){
      const mode=take(4),den=take(4),factor=take(3),order=take(5),coef=new Int16Array(32);
      for(let i=0;i<order;i++)coef[i]=signed(16);
      heads.push({mode,den,factor,order,coef})
     }
     if(shift)for(let i=0;i<n*ch;i++)low[i]=take(shift);
     heads.forEach((h,c)=>{
      residual(bank[c],n,width,(pb*h.factor)>>2);
      if(h.mode)predict(bank[c],n,null,31,width,0);
      predict(bank[c],n,h.coef,h.order,width,h.den)
     })
    }
    if(pos>bytes.length*8)fail(damaged);
    const [a,b]=bank;
    for(let i=0;i<n;i++){
     let l=a[i],r=b[i];
     if(ch===2&&mixRes){l=l+r-((mixRes*r)>>mixBits);r=l-r}
     out[0][i]=shift?l<<shift|low[i*ch]:l;
     if(ch===2)out[1][i]=shift?r<<shift|low[i*2+1]:r
    }
    total=n;
    if(ch===channels)break
   }
   return {count:total,out}
  }
 }
 onmessage=({data})=>{
  try{
   const {config,list}=packets(new DataView(data)),decode=alac(config),{rate,channels,bits,frame}=config;
   if(!(rate>=1500&&rate<=384000))fail('這份無損 M4A 的格式不支援，請轉成 WAV。');
   // Symmetric Kaiser low-pass (cutoff 3.5 kHz) before keeping every step-th sample; ENF harmonics stay far below it.
   const step=Math.max(1,Math.floor(rate/8000)),half=step>1?4*step:0,h=new Float64Array(2*half+1);
   const i0=x=>{let t=1,s=1;for(let i=1;i<25;i++){t*=x*x/(4*i*i);s+=t}return s};
   let area=0;
   for(let i=-half;i<=half;i++){const x=2*3500/rate*i;area+=h[i+half]=step>1?(x?Math.sin(Math.PI*x)/(Math.PI*x):1)*i0(8*Math.sqrt(1-(i/half)**2)):1}
   for(let i=0;i<h.length;i++)h[i]/=area;
   const total=list.length*frame,pcm=new Uint8Array(Math.ceil(total/step)*3),unit=1/2**(bits-1)/channels;
   const line=new Float64Array(frame+2*half);
   let held=half,seen=-half,made=0;       // line[0] is input sample number `seen`
   const emit=ready=>{
    for(;made*step+half<ready;made++){
     const from=made*step-half-seen;let y=0;
     for(let i=0;i<h.length;i++)y+=h[i]*line[from+i];
     const s=Math.max(-8388608,Math.min(8388607,Math.round(y*8388608))),k=made*3;
     pcm[k]=s;pcm[k+1]=s>>8;pcm[k+2]=s>>16
    }
   };
   let peak=0,clips=0,count=0;
   const add=n=>{
    held+=n;emit(seen+held);
    const keep=Math.min(held,2*half);line.copyWithin(0,held-keep,held);seen+=held-keep;held=keep
   };
   list.forEach(([at,n],i)=>{
    const got=decode(new Uint8Array(data,at,n));
    for(let j=0;j<got.count;j++)line[held+j]=(channels===2?got.out[0][j]+got.out[1][j]:got.out[0][j])*unit;
    count+=got.count;add(got.count);
    if(i%256===0)postMessage({progress:i/list.length})
   });
   if(half){line.fill(0,held,held+half);add(half)}
   const samples=Math.min(made,Math.ceil(count/step));
   postMessage({pcm:pcm.subarray(0,samples*3),rate:rate/step,source:{format:'無損 M4A',rate,channels,bits}},[pcm.buffer])
  }catch(e){postMessage({error:/[\u3400-\u9fff]/.test(e.message)?e.message:damaged})}
 }
}
function wav(pcm,rate,name){
 const head=new DataView(new ArrayBuffer(44)),word=(k,s)=>[...s].forEach((c,i)=>head.setUint8(k+i,c.charCodeAt(0)));
 word(0,'RIFF');head.setUint32(4,36+pcm.length,true);word(8,'WAVEfmt ');head.setUint32(16,16,true);
 head.setUint16(20,1,true);head.setUint16(22,1,true);head.setUint32(24,rate,true);head.setUint32(28,rate*3,true);
 head.setUint16(32,3,true);head.setUint16(34,24,true);word(36,'data');head.setUint32(40,pcm.length,true);
 return new File([head.buffer,pcm],name,{type:'audio/wav'})
}
// True when the MP4 index names an Apple Lossless track. Reads only box headers and the index itself.
async function lossless(file){
 for(let k=0;k+8<=file.size;){
  const v=new DataView(await file.slice(k,k+16).arrayBuffer()),id=String.fromCharCode(...new Uint8Array(v.buffer,4,4));
  let n=v.getUint32(0);
  if(k===0&&id!=='ftyp')return false;
  if(n===1&&v.byteLength===16)n=v.getUint32(8)*2**32+v.getUint32(12);else if(n===0)n=file.size-k;
  if(n<8)return false;
  if(id==='moov'){
   const b=new Uint8Array(await file.slice(k,k+n).arrayBuffer());
   for(let i=0;i+20<b.length;i++)if(b[i]===115&&b[i+1]===116&&b[i+2]===115&&b[i+3]===100&&b[i+16]===97&&b[i+17]===108&&b[i+18]===97&&b[i+19]===99)return true;
   return false
  }
  k+=n
 }
 return false
}
function decodeLossless(buffer,signal,progress){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob(['('+decoder.toString()+')()'],{type:'text/javascript'})),worker=new Worker(url);
  const end=()=>{worker.terminate();URL.revokeObjectURL(url)};
  signal?.addEventListener('abort',()=>{end();reject(new Error('已取消'))},{once:true});
  worker.onerror=()=>{end();reject(new Error(unreadable))};
  worker.onmessage=({data})=>{
   if(data.progress!==undefined)return progress?.(data.progress);
   end();data.error?reject(new Error(data.error)):resolve(data)
  };
  worker.postMessage(buffer,[buffer])
 })
}
async function decodeNative(buffer,format){
 const Context=window.OfflineAudioContext||window.webkitOfflineAudioContext;
 let audio;
 if(Context)for(const rate of [RATE,44100]){
  let context;
  try{context=new Context(1,1,rate)}catch{continue}
  try{audio=await context.decodeAudioData(buffer)}catch{}
  break
 }
 if(!audio)throw new Error(unreadable);
 const n=audio.length,parts=Array.from({length:audio.numberOfChannels},(_,c)=>audio.getChannelData(c)),pcm=new Uint8Array(n*3);
 for(let i=0,k=0;i<n;i++,k+=3){
  let y=0;for(const p of parts)y+=p[i];
  const s=Math.max(-8388608,Math.min(8388607,Math.round(y/parts.length*8388608)));
  pcm[k]=s;pcm[k+1]=s>>8;pcm[k+2]=s>>16
 }
 return {pcm,rate:audio.sampleRate,source:{format,channels:parts.length}}
}
/* file → {file: WAV, source, playable}. A WAV file is returned untouched. */
window.ENFAudio={
 accepts:name=>/\.(wav|m4a|aac)$/i.test(name),
 async open(file,signal,progress){
  if(/\.wav$/i.test(file.name))return {file,source:null,playable:true};
  const apple=await lossless(file),buffer=await file.arrayBuffer();
  if(signal?.aborted)throw new Error('已取消');
  const {pcm,rate,source}=apple?await decodeLossless(buffer,signal,progress):await decodeNative(buffer,/\.aac$/i.test(file.name)?'AAC':'M4A');
  if(signal?.aborted)throw new Error('已取消');
  return {file:wav(pcm,rate,file.name.replace(/\.[^.]+$/,'')+'.wav'),source,playable:!apple}
 }
};
})();
