if(document.documentElement.dataset.key)document.getElementById('privacyHelp').textContent='音檔只交給這台電腦上的分析程式。工作完成或取消後，程式會清除暫存副本。';
const cite=document.getElementById('siteCitation'),statusEl=document.getElementById('copyStatus');
document.getElementById('copySource').onclick=async()=>{
 const value=cite.textContent+(location.protocol==='https:'?' '+location.origin+location.pathname:'');
 try{await navigator.clipboard.writeText(value);statusEl.textContent='已複製'}
 catch{const r=document.createRange();r.selectNodeContents(cite);getSelection().removeAllRanges();getSelection().addRange(r);statusEl.textContent='已選取，請按複製'}
};
if(document.documentElement.dataset.key){
 const stop=document.getElementById('stopService');stop.hidden=false;
 stop.onclick=async()=>{
  if(!confirm('要停止這次啟動的鑑識服務嗎？線圈站不受影響。'))return;
  try{
   const response=await fetch('shutdown',{method:'POST',headers:{'X-Key':document.documentElement.dataset.key}});
   if(response.ok){document.body.replaceChildren();const msg=document.createElement('p');msg.style='padding:10vw';msg.textContent='本機鑑識服務已關閉。要再次使用，請重新開啟弦外之音。';document.body.append(msg)}
   else alert('仍有錄音正在分析，請先完成或取消分析。')
  }catch{alert('無法連線，服務可能已關閉。')}
 };
}
