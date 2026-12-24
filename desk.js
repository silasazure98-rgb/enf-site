(()=>{
'use strict';
const $=id=>document.getElementById(id),text=(id,s)=>$(id).textContent=s,show=(id,yes=true)=>$(id).hidden=!yes;
const {key,snapshot,cloud,liveRef}=document.documentElement.dataset,remote=cloud==='python',native=!!key||remote,linked=!!key||!!cloud;
// Browser version: download the coil station's latest NPZ when the page opens; fall back to the built-in record.
const liveURL=!linked&&/^https:\/\//.test(liveRef||'')?liveRef:'',liveMode=!!liveURL;
let snap=snapshot?JSON.parse(snapshot.match(/../g).map(x=>String.fromCharCode(parseInt(x,16))).join('')):null;
let hasDB=!!snap?.end;
let custom=null,job=null,audioURL=null,result=null,startTime,raf,timer;
const builtinRef={origin:'2026-12-11 11:16:46',end:'2026-12-13 11:26:40',coverage:.988333333};
let mainRef=linked?(snap||{}):builtinRef;
let live=null,liveMeta=null,liveState=liveMode?'loading':'off',liveChecked=0,useBuiltin=false,pendingLive=null;
const fmt=(n,d=2)=>Number.isFinite(n)?n.toFixed(d):'—',stamp=s=>[Math.floor(s/60),Math.floor(s%60)].map(n=>String(n).padStart(2,'0')).join(':');
const statusMessage=remote?'僅在你同意後上傳，單檔上限 50 MiB、最長 20 分鐘。':native?'音檔由這台電腦上的 Python 程式分析，不會送到外部伺服器。':'音檔只在這個瀏覽器內分析，不會上傳。';
if(key){$('engine').lastChild.textContent='本機 App 版';show('advanced')}
if(cloud){
 $('engine').lastChild.textContent=remote?'雲端 Python 版':'瀏覽器版';
 show('change',false);show('cloudNotice',remote);
 if(remote){
  $('drop').querySelector('.sub').textContent='WAV、M4A 或 AAC，50 MiB 以內，最長 20 分鐘';
  text('privacyHelp','只有同意後才會傳送錄音至分析伺服器，完成、取消或逾時後清除暫存檔。');
 }
}
show('syncPanel',linked);
text('privacyText',statusMessage);
function ref(meta){
 text('from',meta.origin||'—');text('to',meta.end||'—');text('coverage',meta.end?fmt(meta.coverage*100,1)+'%':'—');
 const bad=meta.failed||meta.stale||!meta.end;
 const onLive=liveMode&&!custom&&!useBuiltin&&!!live;
 text('refKind',custom?'自選紀錄':liveMode?(onLive?'線圈站最新':liveState==='loading'?'讀取中':'內建紀錄'):!linked?'內建紀錄':!hasDB?'尚未連線':meta.failed?'上次成功紀錄':meta.stale?'請檢查時段':'線圈站');
 text('refNote',custom?'目前使用自選 NPZ。':liveMode?liveNote(onLive):!linked?'內建歷史資料。其他日期請載入同期線圈檔。':!hasDB?'尚未取得線圈資料，無法比對。':meta.failed?'讀取失敗，保留上次有效資料。請確認錄音在上方時段內。':meta.stale?'紀錄超過 20 分鐘未更新或時間異常，請確認時段。':'每分鐘檢查一次。線圈站約每 10 分鐘更新一批。');
 show('reset',!!custom);text('reset',linked?'恢復線圈站':liveMode&&live&&!useBuiltin?'恢復最新紀錄':'恢復內建');
 if(liveMode){
  show('source',!custom&&(!!live||useBuiltin));
  text('source',useBuiltin?'改用線圈站最新紀錄':'改用內建紀錄（12/11–12/13）');
 }
 show('syncPanel',(linked||liveMode)&&!custom);
 if(liveMode&&!custom){
  const warn=liveState==='failed'||(onLive&&liveLag()>60);
  $('syncState').dataset.warn=String(warn);
  text('syncState',liveState==='loading'?'正在下載線圈站最新紀錄…':liveChecked?'最後檢查 '+clockText(liveChecked)+'（台灣）'+(liveState==='failed'?'，連線失敗':''):'連線失敗，請稍後重試');
 }else if(linked&&!custom){
  $('syncState').dataset.warn=String(!!bad);
  text('syncState',meta.checked?'最後檢查 '+new Date(meta.checked*1000).toLocaleTimeString('zh-TW',{hour12:false,timeZone:'Asia/Taipei'})+'（台灣）':'等待檢查');
 }
}
function clockText(ms){return new Date(ms).toLocaleTimeString('zh-TW',{hour12:false,timeZone:'Asia/Taipei'})}
// Minutes between the last second of the live record (Taiwan time) and now.
function liveLag(){
 const t=Date.parse((liveMeta?.end||'').replace(' ','T')+'+08:00');
 return Number.isFinite(t)?Math.round((Date.now()-t)/60000):Infinity
}
function liveNote(onLive){
 if(onLive){
  const lag=liveLag();
  if(lag>60)return '線圈站紀錄已約 '+(lag>=120?Math.round(lag/60)+' 小時':lag+' 分鐘')+'沒有更新，最近錄的音可能不在範圍內。'+(liveState==='failed'?'最近一次下載失敗，沿用先前載入的紀錄。':'');
  return '開啟網頁時自動下載線圈站最新紀錄（最近約兩天），每 5 分鐘再檢查一次。'+(liveState==='failed'?'最近一次下載失敗，沿用先前載入的紀錄。':'')
 }
 if(useBuiltin&&live)return '目前使用內建歷史紀錄（固定時段）。';
 if(liveState==='loading')return '正在下載線圈站最新紀錄，完成前先顯示內建紀錄的時段。';
 return '暫時無法取得線圈站最新紀錄，先使用內建歷史資料。可稍後按「立即檢查」。'
}
async function refreshLive(){
 if(!liveMode)return;
 if(pendingLive)return pendingLive;
 $('syncNow').disabled=true;
 if(!live){liveState='loading';if(!custom)ref(mainRef)}
 pendingLive=(async()=>{
  const owner=new AbortController(),timeout=setTimeout(()=>owner.abort(),30000);
  try{
   const res=await fetch(liveURL,{cache:'no-store',signal:owner.signal});
   if(!res.ok)throw Error('HTTP '+res.status);
   const blob=await res.blob();
   if(!blob.size||blob.size>16777216)throw Error('size');
   const meta=await browser(owner,{custom:blob,inspect:true},()=>{});
   live=blob;liveMeta=meta;liveState='ok'
  }catch(e){
   liveState='failed'
  }finally{
   clearTimeout(timeout);owner.abort();liveChecked=Date.now();
   if(!useBuiltin&&live)mainRef=liveMeta;
   if(!custom)ref(mainRef);
   $('syncNow').disabled=false;pendingLive=null
  }
 })();
 return pendingLive
}
let pendingSync;
async function sync(force=false){
 if(!linked)return;
 if(pendingSync)await pendingSync;
 $('syncNow').disabled=true;
 pendingSync=(async()=>{
  try{
   const res=await fetch('status'+(force?'?refresh':''),{cache:'no-store',headers:{'X-Key':key}});
   if(!res.ok)throw Error();
   mainRef=await res.json();hasDB=!!mainRef.end;
   if(!custom)ref(mainRef);
  }catch{if(!custom){text('syncState','連線失敗，請稍後重試');$('syncState').dataset.warn='true'}}
  finally{$('syncNow').disabled=false}
 })();
 await pendingSync;
}
ref(mainRef);
if(liveMode){
 $('syncNow').onclick=()=>refreshLive();
 $('source').onclick=()=>{useBuiltin=!useBuiltin;mainRef=!useBuiltin&&live?liveMeta:builtinRef;ref(mainRef)};
 setInterval(()=>{if(!job&&!document.hidden)refreshLive()},300000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!job&&Date.now()-liveChecked>120000)refreshLive()});
 refreshLive();
}
if(linked){
 $('syncNow').onclick=()=>sync(true);
 setInterval(()=>sync(),60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 sync();
}
function sketch(){
 const c=$('trace'),w=c.clientWidth,h=c.clientHeight,p=Math.min(2,devicePixelRatio||1);
 c.width=w*p;c.height=h*p;const g=c.getContext('2d');g.scale(p,p);
 const fade=g.createLinearGradient(0,0,w,0);
 for(const [x,a] of [[0,0],[.2,.25],[.62,.85],[1,0]])fade.addColorStop(x,'rgba(31,106,191,'+a+')');
 g.strokeStyle=fade;g.lineWidth=1.25;
 for(let j=-6;j<7;j++){
  g.globalAlpha=j===0?1:.33;g.beginPath();
  for(let i=0;i<=w;i++){
   const u=i/w,r=Math.sin(u*Math.PI),y=Math.sin(u*21+.25*j)*(.5+.46*Math.cos(u*11-.35+j*.06));
   g.lineTo(i,h*(.5+r*(.445*y+.009*j)))
  }g.stroke()
 }
}
new ResizeObserver(sketch).observe($('trace'));sketch();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let inView=true;
function refreshClock(){
 cancelAnimationFrame(raf);
 if(job&&inView)clock(performance.now())
}
new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;refreshClock()}).observe($('clock'));
new MutationObserver(refreshClock).observe(document.body,{attributes:true,attributeFilter:['class']});
function clock(now){
 if(!job)return;
 const c=$('clock'),ctx=c.getContext('2d'),t=reduced.matches?0:(now-startTime)/1000;
 if(c.width!==480)c.width=c.height=480;
 ctx.setTransform(2,0,0,2,240,240);ctx.clearRect(-120,-120,240,240);
 function ellipse(r,s,a,b,i,color,line){
  ctx.beginPath();ctx.ellipse(0,0,r,s,i,a,b);ctx.strokeStyle=color;ctx.lineWidth=line;ctx.stroke()
 }
 for(let k=0;k<60;k++){
  let a=Math.PI*k/30;ellipse(84,84,a,a+.014,0,k%5?'#b1c7e1':'#4c75a5',k%5?3:8)
 }
 ellipse(72,72,0,6.284,0,'#32495e',1);
 for(let i=0;i<3;i++){
  const a=t*(1+i*.14)+i*2.09,q=t*.31+i*1.047;
  const r=104,s=104*(.39+.39*Math.cos(t*.73+i)**2);
  ellipse(r,s,0,6.284,q,'#2b79bc32',1);
  ellipse(r,s,a,a+.88,q,i===1?'#c4812a':'#8fc1f0',2.2);
  ctx.save();ctx.rotate(q);ctx.beginPath();ctx.arc(r*Math.cos(a+.88),s*Math.sin(a+.88),3.3,0,6.284);ctx.fillStyle=i===1?'#b2721d':'#155bae';ctx.fill();ctx.restore()
 }
 ctx.beginPath();ctx.arc(0,0,37,0,6.284);ctx.fillStyle='#1b344b';ctx.fill();
 ctx.textAlign='center';ctx.font='600 18px Consolas';ctx.fillStyle='#cfe4ff';ctx.fillText('60 Hz',0,6);
 if(inView&&!document.body.classList.contains('paused'))raf=requestAnimationFrame(clock)
}
function halt(){
 const owner=job;job=null;owner?.abort();cancelAnimationFrame(raf);clearInterval(timer);show('busy',false)
}
function clear(){
 halt();result=null;const p=$('player');p.pause();p.removeAttribute('src');p.load();show('player',false);
 if(audioURL)URL.revokeObjectURL(audioURL);audioURL=null;
 for(const id of ['record','report'])show(id,false);
 for(const id of ['start','tips'])show(id);
 $('sections').replaceChildren();window.setAnalysis(null);$('metrics').replaceChildren();
 for(const id of ['filename','answer','why','caution','cut','basis','warning'])text(id,'');
 $('wav').value='';$('npz').value=''
}
const steps=native?['讀取錄音與線圈紀錄','檢查錄音品質','比較各頻帶的訊號','追蹤頻率與檢查接點','搜尋相符的時段','整理鑑識報告']:['讀取錄音與線圈紀錄','調整取樣率','分析 8 秒片段','分析 16 秒片段','搜尋相符的時段','參考引導比對'];
function stage({stage:i,done,total},inspect){
 text('task',inspect?'讀取線圈紀錄':steps[i]);
 text('status',inspect?'檢查起始時間和每秒的頻率。':'步驟 '+(i+1)+' / 6'+(total&&i>1?'　'+done+' / '+total+(i===4?' 條軌跡':' 幀'):''));
 $('progress').max=6;$('progress').value=i+(total?done/total:0)
}
function browser(owner,payload,update){
 return new Promise((resolve,reject)=>{
  const url=URL.createObjectURL(new Blob(['('+window.ENFWorker.toString()+')()'],{type:'text/javascript'}));
  const worker=new Worker(url);
  owner.signal.addEventListener('abort',()=>{worker.terminate();URL.revokeObjectURL(url);reject(new Error('已取消'))},{once:true});
  worker.onerror=()=>reject(new Error('瀏覽器無法啟動本機分析。'));
  worker.onmessage=({data})=>data.error?reject(new Error(data.error)):data.result?resolve(data.result):update(data);
  const run=()=>{if(!owner.signal.aborted)worker.postMessage({...payload,reference:payload.custom?null:window.ENF_REFERENCE})};
  if(payload.custom||window.ENF_REFERENCE)run();
  else{const s=document.createElement('script');s.src='reference.js';s.onload=run;s.onerror=()=>reject(new Error('無法載入內建紀錄，請確認網站的檔案完整。'));document.head.append(s)}
 })
}
async function python(owner,{file,custom},update){
 const options=['harmonics','alpha','lambda','peaks'].map(k=>Number($(k).value));
 const response=await fetch('analyze',{method:'POST',signal:owner.signal,headers:{'X-Key':key,'X-Options':JSON.stringify(options),'X-Ref':String(custom?.size||0)},body:new Blob([custom,file].filter(Boolean))});
 if(!response.ok)throw new Error(remote?'伺服器忙碌或資料尚未就緒，請稍後重試。':'連線失效，請重新整理頁面。');
 const stream=response.body.getReader(),dec=new TextDecoder();let pending='';
 while(true){
  const {done,value}=await stream.read();if(done)break;
  const rows=(pending+dec.decode(value,{stream:true})).split('\n');pending=rows.pop();
  for(const row of rows){
   if(!row.trim())continue;
   const msg=JSON.parse(row);
   if(msg.error)throw new Error(msg.error);
   if(msg.result)return msg.result;
   update(msg)
  }
 }
 throw new Error(remote?'雲端分析中斷，請稍後重試。':'本機分析中斷，請重新啟動 App。')
}
async function run(file=null,inspect=null){
 if(job)return;
 if(remote&&file&&!$('agreeUpload').checked){text('warning','請先勾選同意上傳，再選擇錄音。');$('wav').value='';return}
 if(remote&&file&&file.size>52428800){text('warning','雲端版請使用 50 MiB 以內的錄音。');return}
 if(remote&&file)$('agreeUpload').checked=false;
 if(cloud&&inspect)return;
 if(file&&(!window.ENFAudio.accepts(file.name)||!file.size||file.size>209715200)){text('warning','請選擇一份未超過 200 MiB 的 WAV、M4A 或 AAC 錄音。');$('wav').value='';return}
 if(inspect&&(!/\.npz$/i.test(inspect.name)||!inspect.size||inspect.size>16777216)){text('warning','請選擇一份未超過 16 MiB 的 NPZ 檔。');return}
 if(native&&!inspect)for(const el of document.querySelectorAll('.params input'))if(!el.value||!el.checkValidity()){$('advanced').open=true;el.required=true;el.reportValidity();return}
 clear();const owner=job=new AbortController();startTime=performance.now();
 show('start',false);show('busy');show('record',!inspect);$('clear').hidden=true;
 text('filename',file?.name||'');
 const update=state=>{if(job===owner)stage(state,inspect)};
 update({stage:0});clock(startTime);
 const elapsed=()=>text('elapsed','已用時間　'+stamp((performance.now()-startTime)/1000));
 elapsed();timer=setInterval(elapsed,500);$('desk').scrollIntoView();
 let anchor;
 function remember(){
  if($('intro').getBoundingClientRect().top<innerHeight*.32)anchor=$('intro').getBoundingClientRect().top
 }
 try{
  let selected=inspect||custom,source=null;
  if(file){
   const opened=await window.ENFAudio.open(file,owner.signal,share=>{if(job===owner)text('status','正在讀取 M4A 錄音　'+Math.round(share*100)+'%')});
   if(job!==owner)return;
   source=opened.source;audioURL=URL.createObjectURL(opened.playable?file:opened.file);file=opened.file;
   $('player').src=audioURL;show('player');
   if(remote&&file.size>52428800)throw Error('雲端版的錄音最長 20 分鐘，請剪短後再試。')
  }
  if(liveMode&&!selected&&!useBuiltin){
   if(pendingLive)await pendingLive;
   if(owner.signal.aborted)return;
   selected=live
  }
  if(linked&&!selected){
   await sync(false);
   if(owner.signal.aborted)return;
   if(!hasDB)throw Error('尚未取得線圈紀錄，請稍後重試或按立即檢查。');
   if(cloud==='browser'){
    const res=await fetch('latest.npz',{cache:'no-store',signal:owner.signal});
    if(!res.ok)throw Error('無法下載最新線圈資料。');
    selected=await res.blob();
   }
  }
  const r=await (native&&!inspect?python:browser)(owner,{file,custom:selected,inspect:!!inspect},update);
  if(job!==owner)return;
  remember();halt();
  if(inspect){custom=inspect;clear();ref(r);return}
  result=r;r.source=source;r.elapsed=+(0.001*(performance.now()-startTime)).toFixed(2);$('player').pause();report(r)
 }catch(e){
  if(job!==owner&&job!==null)return;
  if(owner.signal.aborted&&job!==owner&&!result)return;
  remember();clear();text('warning',e instanceof TypeError?'無法完成分析。請檢查本機程式是否仍在執行。':e.message)
 }finally{
  if(anchor!==undefined)window.scrollBy({top:$('intro').getBoundingClientRect().top-anchor,behavior:'instant'})
 }
}
const node=(parent,name,str)=>{const el=document.createElement(name);if(str!==undefined)el.textContent=str;parent.append(el);return el};
// Keep each date and time on one line when the text wraps.
function stamps(e){
 const parts=e.textContent.split(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
 if(parts.length>1)e.replaceChildren(...parts.map((s,i)=>{if(i%2===0)return s;const q=document.createElement('span');q.className='stamp';q.textContent=s;return q}))
}
function details(title,lead){
 const d=node($('sections'),'details');node(d,'summary',title);if(lead)node(d,'p',lead);return d
}
function table(d,heads,rows){
 const box=node(d,'div');box.className='scroll';box.tabIndex=0;
 const tab=node(box,'table'),head=node(node(tab,'thead'),'tr');if(heads.length>4)tab.className='cards';
 heads.forEach(t=>node(head,'th',t));const body=node(tab,'tbody');
 for(const row of rows){let tr=node(body,'tr');row.forEach((val,i)=>{const cell=node(tr,'td',val);cell.dataset.label=heads[i];stamps(cell)})}
}
function report(r){
 show('clear');show('report');
 const passed=r.rows.filter(a=>a.usable).length,tracks=r.tracks||[];
 text('mode',(r.engine||'瀏覽器版'));
 text('badge',r.ok?'找到相符時段':'無法確認錄音時間');$('badge').className=r.ok?'good':'bad';
 text('answer',r.ok?'推估起點　'+r.time:'沒有足夠依據回報時間');
 if(linked&&!custom)sync();
 const g=r.guided||{},rejected=!r.gappy&&!r.conflict&&Number.isFinite(r.level)&&r.level>2&&r.agree>=2?'四次比對中有 '+r.agree+' 次指向相近的時間，但平均頻率至少相差 '+fmt(r.level)+' mHz，超過 2 mHz 的上限。':r.reason;
 text('why',r.ok?(r.by==='guided'?'錄音中的電網訊號較弱，四次比對無法確認時間。改用參考引導比對後，這個起點的分數明顯高於其他時段。':(r.agree===4&&r.tracks.every(q=>q.time===r.time)?'四次比對都指向同一秒。':'四次比對中有 '+r.agree+' 次指向相近的時間。')+(r.by==='both'?'參考引導比對的結果相符。':''))+'請再核對原始錄音和線圈站時鐘。':rejected||'請確認線圈紀錄涵蓋錄音時段。');
 text('caution',[r.duration<480?'錄音不足八分鐘，短片段較容易誤配。':'',r.clips>=.001?'錄音有破音，請留意訊號失真。':''].join(' ').trim());
 for(const [k,v] of [['錄音長度',stamp(r.duration)],['可用諧波',passed+' / '+r.rows.length],['一致的比對結果',tracks.length?r.agree+' / 4':'—'],['最小平均頻率差',Number.isFinite(r.level)?fmt(r.level,3)+' mHz':'—']]){
  let div=node($('metrics'),'div');node(div,'span',k);node(div,'b',v)
 }
 text('basis','選擇圖表查看本次錄音的分析數據。');window.setAnalysis(r);
 text('cut',r.splice?'頻率變化最明顯的位置在 '+stamp(r.splice.sec)+'。前後相差 '+fmt(r.splice.raw)+' mHz。自然起伏也可能造成落差，單靠這個位置無法判定剪接。':'這次沒有足夠的有效資料可判讀剪接。');
 if(linked||liveMode)text('caution',[$('caution').textContent,'本次比對採用 '+r.origin+' 至 '+r.end+' 的紀錄。'].filter(Boolean).join(' '));
 stamps($('answer'));stamps($('caution'));
 const files=details('錄音與參考紀錄','處理時間 '+r.elapsed+' 秒。參考時段沿用線圈站的時間。');
 table(files,['項目','數值'],[['取樣率',r.rate+' Hz'+(r.source?`，由${r.source.format==='無損 M4A'?'':' '}${r.source.format} 轉換`:'')],['聲道數',r.source?.channels||r.channels],['峰值',fmt(r.peak*100)+'% FS'],['破音率',fmt(r.clips*100,3)+'%'],['參考紀錄',r.origin+' 至 '+r.end],['有效比例',fmt(r.coverage*100,1)+'%'],['比對起點數',r.positions?r.positions.toLocaleString():'未進行比對'],...(r.params?[['軌跡參數','諧波 '+r.params.harmonics+' 個，α '+r.params.alpha+'，λ '+r.params.lam+'，候選峰 '+r.params.topn+' 個']]:[])]);
 const bands=details('諧波檢查','訊噪比至少 10 dB，頻率標準差不超過 150 mHz，才列為可用。');
 table(bands,['頻率','訊噪比','頻率標準差','判定'],r.rows.map((q,i)=>[(i+1)*60+' Hz',fmt(q.snr,1)+' dB',fmt(q.std,1)+' mHz',q.usable?'可用':'未通過']));
 if(tracks.length){
  const votes=details('四次比對的候選時間','兩種方法分別檢查 8 秒和 16 秒片段。相關係數越接近 1，兩條曲線的起伏越相似，不能當作準確率。');
  table(votes,['方法','片段','候選起點','相關係數 r','與次佳差距','平均頻率差'],tracks.map(q=>[q.method%2?'動態規劃':'加權中位數',q.method<2?'8 秒':'16 秒',q.time,fmt(q.r,4),fmt(q.margin,4),fmt(q.level,3)+' mHz']))
 }
 if(g.gap!==undefined){
  const lead=details('參考引導比對','把線圈紀錄疊到錄音的頻譜上，累加六個諧波的能量，再和其他時段比較。訊號較弱時也能使用。');
  table(lead,['候選起點','最佳分數 z','次佳分數 z','差距','需要的差距','判定'],[[g.time,fmt(g.z),fmt(g.u),fmt(g.gap),fmt(g.need),g.ok?'達到門檻':'未達門檻']])
 }else if(g.reason)details('參考引導比對',g.reason);
 for(const [name,label,caption] of [['search','全部時段的比對分數','每五分鐘保留最高分，供檢視其他可能的時段。'],['track','錄音中的頻率變化','比較各方法追蹤到的電網頻率。'],['weights','各諧波的權重','權重越高，該頻帶在這一秒的影響越大。'],['splice','剪接線索圖','圖上的高點只代表頻率落差，仍須回聽確認。']]){
  if(!r.images?.[name])continue;
  const d=details(label,caption),img=node(node(d,'figure'),'img');img.alt=label;img.src='data:image/png;base64,'+r.images[name]
 }
 show('csv',!!r.csv);if($('navUpload').hasAttribute('aria-current')){$('answer').focus({preventScroll:true});$('record').scrollIntoView()}
}
function download(value,name,type){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([value],{type}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('json').onclick=()=>{const {images,csv,...data}=result;download(JSON.stringify({...data,file:$('filename').textContent,overlayUnits:['seconds','reference_mHz','recording_mHz']},null,2),'ENF-report.json','application/json')};
$('csv').onclick=()=>download(result.csv,'ENF-track.csv','text/csv');
$('print').onclick=()=>window.print();
$('clear').onclick=$('restart').onclick=$('cancel').onclick=()=>{clear();$('desk').scrollIntoView();$('drop').focus({preventScroll:true})};
$('change').onclick=()=>$('npz').click();$('reset').onclick=()=>{custom=null;ref(mainRef)};
$('drop').onclick=()=>$('wav').click();
if(matchMedia('(hover:none) and (pointer:coarse)').matches)$('drop').querySelector('strong').textContent='選擇錄音檔';
$('wav').onchange=e=>{if(e.target.files[0])run(e.target.files[0])};
$('npz').onchange=e=>{if(e.target.files[0])run(null,e.target.files[0])};
for(const event of ['dragover','drop'])window.addEventListener(event,e=>{if(e.dataTransfer?.types.includes('Files'))e.preventDefault()});
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('over')};
$('drop').ondragleave=()=>$('drop').classList.remove('over');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('over');if(e.dataTransfer.files.length!==1)text('warning','請一次選擇一份錄音。');else run(e.dataTransfer.files[0])};
document.addEventListener('visibilitychange',()=>{if(document.hidden)$('player').pause()});
window.addEventListener('pagehide',e=>{if(!e.persisted||job)clear()});
function jump(){const id=location.hash.slice(1);if(['glossary','sources'].includes(id)){$(id).open=true;$(id).scrollIntoView()}}
window.addEventListener('hashchange',jump);jump();
})();
