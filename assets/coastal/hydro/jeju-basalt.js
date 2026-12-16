/* The basalt coast is anchored to the exposed-ebb photograph for all levels.
   A continuously updated traced shoreline floods the same rocks, in place. */
(()=>{
'use strict';
const assetBase=document.currentScript.src;
const horizon=.431, reach=.225;
const edge=[[0,.583],[.06,.572],[.12,.565],[.17,.584],[.23,.582],[.29,.597],[.36,.581],[.43,.581],[.50,.578],[.57,.568],[.64,.560],[.70,.571],[.77,.575],[.83,.582],[.90,.579],[.95,.579],[1,.567]];
const load=src=>{const im=new Image();im.decoding='async';im.src=new URL(src,assetBase).href;return im};
const ripple=load('west/marine-ripple-v5.webp');
const bed=load('reference/18.webp');
function profile(points){
 return x=>{
  if(x<=0)return points[0][1];
  if(x>=1)return points.at(-1)[1];
  const i=points.findIndex(point=>point[0]>=x);
  const [ax,ay]=points[i-1],[bx,by]=points[i];
  return ay+(by-ay)*(x-ax)/(bx-ax);
 };
}
const clamp=x=>Math.max(0,Math.min(1,x));
const trace=profile(edge);
// Renderers and wildlife masks must agree about the moving waterline.
window.jejuBasaltCoastLine=(w,h,cm)=>{
 const H=w/366*792,Y=y=>(h-H)*.5+y*H;
 const tide=clamp(cm/250),advance=reach*tide**1.08;
 return {top:Y(horizon),bottom:Y(Math.min(.837,.579+advance)),
  dry:Y(Math.min(.868,.627+advance)),
  bottomAt:x=>Y(Math.min(.837,trace(x/w)-.012+advance))};
};
window.createJejuBasalt=(ctx,onReady)=>{
 for(const im of [ripple,bed])if(!im.complete)im.addEventListener('load',onReady,{once:true});
 let draw;
 return(w,h,cm,t,foam,light,wx)=>{
  if(!bed.naturalWidth||!ripple.naturalWidth)return false;
  const H=w*bed.naturalHeight/bed.naturalWidth;
  const tide=clamp(cm/250);
  draw ||= window.createWestWaterSoft(ctx,[bed,ripple],{
   horizon,shore:0,reach,profile:trace,photoBasalt:true,movingBasalt:true,
   palette:[[73,153,144],[35,122,142],[24,84,125]]
  });
  const ok=draw(w,h,tide,t,light,foam,[0,(1-H/h)*.5,1,H/h],wx);
  if(ok){ctx.canvas.dataset.jejuSurface='basalt-shared-water';ctx.canvas.dataset.tideCm=cm;}
  return ok;
 };
};
})();
