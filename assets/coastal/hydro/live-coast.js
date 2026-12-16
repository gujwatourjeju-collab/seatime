/* Public shell adapter: existing tide/weather are inputs only, never written back. */
(()=>{
'use strict';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const script=document.currentScript.src;
let kimPaint,kimPhoto,kimH;
const seaTexture=new Image();seaTexture.src=new URL('west/marine-ripple-v5.webp',script).href;
const kimSurface=document.createElement('canvas'),kimContext=kimSurface.getContext('2d');
window.kimnyeongCanvasWater=(ctx,photo,top,cm,t,light,wx)=>{
 if(!seaTexture.complete||!seaTexture.naturalWidth)return false;
 const h=clamp(top);
 if(!kimPaint||kimPhoto!==photo||kimH!==h){
  kimH=h;kimPhoto=photo;
  kimPaint=window.createWestWaterSoft(kimContext,[photo,seaTexture],{
   horizon:h,shore:0,reach:0,profile:x=>.676+.018*Math.sin(7.4*x+.2),
   photoBasalt:true,overlayOnly:true,palette:[[91,142,128],[39,111,124],[20,73,111]]
  });
 }
 const w=851,hh=1848;
 kimPaint(w,hh,cm/300,t,'day',false,[0,0,1,1],wx);
 ctx.save();ctx.globalAlpha=.49+.28*Math.max(0,(wx?.cover??.1)-.1);ctx.drawImage(kimSurface,0,0,w,hh);ctx.restore();
 return true;
};
window.createLiveCoast=(ctx,signal)=>{
 const west=window.createWestFlat(ctx,signal),south=window.createSouthShelf(ctx,signal),east=window.createEastSand(ctx,signal),jeju=window.createJejuBasalt(ctx,signal);
 return (region,w,h,visualFraction,t,light,wx)=>{
  const level=clamp(visualFraction),cm=250*level;
  let horizon,wetEnd,dryY,waterBottomAt,pass=false;
  const waterBounds=(edge,fallbackWet,dryBase=0)=>{
   if(typeof edge!=='function'){wetEnd=fallbackWet;dryY=Math.max(dryBase,wetEnd+h*.048);return;}
   waterBottomAt=x=>clamp(edge(w,h,cm,x),0,h);
   // Rain uses a rectangular band: choose a sea-side floor at every x.
   let minimum=h,maximum=0;
   for(let i=0;i<=24;i++){
    const y=waterBottomAt(i*w/24);minimum=Math.min(minimum,y);maximum=Math.max(maximum,y);
   }
   wetEnd=minimum;
   dryY=Math.max(dryBase,maximum+h*.048);
  };
  if(region==='west'){
   pass=west(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1536,h/1024)*1024,Y=y=>(h-ph)*.34+y*ph;
   horizon=Y(.230);waterBounds(window.westFlatWaterline,Y(.242+.64*(.18*level+.82*level**1.44)),h*.63);
  }else if(region==='south'){
   pass=south(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1448,h/1086)*1086,Y=y=>(h-ph)*.61+y*ph;
   horizon=Y(.498);waterBounds(window.southShelfWaterline,Y(.547+.205*level**1.08));
  }else if(region==='east'){
   pass=east(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1448,h/1086)*1086,Y=y=>(h-ph)*.58+y*ph;
   horizon=Y(.405);waterBounds(window.eastSandWaterline,Y(.62+.161*level**1.08),Y(.69+.161*level**1.08));
  }else if(region==='jeju'){
   pass=jeju(w,h,cm,t,true,light,wx);
   const edge=window.jejuBasaltCoastLine(w,h,cm);
   horizon=edge.top;wetEnd=edge.bottom;dryY=edge.dry;
   waterBottomAt=x=>clamp(edge.bottomAt(x),0,h);
  }
  if(!pass)return null;
  // Use the app's astronomical sky, sun/moon and cloud field. A feathered
  // skyline preserves the real-looking island silhouettes in the coast plate.
  if(horizon>1){
   const g=ctx.createLinearGradient(0,Math.max(0,horizon-h*.12),0,Math.max(1.1,horizon+1));
   g.addColorStop(0,'transparent');g.addColorStop(.65,'rgba(0,0,0,.32)');g.addColorStop(1,'black');
   ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore();
  }
  return {top:clamp(horizon+.018*h,0,h),bottom:clamp(wetEnd,0,h),dryY,waterBottomAt};
 };
};
})();
