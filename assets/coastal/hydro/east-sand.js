/* East Sea sandy beach; common moving water, clean sand and a blue open sea. */
(()=>{
'use strict';
const base=document.currentScript.src;
const load=p=>{const im=new Image();im.decoding='async';im.src=new URL(p,base).href;return im};
const land=load('east/sandy-shore.webp'), water=load('west/marine-ripple-v5.webp');
const horizon=.405,shore=.663;
let separateBed;
// Extend the photographed dry sand behind the moving surf. The untouched
// plate still provides the distant sea and sky, but never a second wet line.
function eastDryBed(){
 if(separateBed)return separateBed;
 const canvas=document.createElement('canvas'),w=canvas.width=land.naturalWidth,h=canvas.height=land.naturalHeight;
 const ctx=canvas.getContext('2d');
 ctx.drawImage(land,0,0);
 const original=ctx.getImageData(0,0,w,h), out=ctx.getImageData(0,0,w,h);
 const sw=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
 // Quilt overlapping strips from the genuinely dry bottom of the photo.
 // Each strip advances linearly through source rows so grain never smears at
 // a reflected turning point. Shallow diagonal variation hides tile seams.
 const fold=(x)=>x<0?-x:x>=w?2*w-x-2:x;
 const stride=h*.049, overlap=h*.024, baseY=h*.919;
 for(let y=Math.floor(h*.555);y<Math.ceil(h*.936);y++){
  const v=y/h,blend=sw(.555,.606,v)*(1-sw(.888,.936,v));
  if(blend<=0)continue;
  for(let x=0;x<w;x++){
   const u=x/w,q=(y-h*.585)+h*.011*Math.sin(u*12)+h*.006*Math.sin(u*26+.1);
   const row=Math.floor(q/stride),dy=q-row*stride;
   const shift=n=>Math.round(w*.13*Math.sin(n*2.714+.91));
   const j0=(Math.floor(baseY+dy)*w+fold(x+shift(row)))*4;
   const j1=(Math.min(h-1,Math.floor(baseY+stride+dy))*w+fold(x+shift(row-1)))*4;
   const seam=sw(0,overlap,dy),i=(y*w+x)*4;
   const distance=1-.068*(1-sw(.60,.935,v));
   for(let k=0;k<3;k++){
    const sand=original.data[j0+k]*seam+original.data[j1+k]*(1-seam);
    out.data[i+k]+=blend*(sand*distance-original.data[i+k]);
   }
  }
 }
 ctx.putImageData(out,0,0);separateBed=canvas;
 return canvas;
}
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
  draw ||= window.createWestWaterSoft(ctx,[eastDryBed(),water],{
   horizon,shore,reach:.161,profile:sandEdge,bedType:'eastSand',
   palette:[[122,155,148],[45,114,148],[22,71,119]]
  });
  return draw(w,h,Math.max(0,Math.min(1,cm/250)),t,light,foam,fit,wx);
 };
};
})();
