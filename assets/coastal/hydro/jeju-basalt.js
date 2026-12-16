/* These three reference photographs have separate traced water/rock edges.
   The same coast renderer uses that edge as its geometry for each still. */
(()=>{
'use strict';
const assetBase=document.currentScript.src;
const horizon={18:.431,55:.429,235:.370};
const edges={
 18:[[0,.583],[.06,.572],[.12,.565],[.17,.584],[.23,.582],[.29,.597],[.36,.581],[.43,.581],[.50,.578],[.57,.568],[.64,.560],[.70,.571],[.77,.575],[.83,.582],[.90,.579],[.95,.579],[1,.567]],
 55:[[0,.756],[.06,.757],[.10,.753],[.16,.725],[.22,.709],[.28,.706],[.35,.711],[.42,.703],[.46,.693],[.53,.680],[.59,.673],[.65,.662],[.70,.646],[.75,.631],[.79,.607],[.83,.596],[.88,.602],[.93,.612],[.97,.600],[1,.605]],
 235:[[0,.791],[.054,.781],[.113,.768],[.177,.779],[.23,.787],[.29,.775],[.36,.768],[.43,.777],[.49,.771],[.56,.785],[.62,.793],[.68,.791],[.74,.784],[.81,.782],[.87,.780],[.91,.772],[.96,.779],[1,.777]]
};
const load=src=>{const im=new Image();im.decoding='async';im.src=new URL(src,assetBase).href;return im};
const ripple=load('west/marine-ripple-v5.webp');
const plates=Object.fromEntries([18,55,235].map(n=>[n,load('reference/'+n+'.webp')]));
function profile(points){
 return x=>{
  if(x<=0)return points[0][1];
  if(x>=1)return points.at(-1)[1];
  const i=points.findIndex(point=>point[0]>=x);
  const [ax,ay]=points[i-1],[bx,by]=points[i];
  return ay+(by-ay)*(x-ax)/(bx-ax);
 };
}
window.createJejuBasalt=(ctx,onReady)=>{
 for(const im of [ripple,...Object.values(plates)])if(!im.complete)im.addEventListener('load',onReady,{once:true});
 const drawers={};
 return(w,h,cm,t,foam,light,wx)=>{
  const bed=plates[cm];
  if(!bed?.naturalWidth||!ripple.naturalWidth)return false;
  const scale=w/bed.naturalWidth,H=bed.naturalHeight*scale;
  drawers[cm] ||= window.createWestWaterSoft(ctx,[bed,ripple],{
   horizon:horizon[cm],shore:0,reach:0,profile:profile(edges[cm]),photoBasalt:true,
   palette:[[73,153,144],[35,122,142],[24,84,125]]
  });
  const ok=drawers[cm](w,h,cm/250,t,light,foam,[0,(1-H/h)*.5,1,H/h],wx);
  if(ok){ctx.canvas.dataset.jejuSurface='basalt-shared-water';ctx.canvas.dataset.tideCm=cm;}
  return ok;
 };
};
})();
