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
// A fixed relief mesh traced over the same basalt photograph. Positive values
// are ledges and individual boulders; negative values are local tide pools and
// drains. This controls illustration only, not surveyed heights or access.
const reliefComponents=[
 [.18,.633,.26,.035,.026],[.54,.624,.31,.052,.030],[.84,.606,.18,.047,.052],
 [.28,.702,.15,.069,-.019],[.62,.712,.15,.040,-.017],[.83,.703,.12,.052,.027],
 [.09,.776,.08,.029,.028],[.38,.772,.07,.035,.044],[.61,.788,.08,.043,.051],
 [.82,.784,.09,.058,.038],[.49,.805,.08,.030,-.030],[.25,.803,.09,.035,-.024]
];
function relief(x,y){
 let dz=0;
 for(const [cx,cy,rx,ry,z] of reliefComponents){
  const lx=(x-cx)/rx,ly=(y-cy)/ry;
  const r=lx*lx+ly*ly;
  if(r<1)dz+=z*(1-r)*(1-r);
 }
 const inland=clamp((y-trace(x)-.026)/.047);
 // Mild high-frequency breakup is anchored to the rock, never to wave time.
 return inland*(dz+.0042*Math.sin(x*181+y*72)*Math.sin(y*158-x*57)+.0022*Math.sin(x*377+y*243));
}
// Remove only the baked white streaks on a few identified tidal-pool ribbons.
// Geometry and all dark rock outlines stay fixed; water movement supplies the
// only animated foam. RGB/contrast guards avoid washing out sunlit dry stone.
const originalFoam=[
 [.005,.815,.085,.784],[.059,.827,.179,.797],[.176,.828,.295,.80],
 [.287,.834,.438,.786],[.407,.821,.542,.782],[.563,.801,.696,.759],
 [.621,.785,.798,.754],[.762,.792,.892,.755]
];
function cleanBed(photo){
 const c=document.createElement('canvas');c.width=photo.naturalWidth;c.height=photo.naturalHeight;
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(photo,0,0);
 const {width:w,height:h}=c,p=g.getImageData(0,0,w,h),src=p.data.slice(),d=p.data;
 for(const [x0,y0,x1,y1] of originalFoam){
  for(let x=Math.max(2,Math.floor(x0*w));x<Math.min(w-2,Math.ceil(x1*w));x++){
   const f=clamp((x/w-x0)/(x1-x0)),at=(y0+(y1-y0)*f)*h;
   const ends=Math.min(1,f*11,(1-f)*11);
   for(let y=Math.max(5,Math.floor(at-13));y<Math.min(h-5,Math.ceil(at+13));y++){
    const k=(y*w+x)*4,r=src[k],gr=src[k+1],bl=src[k+2],l=(r+gr+bl)/3;
    if(l<126||bl<r-5||gr<r-10)continue;
    const spread=Math.max(0,1-Math.abs(y-at)/13);
    let sample=-1,score=Infinity;
    for(const off of [-5,-3,3,5]){
     const q=((y+off)*w+x)*4,L=(src[q]+src[q+1]+src[q+2])/3;
     if(L<l-17&&L>42&&src[q+2]>=src[q]-8&&L<score){score=L;sample=q;}
    }
    if(sample<0)continue;
    const a=.63*spread**.7*ends*clamp((l-117)/62);
    for(let i=0;i<3;i++)d[k+i]=Math.round(src[k+i]*(1-a)+src[sample+i]*a);
   }
  }
 }
 g.putImageData(p,0,0);
 // Use the same image-size contract expected by the shared software renderer.
 c.naturalWidth=w;c.naturalHeight=h;
 return c;
}
// Conservative sea-connected effect bounds. A newly connected shallow pool
// can appear behind a rock, but rain/wildlife should not jump from the front
// edge into that pool. Bound effects on each column by its fixed reef relief.
const rockGuard=Float64Array.from({length:65},(_,i)=>{
 const x=i/64,first=Math.max(.52,trace(x));
 let high=0;
 for(let y=first;y<=.85;y+=.006)high=Math.max(high,relief(x,y));
 return high+.012;
});
window.jejuBasaltCoastLine=(w,h,cm)=>{
 const H=w/366*792,Y=y=>(h-H)*.5+y*H,advance=reach*clamp(cm/250)**1.08;
 const safe=x=>{
  const u=clamp(x)*64,i=Math.min(63,Math.floor(u)),f=u-i;
  const g=rockGuard[i]+(rockGuard[i+1]-rockGuard[i])*f;
  return Math.max(horizon,Math.min(.837,trace(x)+advance)-g);
 };
 let min=.837,max=0;
 for(let i=0;i<=24;i++){const x=i/24;min=Math.min(min,safe(x));max=Math.max(max,Math.min(.837,trace(x)+advance));}
 return {top:Y(horizon),bottom:Y(min),dry:Y(Math.min(.88,max+.026)),bottomAt:x=>Y(safe(x/w))};
};
window.createJejuBasalt=(ctx,onReady)=>{
 for(const im of [ripple,bed])if(!im.complete)im.addEventListener('load',onReady,{once:true});
 let draw;
 return(w,h,cm,t,foam,light,wx)=>{
  if(!bed.naturalWidth||!ripple.naturalWidth)return false;
  const H=w*bed.naturalHeight/bed.naturalWidth;
  const tide=clamp(cm/250);
  draw ||= window.createWestWaterSoft(ctx,[cleanBed(bed),ripple],{
   horizon,shore:0,reach,profile:trace,photoBasalt:true,movingBasalt:true,basaltRelief:relief,
   palette:[[73,153,144],[35,122,142],[24,84,125]]
  });
  const ok=draw(w,h,tide,t,light,foam,[0,(1-H/h)*.5,1,H/h],wx);
  if(ok){ctx.canvas.dataset.jejuSurface='basalt-shared-water';ctx.canvas.dataset.tideCm=cm;}
  return ok;
 };
};
})();
