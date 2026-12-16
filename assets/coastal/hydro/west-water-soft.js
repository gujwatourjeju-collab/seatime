/* Matched software renderer for browsers without graphics acceleration.
   The large image is rendered at full resolution; only moving water is sampled here. */
(()=>{
'use strict';
const clamp=(v,min=0,max=1)=>Math.min(max,Math.max(min,v));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const sine=x=>.5+.5*Math.sin(x);
function readImage(img,width){
 const c=document.createElement('canvas');c.width=width;c.height=Math.round(width*(img.naturalHeight??img.height)/(img.naturalWidth??img.width));
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);
 return {width:c.width,height:c.height,rgba:g.getImageData(0,0,c.width,c.height).data};
}
const shallowRGB=[120,146,144],shelfRGB=[82,120,132],oceanRGB=[50,87,109],waterMidRGB=[102,112,117],fogRGB=[31,37,38],shineRGB=[36,44,45],bedTint=[.79,.83,.82],cloudRGB=[24,34,42],foamRGB=[230,238,232];
const filmScale=[.79,.85,.86],filmTint=[5,15,19],filmSeam=[5,17,20];
const sample=(buf,x,y)=>((clamp(y,0,.999999)*buf.height|0)*buf.width+(clamp(x,0,.999999)*buf.width|0))*4;
window.createWestWaterSoft=(target,[land,water],cfg={})=>{
 const hzn=cfg.horizon??.230, shoreBase=cfg.shore??.266, tideReach=cfg.reach??.64;
 const palette=cfg.palette??[shallowRGB,shelfRGB,oceanRGB];
 const bankProfile=cfg.profile, south=!!bankProfile, basalt=!!cfg.photoBasalt, movingBasalt=!!cfg.movingBasalt;
 const shineTone=south?shineRGB:[16,22,26];
 const bed=readImage(land,920),sea=readImage(water,610);
 const shelfBed=cfg.bedType==='southShelf',sandBed=cfg.bedType==='eastSand',flatBed=cfg.bedType==='westFlat';
 // South only: separate near-water rock tops from gaps in the raw plate.
 // The mapped field stays put with the photograph, regardless of tide or weather.
 const shelfRelief=shelfBed?new Float32Array(bed.width*bed.height):null;
 if(shelfRelief)for(let y=0;y<bed.height;y++)for(let x=0;x<bed.width;x++){
  const i=y*bed.width+x,j=i*4,v=y/bed.height,u=x/bed.width;
  const [r,g,b]=[bed.rgba[j],bed.rgba[j+1],bed.rgba[j+2]];
  const terraces=smooth(.57,.606,v)*(1-smooth(.925,.978,v));
  const rock= smooth(2,32,r-b)*smooth(34,105,(r+g)*.5);
  const crevice=smooth(0,28,b-r)*(1-smooth(110,165,(r+g+b)/3));
  const ledge=.82+.18*sine(u*29+v*13);
  shelfRelief[i]=terraces*(.029*rock*ledge-.014*crevice);
 }
 const layer=document.createElement('canvas'),cx=layer.getContext('2d',{alpha:true}),angles=[0,0];
 const ground=document.createElement('canvas');
 let groundKey='',gradedLand=land;
 let frame, px, py, row, col, last=null, lastTime=-Infinity, shape, basaltHeight;
 return function(w,h,tide,t,light,foam,box,wx){
  const drive=wx?.drive??0,drift=wx?.drift??0,occlusion=wx?.cover??.1,rain=wx?.rain??0;
  const k=Math.min(1,(south?730:620)/w,(cfg.overlayOnly?862:south?440:360)/h),rw=Math.max(1,Math.round(w*k)),rh=Math.max(1,Math.round(h*k));
  const groundRGB=cfg.overlayOnly?[1,1,1]:window.coastTerrainLight(light,wx);
  const groundTone=groundRGB.join(',');
  // Invalidate below one render pixel, but do not repaint a still surface for
  // imperceptible live changes between waves. Render using the real tide.
  const tideKey=Math.round(tide*Math.max(256,rh*2));
  const key=[w,h,tideKey,light,+foam,wx?.token??"",groundTone].join(';');
  const nextShape=box.join(";");
  if(layer.width!==rw||layer.height!==rh||!frame||nextShape!==shape){
   shape=nextShape;
   layer.width=rw;layer.height=rh;frame=cx.createImageData(rw,rh);
   px=new Float32Array(rw);py=new Float32Array(rh);row=new Array(rh);col=new Array(rw);
   for(let i=0;i<rw;i++){
    const x=((i+.5)/rw-box[0])/box[2];px[i]=x;
    col[i]=[Math.sin(x*11.7+.8),Math.sin(x*26+1.7),Math.sin(x*61+2.4),Math.sin(x*15+1.3),bankProfile?.(x)??0];
   }
   for(let j=0;j<rh;j++){
    const y=((j+.5)/rh-box[1])/box[3],d=Math.max(0,y-hzn);
    py[j]=y;row[j]=[Math.log(1+12*d),Math.exp(-25*d),smooth(hzn+(cfg.overlayOnly?.018:basalt?.006:south?.0015:.001),hzn+(cfg.overlayOnly?.10:south?.042:.006),y)];
   }
   basaltHeight=null;
   if(movingBasalt&&typeof cfg.basaltRelief==='function'){
     basaltHeight=new Float32Array(rw*rh);
     for(let j=0;j<rh;j++)for(let i=0;i<rw;i++)
       if(py[j]>.52&&py[j]<.865)basaltHeight[j*rw+i]=cfg.basaltRelief(px[i],py[j]);
   }
   last=null;
  }
  const dark=light==='night'?window.coastNightWaterLight:light==='dusk'?[1.0275,.9065,.846]:[1,1,1];
  const moving=t-lastTime>=.045||t<lastTime;
  if(last!==key||moving){
   last=key;lastTime=t;const a=frame.data;a.fill(0);
   const shoreProgress=south?Math.pow(tide,1.08):.18*tide+.82*Math.pow(tide,1.44);
   const front=shoreBase+tideReach*shoreProgress,AA=Math.max(.0018,1.02/rh/box[3]);
   const banks=col.map((c,i)=>{
    const x=px[i],phase=x*17-t*3*(1+drive*.42)+c[3]*.49;
    const group=.52+.25*Math.sin(x*22-t*.88)+.23*Math.sin(x*9+t*.44);
    const swash=(south?.0043+.0067*tide:.0022+.0067*tide)*group*(sine(phase)-.41)*(1+drive*.52)*(wx?.longWaveGain??1);
    const stillShore=movingBasalt?Math.min(.837,c[4]+front):basalt?c[4]-.0012:front+c[4]*(1-(south?.20:0)*tide)-(.006+tide*.014)*c[0]-(.002+tide*.008)*c[1]-.0025*c[2];
    const churn=.16+.84*smooth(.29,.83,sine(phase-.4)*.67+group*.33);
    return {shore:stillShore+(basalt&&!movingBasalt?Math.min(0,swash*.55):swash),stillShore,group,churn,advance:foam?window.coastalFoamAdvance(t*(1+drive*.39),x,tide,!south):null};
   });
   for(let j=0;j<rh;j++){
    const y=py[j],[q,fog,gate]=row[j];
    if(y<hzn||y>(movingBasalt?.85:basalt?.813:front+(south?.145:.075)))continue;
    for(let i=0;i<rw;i++){
     const x=px[i],k=(j*rw+i)*4,{shore,stillShore,group,churn,advance}=banks[i];
     const fract=south?(.0015+.003*tide)*Math.sin(x*79+y*55)*Math.sin(x*39-y*66):0;
     const relief=shelfRelief?.[sample(bed,x,y)/4]??basaltHeight?.[j*rw+i]??0;
     const sd=shore-y-.0012*Math.sin(x*151+y*76)+fract-relief;
     if(sd<-.026)continue;
     const wet=smooth(-AA,AA,sd)*gate;
     const soaked=basalt&&!movingBasalt?0:gate*smooth(sandBed?-.028:-.024,-.002,sd)*(1-wet)*(.62+.38*group);
     if(wet<.001){
      if(soaked>.01){a[k]=sandBed?65:26;a[k+1]=sandBed?52:29;a[k+2]=sandBed?42:26;a[k+3]=Math.round((sandBed?48:49)*soaked);}
      continue;
     }
     const depth=Math.max(sd,0);
     const mid=smooth(.018,.139,depth),deep=smooth(.145,.359,depth);
     window.coastalWaveAt(x,q,t,angles,drive,drift);
     const wave=angles[0],chop=angles[1];
     const sa=Math.sin(wave),sb=Math.sin(chop), cb=Math.cos(chop);
     const longPhase=south?0:.68*wave-6*x,longWave=south?0:Math.sin(longPhase);
     const longRipple=south?sa*(.43+.57*mid):longWave*(.58+.34*mid);
     const ripple=longRipple*(wx?.longWaveGain??1)+sb*(south?(.44+.30*deep):(.14+.11*deep));
     const shift=Math.sin(x*19+q*15-t*1.8);
     const sx=clamp(south?.085+.83*x+.011*sb+.010*shift:.18+.64*x+.005*sb+.004*shift)*(sea.width-1.002);
     const sy=clamp(.115+q*.31+(south?.011*sa*(.28+.72*mid)+.007*sb:.010*longWave*(.28+.72*mid)+.003*sb))*(sea.height-1.002);
     const ux=sx|0,uy=sy|0,fx=sx-ux,fy=sy-uy;
     const sk=(uy*sea.width+ux)*4, below=sk+sea.width*4, tex=sea.rgba;
     let r0=(tex[sk]*(1-fx)+tex[sk+4]*fx)*(1-fy)+(tex[below]*(1-fx)+tex[below+4]*fx)*fy;
     let r1=(tex[sk+1]*(1-fx)+tex[sk+5]*fx)*(1-fy)+(tex[below+1]*(1-fx)+tex[below+5]*fx)*fy;
     let r2=(tex[sk+2]*(1-fx)+tex[sk+6]*fx)*(1-fy)+(tex[below+2]*(1-fx)+tex[below+6]*fx)*fy;
     if(flatBed&&deep>.025&&tide>.1){
      const sk2=sample(sea,.73-.48*x+.024*Math.sin(q*3.1+t*.77),.18+q*.249+.015*Math.sin(chop*.83-x*6));
      const crossing=.36*deep*tide;
      r0+=crossing*(tex[sk2]-r0);r1+=crossing*(tex[sk2+1]-r1);r2+=crossing*(tex[sk2+2]-r2);
     }
     const ref=smooth(.001,.026,depth), refract=cfg.overlayOnly?.89:basalt?1.7:1, bk=sample(bed,x+cb*.0015*ref*refract,y+sa*.0027*ref*refract);
     const far=south?1-smooth(.020,.13,y-hzn):0;
     const optic=.18+.80*(1-Math.exp(-(south?14.5:9.6)*depth)), bright=.6+.4*sine(x*8+.5);
     const lit=r0*.299+r1*.587+r2*.114;
     const crest=south?Math.pow(sine(wave+.37*Math.sin(21*x)),15):Math.pow(sine(longPhase+.24*Math.sin(8*x)),7);
     const shine=crest*mid*(.28+.62*smooth(89,150,lit))*(1-Math.max(0,occlusion-.10)*.59);
     let bubbles=0;
     if(foam&&depth<.13){
      const valid=smooth(AA*1.05,AA+.0028,depth);
      const lip=valid*(1-smooth(.0032,south?.0108:.0088,depth));
      const granule=south?.10*Math.sin(x*824+y*736+t*3):0;
      const chip=smooth(.22,.72,sine(x*129+y*83-t*1.57)*.54+sine(x*59-y*51+t*1.1)*.46+granule);
       const [center,width,life]=advance, slowEdge=stillShore-y-relief;
       const filaments=(.0008+.0013*chip)*Math.sin(x*193+y*116);
       const gap=Math.abs(slowEdge-center+filaments);
       const ribbon=1-smooth(width*.23,width,gap);
       const grain=sine(x*397+y*784+.54*Math.sin(x*132+y*263)-t*1.64);
       const lace=smooth(.24,.69,chip)*(.38+.62*smooth(.19,.75,grain));
       const irregular=smooth(.17,.81,sine(x*41+t*.44)*.56+sine(x*16-t*.33)*.44);
       const remnant=lip*.12*lace*churn*(south?1:.30+.70*smooth(.05,.6,tide));
       const veil=(1-smooth(width*.29,width*1.52,Math.abs(slowEdge-center-width*.39)))*.19*lace;
       const breakAtRock=shelfBed?(1-.78*smooth(.007,.021,relief))*(.39+.61*smooth(.16,.62,sine(x*43+y*23))):1;
       let basaltBreak=1;
       if(basaltHeight){
        const j0=j*rw,side=Math.abs(basaltHeight[j0+Math.min(rw-1,i+1)]-basaltHeight[j0+Math.max(0,i-1)])*rw*.5;
        // Narrow, subdued foam on the steep side of a rock rather than a
        // bright standing outline; retain the more visible foam in troughs.
        basaltBreak=(.66-.38*smooth(.16,.93,side))*(.64+.36*smooth(.26,.74,chip*irregular+.2))*(light==='night'?.66:1);
       }
       bubbles=gate*breakAtRock*basaltBreak*Math.min(.76,valid*(ribbon*.94*lace+veil)*life*(.42+.58*irregular)+remnant);
     }
     const originalSea=movingBasalt?1-smooth(col[i][4]-.018,col[i][4]+.035,y):0;
     const strength=south?.34+.51*mid:flatBed?(.25+.26*mid)*(1-.32*tide*deep):.26+.28*mid;
     const rwave=ripple*(south?1.8+3.2*mid:flatBed?(2.8+6.1*mid)*(1-.28*tide*deep):3.3+8.2*mid)*(1+drive*.72);
     const groundMix=cfg.overlayOnly?0:1-smooth(.008,.116,depth);
     // The last stretch is clear water over the actual rock, sand, or mud.
     // No film is added to the dry side, and the foam retains its own mask.
     const film=(cfg.overlayOnly?0:.70)*(1-smooth(.004,basalt?.050:.057,depth));
     const seam=(cfg.overlayOnly?0:basalt?.36:sandBed?.58:1)*smooth(0,.009,depth)*(1-smooth(.012,.047,depth));
     for(let c=0;c<3;c++){
      const shallow=palette[0][c],shelf=palette[1][c],ocean=palette[2][c];
      const basis=(shallow+(shelf-shallow)*mid)*(1-deep)+ocean*deep;
      const reflection=basis+((c===0?r0:c===1?r1:r2)-waterMidRGB[c])*strength+rwave+fogRGB[c]*fog*bright+shineTone[c]*shine;
      const mix=(1-optic)*(south?1-Math.min(.96,deep):1);
      const moved=bed.rgba[bk+c]*bedTint[c]*mix+reflection*(1-mix);
      // Preserve the baked turquoise, submerged stone, and right-side sun
      // glint in the basalt reference; light and refraction still move.
      const rainChop=rain*(.55*sa+.72*sb);
      const glint=bed.rgba[bk]*.21+bed.rgba[bk+1]*.72+bed.rgba[bk+2]*.07;
      const cloudGlare=basalt?smooth(112,216,glint)*smooth(.54,.92,x)*Math.max(0,occlusion-.10):0;
      // Preserve the offshore photograph. Only the newly flooded basalt uses
      // the depth-aware tint/refraction, so dry rocks never jump or go flat.
      const naturalWater=moved*(.70-originalSea*.48)+basis*(.30-originalSea*.26)+bed.rgba[bk+c]*originalSea*.74+ripple*(1.15+1.6*mid);
      const water=movingBasalt?naturalWater:basalt
       ?bed.rgba[bk+c]*(.84-.10*mid)+moved*(.16+.10*mid)+ripple*(2.4+3.2*mid)+shine*10
       :moved*(1-far*.85)+bed.rgba[bk+c]*far*.85;
      const lift=dark[c]+(groundRGB[c]-dark[c])*groundMix;
      const flatTint=flatBed?smooth(.003,.019,depth)*(1-smooth(.037,.104,depth))*[1,7,8][c]*(.68+.32*(1-tide)):0;
      const filmed=water*(1-film)+(bed.rgba[bk+c]*(sandBed?[.89,.90,.88][c]:filmScale[c])+(sandBed?[4,9,13][c]:filmTint[c]))*film+filmSeam[c]*seam+flatTint;
      a[k+c]=((filmed*(1-.54*cloudGlare)+cloudRGB[c]*cloudGlare+rainChop)*(1-bubbles)+foamRGB[c]*bubbles)*lift;
     }
     // An overlay over the original sea leaves its offshore exposure intact.
     a[k+3]=Math.round(wet*255*(1-.73*originalSea));
    }
   }
   cx.putImageData(frame,0,0);
  }
  if(cfg.overlayOnly){
   if(target.canvas.width!==rw||target.canvas.height!==rh){target.canvas.width=rw;target.canvas.height=rh;}
   target.clearRect(0,0,rw,rh);target.drawImage(layer,0,0);return true;
  }
  if(groundKey!==groundTone){
   groundKey=groundTone;
   gradedLand=window.tintCoastTerrain(ground,land,0,0,land.naturalWidth||land.width,land.naturalHeight||land.height,groundRGB);
  }
  target.drawImage(gradedLand,box[0]*w,box[1]*h,box[2]*w,box[3]*h);
  target.drawImage(layer,0,0,w,h);
  return true;
 };
};
})();
