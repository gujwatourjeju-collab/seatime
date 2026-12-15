/* Visual renderer ported from the approved Badangttae coastal demo. */
(() => {
'use strict';
const assetBase=document.currentScript.src;
window.createApprovedMarineScene=function(drawing,motion,drawBubbles,paintBursts){
const terrain=document.createElement('canvas');
const land=terrain.getContext('2d');
let width=0,height=0,ratio=1,displayedWind=0,waterLevel=.55,time=0,waveTime=0,markerX=-1;
let customSpot=null,fieldWater=null,shoreCamera=null,landMask=null,fresh=false;
// The distant line follows the reference camera; actual tide moves the local shoreline.
// The plate is composited independently so depth/terrain cannot alter the gauge.
const contactRatios={jeju:[.62,.79],west:[.65,.82],south:[.625,.81],east:[.64,.78]};
let opening=false, lightProgress=.5, lightStrength=1, waveDirection=1, bubbleBursts=[];
const lightSelect={value:'day'};
let shore='jeju';
const westCroakerArt=new Image();
westCroakerArt.src=new URL('west-croaker.webp',assetBase).href;
const fishArt=new Image(), fishSprites=[];
fishArt.onload=()=>{
  const scan=document.createElement('canvas');
  scan.width=fishArt.naturalWidth;scan.height=fishArt.naturalHeight;
  const brush=scan.getContext('2d',{willReadFrequently:true});
  brush.drawImage(fishArt,0,0);
  const {width:w,height:h}=scan,{data}=brush.getImageData(0,0,w,h);
  const dividerX=Math.floor(w*.50),dividerY=Math.floor(h*.50);
  for(let i=0;i<4;i++){
    const x0=i%2?dividerX:0,x1=i%2?w:dividerX,y0=i<2?0:dividerY,y1=i<2?dividerY:h;
    let left=w,top=h,right=-1,bottom=-1;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      if(data[(y*w+x)*4+3]<80)continue;
      left=Math.min(x,left);right=Math.max(x,right);top=Math.min(y,top);bottom=Math.max(y,bottom);
    }
    if(right>left&&bottom>top)fishSprites[i]=[left,top,right-left+1,bottom-top+1];
  }
};
fishArt.src=new URL('fish.webp',assetBase).href;
const air={
  day:{top:'#6f9db1',middle:'#b3ccd1',edge:'#e5ddc7',disc:'#fff2cb',reflection:'rgba(200,255,231,.09)',grade:'#00000000',x:.76,y:.16},
  dusk:{top:'#445a81',middle:'#aa8d9e',edge:'#f9bd92',disc:'#ffd398',reflection:'rgba(255,183,132,.14)',grade:'#502b5530',x:.80,y:.29},
  night:{top:'#0b152e',middle:'#243852',edge:'#5b6b7c',disc:'#e5eeff',reflection:'rgba(167,196,255,.07)',grade:'#0818326f',x:.72,y:.13}
};
let shellSeat=null, companionSeat=null;
let mudPixels=null;
const terrainArt=new Image(), terrainSprites=[];
const shoreAtlas=new Image(), extraShore=[];
shoreAtlas.onload=()=>{
  const scan=document.createElement('canvas');
  scan.width=shoreAtlas.naturalWidth;scan.height=shoreAtlas.naturalHeight;
  const brush=scan.getContext('2d',{willReadFrequently:true});
  brush.drawImage(shoreAtlas,0,0);
  const {width:w,height:h}=scan,{data}=brush.getImageData(0,0,w,h);
  for(let i=0;i<2;i++){
    let left=w,top=h,right=0,bottom=0;
    for(let y=Math.floor(i*h/2);y<Math.floor((i+1)*h/2);y++)for(let x=0;x<w;x++){
      if(data[(y*w+x)*4+3]<105)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right>left&&bottom>top)extraShore[i]=[left,top,right-left+1,bottom-top+1];
  }
  paintLand();
};
shoreAtlas.src=new URL('south-east.webp',assetBase).href;
terrainArt.onload=()=>{
  const scan=document.createElement('canvas');
  scan.width=terrainArt.naturalWidth;scan.height=terrainArt.naturalHeight;
  const brush=scan.getContext('2d',{willReadFrequently:true});
  brush.drawImage(terrainArt,0,0);
  const {width:w,height:h}=scan,{data}=brush.getImageData(0,0,w,h);
  for(let i=0;i<2;i++){
    let left=w,top=h,right=0,bottom=0;
    const split=Math.floor(h*.63);
    for(let y=i===0?0:split;y<(i===0?split:h);y++)for(let x=0;x<w;x++){
      if(data[(y*w+x)*4+3]<105)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right>left&&bottom>top)terrainSprites[i]=[left,top,right-left+1,bottom-top+1];
  }
  paintLand();
};
terrainArt.src=new URL('jeju-west.webp',assetBase).href;
const coastArt=new Image(), sprites=[];
coastArt.onload=()=>{
  const scan=document.createElement('canvas');
  scan.width=coastArt.naturalWidth;scan.height=coastArt.naturalHeight;
  const brush=scan.getContext('2d',{willReadFrequently:true});
  brush.drawImage(coastArt,0,0);
  const {width:w,height:h}=scan;
  const {data}=brush.getImageData(0,0,w,h);
  for(let i=0;i<4;i++){
    const split=Math.round(w*(i<2?.57:.475));
    const x0=i%2?split:0,x1=i%2?w:split;
    const y0=i<2?0:Math.floor(h/2),y1=i<2?Math.floor(h/2):h;
    let left=w,top=h,right=0,bottom=0;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      if(data[(y*w+x)*4+3]<90)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    sprites[i]=right>left&&bottom>top?[left,top,right-left+1,bottom-top+1]:null;
  }
  paintLand();
};
coastArt.src=new URL('shore-life.webp',assetBase).href;
const random=(n)=>{const x=Math.sin(n*41.392+19.46)*43758.5453;return x-Math.floor(x)};
const lerp=(a,b,t)=>a+(b-a)*t;
function coastalCamera(){
  if(opening||customSpot||!fresh)return null;
  const [wet,dry]=contactRatios[shore]||contactRatios.jeju;
  const tide=Math.max(0,Math.min(1,waterLevel));
  const perspective=Math.max(.82,Math.min(1.27,width/(height*.68)));
  return {waterY:height*lerp(wet,dry,tide),tide,perspective};
}
// Fixed projected terrain generated from coastal material fields, independent of tide.
const geo={
 west:{color:[112,103,83],wet:[98,149,150],bow:.055,k:82,offset:.04},
 east:{color:[176,150,118],wet:[100,148,154],bow:.048,k:291,offset:.50},
 south:{color:[111,105,88],wet:[83,130,113],bow:.073,k:188,offset:.58},
 jeju:{color:[57,63,60],wet:[53,132,121],bow:.081,k:72,offset:.29}
};
const sat=v=>Math.max(0,Math.min(1,v));
const smooth=v=>v*v*(3-2*v);
const hash=(x,y,z)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(z,1442695041);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
function grain(x,y,z){const a=Math.floor(x), b=Math.floor(y), f=smooth(x-a), g=smooth(y-b);return lerp(lerp(hash(a,b,z),hash(a+1,b,z),f),lerp(hash(a,b+1,z),hash(a+1,b+1,z),f),g);}
const fbn=(x,y,z)=>.59*grain(x,y,z)+.28*grain(x*2.03+19,y*2.03-11,z+32)+.13*grain(x*4.09-7,y*4.09+13,z+81);
const world=x=>(x-width*.50)/Math.max(1,height)+.5;
function cells(x,y,z){
 const a=Math.floor(x),b=Math.floor(y);
 let m=9,n=9,id=0,dx=0,dy=0;
 for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){
  const cx=a+i,cy=b+j,ex=cx+.16+.67*hash(cx,cy,z)-x,ey=cy+.17+.64*hash(cx,cy,z+31)-y,q=ex*ex+ey*ey;
  if(q<m){n=m;m=q;id=hash(cx,cy,z+57);dx=ex;dy=ey;}else if(q<n)n=q;
 }
 return [Math.sqrt(m),Math.sqrt(n)-Math.sqrt(m),id,dx,dy];
}
function shoreAt(x){
 const p=geo[shore], u=world(x), v=u+p.offset, tide=shoreCamera.tide;
 const bank=Math.sin(v*4.3)*p.bow+Math.sin(v*11-1.15)*(shore==='east'?.008:.017)+(fbn(8*v,3.57,p.k)-.5)*.027;
 const diverge=(grain(u*4.6,.37,p.k+6)-.5)*(1-tide)*.032;
 const channels=shore==='west'?Math.exp(-Math.pow((u-.53-.045*Math.sin((1-tide)*2.8))/.085,2))*.04*(1-tide):0;
 const ragged=(fbn(u*17,tide*1.24+5,p.k+8)-.5)*(shore==='east'?.013:.033);
 const g=displayedWind,phase=x/Math.max(55,height*.38)*Math.PI*2-waveTime*(1+g*.78);
 return shoreCamera.waterY+height*(bank+diverge+ragged+channels)+(1.05+g*2.4)*(Math.sin(phase)+.26*Math.sin(2.18*phase));
}
function makeGround(){
 const rw=Math.round(Math.min(680,Math.max(285,width*.85))),rh=Math.round(Math.min(780,Math.max(310,height*.87)));
 const plate=document.createElement('canvas');plate.width=rw;plate.height=rh;
 const c=plate.getContext('2d'), map=c.createImageData(rw,rh), ink=map.data, p=geo[shore];
 for(let j=Math.floor(rh*.38);j<rh;j++){
  const v=j/rh, depth=3.16/(v-.229)+.052, project=.282/Math.max(.14,v-.37), q=(v-.64)*3, mist=.1*sat((.79-v)*3);
  for(let i=0;i<rw;i++){
   const u=world(width*i/rw), x=(u-.48)*5.25*project, y=depth, seed=p.k;
   const n=fbn(x*2.35,y*2.75,seed), fleck=fbn(x*91,y*89,seed+110), salt=hash(i,j,seed+27);
   let shade=0,pool=0,weed=0,shine=0;
   if(shore==='west'){
    const main=.52+.19*Math.sin(q*5.2-1.05)+.048*Math.sin(q*12.8);
    const split=.56+.43*q+.125*Math.sin(q*8.2-.3);
    const c1=Math.exp(-Math.pow((u-main)/(.028+.008*Math.sin(q*5)),2));
    const c2=.72*Math.exp(-Math.pow((u-split)/.019,2))*sat(q*5);
    const basin=fbn(u*14.2,v*19,seed+41), ripple=Math.sin(y*47-.55*Math.sin(x*5))+.36*Math.sin(y*77+x*2.1);
    pool=sat((c1+c2)*.74+sat((basin-.6)*6)*sat((.95-v)*8)*.51);
    shade=(n-.5)*43+(fleck-.5)*16+(salt-.5)*13+ripple*3.6-(c1+c2)*14;
    shine=(.53+.47*Math.sin(y*40+x))*pool;
   }else if(shore==='east'){
    const [d,,t]=cells(x*15,y*18,seed), coarse=grain(x*5,y*5,seed+22);
    shade=(n-.5)*26+(fleck-.5)*30+(salt-.5)*25+Math.sin(y*8.5+Math.sin(x*2.4)*.71)*8+sat((.255-d)*8)*sat((coarse-.38)*4)*(t-.63)*38;
    pool=sat((.65-v)*3)*sat((.47-n)*3)*.20;
   }else if(shore==='south'){
    const [d,e,t,dx,dy]=cells(x*8+grain(x*7,y*7,seed)*.4,y*8.5,seed);
    const slope=sat((.65-d)*3)*sat(e*6), small=cells(x*19,y*21,seed+23)[1];
    shade=(n-.5)*37+(fleck-.5)*23+(salt-.5)*17+slope*((t-.43)*55-30*dx-31*dy+14)-Math.exp(-e*14)*15+Math.min(1,small*8)*7;
    weed=sat((grain(x*1.7,y*1.5,seed+51)-.51)*6)*sat((.22-e)*3)*.95;
    pool=sat((.47-n)*5)*.62*(1-slope);
    shine=(.46+.54*Math.sin(y*41+x))*pool;
   }else{
    const wx=(fbn(x*2.8,y*3.1,seed)-.5)*.88, wy=(fbn(x*2.2+3,y*3.4,seed+77)-.5)*.94;
    const [,edge,t,dx,dy]=cells(x*3.9+y*.47+wx,y*2.76-x*.31+wy,seed);
    const joint=cells(x*9.9+y*.94,y*8.2-x*.7,seed+75)[1];
    const crack=Math.exp(-Math.pow(edge/(.043+.036*grain(x*7,y*7,seed)),1.34));
    const ledge=sat((edge-.038)*9), channel=fbn(x*3.2,y*5.2,seed+41);
    shade=(n-.5)*58+(fleck-.5)*38+(salt-.5)*17+(t-.39)*35+ledge*(8-14*dx-17*dy)-27*crack-14*Math.exp(-joint*25);
    pool=sat((channel-.41)*3)*sat((.63-n)*3.4)*(.23+.76*crack)+sat((.41-n)*5)*sat((channel-.5)*3)*ledge*.29;
    weed=sat((grain(x*4.1,y*3.7,seed+82)-.51)*5)*(.29+.48*crack);
    shine=(.4+.6*Math.sin(y*26-x*2.7))*pool;
   }
   shade+=(v-.75)*24;
   const k=(j*rw+i)*4, sea=[58,91,99], grass=[61,77,41];
   for(let k2=0;k2<3;k2++){
     const dry=lerp(p.color[k2],sea[k2],mist)+shade;
     const damp=lerp(dry,p.wet[k2]*.82+shade*.60+shine*(k2===0?11:28),sat(pool*.92));
     ink[k+k2]=lerp(damp,grass[k2]+shade*.60,weed*.62);
   }
   ink[k+3]=255;
  }
 }
 c.putImageData(map,0,0);land.imageSmoothingEnabled=true;land.drawImage(plate,0,0,width,height);
}
function traceContact(c,pad=0){
 c.moveTo(0,shoreAt(0)+pad);
 for(let x=4;x<width;x+=4)c.lineTo(x,shoreAt(x)+pad);
 c.lineTo(width,shoreAt(width)+pad);
}
function renderDryShore(){
 if(!shoreCamera||!fresh)return;
 const c=drawing,g=displayedWind;
 const drawGround=(pad,opacity,mode)=>{
  c.save();c.beginPath();traceContact(c,pad);c.lineTo(width,height);c.lineTo(0,height);c.closePath();c.clip();
  c.globalCompositeOperation=mode;c.globalAlpha=opacity;c.drawImage(terrain,0,0,width,height);
 };
 drawGround(-31,.27,'soft-light'); c.restore();
 drawGround(0,1,'source-over');
 for(let i=0;i<6;i++){
  c.beginPath();traceContact(c,i*3.8);
  c.strokeStyle='rgba(10,45,52,'+((shore==='west'?.12:shore==='east'?.07:.10)*(1-i/6))+')';c.lineWidth=6.4;c.stroke();
 }
 c.restore();
 const seed=geo[shore].k;
 for(let x=0;x<width-3;x+=4){
  const yy=shoreAt(x), phase=.5+.5*Math.sin(x*.083-waveTime*(1.4+g*1.2));
  const n=grain(world(x)*39,7.6,seed+90);
  if((shore!=='east'&&n+phase*.5<.46)||(shore==='west'&&phase<.63))continue;
  for(let j=0;j<(shore==='east'?3:shore==='south'?2:1);j++){
   const d=(j===0?1:shore==='east'?10+j*12:8)+phase*(1+j*2);
   const alpha=(j===0?(shore==='west'?.21:.44):shore==='east'?.17:.075)*(.59+g*.72)*(.24+phase*.76);
   c.strokeStyle='rgba(229,253,245,'+alpha.toFixed(3)+')';c.lineWidth=(shore==='east'&&j===0?1.5:1)+g*.75+j*.32;
   c.beginPath();c.moveTo(x,yy-d);c.quadraticCurveTo(x+2,yy-d+n,x+4,shoreAt(x+4)-d);c.stroke();
  }
 }
}
function groundedTerrainBottom(){
  // The lowest live tide is at 82% of the scene. Allow for the wave trough.
  return Math.min(height,Math.max(height*.87,height*.82+24));
}
function drawGroundedShore(image,[sx,sy,sw,sh],x,y,dw,dh){
  const extra=Math.max(0,groundedTerrainBottom()-y-dh);
  if(extra===0){
    land.drawImage(image,sx,sy,sw,sh,x,y,dw,dh);
    return;
  }
  // Preserve the upper silhouette and extend only the lower rock or mud face.
  const upper=Math.floor(sh*.69);
  const upperHeight=dh*upper/sh;
  land.drawImage(image,sx,sy,sw,upper,x,y,dw,upperHeight);
  land.drawImage(image,sx,sy+upper-1,sw,sh-upper+1,x,y+upperHeight-dh/sh,dw,dh-upperHeight+extra+dh/sh);
}
function paintLand(){
  land.setTransform(ratio,0,0,ratio,0,0);
  land.clearRect(0,0,width,height);
  shellSeat=null;companionSeat=null;
  mudPixels=null;landMask=null;
  if(fresh){if(width&&height)makeGround();return;}
  if(shore==='west'){
    if(terrainSprites[1]||sprites[0]){
      land.save();
      land.translate(width,0);land.scale(-1,1);
      drawGroundedShore(terrainSprites[1]?terrainArt:coastArt,terrainSprites[1]||sprites[0],-width*.08,height*.585,width*1.16,height*.24);
      land.restore();
      land.save();land.globalCompositeOperation='source-atop';
      land.fillStyle='#4b44392b';land.fillRect(0,height*.585,width,height);land.restore();
      mudPixels=land.getImageData(0,0,terrain.width,terrain.height);
      if(width&&height){paintIntertidal(mudPixels);landMask=mudPixels;}
    }
    return;
  }
  if(shore==='south'||shore==='east'){
    const east=shore==='east';
    const sprite=extraShore[east?1:0];
    if(sprite){
      // Canvas width may grow in landscape; preserve sprite aspect instead of stretching land.
      const sh=height*(east?.33:.25), sw=Math.min(width*(east?.59:.98),sh*sprite[2]/sprite[3]);
      drawGroundedShore(shoreAtlas,sprite,-sw*.15,height*(east?.445:.557),sw,sh);
      landMask=land.getImageData(0,0,terrain.width,terrain.height);
      paintIntertidal(landMask);
      return;
    }
  }
  const rockWidth=Math.min(width*.57,height*.69);
  const rockTop=height*.47;
  if(terrainSprites[0]||(!opening&&sprites[3])){
    const [sx,sy,sw,sh]=terrainSprites[0]||sprites[3];
    const aspect=sw/sh;
    const rockHeight=Math.max(height*.34,rockWidth/aspect);
    const visibleWidth=rockHeight*aspect;
    const coastScale=shore==='east'?.83:shore==='south'?1.12:1;
    drawGroundedShore(terrainSprites[0]?terrainArt:coastArt,[sx,sy,sw,sh],-visibleWidth*.15,rockTop+(shore==='south'?height*.045:0),visibleWidth*coastScale,rockHeight*(shore==='south'?.77:1));
    land.save();
    land.globalCompositeOperation='source-atop';
    land.fillStyle='rgba(17,32,39,.10)';
    land.fillRect(0,rockTop,width,height);
    land.restore();
    if(!width||!height)return;
    const pixels=land.getImageData(0,0,terrain.width,terrain.height);
    paintIntertidal(pixels);landMask=pixels;
    const opaque=(x,y)=>pixels.data[(Math.floor(y*ratio)*pixels.width+Math.floor(x*ratio))*4+3]>220;
    let best=Infinity, secondBest=Infinity;
    if(shore!=='jeju')return;
    for(let y=height*.53;y<height*.66;y+=4)for(let x=26;x<Math.min(width*.43,280);x+=5){
      if(!opaque(x-19,y-15)||!opaque(x+24,y-15)||!opaque(x-19,y+13)||!opaque(x+24,y+13))continue;
      const score=Math.hypot((x-width*.19)*.85,y-height*.61);
      if(score<best){shellSeat={x,y};best=score;}
    }
    if(shellSeat)for(let y=height*.53;y<height*.685;y+=4)for(let x=22;x<Math.min(width*.46,300);x+=5){
      const distance=Math.hypot(x-shellSeat.x,y-shellSeat.y);
      if(distance<37||distance>88||!opaque(x-16,y-11)||!opaque(x+17,y-11)||!opaque(x-16,y+11)||!opaque(x+17,y+11))continue;
      const score=Math.abs(distance-54)+(y<shellSeat.y?10:0);
      if(score<secondBest){companionSeat={x,y};secondBest=score;}
    }
    return;
  }
  const rockColor=land.createLinearGradient(0,rockTop,rockWidth,height*.78);
  rockColor.addColorStop(0,'#4f5455');rockColor.addColorStop(.52,'#262f33');rockColor.addColorStop(1,'#14282b');
  land.fillStyle=rockColor;
  land.beginPath();land.moveTo(0,rockTop+24);land.lineTo(rockWidth*.19,rockTop+10);
  land.lineTo(rockWidth*.48,rockTop+34);land.lineTo(rockWidth*.59,rockTop+75);
  land.lineTo(rockWidth*.84,rockTop+98);land.lineTo(rockWidth*.95,height*.81);
  land.lineTo(0,height*.9);land.closePath();land.fill();
  if(width&&height)landMask=land.getImageData(0,0,terrain.width,terrain.height);
}
function fillGradient(top,bottom,stops){
  const g=drawing.createLinearGradient(0,top,0,bottom);
  stops.forEach(([p,c])=>g.addColorStop(p,c));
  drawing.fillStyle=g;
}
function glow(x,y,rx,ry,inner,outer){
  drawing.save();drawing.translate(x,y);drawing.scale(rx,ry);
  const g=drawing.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,inner);g.addColorStop(1,outer);
  drawing.fillStyle=g;drawing.fillRect(-1,-1,2,2);drawing.restore();
}
function drawSnow(horizon){
  const span=width+100;
  for(let i=0;i<42;i++){
    const travel=time*(13+random(i+766)*22)+random(i+48)*height;
    const y=travel%(horizon+30)-15;
    const x=(random(i+30)*span+travel*waveDirection*(.055+displayedWind*.23)+Math.sin(time+i)*6+span*30)%span-50;
    if(y<0||y>horizon||x<0||x>width)continue;
    drawing.beginPath();drawing.arc(x,y,.55+random(i+62)*1.33,0,Math.PI*2);
    drawing.fillStyle='rgba(247,252,255,'+(.28+random(i+15)*.42)+')';drawing.fill();
  }
}
function drawWave(horizon){
  const span=Math.max(290,width*.66);
  const amp=2.8+displayedWind*8.8;
  const pace=1+displayedWind*1.15;
  function surface(x){
    const phase=x/span*Math.PI*2-waveTime*pace;
    const short=x/Math.max(58,width*.19)*Math.PI*2-waveTime*(1.24+displayedWind*1.6);
    const marker=markerX;
    const edge=Math.min(1,waterLevel*14,(1-waterLevel)*14);
    const taper=marker<0?1:1-(1-edge)*Math.exp(-(((x-marker)/18)**2));
    return horizon+taper*(customSpot?.225:shoreCamera?.14:1)*(amp*(Math.sin(phase)+displayedWind*.25*Math.sin(phase*2+.6))
      +(1.1+displayedWind*2)*Math.sin(short));
  }
  function trace(offset=0){
    drawing.moveTo(0,surface(0)+offset);
    for(let x=4;x<width;x+=4)drawing.lineTo(x,surface(x)+offset);
    drawing.lineTo(width,surface(width)+offset);
  }
  if(!opening&&!customSpot&&!shoreCamera)drawShoreLife(surface);
  drawing.save();
  drawing.beginPath();trace();drawing.lineTo(width,height);drawing.lineTo(0,height);drawing.closePath();drawing.clip();
  const depth=height-horizon;
  // Let the rock read at the waterline, then lose its outline to shallow-water haze.
  const shallow=Math.min(.29,72/(depth+24));
  fillGradient(horizon-24,height,shore==='west'
    ?[[0,'#7599a499'],[shallow*.46,'#547983d6'],[shallow,'#3c606e'],[.46,'#304d60'],[1,'#172c45']]
    :[[0,'#269fa599'],[shallow*.46,'#1d8992d6'],
      [shallow,'#126c7b'],[.46,'#0d5268'],[.76,'#0a3d57'],[1,'#082b41']]);
  if(shore==='south')fillGradient(horizon-24,height,[[0,'#4baca490'],[shallow*.48,'#277f77d9'],[shallow,'#236762'],[1,'#102f3a']]);
  if(shore==='east')fillGradient(horizon-24,height,[[0,'#589dbf99'],[shallow*.48,'#316d94e0'],[shallow,'#23577a'],[1,'#101e42']]);
  if(customSpot){drawing.save();drawing.globalCompositeOperation='destination-over';fillGradient(horizon-24,height,[[0,'#227983'],[.48,'#125a6e'],[1,'#082b41']]);drawing.fillRect(0,horizon-25,width,depth+25);drawing.restore();fillGradient(horizon-24,height,[[0,'#306784fa'],[.16,'#2c7591ea'],[.36,'#237788a6'],[.57,'#166e7798'],[.79,'#123b4fe4'],[1,'#0b2235']]);}
  drawing.fillRect(0,horizon-25,width,depth+25);
  const tone=air[lightSelect.value];
  drawing.save();drawing.globalAlpha=lightStrength;
  glow(width*(opening?1.1*lightProgress-.05:.18+.66*lightProgress),horizon+12,width*.31,Math.max(32,depth*.35),tone.reflection,'rgba(0,0,0,0)');
  drawing.restore();
  drawing.save();
  drawing.globalAlpha=.23;
  drawing.globalCompositeOperation='screen';
  glow(width*.73,horizon+depth*.13,width*.57,depth*.40,'#55d6bd','#55d6bd00');
  glow(width*.31,horizon+depth*.19,width*.39,depth*.45,'#52aeba','#52aeba00');
  drawing.restore();
  // The near face darkens beneath each crest, with a separate soft sheen on its lit flank.
  fillGradient(horizon-20,horizon+52,[[0,'#f3ffdc00'],[.25,'#bdfff228'],[.55,'#00617048'],[1,'#00617000']]);
  drawing.fillRect(0,horizon-20,width,72);
  for(let i=0;i<42;i++){
    const seed=i*9+120;
    const band=(random(seed+3)**2)*depth*.56;
    const spanX=width+120;
    const x=(random(seed)*spanX+time*(5+displayedWind*9+i%3))%spanX-70;
    const y=surface(x)*.33+horizon*.67+9+band;
    const len=17+random(seed+1)*64;
    const light=drawing.createLinearGradient(x,y,x+len,y);
    const alpha=(.04+random(seed+2)*.13)*Math.exp(-band/65);
    light.addColorStop(0,'#dcfff100');light.addColorStop(.46,'rgba(216,255,235,'+alpha+')');light.addColorStop(1,'#dcfff100');
    drawing.beginPath();drawing.moveTo(x,y);
    drawing.bezierCurveTo(x+len*.26,y-6,x+len*.57,y+3,x+len,y-1.4);
    drawing.strokeStyle=light;drawing.lineWidth=.6+random(seed+4)*.8;drawing.stroke();
  }
  if(customSpot||shoreCamera){
    drawing.save();
    const lightPool=(x,y,rx,ry,inside,outside)=>{
      drawing.save();drawing.translate(x,y);drawing.scale(rx,ry);
      const g=drawing.createRadialGradient(0,0,.02,0,0,1);
      g.addColorStop(0,inside);g.addColorStop(1,outside);
      drawing.fillStyle=g;drawing.fillRect(-1,-1,2,2);drawing.restore();
    };
    const tint=shore==='west'?'#b1a88a':shore==='east'?'#84bed0':shore==='south'?'#83cfab':'#83e2ad';
    lightPool(width*.12,horizon+depth*.45,width*.64,depth*.20,tint+'42',tint+'00');
    lightPool(width*.76,horizon+depth*.52,width*.45,depth*.19,tint+'36',tint+'00');
    lightPool(width*.52,horizon+depth*.72,width*.72,depth*.28,'#09263b55','#09263b00');
    drawing.restore();
    // Moving photo-derived microtexture is projected onto the native water plane.
    // Nearshore is mostly transparent; the open water gains progressively more contrast.
    if(fieldWater?.complete&&fieldWater.naturalWidth){
      const depth=height-horizon,dir=waveDirection<0?-1:1,phase=T=>T*(.58+displayedWind*1.22);
      const surfAlpha=(d)=>.20+.37*d+.23*displayedWind;
      drawing.save();drawing.imageSmoothingEnabled=true;
      if(shoreCamera)drawing.globalCompositeOperation='soft-light';
      const bands=[.005,.027,.065,.118,.195,.291,.418,.572,.747,.946,1.18];
      for(let i=0;i<bands.length-1;i++){
        const v=bands[i],gap=bands[i+1]-v,Y=horizon+depth*v,dy=depth*gap*1.66;
        const dx=(width*.18+width*(.54+v*.12)*Math.pow(Math.max(.02,v),.46))*1.25;
        const p=phase(waveTime)*dir;
        const speed=(2+v*11),tilt=Math.sin(p*.61+i*1.06)*(1+v*4),pan=i*37+p*speed;
        drawing.globalAlpha=surfAlpha(v)*(shoreCamera?.98:1)*(lightSelect.value==='night'?.50:lightSelect.value==='dusk'?.76:1);
        let x=((pan%dx)+dx)%dx-dx;
        let n=0;
        for(;x<width+3;x+=dx*.91,n++){
          const y=Y+tilt+Math.sin(n*1.73+i)*dy*.06;
          drawing.drawImage(fieldWater,x,y,dx,dy);
        }
      }
      drawing.restore();
    }
    // Broad, perspective-correct ocean bands; native coast waves supply time and wind.
    const count=shoreCamera?Math.min(210,Math.round(142*shoreCamera.perspective)):235;
    for(let i=0;i<count;i++){
      const v=Math.pow(random(i*33+19),1.38), phase=waveTime*(1.08+displayedWind*.42);
      const x=((random(i*33+8)*(width+180)+Math.sin(phase*.55+i)*(.9+v*11)+phase*(2+v*5))%(width+180)+(width+180))%(width+180)-90;
      const y=horizon+8+v*depth*.85+Math.sin(phase+i*1.28)*(1+8*v);
      const len=4+(14+random(i*33+7)*72)*(.15+v*.85)*(shoreCamera?Math.max(.75,Math.min(1.25,height/740)):1),a=(.042+random(i*33+4)*.17)*(.72+v*.28);
      const q=drawing.createLinearGradient(x,y,x+len,y);
      q.addColorStop(0,'#aaffed00');q.addColorStop(.44,'rgba(166,224,216,'+a+')');q.addColorStop(1,'#c8fff500');
      const rise=.32+v*3;
      drawing.beginPath();drawing.moveTo(x,y);drawing.bezierCurveTo(x+len*.26,y-rise,x+len*.42,y+rise*.63,x+len*.64,y-rise*.52);drawing.quadraticCurveTo(x+len*.81,y-rise*.62,x+len,y+rise*.27);drawing.strokeStyle=q;drawing.lineWidth=.39+v*1.62;drawing.stroke();
      if(i%3===0){drawing.strokeStyle='rgba(5,24,40,'+a*.68+')';drawing.beginPath();drawing.moveTo(x+len*.15,y+1+rise);drawing.quadraticCurveTo(x+len*.40,y+.5,x+len*.85,y+1.5+rise);drawing.stroke();}
    }
  }
  if(!opening&&!customSpot){
    if(!motion.matches)bubbleBursts=drawBubbles(horizon,x=>surface(x)-horizon);
    underwater(horizon,depth);
  }
  drawing.restore();
  if(bubbleBursts.length)paintBursts(bubbleBursts,horizon,x=>surface(x)-horizon);
  for(let x=7;x<width;x+=6){
    const now=surface(x),before=surface(x-5),after=surface(x+5);
    const crest=Math.max(0,after+before-2*now);
    const glint=Math.max(0,Math.sin(x*.045-time*1.3));
    if(glint<.36)continue;
    const alpha=glint*(.22+displayedWind*.22);
    drawing.beginPath();drawing.moveTo(x,now+.65);drawing.lineTo(x+7,surface(x+7)+.65);
    drawing.strokeStyle='rgba(209,255,237,'+alpha+')';drawing.lineWidth=.9;drawing.stroke();
    if(!shoreCamera&&displayedWind>.45&&crest>.13)foam(x,now);
  }
  if(shoreCamera)renderDryShore();
  if(!opening)eastRockfishJump(surface,horizon);
  return markerX>=0&&markerX<=width?surface(markerX):null;
}
function drawTurbanShell(c,size){
  c.save();c.scale(size/44,size/44);
  const horn=(x,y,angle,length)=>{
    c.save();c.translate(x,y);c.rotate(angle);
    c.beginPath();c.moveTo(-3.4,1);
    c.quadraticCurveTo(-2.9,-length*.6,.4,-length);
    c.quadraticCurveTo(3,-length*.66,3.5,1);c.closePath();
    c.fillStyle='#575140';c.fill();c.restore();
  };
  horn(-9,-10,-.48,8);horn(-3,-14,-.21,9);
  horn(5,-14,.18,10);horn(12,-10,.57,8);
  horn(16,-4,1.09,6);horn(14,7,1.99,6);
  horn(7,11,2.63,6);horn(-9,10,-2.56,5);
  const shell=c.createLinearGradient(-12,-14,12,13);
  shell.addColorStop(0,'#8d856b');shell.addColorStop(.46,'#625e49');shell.addColorStop(1,'#3e3930');
  c.beginPath();c.moveTo(-17,-8);c.bezierCurveTo(-18,-15,-5,-18,3,-16);
  c.bezierCurveTo(15,-17,20,-8,19,0);c.bezierCurveTo(21,9,12,16,2,15);
  c.bezierCurveTo(-10,17,-17,8,-18,0);c.quadraticCurveTo(-20,-4,-17,-8);c.closePath();
  c.fillStyle=shell;c.fill();
  c.save();c.clip();c.lineCap='round';
  c.strokeStyle='#a3997b';c.lineWidth=1.5;
  c.beginPath();c.moveTo(-17,-3);
  c.bezierCurveTo(-10,-15,8,-15,12,-6);
  c.bezierCurveTo(17,4,8,12,-2,10);
  c.bezierCurveTo(-10,8,-10,-4,-2,-6);
  c.bezierCurveTo(5,-8,7,-1,3,2);c.quadraticCurveTo(0,5,-3,1);c.stroke();
  c.strokeStyle='#503e31aa';c.lineWidth=1.15;
  for(const [x,y] of [[-13,0],[-10,-9],[-6,7],[1,-11],[4,7],[-12,5]]){
    c.beginPath();c.moveTo(x-1,y-.8);c.quadraticCurveTo(x+.6,y-1.6,x+.8,y+.5);c.stroke();
  }
  c.restore();
  c.save();c.translate(9.2,8);c.rotate(-.48);
  c.beginPath();c.ellipse(0,0,7.3,4.5,0,0,Math.PI*2);
  c.fillStyle='#493f32';c.fill();
  c.strokeStyle='#a79778';c.lineWidth=1.35;c.lineCap='round';
  c.beginPath();c.ellipse(0,-.15,7.4,4.3,0,Math.PI*.88,Math.PI*1.96);c.stroke();
  c.restore();c.restore();
}
function drawShoreLife(surface){
  if(shore==='jeju'){
    if(!shellSeat)return;
    for(const [seat,scale] of [[shellSeat,1],[companionSeat,.71]]){
    if(!seat)continue;
    const {x,y}=seat;
    const clearance=surface(x)-y;
    if(clearance<-26)continue;
    const c=drawing;
    const size=Math.min(42,Math.max(34,width*.079))*scale, tall=size*.76;
    const activity=Math.max(0,Math.min(1,(clearance-3)/13));
    const pulse=activity*(.58+.42*Math.sin(time*.83+x));
    const footY=tall*.31, headX=size*(.30+pulse*.10);
    c.save();c.translate(x,y);c.rotate(-.10);
    const shade=c.createLinearGradient(0,footY-4,0,footY+8);
    shade.addColorStop(0,'#85795f');shade.addColorStop(1,'#4d4639');
    glow(2,footY+5,size*.55,5,'#080e0bc7','#080e0b00');
    c.beginPath();c.moveTo(-size*.35,footY+3);
    c.bezierCurveTo(-size*.45,footY-2,-size*.12,footY-4,headX-2,footY-3);
    c.quadraticCurveTo(headX+4,footY,headX+1,footY+4);
    c.bezierCurveTo(headX-4,footY+7,-size*.25,footY+7,-size*.35,footY+3);
    c.fillStyle=shade;c.fill();
    drawTurbanShell(c,size);
    c.fillStyle=shade;c.beginPath();c.moveTo(size*.19,footY+2);
    c.quadraticCurveTo(headX+3,footY-4,headX+3,footY+1);
    c.quadraticCurveTo(headX+1,footY+5,size*.19,footY+5);c.closePath();c.fill();
    c.fillStyle='#aa9d8299';
    for(let i=0;i<6;i++){c.beginPath();c.arc(headX-8+i*1.55,footY+2.5+.7*Math.sin(i+time),.43,0,Math.PI*2);c.fill();}
    if(activity>.08){
      c.strokeStyle='#baaa86';c.lineWidth=.9;c.lineCap='round';
      for(const side of [-1,1]){
        const reach=3+7*pulse, bend=Math.sin(time*1.7+side)*2*pulse;
        const tipX=headX+reach,tipY=footY-4+side*2+bend;
        c.beginPath();c.moveTo(headX+1,footY-1+side*.7);
        c.quadraticCurveTo(headX+reach*.52,footY-4+side,tipX,tipY);c.stroke();
        c.fillStyle='#3a3729';c.beginPath();c.arc(tipX,tipY,.7,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
    }
    return;
  }
  if(shore!=='west'||!sprites[2]||!mudPixels)return;
  const [sx,sy,sw,sh]=sprites[2];
  for(let i=0;i<3;i++){
    const clock=time+i*1.27, segment=Math.floor(clock/4.1);
    const moving=Math.min(1,(clock%4.1)/2.6);
    const direction=(segment+i)%2===0?1:-1;
    const step=moving*5, stride=4.4;
    const x=width*(.21+i*.16)+direction*(moving-.5)*stride*5,y=height*(.626+i*.021);
    if(surface(x)<y+10)continue;
    const offset=(Math.floor(y*ratio)*mudPixels.width+Math.floor(x*ratio))*4+3;
    if(mudPixels.data[offset]<225)continue;
    const size=Math.min(27,Math.max(19,width*.047))*(1-i*.11), tall=size*sh/sw;
    drawing.save();drawing.translate(x,y);
    glow(0,tall*.43,size*.57,tall*.25,'#241810b0','#24181000');
    drawing.lineCap='round';drawing.lineJoin='round';
    for(const side of [-1,1])for(let leg=0;leg<4;leg++){
      const cycle=(step+(leg%2)*.5+(side>0?.5:0))%1;
      const swing=cycle>.6?(cycle-.6)/.4:0;
      const offset=moving>=1?0:direction*stride*(cycle<=.6?.3-cycle:-.3+swing*.6);
      const lift=moving>=1?0:Math.sin(swing*Math.PI)*3;
      const rootY=(leg-1.6)*tall*.15;
      const footY=rootY+tall*(.29+leg*.052)-lift;
      const knee=side*size*(.30+leg*.033);
      const foot=side*size*(.43+leg*.035)+offset;
      if(lift<.65)glow(foot,footY+.7,2.2,1.05,'#261b13a0','#261b1300');
      drawing.beginPath();drawing.moveTo(side*size*.18,rootY);
      drawing.lineTo(knee,rootY+tall*.04-lift*.5);drawing.lineTo(foot,footY);
      drawing.strokeStyle='#533d30';drawing.lineWidth=size*.078;drawing.stroke();
      drawing.strokeStyle='#bb9270';drawing.lineWidth=size*.039;drawing.stroke();
    }
    drawing.save();
    drawing.beginPath();drawing.ellipse(0,-tall*.18,size*.31,tall*.29,0,0,Math.PI*2);drawing.clip();
    drawing.drawImage(coastArt,sx,sy,sw,sh,-size/2,-tall/2,size,tall);
    drawing.restore();
    for(const side of [-1,1]){
      const gesture=Math.max(0,Math.sin(clock*2.1+side))*(moving>=1?1:.2);
      drawing.save();drawing.translate(side*size*.26,tall*.08);drawing.rotate(side*gesture*.18);
      drawing.fillStyle='#b67c58';drawing.beginPath();
      drawing.ellipse(side*size*.09,tall*.06,size*.12,tall*.14,-side*.34,0,Math.PI*2);drawing.fill();
      drawing.strokeStyle='#bd9875';drawing.lineWidth=size*.049;
      drawing.beginPath();drawing.moveTo(side*size*.12,tall*.12);drawing.quadraticCurveTo(side*size*.21,tall*.11,side*size*.20,tall*.02);drawing.stroke();
      drawing.restore();
    }
    drawing.restore();
  }
}
function waterDrop(x,y,r,stretch,tilt,opacity){
  const c=drawing,tone=air[lightSelect.value];
  c.save();c.translate(x,y);c.rotate(tilt);c.scale(1,stretch);c.globalAlpha*=opacity;
  if(r<=.86){
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=tone.disc;c.fill();
  }else{
    const lens=c.createRadialGradient(-r*.30,-r*.38,r*.05,0,0,r);
    lens.addColorStop(0,tone.disc+'e6');lens.addColorStop(.30,'#e1fbf973');
    lens.addColorStop(.72,'#6e9fa44a');lens.addColorStop(1,'#e2faf8bd');
    c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fillStyle=lens;c.fill();
  }
  c.restore();
}
function foam(x,y){
  for(let i=0;i<5;i++){
    const age=(time*(.59+i*.07)+random(i+42+x))%1;
    const vx=11+random(i+744)*19, vy=5+random(i+899)*12;
    const px=x+age*vx,py=y-age*vy+age*age*vy;
    waterDrop(px,py,.45+random(i+578)*.9,1.15,.36,(1-age)*displayedWind*.65);
  }
}
function isSolid(pixels,x,y){
  const px=Math.floor(x*ratio),py=Math.floor(y*ratio);
  return px>=0&&py>=0&&px<pixels.width&&py<pixels.height&&pixels.data[(py*pixels.width+px)*4+3]>235;
}
function paintIntertidal(pixels){
  const west=shore==='west';
  for(let i=0;i<(west?86:64);i++){
    const seed=i*29+902,x=width*random(seed)*(west?.94:.49);
    const y=height*((west?.55:.50)+random(seed+1)*(west?.22:.22));
    const s=1.1+random(seed+3)*2.2;
    if(!isSolid(pixels,x-s,y)||!isSolid(pixels,x+s,y+s)||!isSolid(pixels,x,y-s))continue;
    land.save();land.translate(x,y);land.rotate((random(seed+5)-.5)*1.1);
    if(west){
      if(i%5===0){
        land.fillStyle='#37332c9c';land.beginPath();land.ellipse(0,1,s*1.4,s*.57,0,0,Math.PI*2);land.fill();
        land.fillStyle='#a5977bba';land.beginPath();land.ellipse(0,-.3,s*1.2,s*.73,0,0,Math.PI*2);land.fill();
        land.strokeStyle='#d9c3a386';land.lineWidth=.5;
        for(let r=-1;r<=1;r++){land.beginPath();land.moveTo(0,1);land.lineTo(r*s,-s*.55);land.stroke();}
      }else{
        land.fillStyle='#302c2a8a';land.beginPath();land.ellipse(0,0,s*.55,s*.26,0,0,Math.PI*2);land.fill();
        land.fillStyle='#d7c5ab59';land.fillRect(-s*.2,s*.22,s*.66,.5);
      }
    }else{
      land.fillStyle=i%3===0?'#a4a382c9':'#767d65c9';
      land.beginPath();land.ellipse(0,0,s*.8,s*.51,0,0,Math.PI*2);land.fill();
      land.fillStyle='#363932ad';land.beginPath();land.ellipse(0,-s*.15,s*.36,s*.21,0,0,Math.PI*2);land.fill();
    }
    land.restore();
  }
}
function paintFishSprite(c,index,length,phase,flex){
  const sprite=fishSprites[index];
  if(!sprite)return false;
  const [sx,sy,sw,sh]=sprite, tall=length*sh/sw;
  if(index!==0){
    c.drawImage(fishArt,sx,sy,sw,sh,-length/2,-tall/2,length,tall);
    return true;
  }
  const strips=18;
  for(let i=0;i<strips;i++){
    const p=i/strips,q=(i+1)/strips;
    const from=Math.floor(sw*p),to=Math.min(sw,Math.ceil(sw*q)+1);
    const t=(p+q)*.5;
    const drift=(Math.sin(phase+t*7.7)+.16*Math.sin(phase*.61+t*11))*flex*(1-t)**2;
    c.drawImage(fishArt,sx+from,sy,to-from,sh,-length/2+from*length/sw,-tall/2+drift,(to-from)*length/sw,tall);
  }
  return true;
}
function fishShape(size,direction,phase,kind){
  const c=drawing, striped=kind==='bream';
  c.scale(direction,1);
  if(kind!=='bream'&&paintFishSprite(c,2,size*1.65,phase,.85))return;
  const flank=striped?['#c4cdac','#51837c','#184e55']:['#b1ddd4','#4c989b','#265c69'];
  const h=size*(striped?.36:.21), tailX=-size*(.82+.12*Math.sin(phase));
  c.fillStyle=flank[1];c.beginPath();c.moveTo(-size*.49,0);
  c.lineTo(tailX,h*.64);c.lineTo(tailX+size*.12,0);c.lineTo(tailX,-h*.64);c.closePath();c.fill();
  const skin=c.createLinearGradient(0,-h,0,h);
  skin.addColorStop(0,flank[2]);skin.addColorStop(.55,flank[1]);skin.addColorStop(1,flank[0]);
  c.fillStyle=skin;c.beginPath();c.moveTo(-size*.55,0);
  c.bezierCurveTo(-size*.19,-h*1.45,size*.52,-h*.91,size*.61,0);
  c.bezierCurveTo(size*.48,h*.83,-size*.1,h*1.3,-size*.55,0);c.fill();
  if(striped){c.strokeStyle='#234e4f88';c.lineWidth=.8;for(let i=0;i<3;i++){
    const x=size*(-.19+i*.18);c.beginPath();c.moveTo(x,-h*.76);c.quadraticCurveTo(x+h*.37,0,x+h*.11,h*.62);c.stroke();
  }}
  c.fillStyle='#163c43';c.beginPath();c.arc(size*.43,-h*.19,Math.max(.7,size*.077),0,Math.PI*2);c.fill();
  c.fillStyle='#d6f4e6';c.beginPath();c.arc(size*.45,-h*.23,Math.max(.32,size*.025),0,Math.PI*2);c.fill();
}
function swimSchool(horizon,depth,west){
  for(let group=0;group<2;group++){
    const count=shore==='south'?12:west?7:6;
    const direction=group===0?1:-1;
    const period=width+300;
    const drift=(time*(group?20:27)+width*(.52+group*.79))%period;
    for(let i=0;i<count;i++){
      const seed=17+i*13+group*159;
      const x=(direction>0?drift-150:width+150-drift)+(random(seed)-.5)*130;
      const z=(group?.63:.37)+random(seed+2)*.17;
      const y=horizon+depth*z+Math.sin(time*1.7+i*.9)*3.4;
      const size=(group?3.8:5.2)+random(seed+5)*(group?3:4.2);
      if(x<-size*2||x>width+size*2)continue;
      drawing.save();drawing.translate(x,y);drawing.rotate(Math.sin(time*1.7+i*.9)*.06);
      drawing.globalAlpha=.64-z*.53;
      fishShape(size,direction,time*(6+i*.52)+i,west||group?'silvery':'bream');drawing.restore();
    }
  }
}
function swimHairtail(horizon,depth){
  if(depth<155||!fishSprites[0])return;
  const c=drawing,span=width+360,run=time*12+width*.87;
  const count=Math.floor(run/span)%2===0?4:3;
  const groupX=run%span-180;
  const regionX=[0,-29,19,-56],regionY=[.68,.76,.70,.81];
  for(let i=count-1;i>=0;i--){
    const pulse=time*(.35+i*.087)+i*2.45;
    const steer=pulse*.69+i*.73;
    const x=groupX+regionX[i]+Math.sin(pulse)*11+Math.sin(steer*.57)*9;
    const z=regionY[i]+Math.sin(steer)*.035+Math.sin(pulse*1.4)*.009;
    const y=horizon+depth*z;
    const scale=[.99,.85,.91,.73][i];
    const length=Math.min(91,width*.226)*scale*.70;
    if(x<-length/2||x>width+length/2)continue;
    c.save();c.translate(x,y);
    const tilt=Math.atan2(depth*.035*.69*(.35+i*.087)*Math.cos(steer),12);
    c.rotate(Math.max(-.28,Math.min(.28,tilt))-.045);
    c.globalAlpha=.36+(1-z)*.24+Math.max(0,Math.sin(pulse*1.6))*.042;
    const flex=(1.18+i*.15)*(.77+.23*Math.sin(steer+.8));
    paintFishSprite(c,0,length,time*(3.65+i*.27)+.6*Math.sin(pulse)+i*2.1,flex);
    c.restore();
  }
}
function swimWestCroakers(horizon,depth){
  if(depth<115||!westCroakerArt.complete||!westCroakerArt.naturalWidth)return;
  const c=drawing,span=width+205;
  const direction=Math.floor((time*15+width*.55)/span)%2===0?1:-1;
  const travel=(time*15+width*.55)%span-105;
  const lead=direction>0?travel:width-travel;
  for(let i=0;i<3;i++){
    const phase=time*(.53+i*.085)+i*2.1;
    const x=lead+direction*(-i*24+Math.sin(phase)*10);
    const z=.57+i*.074+Math.sin(phase*.77)*.026;
    const length=Math.min(43,Math.max(26,width*.081))*(1-i*.11);
    if(x<-length||x>width+length)continue;
    const tall=length*westCroakerArt.naturalHeight/westCroakerArt.naturalWidth;
    const half=length*.5;
    const tilt=Math.atan2(Math.cos(phase*.77)*depth*.026*.77*(.53+i*.085),15)*.71;
    c.save();c.translate(x,horizon+depth*z);c.scale(direction,1);c.rotate(tilt);
    c.globalAlpha=.48-z*.25;
    const bodyLength=westCroakerArt.naturalWidth,bodyHeight=westCroakerArt.naturalHeight;
    for(let j=0;j<10;j++){
      const at=Math.floor(j*bodyLength/10), edge=Math.floor((j+1)*bodyLength/10);
      const t=(j+.5)/10;
      const tailOffset=Math.sin(time*(5.2+i*.29)+i*.9+t*5)*2.0*(1-t)**2;
      c.drawImage(westCroakerArt,at,0,edge-at,bodyHeight,-half+length*at/bodyLength,-tall/2+tailOffset,length*(edge-at)/bodyLength+.15,tall);
    }
    c.restore();
  }
}
function drawSouthOctopus(x,y,size,phase,heading,depthFade,index,driftX,driftY){
  const c=drawing;
  c.save();c.translate(x,y);c.rotate(heading);
  c.scale(size,size);c.globalAlpha=depthFade;
  // The arms emerge around the head, with curled tips staggered in depth.
  for(let arm=0;arm<8;arm++){
    const fan=(arm-3.5)/3.5;
    const seed=arm+index*31;
    const beat=phase*(1.82+random(seed+30)*.66)+random(seed+58)*6.28;
    const reach=21+random(seed+2)*9;
    const density=18;
    const points=[];
    let px=fan*5,py=3+random(seed+91)*2;
    for(let k=0;k<=density;k++){
      points.push([px,py]);
      const t=k/density;
      const pulse=Math.sin(beat-t*5.5);
      const tipCurl=t*t*(Math.sin(beat*.69-t*6.2)*1.95+fan*.59);
      const angle=Math.PI*.5-fan*(1.00+.57*t)+pulse*(.13+.72*t)+tipCurl;
      const follow=t*t;
      px+=(Math.cos(angle)*reach-driftX*17*follow)/density;
      py+=(Math.sin(angle)*reach-driftY*11*follow)/density;
    }
    const armLight=c.createLinearGradient(-29,12,-3,-7);
    armLight.addColorStop(0,'#644440');
    armLight.addColorStop(.53,index?'#a27761':'#a26655');
    armLight.addColorStop(1,index?'#bd967b':'#c89273');
    for(let side=0;side<2;side++)for(let k=0;k<=density;k++){
      const position=side?density-k:k,t=position/density,[px,py]=points[position];
      const d=(2.8*(1-t)**1.24+.22)*(side?-1:1);
      const [nx,ny]=points[Math.min(density,position+1)],[bx,by]=points[Math.max(0,position-1)];
      const length=Math.hypot(nx-bx,ny-by)||1;
      const edgeX=px-(ny-by)*d/length,edgeY=py+(nx-bx)*d/length;
      if(side===0&&k===0){c.beginPath();c.moveTo(edgeX,edgeY);}
      else c.lineTo(edgeX,edgeY);
    }
    c.closePath();c.fillStyle=armLight;c.fill();
    if(arm%2===1||arm===6){
      for(let k=2;k<=7;k++){
        const t=k/10,[px,py]=points[Math.round(t*density)];
        const r=1.06*(1-t)+.22;
        c.beginPath();c.ellipse(px,py+r*.54,r,r*.65,-.25,0,Math.PI*2);
        c.fillStyle='#d6af91';c.fill();
        c.beginPath();c.ellipse(px+.09,py+r*.51,r*.37,r*.27,0,0,Math.PI*2);
        c.fillStyle='#946750';c.fill();
      }
    }
  }
  const breath=1+.087*Math.sin(phase*1.4);
  const mantle=c.createRadialGradient(-8,-9,1,-3,-4,15);
  mantle.addColorStop(0,index?'#d0a984':'#cb987b');
  mantle.addColorStop(.58,index?'#a48068':'#9d6555');
  mantle.addColorStop(1,'#573e40');
  c.beginPath();c.ellipse(-2,-10,10.5*breath,12.3/breath,-.18,0,Math.PI*2);c.fillStyle=mantle;c.fill();
  c.save();c.clip();
  for(let i=0;i<27;i++){
    const a=random(i+310)*Math.PI*2, r=Math.sqrt(random(i+448));
    c.beginPath();c.ellipse(-2+Math.cos(a)*r*9,-10+Math.sin(a)*r*11,.32+random(i+640)*.9,.28+random(i+721)*.52,a,0,Math.PI*2);
    c.fillStyle=i%3?'#553e3d70':'#ecc5a576';c.fill();
  }
  c.restore();
  const head=c.createLinearGradient(0,-6,0,7);
  head.addColorStop(0,'#b78c70');head.addColorStop(1,'#77534a');
  const headShift=Math.sin(phase*1.4-.6);
  c.beginPath();c.ellipse(.5+headShift*.45,.6+headShift*.65,9.1+headShift*.46,6.6-headShift*.38,.09+headShift*.045,0,Math.PI*2);c.fillStyle=head;c.fill();
  for(const [eyeX,eyeY,scale] of [[-5.4,-.6,.8],[5.7,-.15,1]]){
    c.beginPath();c.ellipse(eyeX+headShift*.45,eyeY+headShift*.65,2.15*scale,1.6*scale,.09,0,Math.PI*2);c.fillStyle='#ac947c';c.fill();
    c.beginPath();c.ellipse(eyeX+.15+headShift*.45,eyeY+.07+headShift*.65,1.39*scale,.56*scale,0,0,Math.PI*2);c.fillStyle='#413a3a';c.fill();
  }
  c.restore();
}
function swimSouthOctopuses(horizon,depth){
  if(depth<108)return;
  const c=drawing;
  const controlsTop=height*.94;
  const maxZ=Math.min(.9,(controlsTop-horizon-25)/depth);
  if(maxZ<.28)return;
  for(let i=0;i<2;i++){
    const clock=time*(i?.36:.29)+i*13.7;
    const horizontal=clock*.73+Math.sin(clock*.31+i)*.55;
    const x=width*(.50+.30*Math.sin(horizontal));
    const v=Math.cos(horizontal);
    const progress=.50+.40*Math.sin(clock*.91+i)+.085*Math.sin(clock*1.57);
    const z=.34+Math.max(0,maxZ-.34)*progress;
    if(z>maxZ)continue;
    const size=Math.min(1.13,Math.max(.82,width/660))*(i?.85:1);
    const y=horizon+depth*z;
    c.save();c.translate(x,y);
    const driftX=v*(.73+.17*Math.cos(clock*.31+i));
    const driftY=.40*.91*Math.cos(clock*.91+i)+.085*1.57*Math.cos(clock*1.57);
    drawSouthOctopus(0,0,size,clock*2.1,v*.11+driftY*.16,.43-z*.20,i,driftX,driftY);
    c.restore();
  }
}

function swimSandfish(horizon,depth){
  const phase=(time*18+width*.6)%(width+100);
  drawing.save();drawing.translate(phase-50,horizon+depth*.65+Math.sin(time*1.2)*5);
  drawing.globalAlpha=.72;
  if(paintFishSprite(drawing,3,31,time*6,1.05)){drawing.restore();return;}
  fishShape(15,1,time*7,'bream');
  // Dark, tall first dorsal separates the sandfish from the schooling silhouettes.
  drawing.fillStyle='#527775';drawing.beginPath();drawing.moveTo(-5,-4);drawing.lineTo(0,-12);
  drawing.quadraticCurveTo(4,-10,6,-4);drawing.closePath();drawing.fill();
  drawing.restore();
}

function swimFlatfish(horizon,depth){
  const drift=(time*10+width*.43)%(width+130);
  const x=drift-65,y=horizon+depth*.83+Math.sin(time*1.7)*3;
  const size=Math.min(18,Math.max(12,width*.033));
  drawing.save();drawing.translate(x,y);drawing.rotate(.08*Math.sin(time*2));drawing.globalAlpha=.55;
  drawing.fillStyle='#637c79';drawing.beginPath();drawing.moveTo(-size*.58,0);
  drawing.lineTo(-size*.96,4+Math.sin(time*6));drawing.lineTo(-size*.99,-3);drawing.closePath();drawing.fill();
  drawing.fillStyle='#829a8c';drawing.beginPath();drawing.ellipse(0,0,size*.68,size*.25,0,0,Math.PI*2);drawing.fill();
  drawing.fillStyle='#415d5c';
  for(let i=0;i<7;i++){
    drawing.beginPath();drawing.ellipse((random(i+60)-.5)*size*.84,(random(i+78)-.5)*size*.31,.8,.47,0,0,Math.PI*2);drawing.fill();
  }
  for(let i=0;i<2;i++){
    drawing.beginPath();drawing.arc(size*(.35+i*.12),-size*.12,1,0,Math.PI*2);drawing.fill();
  }
  drawing.restore();
}
function underwater(horizon,depth){
  const west=shore==='west';
  for(let i=0;i<27;i++){
    const seed=i*11+425;
    const z=random(seed+1)*.75+.06;
    const x=(random(seed)*width+time*(2+displayedWind*3+z))%width;
    const y=horizon+depth*z+Math.sin(time*.72+i)*2.8;
    drawing.fillStyle='rgba(211,246,231,'+(.17*(1-z))+')';
    drawing.beginPath();drawing.arc(x,y,.34+random(seed+3)*.88,0,Math.PI*2);drawing.fill();
  }
  swimSchool(horizon,depth,west||shore==='south');
  if(shore==='jeju')swimHairtail(horizon,depth);
  if(shore==='south')swimSouthOctopuses(horizon,depth);
  if(west){swimFlatfish(horizon,depth);swimWestCroakers(horizon,depth);}
  if(shore==='east')swimSandfish(horizon,depth);

}

let eastJumpAt=-Infinity;
function drawRockfish(c,length,kick){
  if(paintFishSprite(c,1,length,time*21,Math.abs(kick)*.55+.35))return;
  c.scale(length/50,length/50);
  c.fillStyle='#33464b';c.beginPath();c.moveTo(-22,0);c.lineTo(-14,-3);
  c.lineTo(-15,-8+kick);c.lineTo(-24,-8+kick);c.lineTo(-22,0);
  c.lineTo(-24,8+kick);c.lineTo(-14,7+kick);c.lineTo(-14,3);c.closePath();c.fill();
  c.beginPath();c.moveTo(-14,-3);c.lineTo(-10,-10);
  for(let i=0;i<6;i++)c.lineTo(-9+i*3,i%2?-10:-15+i*.3);
  c.quadraticCurveTo(11,-9,14,-5);c.closePath();c.fillStyle='#4b544d';c.fill();
  c.beginPath();c.moveTo(-16,0);c.bezierCurveTo(-10,-10,6,-14,17,-9);
  c.quadraticCurveTo(24,-6,25,-1);c.quadraticCurveTo(26,4,18,6);
  c.bezierCurveTo(4,12,-11,7,-16,0);c.closePath();
  const skin=c.createLinearGradient(0,-12,0,11);
  skin.addColorStop(0,'#34464a');skin.addColorStop(.5,'#667068');skin.addColorStop(1,'#a0a095');
  c.fillStyle=skin;c.fill();c.save();c.clip();
  for(let i=0;i<14;i++){
    const x=-12+random(i+706)*32,y=-8+random(i+347)*15;
    c.fillStyle=i%3?'#20323a9c':'#c2ba9b72';c.beginPath();
    c.ellipse(x,y,1+random(i+411)*2.1,.65+random(i+53)*1.2,.35,0,Math.PI*2);c.fill();
  }
  c.restore();
  c.strokeStyle='#333c39';c.lineWidth=.85;c.beginPath();c.moveTo(14,-5);
  c.quadraticCurveTo(11,1,13,5);c.moveTo(24,1);c.lineTo(18,2);c.stroke();
  c.fillStyle='#b4a177';c.beginPath();c.arc(18,-4,2.2,0,Math.PI*2);c.fill();
  c.fillStyle='#1a272a';c.beginPath();c.arc(18.5,-4.1,1.25,0,Math.PI*2);c.fill();
}
function jumpSpray(x,surface,age,power){
  if(age<0||age>1.02)return;
  const c=drawing,y=surface(x);
  for(let i=0;i<17;i++){
    const spread=random(i+370)-.5,velocity=28+random(i+257)*112*power;
    const px=x+spread*age*104,py=y-velocity*age+155*age*age;
    if(py>surface(px)+1)continue;
    const fade=(1-age)*(.45+random(i+77)*.4);
    const size=(.54+random(i+179)*1.72)*power;
    waterDrop(px,py,size,1.15+Math.abs(velocity-310*age)*.004,spread*.7,fade);
  }
  c.save();c.beginPath();c.rect(0,y-1,width,height-y+1);c.clip();
  for(let i=0;i<3;i++){
    const reach=3+age*(24+i*21)*power,fade=(1-age)*(.49-i*.11);
    c.beginPath();c.ellipse(x,y+.5,reach,Math.max(1.3,reach*.14),0,0,Math.PI*2);
    c.lineWidth=.85;c.strokeStyle='rgba(200,237,241,'+fade+')';c.stroke();
  }
  c.restore();
}
function paintBreachingRockfish(surface,x,y,tilt,length,kick,visibility){
  const c=drawing,left=x-length,right=x+length;
  for(const submerged of [true,false]){
    c.save();c.beginPath();c.moveTo(left,surface(left));
    for(let px=left+5;px<right;px+=5)c.lineTo(px,surface(px));
    c.lineTo(right,surface(right));c.lineTo(right,submerged?height:0);
    c.lineTo(left,submerged?height:0);c.closePath();c.clip();
    c.translate(x,y);c.rotate(tilt);
    c.globalAlpha=visibility*(submerged?.66:1);
    if(submerged)c.filter='saturate(.72) brightness(.79)';
    drawRockfish(c,length,kick);
    c.restore();
  }
}
function eastRockfishJump(surface,horizon){
  if(shore!=='east'||motion.matches)return;
  const elapsed=time-eastJumpAt;
  if(elapsed<0)return;
  const clock=elapsed%12, flight=.77, dive=1.05;
  const takeoff=1.30, landing=takeoff+flight;
  const startX=width*.49,span=Math.min(width*.27,167),endX=startX+span;
  if(clock<=landing+dive){
    const fraction=Math.max(0,Math.min(1,(clock-takeoff)/flight));
    const approach=Math.min(1,clock/takeoff), descent=Math.max(0,Math.min(1,(clock-landing)/dive));
    const x=startX+(clock<takeoff?-Math.min(91,width*.23)*(1-approach):clock>landing?span+58*descent:span*fraction);
    const arc=Math.min(horizon*.65,Math.max(29,Math.min(89,width*.13)));
    const reach=Math.min(124,(height-horizon)*.53);
    const dy=clock<takeoff?reach*(1-approach**1.28):clock>landing?reach*(1-(1-descent)**1.6):-4*arc*fraction*(1-fraction);
    const tilt=clock<takeoff?-.59:clock>landing?.69:Math.atan2(4*arc*(2*fraction-1),span);
    const length=Math.min(69,Math.max(42,width*.104));
    const visible=Math.min(1,approach/.76,(1-descent)/.86);
    const visibility=visible*visible*(3-2*visible);
    paintBreachingRockfish(surface,x,surface(x)+dy,tilt,length,Math.sin(clock*36)*2.5,visibility);
    if(clock>takeoff&&clock<landing){
      const age=clock-takeoff;
      for(let i=0;i<6;i++){
        const px=x-8-(7+i*2)*age,py=surface(x)+dy+9+i*2.8+age*age*43;
        if(py<surface(px))waterDrop(px,py,.52+random(i+911)*1.15,1.08,-.31,(1-age/flight)*.72);
      }
    }
  }
  jumpSpray(startX,surface,clock-takeoff,.66);
  jumpSpray(endX,surface,clock-landing,1.05);
  const drag=clock-landing;
  if(drag>0&&drag<1.1)for(let i=0;i<10;i++){
    const bx=endX+drag*(15+random(i+180)*35)+(random(i+160)-.5)*14;
    const by=surface(bx)+7+random(i+105)*20-Math.max(0,drag-.23)*8;
    waterDrop(bx,by,.42+random(i+360)*.9,1.04,0,(1-drag/1.1)*.37);
  }
}

// Fixed Cheonggulmul foreground, independent of the waterline and tide preview.
let deckCanvas,deckKey;
function drawGimnyeongDeck(frame){
  const wet=frame.weatherShade==='#233b5154'||frame.weatherShade==='#14213966';
  const depth=height*.178;
  const count=Math.max(1,Math.round(width/(height*.56)));
  const key=width+'x'+height+':'+wet;
  if(key!==deckKey){
    deckCanvas=document.createElement('canvas');
    paintDeck(deckCanvas.getContext('2d'),width/count,height,wet);
    deckKey=key;
  }
  const span=width/count;
  for(let n=0;n<count;n++){
    drawing.save();
    drawing.translate((n+n%2)*span,height-depth);
    if(n%2)drawing.scale(-1,1);
    drawing.drawImage(deckCanvas,0,0,span+.5,depth+.5);
    drawing.restore();
  }
}
function paintDeck(d,W,H,wet){
 let seed=6281;const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const w=1200,h=1200*.17*H/W;d.canvas.width=w;d.canvas.height=h;
 const y=x=>h*.055*Math.abs(x/600-1),floor=x=>y(x)+h*.414;
 function poly(p,color){d.beginPath();p.forEach(([x,y])=>d.lineTo(x,y));d.closePath();d.fillStyle=color;d.fill()}
 function grad(y,z,...colors){let g=d.createLinearGradient(0,y,0,z);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function band(a,b,color){poly([[0,y(0)+a],[600,a],[1200,y(1200)+a],[1200,y(1200)+b],[600,b],[0,y(0)+b]],color)}
 band(8,h,'#141718');
 const points=[];
 for(let j=-1;j<6;j++)for(let i=-2;i<16;i++)points.push([(i+r()*.7)*91,(j+r()*.7)*h*.124]);
 for(let [x,b] of points){
 let p=[[x-140,b-120],[x+140,b-120],[x+140,b+120],[x-140,b+120]];
 for(const [u,v] of points){
 if(Math.abs(u-x)>220||Math.abs(v-b)>170||u===x&&v===b)continue;
 let side=([a,k])=>(a-(x+u)/2)*(u-x)+(k-(b+v)/2)*(v-b)*1.6;
 let out=[];p.forEach((a,i)=>{let z=p[(i+1)%p.length],s=side(a),t=side(z);if(s<=0)out.push(a);if((s>0)!=(t>0))out.push(a.map((n,l)=>n+(z[l]-n)*s/(s-t)))});p=out}
 let Y=b+y(x),L=25+r()*19;
 if(!p.length)continue;
 p=p.flatMap((a,i)=>[.13,.52,.88].map(f=>a.map((v,k)=>v*(1-f)+p[(i+1)%p.length][k]*f+r()*3)));
 let shape=(k,z)=>p.map(([a,b1])=>[x+(a-x)*k,Y+(b1-b)*k+z]);
 const col=l=>'hsl(32 5% '+l+'%)';
 poly(shape(.96,0),grad(Y-24,Y+19,col(L+19),col(L-19),'#151819'));
 poly(shape(.83,-2),grad(Y-20,Y+22,col(L+4),col(L-10)));
 }
 d.save();d.beginPath();d.moveTo(0,y(0)+10);d.lineTo(600,10);d.lineTo(w,y(w)+10);d.lineTo(w,h);d.lineTo(0,h);d.clip();
 
 for(let i=0;i<21000;i++){d.fillStyle=r()<.6?'#090c104f':'#fff9e639';d.fillRect(r()*w,r()*h*.5,r()*5,r()*4)}
 d.restore();
  band(-8,0,"#bd8855");band(0,24,grad(0,45,'#be8857','#603820'));band(0,10,'#b78050');band(10,12,'#e2b683');band(24,36,'#08080980');
 for(let i=-5;i<18;i++){
 const x=i*90-24,f=a=>a+(a-240)*.18+90;
 let l=wet?26:36+r()*9;
 let plank=a=>'hsl(24 18% '+a+'%)';
 let shape=(a,b)=>[[a,floor(a)],[b,floor(b)],[f(b),h],[f(a),h]];
 poly(shape(x,x+88),grad(h*.41,h,plank(l-14),plank(l+5),plank(l)));
 poly(shape(x,x+2),'#ffe4be70');
 for(let j=0;j<140;j++){let a=x+r()*88,s=r(),z=s+r()*.55;let at=t=>[a+(f(a)-a)*t,floor(a)+(h-floor(a))*t];d.beginPath();d.moveTo(...at(s));d.lineTo(...at(z));d.lineWidth=.3+r()*2;d.strokeStyle=r()<.5?'#26191032':'#ffefda2f';d.stroke()}
 for(let a of [x+10,x+78]){d.fillStyle='#2e241cab';d.beginPath();d.arc(a+5,floor(a)+14,2.3,0,7);d.fill()}
 }
 band(h*.414,h*.56,grad(h*.43,h*.56,'#150f0a88','#18150e00'));
 if(wet)band(0,h,grad(0,h,'#061c3033','#a4c7db33','#00152155'));
}
const ready=()=>fishSprites.slice(0,4).filter(Boolean).length===4
  && terrainSprites.slice(0,2).filter(Boolean).length===2
  && extraShore.slice(0,2).filter(Boolean).length===2 && Boolean(sprites[2]);
return {ready, canOpen:true, render(frame){
  const nextFresh=!frame.opening&&!frame.customSpot&&!frame.referenceFallback;
  const changed=width!==frame.width||height!==frame.height||shore!==frame.region||fresh!==nextFresh;
  fresh=nextFresh;
  const enteringEast=shore!==frame.region&&frame.region==='east';
  width=frame.width;height=frame.height;shore=frame.region;
  if(enteringEast||shore==='east'&&!Number.isFinite(eastJumpAt))eastJumpAt=frame.elapsed;
  opening=frame.opening;
  if(changed){
    terrain.width=Math.max(1,Math.round(width));
    terrain.height=Math.max(1,Math.round(height));
    ratio=1;paintLand();
  }
  customSpot=frame.customSpot??null;
  if((customSpot||!opening)&&!fieldWater){fieldWater=new Image();fieldWater.src=new URL("gim-water.webp",assetBase).href;}
  time=frame.elapsed;
  waveDirection=frame.windDirection;
  waveTime+=frame.dt*waveDirection;
  displayedWind=frame.wind;
  waterLevel=frame.waterLevel;markerX=frame.markerX;
  shoreCamera=coastalCamera();
  lightProgress=frame.lightProgress;lightStrength=frame.lightStrength;
  lightSelect.value=frame.light;
  bubbleBursts=[];
  drawing.clearRect(0,0,width,height);
  if(customSpot)customSpot.renderLayer(drawing,width,height,time,false,displayedWind,frame.horizon,frame.spotLevel,frame.dt);
  else if(!fresh)drawing.drawImage(terrain,0,0,width,height);
  const renderedMarker=drawWave(frame.spotWaterline??frame.horizon);
  const markerY=shoreCamera?frame.gaugeHorizon:renderedMarker;
  if(customSpot){
    customSpot.contact(drawing,width,height,time,displayedWind,frame.horizon,waveDirection);
    customSpot.renderLayer(drawing,width,height,time,true,displayedWind,frame.horizon);
    if(shore==='jeju'&&!opening)drawGimnyeongDeck(frame);
  }
  drawing.save();drawing.globalCompositeOperation='source-atop';
  drawing.fillStyle=air[frame.light].grade;drawing.fillRect(0,0,width,height);
  if(frame.weatherShade){drawing.fillStyle=frame.weatherShade;drawing.fillRect(0,0,width,height);}
  drawing.restore();
  if(frame.snow)drawSnow(frame.horizon);
  return markerY;
}};
};
})();
