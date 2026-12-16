/* The west coast is a broad intertidal surface, not a channel. All UV coordinates
   use the same still camera for sediment, distant islands and moving seawater. */
(()=>{
'use strict';
const assetBase=document.currentScript.src;
const horizon=.230, shore=.267;
const image=url=>{const img=new Image();img.decoding='async';img.src=new URL(url,assetBase).href;return img};
const land=image('west/mudflat-ebb-v5.webp'), water=image('west/marine-ripple-v5.webp');
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{let t=clamp(x);return t*t*(3-2*t)};
const mod=(x,n)=>((x%n)+n)%n;
const pools=[
 [[.035,.472],[.077,.469],[.104,.472],[.155,.478],[.182,.482],[.16,.491],[.115,.500],[.08,.506],[.054,.503],[.036,.494]],
 [[.758,.407],[.804,.396],[.865,.396],[.948,.398],[.997,.401],[.999,.424],[.932,.427],[.857,.419],[.797,.416]],
 [[.364,.875],[.405,.862],[.447,.863],[.488,.859],[.542,.860],[.576,.851],[.615,.862],[.660,.871],[.681,.885],[.634,.894],[.588,.898],[.545,.904],[.486,.907],[.441,.909],[.403,.899],[.372,.891],[.340,.880]]
];
const waterProgress=tide=>.18*tide+.82*tide**1.44;
window.westFlatWaterline=(w,h,cm,x)=>{
 const H=Math.max(w/1536,h/1024)*1024,W=1.5*H,ox=.48*(w-W),oy=.34*(h-H);
 const u=(x-ox)/W,tide=clamp(cm/250);
 const still=.266+.64*waterProgress(tide)-(.006+.014*tide)*Math.sin(11.7*u+.8)
   -(.002+.008*tide)*Math.sin(26*u+1.7)-.0025*Math.sin(61*u+2.4);
 // A sea-side margin accounts for the moving swash and software fallback.
 return oy+(still-.024)*H;
};
window.createWestFlat=(ctx,onReady)=>{
 for(const img of [land,water])img.addEventListener('load',onReady,{once:true});
 const layer=document.createElement('canvas'),surface=layer.getContext('2d');
 const ground=document.createElement('canvas');
 let tone='',gradedLand=land,hydro,software,tried=false;
 return (w,h,cm,time,light,showFoam,wx)=>{
  if(!land.complete||!land.naturalWidth||!water.complete||!water.naturalWidth)return false;
  const scale=Math.max(w/land.naturalWidth,h/land.naturalHeight),pw=land.naturalWidth*scale,ph=land.naturalHeight*scale;
  const X=x=>(w-pw)*.48+x*pw,Y=y=>(h-ph)*.34+y*ph;
  const flood=clamp(cm/250), front=shore+.64*waterProgress(flood);
  if(!tried){tried=true;hydro=window.createWestWater?.(ctx,[land,water]);}
  if(hydro?.(w,h,flood,time,light,showFoam,[X(0)/w,Y(0)/h,pw/w,ph/h],wx)){ctx.canvas.dataset.westSurface='depth-wave';return true;}
  software ||= window.createWestWaterSoft?.(ctx,[land,water]);
  if(software?.(w,h,flood,time,light,showFoam,[X(0)/w,Y(0)/h,pw/w,ph/h],wx)){ctx.canvas.dataset.westSurface='depth-wave-soft';return true;}
  ctx.canvas.dataset.westSurface='simple-fallback';
  const W=water.naturalWidth,H=water.naturalHeight,top=Y(horizon),bottom=Y(horizon+.78);
  const rgb=window.coastTerrainLight(light==='night'?'day':light,wx),key=rgb.join(',');
  if(tone!==key){tone=key;gradedLand=window.tintCoastTerrain(ground,land,0,0,land.naturalWidth,land.naturalHeight,rgb);}
  ctx.drawImage(gradedLand,X(0),Y(0),pw,ph);
  if(layer.width!==w||layer.height!==h){layer.width=w;layer.height=h;}
  surface.clearRect(0,0,w,h);
  // Project photographed ripples onto the sea plane. Perspective increases the
  // spacing toward the camera, and two slowly changing motions avoid a scrolling-sheet look.
  const pixels=2, maxY=Math.min(h,Math.ceil(bottom));
  for(let y=Math.max(0,Math.floor(top));y<maxY;y+=pixels){
   const d=clamp((y-top)/(bottom-top)), a=8.5;
   const v=Math.log(1+a*d)/Math.log(1+a);
   const textureY=.10+.75*v+.024*Math.sin(time*.68+v*11.1)+.014*Math.sin(time*1.13-v*14);
   const shift=.035*Math.sin(time*.52+v*3.1)+.010*Math.sin(time*1.17-v*9);
   const sx=(.10+shift)*W, sy=clamp(textureY,0,.98)*H, stepY=H*.75*a/((1+a*d)*Math.log(1+a))*pixels/(bottom-top);
   surface.drawImage(water,sx,sy,W*.78,Math.max(1,Math.min(stepY,H-sy)),0,y,w,Math.min(pixels,maxY-y));
  }
  const bank=x=>front+.004*Math.sin(x*26)+.003*Math.sin(x*74+.7)+flood*(.019*Math.sin(x*9+.3)+.011*Math.sin(x*19+1))+
          (.0003+.001*flood)*Math.sin(time*.9+x*12);
  function waterPath(){
   ctx.beginPath();ctx.moveTo(0,top+1.25);ctx.lineTo(0,Y(bank((0-X(0))/pw)));
   for(let x=4;x<w;x+=4)ctx.lineTo(x,Y(bank((x-X(0))/pw)));
   ctx.lineTo(w,Y(bank((w-X(0))/pw)));ctx.lineTo(w,top+1.25);ctx.closePath();
  }
  ctx.save();waterPath();ctx.clip();
  // Keep the horizon/overcast reflection from the original at extreme ebb. At
  // higher water the projected texture replaces the uncovered mud naturally.
  ctx.globalAlpha=.24+.72*smooth(flood/.25);ctx.drawImage(layer,0,0);ctx.globalAlpha=1;
  const silver=ctx.createLinearGradient(0,top,0,Math.max(top+12,Y(front)));
  silver.addColorStop(0,'rgba(207,215,223,.38)');silver.addColorStop(.4,'rgba(172,188,197,.16)');silver.addColorStop(1,'rgba(132,145,150,.02)');
  ctx.fillStyle=silver;ctx.fillRect(0,top,w,Math.max(1,Y(front+.06)-top));
  if(showFoam){
   ctx.lineCap='round';
   for(let x=2;x<w;x+=7){
    const ux=(x-X(0))/pw,[d,,life]=window.coastalFoamAdvance(time,ux,flood,true);
    const v=life*(.39+.61*smooth(.15,.81,.5+.5*Math.sin(ux*172)));
    if(v<.15)continue;
    const y=Y(bank(ux)-d)-1.25;
    ctx.strokeStyle='rgba(231,236,234,'+(v*.28)+')';ctx.lineWidth=.6+v*.6;
    ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+4,y-1,x+8,y+.25);ctx.stroke();
   }
  }
  ctx.restore();
  // Standalone rain-smooth tide pools: no stroke connects these islands of residual water.
  if(flood<.75){
   ctx.save();ctx.beginPath();
   for(const p of pools){if(Y(p[0][1])<=Y(front+.025))continue;ctx.moveTo(X(p[0][0]),Y(p[0][1]));
     for(let i=1;i<p.length;i++)ctx.lineTo(X(p[i][0]),Y(p[i][1]));ctx.closePath();}
   ctx.clip();ctx.globalAlpha=.11;
   const tidePoolShift=.02*Math.sin(time*.51);
   ctx.drawImage(water,W*(.10+tidePoolShift),H*.19,W*.82,H*.56,0,Y(.36),w,Math.max(1,Y(1)-Y(.36)));
   ctx.restore();
  }
  if(light!=='day'){ctx.fillStyle=light==='night'?'rgba(8,21,42,.66)':'rgba(104,60,60,.20)';ctx.fillRect(0,0,w,h);}
  return true;
 };
};
})();
