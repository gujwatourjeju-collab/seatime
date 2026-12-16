/* East Sea sandy beach; common moving water, clean sand and a blue open sea. */
(()=>{
'use strict';
const base=document.currentScript.src;
const load=p=>{const im=new Image();im.decoding='async';im.src=new URL(p,base).href;return im};
const land=load('east/sandy-shore.webp'), water=load('west/marine-ripple-v5.webp');
const horizon=.405,shore=.663;
const lip=[.672,.670,.668,.666,.666,.662,.652,.646,.649,.655,.654,.664,.669,.666,.666,.668,.668];
function sandEdge(x){
 const q=Math.min(lip.length-1.0001,Math.max(0,x*(lip.length-1))),i=Math.floor(q);
 return lip[i]+(lip[i+1]-lip[i])*(q-i)-shore;
}
window.eastSandWaterline=(w,h,cm,x)=>{
 const H=Math.max(w/1448,h/1086)*1086,W=H*(1448/1086),ox=.49*(w-W),oy=.58*(h-H);
 const u=(x-ox)/W,tide=Math.max(0,Math.min(1,cm/250));
 const still=shore+.161*tide**1.08+sandEdge(u)*(1-.20*tide)
   -(.006+.014*tide)*Math.sin(11.7*u+.8)-(.002+.008*tide)*Math.sin(26*u+1.7)-.0025*Math.sin(61*u+2.4);
 return oy+(still-.019)*H;
};
window.createEastSand=(ctx,onReady)=>{
 for(const im of [land,water])if(!im.complete)im.addEventListener('load',onReady,{once:true});
 let draw;
 return(w,h,cm,t,light,foam,wx)=>{
  if(!land.naturalWidth||!water.naturalWidth)return false;
  const sc=Math.max(w/land.naturalWidth,h/land.naturalHeight),W=land.naturalWidth*sc,H=land.naturalHeight*sc;
  const fit=[.49*(1-W/w),.58*(1-H/h),W/w,H/h];
  draw ||= window.createWestWaterSoft(ctx,[land,water],{
   horizon,shore,reach:.161,profile:sandEdge,
   palette:[[122,155,148],[45,114,148],[22,71,119]]
  });
  return draw(w,h,Math.max(0,Math.min(1,cm/250)),t,light,foam,fit,wx);
 };
};
})();
