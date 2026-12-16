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
 const prior=document.createElement('canvas'),stable=document.createElement('canvas');
 let recentKey='',blendStart=-99,priorReady=false,lastCopy=-99;
 function copy(bounds,buffer,src){
  if(buffer.width!==bounds[0]||buffer.height!==bounds[1]){buffer.width=bounds[0];buffer.height=bounds[1];}
  const q=buffer.getContext('2d');q.clearRect(0,0,buffer.width,buffer.height);q.drawImage(src,0,0);
 }
 return (region,w,h,visualFraction,t,light,wx)=>{
  const level=clamp(visualFraction),cm=250*level;
  let horizon,wetEnd,dryY,waterBottomAt,pass=false;
  const dims=[ctx.canvas.width,ctx.canvas.height];
  if(region==='west'){
   pass=west(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1536,h/1024)*1024,Y=y=>(h-ph)*.34+y*ph;
   horizon=Y(.230);wetEnd=Y(.25+.64*clamp((cm-12)/238)**1.44);dryY=Math.max(wetEnd+h*.048,h*.63);
  }else if(region==='south'){
   pass=south(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1448,h/1086)*1086,Y=y=>(h-ph)*.61+y*ph;
   horizon=Y(.498);wetEnd=Y(.547+.205*level**1.08);dryY=wetEnd+h*.03;
   waterBottomAt=x=>clamp(window.southShelfWaterline(w,h,cm,x),0,h);
  }else if(region==='east'){
   pass=east(w,h,cm,t,light,true,wx);
   const ph=Math.max(w/1448,h/1086)*1086,Y=y=>(h-ph)*.58+y*ph;
   horizon=Y(.405);wetEnd=Y(.62+.161*level**1.08);dryY=Y(.69+.161*level**1.08);
  }else if(region==='jeju'){
   const plate=level<.32?18:level<.63?55:235,k=plate+':'+dims.join(':');
   if(k!==recentKey&&recentKey&&stable.width===dims[0]&&stable.height===dims[1]){
    copy(dims,prior,stable);priorReady=true;blendStart=t;
   }
   pass=jeju(w,h,plate,t,true,light,wx);
   if(pass){
    recentKey=k;
    if((Math.abs(level-.32)<.035||Math.abs(level-.63)<.035)&&t-lastCopy>=.095){copy(dims,stable,ctx.canvas);lastCopy=t;}
    const fade=clamp(1-(t-blendStart)/.28);
    if(priorReady&&fade>0){ctx.save();ctx.globalAlpha=fade;ctx.drawImage(prior,0,0,w,h);ctx.restore();}
    else priorReady=false;
   }
   const ph=w/366*792, Y=y=>(h-ph)*.5+y*ph;
   horizon=Y({18:.431,55:.429,235:.370}[plate]);wetEnd=Y({18:.547,55:.574,235:.744}[plate]);dryY=Y({18:.665,55:.763,235:.840}[plate]);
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
