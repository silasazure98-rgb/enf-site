(()=>{
 'use strict';
 const $=id=>document.getElementById(id),{min,max,abs,floor,ceil,round}=Math;
 const lab=$('lab'),hold=$('labStage'),canvas=$('labCanvas'),copies=[...hold.querySelectorAll('.labCopy')],links=[...hold.querySelectorAll('.labNav div a')];
 const data=window.ENF_LAB;
 const g={p:-1,mx:0,my:0,cut:1,gap:1,point:0,mode:'ready',t:0,strength:+$('strength').value,solo:$('solo').selectedIndex,phase:0,elapsed:0};
 const draw=window.ENFLabArt(canvas,g);
 let active=-1,target=-1,visible=false,req=0,last=0,paused=false,tx=0,ty=0,oldHeight=0,oldTop=0;
 const time=sec=>String(floor(sec/60)).padStart(2,'0')+':'+String(floor(sec%60)).padStart(2,'0');
 const dt=s=>s.slice(0,16).replaceAll('-','/');
 function wake(){if(!req&&visible&&!document.hidden)req=requestAnimationFrame(tick)}
 function jump(id){
  document.documentElement.classList.remove('smooth');
  $(id).scrollIntoView({block:'start',behavior:'instant'});locate()
 }
 function nav(n){
  if(active!==n){
   active=n;
   copies.forEach((el,i)=>{
    el.hidden=i!==n;
    if(i===n)links[i].setAttribute('aria-current','step');else links[i].removeAttribute('aria-current')
   });
   $('labPrev').href='#'+['results','splice','experiment'][n];
  }
  $('labNext').href=n?'#overview':'#experiment';
  $('labNext').textContent=n?'技術原理':'下一幕'
 }
 function locate(){
  const rect=lab.getBoundingClientRect(),height=hold.offsetHeight;
  g.release=max(0,-rect.top/height-2);
  target=max(-1,min(1,-rect.top/height));
  oldHeight=height;oldTop=rect.top;
  const was=visible;visible=rect.top<innerHeight&&rect.bottom>0;
  if(visible&&!was||abs(g.p-target)>1.28)g.p=target;
  wake()
 }
 function tick(now){
  req=0;if(!visible||document.hidden)return;
  const delta=min(.07,(now-last)/1000||.02);
  paused=document.body.classList.contains('paused')||$('notes').open;
  g.static=paused;
  if(delta<window.ENFQuality.interval()&&!paused){wake();return}
  last=now;
  const ease=paused?1:1-Math.exp(-delta*14);
  if(!paused)g.t+=delta;
  const towards=paused?max(0,round(target)):target;
  g.p+=(towards-g.p)*ease;if(abs(g.p-towards)<.001)g.p=towards;
  g.mx+=((paused?0:tx)-g.mx)*ease;g.my+=((paused?0:ty)-g.my)*ease;
  g.gap+=(g.cut-g.gap)*ease;if(abs(g.gap-g.cut)<.001)g.gap=g.cut;
  const n=max(0,min(1,round(g.p)));
  nav(n);
  const d=n-max(g.p,0);
  copies[n].style.opacity=1-.36*min(1,max(0,(abs(d)-.24)/.26));
  copies[n].style.transform='translateY('+d*18+'px)';

  draw();
  if(!paused&&(g.release<.56||g.mode==='busy'))wake()
 }
 function resize(){
  const h=hold.offsetHeight;
  if(oldHeight&&oldHeight!==h&&oldTop<=1&&oldTop>=-oldHeight-1){
   window.scrollBy({top:lab.getBoundingClientRect().top-oldTop*h/oldHeight,behavior:'instant'})
  }
  locate()
 }
 window.addEventListener('scroll',locate,{passive:true});
 window.addEventListener('resize',resize);
 window.addEventListener('pageshow',locate);
 document.addEventListener('visibilitychange',locate);
 new MutationObserver(wake).observe(document.body,{attributes:true,attributeFilter:['class']});
 new MutationObserver(wake).observe($('notes'),{attributes:true,attributeFilter:['open']});
 if(window.ResizeObserver)new ResizeObserver(wake).observe(canvas);
 canvas.addEventListener('pointermove',e=>{
  const b=canvas.getBoundingClientRect();tx=(e.clientX-b.left)/b.width*2-1;ty=(e.clientY-b.top)/b.height*2-1;wake()
 });
 canvas.onpointerleave=()=>{tx=ty=0;wake()};
 function group(id,key,fn){
  const buttons=[...$(id).children];
  buttons.forEach((el,i)=>el.onclick=()=>{
   g[key]=i;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));fn();wake()
  })
 }
 function showCut(){
  const x=data.cuts[g.cut],isB=!!g.cut,buttons=$('cutPoint').children;
  $('cutDesc').textContent=isB?'B 是用兩段線圈錄音接成的測試檔。前五分鐘取自 A，接著換成早一小時錄下的片段。':'A 的兩段來自同一筆連續錄音。以第五分鐘為界，前後的線圈時間相差剛好五分鐘。';
  $('cutFirst').textContent=x.parts[0].start.slice(11);$('cutLast').textContent=x.parts[1].start.slice(11);
  $('cutLast').classList.toggle('changed',isB);
  buttons[0].classList.toggle('changed',isB);
  buttons[0].textContent=(isB?'已知接點':'對照位置')+'　05:00';buttons[1].textContent='分數最高　'+time(x.peak);
  $('cutNote').textContent=g.point?'階梯分數 '+x.score.toFixed(2)+'，前後相差 '+x.raw.toFixed(2)+' mHz。'+(isB?'最高分出現在第 560 秒，與接點不同。':'完整錄音也有落差，高分不能證明剪接。'):
   isB?'紅線是逐筆核對原檔找到的接點。按「分數最高」看程式標出的另一個位置。':'藍色切面標出相同的第五分鐘。試著比較兩份錄音的最高分位置。'
 }
 group('chooseCut','cut',showCut);group('cutPoint','point',showCut);showCut();
 function showExperiment(){
  g.strength=+$('strength').value;g.solo=$('solo').selectedIndex;
  const r=data.voice.runs[g.strength],desc=r.db===null?'無人聲':(r.db>0?'+':'')+r.db+' dB';
  $('db').textContent=desc;$('strength').setAttribute('aria-valuetext',desc);
  $('singleErr').textContent=r.a[g.solo].toFixed(2)+' mHz';$('multiErr').textContent=r.b.toFixed(2)+' mHz';
  $('resetNoise').textContent=g.strength?'移除人聲':'加入人聲';wake()
 }
 $('strength').oninput=$('solo').onchange=showExperiment;
 $('resetNoise').onclick=()=>{$('strength').value=g.strength?0:11;showExperiment()};
 showExperiment();

 locate();
})();