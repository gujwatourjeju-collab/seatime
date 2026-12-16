/* South Sea: coastal rock benches remain fixed as the moving water fills them. */
(()=>{
'use strict';
const assetBase=document.currentScript.src;
const load=src=>{const im=new Image();im.decoding='async';im.src=new URL(src,assetBase).href;return im};
const bed=load('south/rock-shelf.webp'), ripple=load('west/marine-ripple-v5.webp');
const horizon=.498, shore=.62;
// Pixel-traced extreme-ebb shelf outline in the photographic plate.
const lip=[.593,.590,.587,.588,.586,.579,.573,.571,.573,.595,.619,.623,.627,.647,.656,.662,.667];
function rockLip(x){
 const u=Math.max(0,Math.min(lip.length-1.001,x*(lip.length-1))),i=Math.floor(u),t=u-i;
 return lip[i]+(lip[i+1]-lip[i])*t-shore;
}
window.createSouthShelf=(ctx,onReady)=>{
 for(const im of [bed,ripple])if(!im.complete)im.addEventListener('load',onReady,{once:true});
 let draw;
 return(w,h,cm,t,light,foam,wx)=>{
  if(!bed.naturalWidth||!ripple.naturalWidth)return false;
  const scale=Math.max(w/bed.naturalWidth,h/bed.naturalHeight);
  const W=bed.naturalWidth*scale,H=bed.naturalHeight*scale;
  const fit=[.50*(1-W/w),.61*(1-H/h),W/w,H/h];
  draw ||= window.createWestWaterSoft(ctx,[bed,ripple],{
   horizon,shore,reach:.205,profile:rockLip,
   palette:[[91,131,128],[48,102,126],[28,75,110]]
  });
  const ok=draw(w,h,Math.max(0,Math.min(1,cm/250)),t,light,foam,fit,wx);
  if(ok){ctx.canvas.dataset.southSurface='rock-shelf-water';ctx.canvas.dataset.tideCm=cm;}
  return ok;
 };
};
})();
