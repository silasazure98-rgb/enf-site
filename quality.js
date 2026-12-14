// Pixel and geometry budgets affect rendering only. Signal processing always uses the source data.
window.ENFQuality=(()=>{
 const touch=matchMedia('(pointer: coarse)');
 const limited=navigator.connection?.saveData||navigator.deviceMemory<=2||navigator.hardwareConcurrency<=2;
 const compact=()=>limited||innerWidth<=760||touch.matches&&innerWidth<1200;
 function pixels(w,h,plot=false){
  const mobile=compact();
  const cap=limited?1.12:mobile?(plot?1.6:1.36):plot?2:1.55;
  return Math.min(devicePixelRatio||1,cap,Math.sqrt((limited?520000:mobile?860000:3100000)/Math.max(1,w*h)));
 }
 return {compact,pixels,limited,interval:()=>limited?.04:compact()?.031:.022}
})();
