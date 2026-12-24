/* Standalone worker. The main thread serializes this function as a local blob. */
window.ENFWorker=function(){
 'use strict';
 const {PI,sin,cos,abs,floor,round,ceil,min,max,sqrt,exp,log,log10}=Math;
 const T=2*PI,rate=1500,lim=200*1024*1024,referenceLimit=1555200;
 const F=n=>new Float64Array(n);
 const range=(n,f)=>Array.from({length:n},(_,i)=>f(i));
 const fail=message=>{throw Error(message)};
 const clamp=(a,l,h)=>min(h,max(l,a));
 const avg=v=>v.reduce((a,b)=>a+b,0)/v.length;
 const sd=v=>{let m=avg(v),a=0;for(let x of v)a+=(x-m)**2;return sqrt(a/v.length)};
 function median(arr){
  const a=Float64Array.from(arr).sort(),n=a.length;
  return (a[n>>1]+a[(n-1)>>1])*.5
 }
 function wm(f,w,keep){
  const a=keep.filter(i=>w[i]>0).sort((i,j)=>f[i]-f[j]);
  if(!a.length)return median(keep.map(i=>f[i]));
  const half=a.reduce((z,i)=>z+w[i],0)*.5;
  let s=0;for(let i of a){s+=w[i];if(s>=half)return f[i]}
 }
 function hampel(x){
  return x.map((v,i)=>{
   const local=range(15,j=>x[clamp(i+j-7,0,x.length-1)]),m=median(local);
   return abs(v-m)>3*max(1e-6,1.4826*median(local.map(a=>abs(a-m))))?m:v
  })
 }
 const progress=(stage,done=0,total=0)=>postMessage({stage,done,total});
 const parseTime=s=>Date.parse(s.replace(' ','T')+'Z');
 const date=(s,sec)=>new Date(parseTime(s)+sec*1000).toISOString().slice(0,19).replace('T',' ');
 function unpack(bundle){
  let bytes=atob(bundle.raw16),buf=new Uint8Array(bytes.length);
  for(let i=0;i<bytes.length;i++)buf[i]=bytes.charCodeAt(i);
  return makeRef(bundle.origin,Float64Array.from(new Int16Array(buf.buffer),v=>v===-32768?NaN:60+v/262144))
 }
 function makeRef(origin,f){
  if(!/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(origin)||!Number.isFinite(parseTime(origin))||date(origin,0)!==origin)fail('線圈檔的起始時間格式不符。');
  if(f.length<32||f.length>referenceLimit)fail('參考序列須介於 32 秒和 18 天之間。');
  let valid=0,last=-1;
  for(let i=0;i<f.length;i++)if(Number.isFinite(f[i])){
   if(f[i]<55||f[i]>65)fail('這份檔案的頻率超出 60 Hz 電網資料範圍。');
   valid++;last=i
  }
  if(valid<24)fail('有效的線圈紀錄不足。');
  return {origin,f,end:date(origin,last),coverage:valid/f.length}
 }
 const ascii=(v,k,n)=>new TextDecoder().decode(new Uint8Array(v.buffer,v.byteOffset+k,n));
 // Only read the two expected non-object NumPy entries. Never evaluate or extract files.
 async function customRef(file){
  if(file.size>16*1024*1024)fail('線圈檔超過 16 MiB。請選擇線圈站輸出的 NPZ。');
  const buf=await file.arrayBuffer(),v=new DataView(buf),u=k=>v.getUint32(k,true),s=k=>v.getUint16(k,true);
  let p=buf.byteLength-22;
  while(p>=0&&u(p)!==0x06054b50)p--;
  if(p<0)fail('無法辨識線圈檔。請選擇 enf_ref_live.npz。');
  const count=s(p+10);p=u(p+16);
  const entries={};
  for(let i=0;i<min(16,count);i++){
   if(u(p)!==0x02014b50)fail('線圈檔目錄受損。');
   const name=ascii(v,p+46,s(p+28)),off=u(p+42),size=u(p+24),packed=u(p+20),method=s(p+10),crc=u(p+16);
   p+=46+s(p+28)+s(p+30)+s(p+32);
   if(name!=='t0.npy'&&name!=='f.npy')continue;
   if(size>(name==='t0.npy'?4096:referenceLimit*8+4096)||u(off)!==0x04034b50)fail('參考序列過長或檔案格式有誤。');
   const start=off+30+s(off+26)+s(off+28);
   let data=new Uint8Array(buf,start,packed);
   if(method===8){
    if(typeof DecompressionStream==='undefined')fail('目前的瀏覽器無法開啟壓縮線圈檔。');
    const reader=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    data=new Uint8Array(size);let n=0;
    for(;;){let {done,value}=await reader.read();if(done)break;data.set(value,n);n+=value.length}
    if(n!==size)fail('線圈檔內容不完整。')
   }else if(method!==0||data.length!==size)fail('不支援這種線圈檔壓縮方式。');
   let hash=-1;
   for(let b of data){hash^=b;for(let j=0;j<8;j++)hash=(hash>>>1)^((hash&1)?0xedb88320:0)}
   if(((~hash)>>>0)!==crc)fail('線圈檔校驗失敗，請重新匯出。');
   const d=new DataView(data.buffer,data.byteOffset,size);
   if(data[0]!==147||ascii(d,1,5)!=='NUMPY')fail('無法讀取線圈檔內的數列。');
   const base=data[6]===1?10:12,n=base===10?d.getUint16(8,true):d.getUint32(8,true);
   if(n>2048)fail('無法辨識線圈檔格式。');
   const header=ascii(d,base,n),a=base+n;
   if(name==='t0.npy'){
    if(!header.includes('<U19')||a+76!==size)fail('請使用含有 t0 時間的線圈站檔案。');
    entries.origin=range(19,j=>String.fromCharCode(d.getUint32(a+4*j,true))).join('')
   }else{
    const step=header.includes('<f4')?4:header.includes('<f8')?8:0;
    const shape=header.match(/'shape':\s*\((\d+),\)/);
    if(!step||!shape||+shape[1]*step!==size-a)fail('需要每秒一點的浮點數頻率序列 f。');
    entries.f=Float64Array.from({length:+shape[1]},(_,j)=>step===4?d.getFloat32(a+j*step,true):d.getFloat64(a+j*step,true))
   }
  }
  if(!entries.f||!entries.origin)fail('缺少 t0 或 f，請選擇線圈站輸出的 enf_ref_live.npz。');
  return makeRef(entries.origin,entries.f)
 }
 function wav(buffer){
  if(buffer.byteLength<44||buffer.byteLength>lim)fail('請選擇完整且不超過 200 MiB 的 WAV 檔。');
  const v=new DataView(buffer),s=k=>v.getUint16(k,true),u=k=>v.getUint32(k,true);
  if(ascii(v,0,4)!=='RIFF'||ascii(v,8,4)!=='WAVE')fail('檔案內容不是 RIFF WAV，請匯出為 PCM WAV。');
  let format,channels,fs,block,bits,start,size;
  for(let k=12;k+8<=v.byteLength;){
   const id=ascii(v,k,4),n=u(k+4);k+=8;
   if(k+n>v.byteLength)fail('音檔內容不完整，請重新匯出。');
   if(id==='fmt '&&n>=16){
    format=s(k);channels=s(k+2);fs=u(k+4);block=s(k+12);bits=s(k+14);
    if(format===65534&&n>=40)format=s(k+24)
   }else if(id==='data'&&n){start=k;size=n}
   k+=n+(n%2)
  }
  const bytes=bits/8;
  if(!(start&&fs>=1500&&fs<=384000&&channels>0&&channels<=32&&block===channels*bytes&&size%block===0))fail('WAV 格式或取樣率不支援。建議輸出 8,000 Hz 單聲道 PCM。');
  if(!(format===1&&[8,16,24,32].includes(bits)||format===3&&[32,64].includes(bits)))fail('請使用未壓縮 PCM 或浮點 WAV。');
  const count=size/block,duration=count/fs;
  if(duration<8)fail('錄音短於 8 秒，無法建立頻率視窗。建議使用 8 分鐘以上的錄音。');
  const read=format===3?(bits===32?k=>v.getFloat32(k,true):k=>v.getFloat64(k,true)):
   bits===16?k=>v.getInt16(k,true)/32768:bits===8?k=>(v.getUint8(k)-128)/128:
   bits===24?k=>((v.getUint16(k,true)|(v.getInt8(k+2)<<16))/8388608):k=>v.getInt32(k,true)/2147483648;
  return {count,duration,fs,channels,bits,read:i=>{
   let s=0,k=start+i*block;for(let j=0;j<channels;j++,k+=bytes)s+=read(k);
   return s/channels
  }}
 }
 // Symmetric, delay-compensated Kaiser-windowed sinc with precomputed phases.
 function downsample(a){
  const {count,fs,read}=a;
  let sum=0,low=Infinity,high=-Infinity,clips=0;
  for(let i=0;i<count;i++){const v=read(i);sum+=v;low=min(low,v);high=max(high,v);if(abs(v)>=.995)clips++}
  const mean=sum/count,peak=max(high-mean,mean-low);
  if(!Number.isFinite(peak)||peak<1e-9)fail('音檔為靜音、固定值或含有無效取樣，無法提取電網訊號。');
  const out=F(ceil(count*rate/fs)),ratio=fs/rate,half=10*ratio,phases=[];
  function i0(x){let t=1,s=1;for(let i=1;i<18;i++){t*=x*x/(4*i*i);s+=t}return s}
  for(let i=0;i<out.length;i++){
   const p=(i*fs)%rate,j=floor(i*fs/rate);
   if(!phases[p]){
    const q=p/rate,left=ceil(q-half),right=floor(q+half),h=F(right-left+1);
    let s=0;
    for(let l=left;l<=right;l++){
     const x=(l-q)/ratio;
     s+=h[l-left]=(x?sin(PI*x)/(PI*x):1)*i0(5*sqrt(max(0,1-x*x/100)))
    }
    for(let n=0;n<h.length;n++)h[n]/=s;
    phases[p]={left,h}
   }
   const {left,h}=phases[p],k=j+left;
   let y=0;
   for(let l=max(0,-k),end=min(h.length,count-k);l<end;l++)y+=h[l]*(read(k+l)-mean);
   out[i]=y/peak;
   if((i&131071)===0)progress(1,i,out.length)
  }
  return {signal:out,peak:max(abs(low),abs(high)),clips:clips/count}
 }
 // Two real frames per complex FFT. Use an identical frequency grid for the desktop and web analyses.
 function plan(n){
  const r=F(n),im=F(n),cs=F(n/2),sn=F(n/2),rev=new Uint32Array(n);
  for(let i=0;i<n/2;i++){cs[i]=cos(T*i/n);sn[i]=-sin(T*i/n)}
  for(let i=1;i<n;i++)rev[i]=(rev[i>>1]>>1)|((i&1)?n/2:0);
  function fft(re=r,imag=im,inverse=false){
   for(let i=0;i<n;i++){
    const j=rev[i];if(i>=j)continue;
    let a=re[i],b=imag[i];re[i]=re[j];imag[i]=imag[j];re[j]=a;imag[j]=b
   }
   for(let span=1;span<n;span*=2){
    const step=n/(2*span);
    for(let i=0;i<n;i+=span*2)for(let j=i,m=0;j<i+span;j++,m+=step){
     const k=j+span,c=cs[m],s=inverse?-sn[m]:sn[m],x=c*re[k]-s*imag[k],y=s*re[k]+c*imag[k];
     re[k]=re[j]-x;imag[k]=imag[j]-y;re[j]+=x;imag[j]+=y
    }
   }
   if(inverse)for(let i=0;i<n;i++)re[i]/=n
  }
  return {r,im,fft}
 }
 const all=[0,1,2,3,4,5];
 function peakOffset(a,b,c){
  const d=a-2*b+c;return abs(d)>1e-12?.5*(a-c)/d:0
 }
 function spectrum(x,sec,report){
  const win=sec*rate,n=sec===8?65536:131072,df=rate/n,steps=floor((x.length-win)/rate)+1;
  const {r,im,fft}=plan(n),window=Float64Array.from({length:win},(_,i)=>(1-cos(T*i/win))/win);
  const bounds=range(6,j=>{
   const h=j+1,b=h*60,lo=ceil((b-.4*h)/df),hi=floor((b+.4*h)/df);
   const left=ceil((b-3)/df),right=floor((b+3)/df);
   return {lo,hi,left,right,noise:F(right-left-(hi-lo)),map:Float64Array.from({length:801},(_,i)=>(b+(i-400)*.001*h)/df)}
  });
  const power=F(n/2),last=F(6),frames=[],score=F(801);
  for(let m=0;m<steps;m+=2){
   r.fill(0);im.fill(0);
   for(let i=0;i<win;i++)r[i]=x[m*rate+i]*window[i];
   if(m+1<steps)for(let i=0;i<win;i++)im[i]=x[(m+1)*rate+i]*window[i];
   fft();
   for(let pass=0;pass<2&&m+pass<steps;pass++){
    const f=F(6),w=F(6),snr=F(6);
    score.fill(0);const view=report?F(65):null;
    for(let j=0;j<6;j++){
     const {lo,hi,left,right,noise,map}=bounds[j];
     let best=lo,e=0,p=0;
     for(let k=left;k<=right;k++){
      const a=pass?im[k]+im[n-k]:r[k]+r[n-k],b=pass?r[n-k]-r[k]:im[k]-im[n-k];
      power[k]=(a*a+b*b)*.25;
      if(k<lo||k>hi)noise[p++]=power[k];
      else {e+=power[k];if(power[k]>power[best])best=k}
     }
     if(view)for(let b=0;b<65;b++){
      const pos=(j+1)*(59.6+b*.0125)/df,k=floor(pos);
      view[b]+=power[k]+(pos-k)*(power[k+1]-power[k]);
     }
     let delta=0;
     if(best>lo&&best<hi)delta=peakOffset(log(sqrt(power[best-1])+1e-12),log(sqrt(power[best])+1e-12),log(sqrt(power[best+1])+1e-12));
     f[j]=(best+delta)*df/(j+1);
     snr[j]=power[best]/(median(noise)+1e-15);
     w[j]=min(snr[j],1e4)*exp(-3*(m+pass?abs(e-last[j])/(e+last[j]+1e-15):0));last[j]=e;
     for(let i=0;i<=800;i++){
      const a=map[i];if(a<lo||a>hi)continue;
      const k=floor(a);score[i]+=w[j]*(power[k]+(power[k+1]-power[k])*(a-k))
     }
    }
    const peaks=[];
    for(let k=1;k<800;k++)if(score[k]>score[k-1]&&score[k]>score[k+1])peaks.push(k);
    if(!peaks.length)peaks.push(score.indexOf(max(...score)));
    peaks.sort((a,b)=>score[b]-score[a]);
    const cand=peaks.slice(0,8).map(k=>{
     const offset=k===0||k===800?0:peakOffset(log(score[k-1]+1e-15),log(score[k]+1e-15),log(score[k+1]+1e-15));
     return {hz:60+(k+offset-400)/1000,weight:sqrt(score[k]/(score[peaks[0]]+1e-15))}
    });
    if(view&&((m+pass)%ceil(steps/121)===0||m+pass===steps-1)){
     const high=max(...view,1e-24);
     report.terrain.push(Array.from(view,v=>round(1000*log10(max(1e-5,v/high)))/100));
     report.frameTimes.push(m+pass+4)
    }
    frames.push({f,w,snr,cand})
   }
   if(!(m%8)||m+2>=steps)progress(sec===8?2:3,min(steps,m+2),steps)
  }
  return frames
 }
 function extract(frames,keep){
  const fused=frames.map(q=>wm(q.f,q.w,keep));
  let prev=null;
  for(const q of frames){
   for(let p of q.cand){
    let cost=prev?Infinity:0;
    if(prev)for(let b of prev){
     const v=b.cost+50*(b.hz-p.hz)**2;
     if(v<cost){cost=v;p.previous=b}
    }
    p.cost=cost-p.weight
   }
   prev=q.cand
  }
  let ptr=prev.reduce((b,c)=>c.cost<b.cost?c:b);
  const dp=Array(frames.length);
  for(let i=dp.length-1;i>=0;i--){dp[i]=ptr.hz;ptr=ptr.previous}
  return {fused,dp}
 }
 function splice(frames){
  if(frames.length<22)return null;
  const f=frames.map(q=>wm(q.f,q.w,all)),diff=f.slice(1).map((v,i)=>v-f[i]);
  const m=median(diff),scale=1.4826*median(diff.map(v=>abs(v-m)))+1e-9;
  let best=null;
  for(let i=10;i<f.length-10;i++){
   const step=abs(median(f.slice(i,i+10))-median(f.slice(i-10,i)));
   if(step>0&&(!best||step>best.raw/1000))best={sec:i+4,score:step/scale,raw:step*1000}
  }
  return best
 }
 // Fill gaps of up to 10 s by linear interpolation; longer gaps stay missing.
 function fillGaps(f){
  const out=Float64Array.from(f);let last=-1;
  for(let i=0;i<f.length;i++)if(Number.isFinite(f[i])){
   const gap=i-last-1;
   if(last>=0&&gap>0&&gap<=10)for(let j=last+1;j<i;j++)out[j]=f[last]+(f[i]-f[last])*(j-last)/(i-last);
   last=i
  }
  return out
 }
 // Number and share of start positions whose reference window is at least 90 % valid.
 function comparable(ref,len){
  const ok=new Uint32Array(ref.length+1);let hits=0;
  for(let i=0;i<ref.length;i++)ok[i+1]=ok[i]+(Number.isFinite(ref[i])?1:0);
  for(let i=0;i<=ref.length-len;i++)if(ok[i+len]-ok[i]>=.9*len)hits++;
  return {hits,share:ref.length>=len?hits/(ref.length-len+1):0}
 }
 // Reference-guided matching: lay the coil curve on the recording's spectrogram at every
 // candidate start and add up the harmonic energy along it. No frequency track is needed.
 function guided(x,ref,passed){
  const dur=floor(x.length/rate),need=max(dur>=560?1:1.25,passed?0:2),out={ok:false,need};
  if(dur<120)return {...out,reason:'錄音不足 2 分鐘，沒有使用參考引導比對。'};
  const win=32*rate,hop=4*rate,N=2**ceil(Math.log2(win*4)),df=rate/N,G=301;
  const {r,im,fft}=plan(N),w=Float64Array.from({length:win},(_,i)=>.5-.5*cos(T*i/(win-1)));
  const steps=floor((x.length-win)/hop)+1;
  const bands=range(6,j=>{
   const k=j+1,lo=ceil((60*k-3)/df-1e-9),hi=ceil((60*k+3)/df-1e-9)-1,quiet=[];
   for(let i=lo;i<=hi;i++)if(abs(i*df-60*k)>.4*k)quiet.push(i);
   return {k,quiet,map:Float64Array.from({length:G},(_,i)=>(60*k+k*(i*.002-.3))/df),D:new Float32Array(steps*G)}
  });
  const top=N/2+1,power=F(top);
  for(let m=0;m<steps;m+=2){
   r.fill(0);im.fill(0);
   for(let i=0;i<win;i++)r[i]=x[m*hop+i]*w[i];
   if(m+1<steps)for(let i=0;i<win;i++)im[i]=x[(m+1)*hop+i]*w[i];
   fft();
   for(let pass=0;pass<2&&m+pass<steps;pass++)for(const {quiet,map,D} of bands){
    for(let k=quiet[0];k<=quiet[quiet.length-1]+1;k++){
     const a=pass?im[k]+im[N-k]:r[k]+r[N-k],b=pass?r[N-k]-r[k]:im[k]-im[N-k];
     power[k]=(a*a+b*b)*.25
    }
    const floorLevel=median(quiet.map(i=>power[i]))+1e-20,row=(m+pass)*G;
    for(let i=0;i<G;i++){const p=floor(map[i]),a=map[i]-p;D[row+i]=log(1+min(1000,(power[p]+(power[p+1]-power[p])*a)/floorLevel))}
   }
   if(!(m%8)||m+2>=steps)progress(5,min(steps,m+2),steps)
  }
  const image=F(steps*G);
  for(const {D} of bands)for(let i=0;i<G;i++){
   let mean=0;for(let t=0;t<steps;t++)mean+=D[t*G+i];
   mean/=steps;for(let t=0;t<steps;t++)image[t*G+i]+=D[t*G+i]-mean
  }
  const h=range(32,i=>(.5-.5*cos(T*(i+1)/33))**2),full=h.reduce((a,b)=>a+b,0),n=ref.length,smooth=F(n);
  for(let i=0;i<n;i++){
   let a=0,b=0;
   for(let j=max(0,i-16);j<=min(n-1,i+15);j++)if(ref[j]===ref[j]){const v=h[i+15-j];a+=v*(ref[j]-60);b+=v}
   smooth[i]=b>.7*full?a/b:NaN
  }
  const size=n-(16+16+4*(steps-1));
  if(size<=3600)return {...out,reason:'參考資料可比對的範圍不到 1 小時，沒有使用參考引導比對。'};
  const total=F(size),count=new Uint16Array(size);
  for(let t=0;t<steps;t++){
   const row=t*G,shift=16+4*t;
   for(let i=0;i<size;i++){
    const v=smooth[i+shift];if(v!==v)continue;
    const p=min(G-1.001,max(0,(v+.3)/.002)),j=p|0,a=p-j;
    total[i]+=image[row+j]*(1-a)+image[row+j+1]*a;count[i]++
   }
  }
  let best=-1,valid=0;
  for(let i=0;i<size;i++){
   total[i]=count[i]>=.9*steps?total[i]/count[i]:NaN;
   if(total[i]===total[i]){valid++;if(best<0||total[i]>total[best])best=i}
  }
  const other=i=>(i<best-dur-600||i>=best+dur+600)&&total[i]===total[i];
  let rest=0,mean=0,vari=0,next=-Infinity;
  for(let i=0;i<size;i++)if(other(i)){rest++;mean+=total[i];next=max(next,total[i])}
  if(valid<=3600||rest<=3600)return {...out,reason:'參考資料可比對的範圍不到 1 小時，沒有使用參考引導比對。'};
  mean/=rest;for(let i=0;i<size;i++)if(other(i))vari+=(total[i]-mean)**2;
  const s=sqrt(vari/rest),z=(total[best]-mean)/s,u=(next-mean)/s;
  return {...out,ok:z-u>=need,sec:best,z,u,gap:z-u,positions:valid}
 }
 function matcher(ref,len){
  const n=ref.length,N=2**ceil(Math.log2(n+len+16)),{r,im,fft}=plan(N);
  const ok=new Uint32Array(n+1),c1=F(n+1),c2=F(n+1);
  let last=-1;
  for(let i=0;i<n;i++){
   const good=Number.isFinite(ref[i]);ok[i+1]=ok[i]+(good?1:0);
   if(good){
    r[i]=ref[i]-60;
    for(let j=last+1;j<i;j++)r[j]=last<0?r[i]:r[last]+(r[i]-r[last])*(j-last)/(i-last);
    last=i
   }
  }
  for(let i=last+1;i<n;i++)r[i]=r[last];
  const filled=r.slice(0,n);
  for(let i=0;i<n;i++){c1[i+1]=c1[i]+r[i];c2[i+1]=c2[i]+r[i]*r[i]}
  fft();
  const real=F(N),imag=F(N);
  function search(q,off,method,curves){
   const size=q.length,m=avg(q),sigma=sd(q);
   if(sigma<1e-9)return null;
   real.fill(0);imag.fill(0);
   for(let i=0;i<size;i++)real[i]=q[i]-m;
   fft(real,imag);
   for(let i=0;i<N;i++){
    const a=real[i],b=imag[i];
    real[i]=r[i]*a+im[i]*b;imag[i]=im[i]*a-r[i]*b
   }
   fft(real,imag,true);
   let best=-1,value=-1;
   for(let i=0;i<=n-size;i++){
    const mean=(c1[i+size]-c1[i])/size,variance=(c2[i+size]-c2[i])/size-mean*mean;
    real[i]=ok[i+size]-ok[i]>=.9*size&&variance>=1e-6?clamp(real[i]/(size*sqrt(variance)*sigma),-1,1):-1;
    if(real[i]>value){best=i;value=real[i]}
   }
   if(method<2)for(let j=0;j<=n-size;j+=300){
    let pos=j;for(let b=j+1;b<min(j+300,n-size+1);b++)if(real[b]>real[pos])pos=b;
    if(real[pos]>-1)curves[1-method].push([pos-off,real[pos]])
   }
   if(best<0)return null;
   let second=-1;
   for(let i=0;i<=n-size;i++)if(abs(best-i)>size+600)second=max(second,real[i]);
   const level=abs(avg(hampel(q))-60-(c1[best+size]-c1[best])/size)*1000;
   return {method,sec:best-off,r:value,margin:second>-1?value-second:null,level}
  }
  return {search,filled}
 }
 function decide(tracks,sec){
  let group=[],mu=.005*clamp((300-sec)/180,0,1);
  for(let a of tracks){
   const g=tracks.filter(b=>abs(b.sec-a.sec)<=10);
   if(g.length>group.length||(g.length===group.length&&max(...g.map(x=>x.r))>max(...group.map(x=>x.r))))group=g
  }
  const level=min(...group.map(q=>q.level)),margin=max(...group.map(q=>q.margin??-Infinity));
  let reason='';
  if(group.length<2)reason='符合條件的軌跡不足兩條，或推估起點相差超過 10 秒。';
  else if(margin<mu)reason='最佳位置與其他候選位置的差距不足，或可比較的參考時段太短。';
  else if(level>2)reason='平均頻率相差 '+level.toFixed(2)+' mHz，超過 2 mHz 的定位門檻。';
  const med=group.length?median(group.map(q=>q.sec)):0;
  const start=med%1===.5&&floor(med)%2===0?floor(med):round(med);
  return {agree:group.length,level,margin,start,reason,mu}
 }
 // Report when either method reaches its own threshold; reject when both do but disagree by over 10 s.
 function combine(res,rg,origin,share){
  res.guided={...rg,time:rg.sec===undefined?undefined:date(origin,rg.sec)};
  if(share<.5){
   res.ok=false;res.gappy=true;res.guided.ok=false;delete res.time;delete res.overlay;
   res.reason='參考資料缺漏太多，只有 '+round(share*100)+'% 的起點可以比對（至少需要 50%），請先確認線圈紀錄是否完整。';
   return res
  }
  if(res.ok&&rg.ok){
   const apart=abs(parseTime(res.time)-parseTime(res.guided.time))/1000;
   if(apart<=10)res.by='both';
   else{res.ok=false;res.conflict=true;delete res.time;delete res.overlay;res.reason='兩種比對方法指向不同時刻，相差 '+(apart/60).toFixed(1)+' 分鐘。'}
  }else if(res.ok)res.by='tracks';
  else if(rg.ok){res.ok=true;res.by='guided';res.time=res.guided.time;res.trackReason=res.reason;delete res.reason}
  return res
 }
 async function analyze(message){
  const {file,custom,reference}=message;
  progress(0);
  const ref=custom?await customRef(custom):unpack(reference);
  const meta={origin:ref.origin,end:ref.end,coverage:ref.coverage};
  if(message.inspect)return meta;
  if(!file||file.size>lim)fail('音檔上限為 200 MiB。');
  const buffer=await file.arrayBuffer();
  const audio=wav(buffer);
  if(audio.duration>ref.f.length)fail('錄音長於整份參考紀錄，請換用涵蓋錄音時段的參考檔。');
  progress(1);
  const {signal,peak,clips}=downsample(audio);
  progress(2);
  const charts={terrain:[],frameTimes:[],curves:[[],[]]};const a=spectrum(signal,8,charts),rows=all.map(i=>{
   const snr=10*log10(median(a.map(q=>q.snr[i]))+1e-15),std=sd(a.map(q=>q.f[i]))*1000;
   return {snr,std,usable:snr>=10&&std<=150}
  });
  const keep=all.filter(i=>rows[i].usable);
  const res={...charts,...meta,duration:audio.duration,rate:audio.fs,channels:audio.channels,bits:audio.bits,rows,peak,clips,ok:false};
  if(clips>=.01)return {...res,reason:"錄音破音率達 1%，請用失真較少的錄音。"};
  const filledRef=fillGaps(ref.f),{hits,share}=comparable(filledRef,a.length);
  res.positions=hits;
  if(!keep.length)return combine({...res,reason:'六個諧波均未通過品質檢查。請改用靠近插電設備的錄音。'},guided(signal,filledRef,false),ref.origin,share);
  const x=extract(a,keep);res.splice=splice(a);
  if(audio.duration<17)return {...res,reason:'錄音不足 17 秒，16 秒視窗無法取得兩個時間點。僅顯示諧波體檢。'};
  if(a.length>ref.f.length-10)return {...res,reason:'參考序列太短，請換用較長的參考資料。'};
  progress(3);
  const y=extract(spectrum(signal,16),keep);
  progress(4,0,4);
  const {search,filled}=matcher(filledRef,a.length),tracks=[];
  const todo=[hampel(x.fused),hampel(x.dp),y.fused,y.dp];
  for(let i=0;i<4;i++){
   let v=search(todo[i],i<2?4:8,i,charts.curves);
   if(v)tracks.push(v);
   progress(4,i+1,4)
  }
  const verdict=decide(tracks,a.length+7);
  const {start,reason}=verdict;
  Object.assign(res,verdict,{tracks:tracks.map(t=>({...t,time:date(ref.origin,t.sec)}))});
  if(!reason&&start>=0&&start+4+a.length<=ref.f.length){
   res.time=date(ref.origin,start);res.ok=true;
   const sample=filled.slice(start+4,start+4+a.length),a1=avg(sample),a2=avg(x.dp);
   const points=min(a.length,1200);
   res.overlay=range(points,j=>{
    let i=round((a.length-1)*j/(points-1));return [i+4,(sample[i]-a1)*1000,(x.dp[i]-a2)*1000]
   })
  }else if(!reason)res.reason='推估時間跨出參考資料範圍。';
  delete res.start;
  return combine(res,guided(signal,filledRef,true),ref.origin,share)
 }
 onmessage=async({data})=>{
  try{postMessage({result:await analyze(data)})}
  catch(e){postMessage({error:/[\u3400-\u9fff]/.test(e.message)?e.message:'無法讀取或完成計算。請確認 WAV 和線圈檔內容完整。'})}
 }
};
