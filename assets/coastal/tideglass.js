(()=>{'use strict';
const baseURL=document.currentScript.src,c=layer(851,1848),sea=document.createElement('canvas'),{cos,sin,PI,abs,max,min}=Math;
let weather,wind,level,horizonLevel,t,water,rainy,clock=0;
const clamp=x=>min(1,max(0,x)),rand=i=>{let q=sin(i*123.73+4)*43758.212;return q-Math.floor(q)};
const sceneHeight=1848, seaTop=675, seaBottom=1515, photoHorizon=741;
const horizonY=()=>photoHorizon+(0.5-horizonLevel)*112;
function waterSurface(canvas,photo){
const gl=canvas.getContext('webgl',{alpha:false,antialias:false});if(!gl)return null;
const program=gl.createProgram();
function shader(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));gl.attachShader(program,sh)}
shader(gl.VERTEX_SHADER,`attribute vec2 position;varying highp vec2 uv;void main(){uv=vec2(.5+.5*position.x,.5-.5*position.y);gl_Position=vec4(position,0.,1.);}`);
shader(gl.FRAGMENT_SHADER,`precision highp float;
varying highp vec2 uv;uniform sampler2D base;uniform float time,wind,level,horizon,bearing,waves,swellH,period,swellDir,seconds,lx,power,gold,night,rain,gray,common;
${window.coastalWaveShader}
vec2 swell(vec2 p,vec2 k,float freq,float phase,float a){
float x=dot(p,k)*freq+phase*sqrt(freq);
return a*k*(cos(x)+.31*cos(x*2.+.6));}
void main(){
float x=uv.x;
vec2 q=vec2(x,(${seaTop}.+(${seaBottom-seaTop}.)*uv.y)/${sceneHeight}.);
float line=horizon+.00042*sin(30.*x+time)+.00024*cos(52.*x-time*1.37);
float z=max(0.,(q.y-line)/(.82-line));
vec3 sky=texture2D(base,vec2(x,min(.399,q.y))).rgb;
if(q.y<line){gl_FragColor=vec4(sky,1.);return;}
vec2 p=vec2((x-.52)*7.,-5.)/(.28+z);
float bay=1.-smoothstep(.85,1.05,length((q-vec2(.33,.578))/vec2(.25,.036)));
float edge=smoothstep(.006,.12,z)*(1.-smoothstep(.91,.991,z));
float amp=(.26+.97*wind)*(1.-.72*bay)*edge;
float t=time;
vec2 heading=vec2(sin(bearing),-cos(bearing));
vec2 swellAxis=vec2(sin(swellDir),-cos(swellDir));
vec2 windP=vec2(dot(p,heading),dot(p,vec2(-heading.y,heading.x)));
p=windP;
amp*=.78+.24*waves;
vec2 slope=swell(p,vec2(.35,-.94),2.,t*1.31,.44)+swell(p,vec2(-.42,-.91),3.7,t*1.24,.34)+swell(p,vec2(.8,.6),6.,t*1.5,.24)+swell(p,vec2(.18,-.98),14.,t*1.2,.2)+swell(p,vec2(.55,-.83),33.,t,.17)+swell(p,vec2(-.6,-.8),51.,t*1.36,.12);
float waveQ=log(1.+12.*max(0.,q.y-line));
vec2 sharedAngles=coastalWaveAt(x+.028*heading.x*z,waveQ,t);
vec2 sharedSlope=vec2(.52*cos(sharedAngles.x)-.37*cos(sharedAngles.y),.71*sin(sharedAngles.x)+.43*sin(sharedAngles.y));
slope=mix(slope,sharedSlope,common);
slope+=heading*.54*wind*sin(4.*p.x+2.7*t)*(1.-common*.74)+swellAxis*.42*swellH*sin(dot(vec2(x,z*2.),swellAxis)*48./period+seconds*6.28318/period);
// Stretch only the distant water to the tide line; the shore stays anchored.
float join=.54;
float srcY=.402+(q.y-horizon)*(join-.402)/(join-horizon);
vec2 source=vec2(x,mix(srcY,q.y,smoothstep(.49,join,q.y)));
float motion=mix(wind,.23+.77*wind,common)*edge*(1.-.65*bay)*(1.-smoothstep(.57,.635,q.y));
source+=vec2(slope.x*.0025,slope.y*.0035)*motion;
source.y=max(.402,source.y);
vec3 original=texture2D(base,source).rgb;
// Flood the near ledges progressively, leaving the dry foreground intact.
float shore=1.-smoothstep(.810,.816,q.y);
float depth=level-.50-(q.y-.708)*2.25-.11*sin(x*14.)-.08*cos(x*24.)+.035*slope.y;
float flood=smoothstep(.0,.28,depth)*smoothstep(.5,.96,level)*smoothstep(.635,.735,q.y)*shore;
vec3 shallows=texture2D(base,vec2(x,.574+.106*(q.y-.64)/.18)).rgb;
original=mix(original,shallows*vec3(.64,.78,.92),flood*.86);
float rock=smoothstep(.68,.79,z)*(1.-smoothstep(.02,.13,original.b-original.r));
float open=1.-rock*.96;
vec3 normal=normalize(vec3(slope*amp,1.));
vec3 view=normalize(vec3(.52-x,-1.,.12+.7*z));
vec3 sun=normalize(vec3((lx-x)*2.,1.,.52));
float spec=pow(max(dot(normal,normalize(view+sun)),0.),65.);
float caustic=pow(max(0.,1.-abs(slope.y+.27*slope.x)),14.);
float directLight=power*(1.-rain)*mix(.85,.22,night);
float filmedLight=smoothstep(.39,.79,dot(original,vec3(.2126,.7152,.0722)));
float lowLight=max(night,gray);
vec3 col=mix(original,vec3(.15,.29,.34),filmedLight*lowLight*.82*open*shore);
col=mix(col,vec3(.025,.265,.345),max(0.,level-.5)*edge*.78);
col+=vec3(.06,.13,.09)*max(0.,.5-level)*edge;
col+=vec3(.47,.76,.85)*open*amp*(.095*slope.y+.043*slope.x);
float crest=mix(sin(dot(windP,vec2(.94,.24))*5.-t*3.),sin(sharedAngles.x)*.53+sin(sharedAngles.y)*.27,common);
col+=vec3(.38,.64,.74)*motion*.16*crest;
col+=vec3(.38,.68,.49)*caustic*amp*.35*open*smoothstep(.29,.66,z)*directLight;
col+=mix(vec3(1.,.88,.62),vec3(.65,.82,1.),night)*spec*open*edge*(.25+wind*.35)*directLight;
col+=vec3(.52,.68,.72)*smoothstep(.78,1.32,slope.y*amp)*edge*open*smoothstep(.36,.83,wind)*.18;
col+=vec3(.024,.11,.13)*bay;
float wet=rain*.29+gray*.09;
col=mix(col,vec3(.11,.30,.34),open*wet);
float stripe=exp(-abs(x-lx)*max(4.,20.-14.*z));
float sparkle=smoothstep(.38,.96,slope.y*.43+.5);
col+=mix(mix(vec3(1.,.92,.67),vec3(1.,.38,.09),gold),vec3(.61,.82,1.),night)*stripe*directLight*(.10+sparkle*.42)*open*edge;
col=mix(col,col*vec3(.78,.84,.89),rain*(1.-open));
col=mix(original,col,shore);
gl_FragColor=vec4(mix(sky,col,smoothstep(line,line+.001,q.y)),1.);
}`);
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
gl.useProgram(program);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
const a=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,photo);
for(const i of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,i,gl.CLAMP_TO_EDGE);
for(const i of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,i,gl.LINEAR);
const loc=['time','wind','level','horizon','bearing','waves','swellH','period','swellDir','seconds','lx','power','gold','night','rain','gray','common'].map(k=>gl.getUniformLocation(program,k));
return (...params)=>{params.forEach((v,i)=>gl.uniform1f(loc[i],v));gl.drawArrays(gl.TRIANGLES,0,3)}
}
const blocks=[];
function wall(n,point,seed,first=0){
 for(let i=first;i<n;i++){
 let id=i+seed,a=point(i/n),b=point((i+1)/n),k=rand(id),l=rand(id+577),m=(a[0]+b[0])/2,y=(a[1]+b[1])/2;
 blocks.push({a,b,id,k,l,m,y,top:(a[2]+b[2])/2+k*3-1.5})
 }}
wall(86,u=>{let a=2*PI*u;return [281+216*cos(a)+5*sin(3*a),1084+62*sin(a)-6*cos(a),241+4*sin(a*3)+4*cos(a)]},47);
wall(31,u=>[448+442*u,1028-25*Math.sin(PI*u)+22*u,186-38*Math.exp(-(((u-.53)/.205)**2))+6*u],548);
// End the diagonal divider inside the ring instead of extending seaward.
wall(32,u=>{
 const a=1-u;
 return [165*a**3+3*196*a*a*u+3*302*a*u*u+425*u**3,
 1139*a**3+3*1076*a*a*u+3*1040*a*u*u+1034*u**3,173+7*u+3*cos(u*PI*2)]
},760,2);
blocks.sort((a,b)=>a.y-b.y);
const masonry=document.createElement('canvas');masonry.width=851;masonry.height=1848;
const g=masonry.getContext('2d');let masonryRev=0,pattern,topPattern,previousDetail=false,previousPlinth=false,previous=-1,previousActual=-1,previousOpening=false;
function poly(points,color,texture,alpha){
 g.beginPath();for(const p of points)g.lineTo(...p);g.closePath();g.fillStyle=color;g.fill();g.globalAlpha=alpha;g.fillStyle=texture;g.fill();g.globalAlpha=1;
}
// Photo-derived material swatches only. All wall and tide geometry stays in
// the original coordinates; the atlas contains no scenery or people.
let materials=null,materialChanged=false;
window.gimnyeongRockMaterialReady=()=>!!materials;
function materialAtlas(im){
 const tiles=[0,1,2].map(i=>{
  const t=layer(192,192);t.drawImage(im,192*i,0,192,192,0,0,192,192);return t;
 });
 const scaled=(t,period)=>{
  const pat=g.createPattern(t.canvas,'repeat');
  pat.setTransform(new DOMMatrix().scale(period/192));return pat;
 };
 materials={cap:scaled(tiles[0],93),face:scaled(tiles[1],84),
  algae:scaled(tiles[2],91),pixels:tiles[2].getImageData(0,0,192,192).data};
 materialChanged=true;
}
// A fixed dark wet band and broken algae at the foot, not a green cap.
// Course/mortar height is measured from the immutable crown, never from the moving water.
function stoneFaceDetail(A,B,dz,top,id,edge){
 const span=Math.hypot(A[0]-B[0],A[1]-B[1]);
 if(span<3||dz<.8)return;
 const mix=(a,b,x)=>a+(b-a)*x;
 const point=(u,v)=>[mix(A[0],B[0],u),mix(A[1],B[1],u)+v];
 const trace=points=>{g.beginPath();for(const p of points)g.lineTo(...p);g.closePath()};
 const line=(points,color,width)=>{g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.strokeStyle=color;g.lineWidth=width;g.stroke()};
 g.save();trace([A,B,point(1,dz),point(0,dz)]);g.clip();
 g.fillStyle=materials.face;g.globalCompositeOperation='soft-light';g.globalAlpha=.70;
 g.fillRect(Math.min(A[0],B[0])-1,Math.min(A[1],B[1])-1,Math.abs(B[0]-A[0])+2,Math.abs(B[1]-A[1])+dz+2);
 g.globalCompositeOperation='source-over';g.globalAlpha=1;
 const courses=[3.4,10.8,18.7,28.2,39.8,52.3,67.6].map((v,i)=>v+(rand(id*19+edge*3+i)-.5)*1.5);
 const segment=(u,v,salt)=>point(u,v+(rand(id*149+edge*17+salt)-.5)*1.05);
 for(let j=0;j<courses.length&&courses[j]<dz;j++){
  const level=courses[j],below=courses[j+1]??(level+14);
  const joint=[0,.28,.57,.78,1].map((u,i)=>segment(u,level,i+j*11));
  line(joint,'rgba(16,20,17,.56)',j===0?.98:.79);
  line(joint.map(([x,y])=>[x,y+.85]),'rgba(190,181,151,.38)',.52);
  if(j===0||span<8)continue;
  const count=Math.max(1,Math.round(span/(12+j*.75)));
  for(let q=0;q<count;q++){
   const u=(q+.20+.59*rand(id*47+j*19+q))/count;
   const v=u+(rand(id*83+j*13+q)-.5)*Math.min(.11,2.8/span);
   const n=id*639+edge*237+j*19+q,depth=Math.min(dz,below);
   const a=Math.max(0,u-(.23+.23*rand(n))/count),b=Math.min(1,u+(.18+.24*rand(n+2))/count);
   trace([point(a,level+1.6),point(u,level+.7),point(b,level+2.1),
    point(b+.018,depth-1.8),point(v,depth-.55),point(a-.016,depth-1.3)]);
   g.fillStyle=rand(n+3)>.31?'rgba(211,194,151,.13)':'rgba(12,20,17,.21)';g.fill();
   const crack=[point(u,level+.5),point(v,(level+depth)/2),point(u+(v-u)*.65,depth)];
   line(crack,'rgba(21,25,21,.43)',.65);
   line(crack.map(([x,y])=>[x+.56,y]),'rgba(184,179,144,.22)',.41);
   if(depth>level+2&&rand(n+5)>.61){
    for(let k=0;k<4;k++){
     const [x,y]=point(mix(a,b,rand(n+11+k)),mix(level+1,depth-1,rand(n+24+k)));
     g.fillStyle=k%2?'#b7ad8170':'#7b805666';
     g.beginPath();g.ellipse(x,y,.40+1.15*rand(n+25+k),.30+.50*rand(n+41+k),rand(n+88+k),0,PI*2);g.fill();
    }
   }
  }
 }
 const wrack=(top-108)*.51;
 if(wrack<dz&&wrack>6){
  const base=(top-49)*.51;
  for(let j=0;j<3;j++){
   const c=id*91+edge*47+j*29,mid=(j+.22+.55*rand(c))/3;
   if(rand(c+5)<.20)continue;
   const width=(.055+.22*rand(c+1))*(span>18?1:.76);
   const left=Math.max(0,mid-width),right=Math.min(1,mid+width);
   const rim=wrack+13*rand(c+2)-4;
   const heel=base+7*(rand(c+3)-.48);
   if(rim>=dz||heel<=rim)continue;
   trace([point(left,rim+4.2),point(mix(left,mid,.23),rim+2.3),point(mix(left,mid,.61),rim+3.4),
    point(mid,rim-2.0),point(mix(mid,right,.30),rim-.35),point(mix(mid,right,.66),rim+2.1),
    point(right,rim+7.4),point(mix(right,mid,.12),mix(rim,heel,.56)),
    point(right-.012,heel),point(mid,heel+3),point(mix(left,mid,.13),heel-3)]);
   g.globalAlpha=.50+.31*rand(c+9);g.fillStyle=materials.algae;g.fill();
  }
 }
 g.restore();
}
const scaleZ=.51;
function surfaceY(y,cm){return y+(134-cm)*scaleZ}
// The larger stones in the field photo are the battered footing, not a taller
// wall. Build them once from the existing centreline; each tide only clips them.
const foundationFaces=[],previousFoundationFaces=[],bottomFoundationFaces=[];
function buildFoundation(count,trace,start,end,sign,radial,isRing,raised){
 const bottom=raised==='bottom';
 const edge=bottom?[22,12,3,0]:raised?[21,7.5,3,0]:[21,12,3,0],sections=[];
 for(let i=0;i<=count;i++){
  const t=i/count,u=start+(end-start)*t,here=trace(u),pre=trace(u-.001),post=trace(u+.001);
  const dx=post[0]-pre[0],dy=(post[1]-pre[1])*3.5,n=Math.hypot(dx,dy)||1;
  const taper=smoothstepPath(t/.11)*smoothstepPath((1-t)/.14);
  const crag=.67+.14*sin(u*78)+.12*cos(u*163)+.055*sin(u*410);
  const nx=sign*dy/n,ny=sign*-dx/n, sill=(isRing?146:139)+6*sin(u*21)+taper*7;
  // Pull just the shoulder upward. The bottom two rows, crown, and centreline stay fixed.
  const stages=bottom?[sill-31,sill-48-7*crag,sill-67-9*crag,sill-98-6*sin(u*69)]
   :raised?[sill+23,sill-2-3*crag,sill-53-12*crag,sill-98-6*sin(u*69)]
   :[sill,sill-20-5*crag,sill-53-12*crag,sill-98-6*sin(u*69)];
  sections.push(stages.map((height,j)=>{
   const width=15.1+taper*radial*crag*(1-edge[j]/22);
   return {x:here[0]+nx*width,y:here[1]+ny*(15.1*.36+(width-15.1)*.86)+(134-height)*scaleZ,h:height};
  }));
 }
 for(let j=0;j<sections.length-1;j++){
  const t=(j+.5)/count;
  const strength=smoothstepPath(t/.13)*smoothstepPath((1-t)/.18);
  if(strength>0)(bottom?bottomFoundationFaces:raised?foundationFaces:previousFoundationFaces).push({a:sections[j],b:sections[j+1],seed:j+(isRing?6300:6790),strength});
 }
}
const outerRingPoint=u=>{const a=2*PI*u;return [281+216*cos(a)+5*sin(3*a),1084+62*sin(a)-6*cos(a)]};
const approachPoint=u=>[448+442*u,1028-25*sin(PI*u)+22*u];
for(const raised of [false,true,'bottom']){
 buildFoundation(25,outerRingPoint,.014,.493,1,50,true,raised);
 buildFoundation(10,approachPoint,.003,.55,-1,47,false,raised);
}
const sectionMix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,h:a.h+(b.h-a.h)*t});
// The earlier dry elevation clip remains unchanged. Continue only the dark,
// low foundation into the shallows, with continuous depth attenuation rather
// than a row of disconnected shadow panels or a new ledge.
const lowerContact=layer(851,350),lowerContactTop=920;
let lowerContactLevel=NaN;
function lowerFootingContact(cm){
 if(cm>=129)return;
 if(lowerContactLevel!==cm){
  lowerContactLevel=cm;
  const atWater=section=>{
   if(cm>=section[0].h)return section[0];
   for(let i=1;i<section.length;i++){
    const a=section[i-1],b=section[i];
    if(cm>=b.h)return sectionMix(a,b,(a.h-cm)/(a.h-b.h));
   }
   return section.at(-1);
  };
  const edge=new Float64Array(851).fill(-Infinity),softness=new Float64Array(851),gain=new Float64Array(851);
  for(const {a,b,strength} of bottomFoundationFaces){
   const A=atWater(a),B=atWater(b),dx=B.x-A.x;
   if(abs(dx)<.01)continue;
   const x0=max(0,Math.ceil(min(A.x,B.x))),x1=min(850,Math.floor(max(A.x,B.x)));
   for(let x=x0;x<=x1;x++){
    const f=(x-A.x)/dx,y=A.y+(B.y-A.y)*f;
    if(y<=edge[x])continue;
    const top=a[0].h+(b[0].h-a[0].h)*f;
    edge[x]=y;gain[x]=(.53+.47*strength)*smoothstepPath((top-cm)/11);
    softness[x]=19+8*strength+3*sin(x*.065);
   }
  }
  const wet=lowerContact.createImageData(851,350),d=wet.data;
  for(let x=0;x<851;x++){
   if(!Number.isFinite(edge[x])||gain[x]<=0)continue;
   const e=edge[x]-lowerContactTop,span=softness[x];
   // Ease the ends into open water. Adjacent sections use shared endpoints.
   let ends=1;
   for(let k=1;k<=6;k++)if(!Number.isFinite(edge[x-k])||!Number.isFinite(edge[x+k])){ends=k/6;break;}
   for(let y=max(0,Math.floor(e-2));y<min(350,Math.ceil(e+span));y++){
    const z=clamp((y-e)/span),fade=(1-z)**1.8;
    const detail=.49+.22*sin(x*.21+y*.30)+.18*cos(x*.37-y*.59)+.11*sin(y*.86+x*.78);
    const a=smoothstepPath(ends)*gain[x]*fade*(.68+.21*detail);
    const i=(y*851+x)*4;
    d[i]=19+17*detail;d[i+1]=30+19*detail;d[i+2]=29+13*detail;d[i+3]=Math.round(a*255);
   }
  }
  lowerContact.putImageData(wet,0,0);
 }
 c.drawImage(lowerContact.canvas,0,lowerContactTop);
}
function footingContour(cm,detailed,raised,frontPass=false){
 const bottom=raised==='bottom';
 if(cm>=(bottom?129:raised?189:166))return;
 const faces=bottom?bottomFoundationFaces:raised?foundationFaces:previousFoundationFaces;
 for(const {a,b,seed,strength} of faces){
  const stone=rand(seed),sand=rand(seed+99);
  for(let course=0;course<3;course++){
   // The ring's near shoulder owns the foreground pixels; its original flat
   // wall mustn't cover the higher lip. Keep the entrance crown in front.
   if(frontPass!==(raised===true&&seed<6790&&course===0))continue;
   const P=a[course],Q=b[course],p=a[course+1],q=b[course+1];
   if(cm>=P.h&&cm>=Q.h)continue;
   // Clip the four-point elevation polygon to the same rendered water level.
   // This preserves a fixed silhouette even while dragging the gauge.
   const ring=[P,Q,q,p],clip=[];
   for(let j=0;j<4;j++){
    const A=ring[j],B=ring[(j+1)%4],above=A.h>=cm,next=B.h>=cm;
    if(above)clip.push(A);
    if(above!==next)clip.push(sectionMix(A,B,(A.h-cm)/(A.h-B.h)));
   }
   if(clip.length<3)continue;
   g.save();
   g.globalAlpha=(.49+.51*strength)*smoothstepPath((Math.max(P.h,Q.h)-cm)/6);
   g.beginPath();for(const {x,y} of clip)g.lineTo(x,y);g.closePath();g.clip();
   const x0=Math.min(P.x,Q.x,p.x,q.x)-1,x1=Math.max(P.x,Q.x,p.x,q.x)+1;
   const y0=Math.min(P.y,Q.y,p.y,q.y)-1,y1=Math.max(P.y,Q.y,p.y,q.y)+1;
   const mid=(P.y+Q.y)/2,base=Math.max(mid+2,(p.y+q.y)/2);
   const lith=g.createLinearGradient(0,mid,0,base);
   const shade=stone*10+sand*8+(course===0?21:course===1?11:2);
   if(bottom){
    // Match the wet gray-brown side of the neighboring basalt, not the dry cap.
    lith.addColorStop(0,'hsl(28,8%,'+(18+stone*12)+'%)');
    lith.addColorStop(.52,'#282a29');
    lith.addColorStop(.86,'#30322a');
    lith.addColorStop(1,'#272a23');
   }else{
   lith.addColorStop(0,'hsl(37,14%,'+(29+shade)+'%)');
   lith.addColorStop(.26,'hsl(39,13%,'+(23+shade)+'%)');
   lith.addColorStop(.79,'hsl(98,12%,'+(17+shade*.72)+'%)');
   lith.addColorStop(1,'hsl(123,14%,'+(12+shade*.66)+'%)');
   }
   g.fillStyle=lith;g.fillRect(x0,y0,x1-x0,y1-y0);
   g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=detailed?.92:.63;
   g.fillStyle=detailed?materials.face:pattern;g.fillRect(x0,y0,x1-x0,y1-y0);g.restore();
   if(course>0&&detailed&&rand(seed*11+course)>.30){
    const u=.12+.33*rand(seed+course),v=.63+.27*rand(seed+41*course);
    const aa=sectionMix(p,q,u),bb=sectionMix(p,q,v),ta=sectionMix(P,p,.56+.24*rand(seed+63)),tb=sectionMix(Q,q,.45+.39*rand(seed+37));
    const topA=sectionMix(ta,tb,u),topB=sectionMix(ta,tb,v),notch=sectionMix(topA,topB,.52);
    g.beginPath();g.moveTo(aa.x-1,aa.y+1);g.lineTo(topA.x,topA.y+1);g.lineTo(notch.x,notch.y-2.4);
    g.lineTo(topB.x,topB.y+1.9);g.lineTo(bb.x+2,bb.y+1);g.closePath();
    g.fillStyle=materials.algae;g.globalAlpha*=course===1?.57:.72;g.fill();g.globalAlpha=(.49+.51*strength)*smoothstepPath((Math.max(P.h,Q.h)-cm)/6);
   }
   // Seams remain in material space. Broken outlines and small facets give the
   // lower courses bigger stones without the appearance of a parallel rail.
   const jut=sectionMix(P,p,.27+.16*stone),nick=sectionMix(P,p,.69+.09*sand);
   for(const hi of [false,true]){
    const o=hi?.8:0;
    g.beginPath();g.moveTo(P.x+o,P.y);g.lineTo(jut.x+1.5*stone+o,jut.y);g.lineTo(nick.x-1.7*sand+o,nick.y);g.lineTo(p.x+o,p.y);
    g.strokeStyle=hi?(bottom?'#827e683b':'#c6bea359'):'#0d1614bc';g.lineWidth=hi?.72:1.25;g.stroke();
   }
   const flare=sectionMix(P,Q,.25+.44*stone);
   g.strokeStyle=bottom?'#78746236':course===0?'#d1c3a877':'#c4bc9166';g.lineWidth=.91;
   g.beginPath();g.moveTo(P.x,P.y+.46);g.quadraticCurveTo(flare.x,flare.y+.8,Q.x-.7,Q.y+.3);g.stroke();
   for(let n=0;n<5;n++){
    const z=sectionMix(sectionMix(P,Q,rand(seed+19*n)),sectionMix(p,q,rand(seed+23*n)),.16+rand(seed+43*n+course)*.66);
    g.fillStyle=n%2?(bottom?'#8b856a3d':'#bdb28766'):'#1e231d70';g.beginPath();
    g.ellipse(z.x,z.y,.7+1.6*rand(seed+17*n),.35+.71*rand(seed+51*n),.18+n*.39,0,PI*2);g.fill();
   }
   g.restore();
  }
 }
}
// Local optical calibration for the right access path, not for the reported tide
// or any seawater, pool, wall or bank outside these 31 existing stones.
function accessPathVisualPlane(cm){
 // 2026-12-15 17:26 KST field check: at the app’s 174 cm, the approach was exposed.
 // Preserve the reviewed 215 cm film-on-stone look and the high-water progression.
 const anchors=[[145,145],[175,145],[210,171],[215,179.4],[220,193],[235,235]];
 if(cm<=anchors[0][0]||cm>=anchors[anchors.length-1][0])return cm;
 for(let i=1;i<anchors.length;i++)if(cm<=anchors[i][0]){
  const [lo,a]=anchors[i-1],[hi,b]=anchors[i];
  return a+(b-a)*(cm-lo)/(hi-lo);
 }
 return cm;
}
// Display-only scene curve: the prior graphic at 220 cm is the visual anchor
// for a reported 215 cm. Reported tide/gauge/predictions never read this.
function renderTideCm(cm){
 const marks=[[200,200],[215,220],[225,227],[240,240]];
 if(cm<=200||cm>=240)return cm;
 for(let i=1;i<marks.length;i++)if(cm<=marks[i][0]){
  const [lo,a]=marks[i-1],[hi,b]=marks[i];
  return a+(b-a)*(cm-lo)/(hi-lo);
 }
 return cm;
}
window.gimnyeongVisualTideCm=renderTideCm;
// Only the existing divider is allowed to peek out at 215; its positions and crown are unchanged.
function dividerContactPlane(cm){
 const marks=[[153,153],[208,171],[215,174.6],[221,184],[238,238]];
 if(cm<=153||cm>=238)return renderTideCm(cm);
 for(let i=1;i<marks.length;i++)if(cm<=marks[i][0]){
  const [lo,a]=marks[i-1],[hi,b]=marks[i];
  return a+(b-a)*(cm-lo)/(hi-lo);
 }
 return renderTideCm(cm);
}
function contactTideAt(id,top,cm,actual,pathPlane,dividerPlane,relief){
 if(id>=760)return dividerPlane;
 if(id<548||id>=579)return cm;
 // Let a thin film cover the first stones where the approach meets the ring.
 // Fade into the original saddle instead of cutting a new strip into the water.
 const u=clamp((id-550)/9),fade=1-u*u*(3-2*u);
 const shallowLimit=top+.82+2.7*u+(actual-215)*(actual<215?.42:4.2);
 const local=pathPlane-Math.max(0,pathPlane-shallowLimit)*fade;
 // Lift the rendered low-point exposure without shifting its stone crowns or global water plane.
 return local-relief*Math.max(0,local-(top-1.25));
}
// Fixed intertidal talus, drawn back to front with its parent wall.
const toes=new Map();
function footing(id,m,y,cm){
 if(cm>=128)return;
 let tile=toes.get(id);
 if(!tile){
 tile=document.createElement('canvas');tile.width=116;tile.height=90;
 const h=tile.getContext('2d');let seed=id*491,r=()=>rand(++seed);
 const mass=.52+.25*sin(id*.49)+.2*cos(id*1.32);
 h.translate(58,60);
 for(let i=0;i<8;i++){
 const x=(r()-.5)*23,d=i<3?r()*7:r()*mass*29;
 const w=(i<3?9+r()*12:3+r()*10)*(.55+mass)*.86;
 const z=w*(.46+r()*.55),base=d*.47+4+r()*5;
 h.save();h.translate(x,base);
 h.fillStyle='#001a20ab';h.beginPath();h.ellipse(-2,-1,w*1.2,w*.32,0,0,PI*2);h.fill();
 h.beginPath();
 for(let j=0;j<10;j++){
 const a=j*PI/5,q=.73+r()*.35;
 h.lineTo(cos(a)*w*q,(-.52+sin(a)*q*.56)*z);
 }
 h.closePath();h.save();h.clip();
 let grad=h.createLinearGradient(-w*.18,-z,w*.08,0);
 const green=r()<.36+.18*sin(id*.4);
 grad.addColorStop(0,green?'#969346':'#838078');grad.addColorStop(.32,green?'#535c26':'#424446');grad.addColorStop(.58,green?'#2b3521':'#262a2b');grad.addColorStop(1,'#09191b');
 h.fillStyle=grad;h.fill();h.globalAlpha=.41;h.fillStyle=pattern;h.translate(-r()*220,-r()*220);h.fill();h.restore();
 h.clip();
 for(let n=0;n<w*3;n++){
 let u=(r()-.5)*w*1.9,v=-z*(.3+r()*.65);
 h.fillStyle=r()<.42?'#060e11a8':green?'#bed25988':'#e5dfbf66';
 h.fillRect(u,v,.4+r()*1.8,.4+r());
 }
 h.restore();
 }
 toes.set(id,tile);
 }
 const cut=(cm-48)*scaleZ;
 const height=70-cut;
 g.save();g.globalAlpha=clamp((128-cm)/24);
 g.drawImage(tile,0,0,116,height,m-58,y-60,116,height);
 g.restore();
}

function pathRelief(actual,opening){
 return opening?0:smoothstepPath((actual-175)/20)*smoothstepPath((210-actual)/10);
}
function smoothstepPath(t){t=clamp(t);return t*t*(3-2*t);}
function stones(cm,actual,opening,detailed,plinth){
 if(previous===cm&&previousActual===actual&&previousOpening===opening&&previousDetail===detailed&&previousPlinth===plinth)return;
 previous=cm;previousActual=actual;previousOpening=opening;previousDetail=detailed;previousPlinth=plinth;masonryRev++;
 const relief=pathRelief(actual,opening);
 g.clearRect(0,900,851,340);
 const pathPlane=accessPathVisualPlane(cm),dividerPlane=dividerContactPlane(actual);
 for(const {a,b,id,k,l,m,y,top} of blocks){
 const contactCm=contactTideAt(id,top,cm,actual,pathPlane,dividerPlane,relief);
 const dz=(top-contactCm)*scaleZ,wet=clamp(1+dz/11);
 if(wet<=0)continue;
 const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
 const half=14+3*k,px=nx*half,py=ny*half*.36;
 const Y=surfaceY(y,contactCm)+max(0,-dz);
 g.fillStyle='rgba(0,24,31,'+(.29*wet)+')';g.beginPath();g.ellipse(m-4,Y+4,abs(px)+17,abs(py)+6,0,0,PI*2);g.fill()
 }
 if(plinth)footingContour(cm,detailed,plinth==='bottom'?'bottom':plinth==='high');
 for(const {a,b,id,k,l,m,y,top} of blocks){
 const contactCm=contactTideAt(id,top,cm,actual,pathPlane,dividerPlane,relief);
 const dz=(top-contactCm)*scaleZ,wet=clamp(1+dz/11);if(!wet)continue;
 const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
 const half=14+3*k,px=nx*half,py=ny*half*.36;
 // Immutable crown coordinates. Clip the vertical faces at the water plane.
 const crown=(top-134)*scaleZ;
 const p=(u,v)=>[a[0]+dx*u+px*v,a[1]+dy*u/3.5+py*v-crown+v*(k-.5)*1.7];
 const pts=[p(.06,-1),p(.89,-1),p(1,-.78),p(1,.91),p(.87,1),p(.12,1),p(-.04,.71),p(-.04,-.75)];
 const light=33+k*18+ny*3;
 if(dz>0)for(let i=0;i<8;i++){
 let A=pts[i],B=pts[(i+1)%8];if(A[0]<B[0])continue;
 let shadow=g.createLinearGradient(0,A[1],0,A[1]+dz);
 shadow.addColorStop(0,'hsl(28,8%,'+(17+l*14)+'%)');shadow.addColorStop(.68,'#282a29');shadow.addColorStop(1,'#333724');
 poly([A,B,[B[0],B[1]+dz+1],[A[0],A[1]+dz+1]],shadow,pattern,.35);
 if(detailed)stoneFaceDetail(A,B,dz,top,id,i);
 }
 g.save();g.globalAlpha=wet;
 g.beginPath();for(const pt of pts)g.lineTo(...pt);g.closePath();
 g.fillStyle='hsl(31,13%,'+light+'%)';g.fill();g.globalAlpha=.39*wet;g.fillStyle=topPattern;g.fill();g.globalAlpha=wet;
 if(detailed){
  g.save();g.clip();
  g.globalAlpha=.54*wet;g.globalCompositeOperation='soft-light';g.fillStyle=materials.cap;g.fill();
  g.globalCompositeOperation='source-over';
  // Fine paving seams across the same curved crown, darker and tighter than the rock face.
  const count=Math.max(1,Math.floor(Math.hypot(dx,dy/3.5)/9));
  g.lineWidth=.57;g.strokeStyle='#302b24a8';g.globalAlpha=.82*wet;
  for(let tile=1;tile<=count;tile++){
   const seam=(tile-.37+.16*rand(id*227+tile))/(count+.38);
   g.beginPath();g.moveTo(...p(seam,-1));g.lineTo(...p(seam+.019,1));g.stroke();
  }
  if(half>14.5){
   const course=.07+.21*(rand(id*19)-.5);
   g.beginPath();g.moveTo(...p(0,course));g.lineTo(...p(1,course+.04));g.stroke();
  }
  g.restore();
  g.beginPath();for(const pt of pts)g.lineTo(...pt);g.closePath();
 }
 g.strokeStyle=detailed?'#25282186':'#25211eac';g.lineWidth=detailed?.72:1.15;g.stroke();
 if(dz<0){g.globalAlpha=wet;g.fillStyle='rgba(8,98,107,'+(opening?.48+.46*(1-wet):.20+.41*(1-wet))+')';g.fill()}
 else{g.strokeStyle=detailed?'#cec4a47a':'#ffe0b489';g.beginPath();g.moveTo(...pts[0]);g.lineTo(...pts[1]);g.lineTo(...pts[2]);g.stroke()}
 g.restore();
 if(k>.46)footing(id+1000,m+px*Math.sign(py)*.85,y+abs(py)+30+6*l,cm-15);
 footing(id,m+px*Math.sign(py),y+abs(py)+41,cm);
 }
 if(plinth==='high')footingContour(cm,detailed,true,true);
}
// Only the exposed, seaward faces shed foam. Project the outward normal
// into the same compressed depth axis as the masonry.
function surf(cm,actual,opening){
 const power=min(1,wind/18),pathPlane=accessPathVisualPlane(cm),relief=pathRelief(actual,opening);
 for(const {a,b,m,y,id,top} of blocks){
  const contactCm=contactTideAt(id,top,cm,actual,pathPlane,cm,relief),gap=top-contactCm;
  if(gap<=0||id>=760)continue;
  const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy);
  const nx=dy/len,ny=-dx/len;
  const facing=clamp(.18-.67*ny-.39*nx);
  const pulse=clamp(.22+.49*sin(m*.024+y*.034-clock*1.7)+.29*cos(clock*2.7+y*.047));
  const strength=(.09+power*1.08)*pulse*facing*clamp(gap/8);
  if(strength<.022)continue;
  const base=surfaceY(y,contactCm);
  for(let i=0;i<5;i++){
   const seed=id*17+i,age=(rand(seed)+clock*.33)%1;
   const spread=17+age*(7+strength*27);
   const drift=(rand(seed+38)-.5)*1.5-age*.6;
   const x=m+dx*drift+nx*spread,py=base+dy*.29*drift+ny*.36*spread;
   const size=(.20+rand(seed+5)*.48)*(.7+age);
   c.strokeStyle='rgba(230,250,248,'+min(.65,strength*(1-age)*1.25)+')';
   c.lineWidth=.55+1.35*strength*(1-age);
   c.beginPath();c.moveTo(x-dx*size,py-dy*.29*size);
   c.quadraticCurveTo(x+nx*5,py+ny*2+sin(seed+clock)*1.7,x+dx*size,py+dy*.29*size);c.stroke();
  }
 }
}
// Only the existing right-hand access wall gets this submerged continuation.
 // Anchor the top to the same projected front face drawn by stones(). With
 // daylight, waves and viewing conditions changed, its geometry stays fixed.
 // 215 cm and the opening are outside this low/mid-tide visual adjustment.
const approachWetX=405,approachWetY=955,approachWetW=446,approachWetH=210;
const approachWet=layer(approachWetW,approachWetH);
const approachPixels=approachWet.createImageData(approachWetW,approachWetH);
let approachKey='';
function approachWeight(actual){
 return smoothstepPath((actual-64)/22)*smoothstepPath((180-actual)/25);
}
function submergedApproach(cm,actual){
 const weight=approachWeight(actual);
 if(!weight)return;
 const key=cm+':'+actual;
 if(approachKey!==key){
  approachKey=key;
  const pathPlane=accessPathVisualPlane(cm),relief=pathRelief(actual,false);
  const edges=new Float64Array(approachWetW).fill(-Infinity),visibility=new Float64Array(approachWetW);
  for(const {a,b,id,k,top} of blocks){
   if(id<548||id>=579)continue;
   const contact=contactTideAt(id,top,cm,actual,pathPlane,cm,relief);
   const standing=top-contact;
   if(standing<=0)continue;
   const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy);
   if(len<1)continue;
   const half=14+3*k,px=-dy/len*half,py=dx/len*half*.36;
   const A=a[0]+px,B=b[0]+px,x0=max(0,Math.ceil(min(A,B)-approachWetX)),x1=min(approachWetW-1,Math.floor(max(A,B)-approachWetX));
   const edge=surfaceY(a[1],contact)+py+(k-.5)*1.7+1;
   for(let i=x0;i<=x1;i++){
    const f=clamp((i+approachWetX-A)/(B-A)),y=edge+(b[1]-a[1])*f-approachWetY;
    if(!Number.isFinite(y)||y<=edges[i])continue;
    edges[i]=y;visibility[i]=weight*smoothstepPath(standing/13);
   }
  }
  const d=approachPixels.data;d.fill(0);
  for(let i=0;i<approachWetW;i++){
   if(visibility[i]<=0||!Number.isFinite(edges[i]))continue;
   let ends=1;
   for(let s=1;s<=7;s++)if(!Number.isFinite(edges[i-s])||!Number.isFinite(edges[i+s])){ends=s/7;break;}
   const strength=smoothstepPath(ends)*visibility[i];
   const y=edges[i],reach=26+7*sin(i*.039)+4*cos(i*.11);
   for(let j=max(0,Math.floor(y-1.5));j<min(approachWetH,Math.ceil(y+reach));j++){
    const depth=clamp((j-y)/reach),graze=(1-depth)**1.65;
    const aggregate=.52+.23*cos(i*.28-j*.49)+.12*sin(i*.87+j*.51)+.10*sin(i*.16+j*.19);
    const l=(j*approachWetW+i)*4;
    d[l]=20+14*aggregate; d[l+1]=38+16*aggregate; d[l+2]=38+12*aggregate;
    d[l+3]=Math.round(255*graze*strength*(.63+.19*aggregate));
   }
  }
  approachWet.putImageData(approachPixels,0,0);
 }
 c.drawImage(approachWet.canvas,approachWetX,approachWetY);
}
// A thin color transition on the projected wet side only; the wall and
// the contact plane themselves stay exactly where the tide put them.
function contactFilm(cm,actual,L){
 const pathPlane=accessPathVisualPlane(cm),relief=pathRelief(actual,false);
 for(const {a,b,m,y,id,top} of blocks){
  const contact=contactTideAt(id,top,cm,actual,pathPlane,cm,relief),gap=top-contact;
  if(gap<=0||id>=760)continue;
  const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy);
  if(len<1)continue;
  const nx=dy/len,ny=-dx/len,facing=clamp(.18-.67*ny-.39*nx);
  const approachFade=id>=548&&id<579?1-.79*approachWeight(actual):1;
  const alpha=.28*facing*smoothstepPath(gap/10)*(1-.20*L.gray)*approachFade;
  if(alpha<.012)continue;
  const y0=surfaceY(y,contact),n0=9,n1=35+3*sin(m*.06+y*.026);
  const x0=m+nx*n0,Y0=y0+ny*.36*n0,x1=m+nx*n1,Y1=y0+ny*.36*n1;
  const tone=c.createLinearGradient(x0,Y0,x1,Y1);
  tone.addColorStop(0,'rgba(98,161,161,0)');
  tone.addColorStop(.30,'rgba(98,161,161,'+alpha+')');
  tone.addColorStop(1,'rgba(98,161,161,0)');
  c.fillStyle=tone;
  c.beginPath();c.moveTo(x0-dx*.48,Y0-dy*.141);
  c.lineTo(x0+dx*.48,Y0+dy*.141);c.lineTo(x1+dx*.51,Y1+dy*.149);
  c.lineTo(x1-dx*.51,Y1-dy*.149);c.closePath();c.fill();
 }
}
function sharedMasonryFoam(cm,actual,opening){
 const pathPlane=accessPathVisualPlane(cm),relief=pathRelief(actual,opening),power=min(1,wind/18);
 c.save();c.lineCap='round';
 for(const {a,b,m,y,id,top} of blocks){
  const contactCm=contactTideAt(id,top,cm,actual,pathPlane,cm,relief),gap=top-contactCm;
  if(gap<=0||id>=760)continue;
  const dx=b[0]-a[0],dy=(b[1]-a[1])*3.5,len=Math.hypot(dx,dy);
  if(len<1)continue;
  const nx=dy/len,ny=-dx/len,facing=clamp(.18-.67*ny-.39*nx);
  if(facing<.12)continue;
  const [advance,width,life]=window.coastalFoamAdvance(clock,m/851+.29*y/1848,level);
  const run=16.5+advance*792, strength=(.20+.73*power)*life*facing*clamp(gap/8);
  if(strength<.025)continue;
  const base=surfaceY(y,contactCm);
  for(let i=0;i<4;i++){
   const seed=id*17+i,k=rand(seed+5);
   if(k<.24)continue;
   const drift=(rand(seed+38)-.5)*1.35,off=run+(rand(seed+87)-.45)*width*850;
   const x=m+dx*drift+nx*off,py=base+dy*.29*drift+ny*.36*off;
   const span=.19+k*.38;
   c.strokeStyle='rgba(230,250,248,'+min(.78,strength*(.48+.52*k))+')';
   c.lineWidth=.7+1.75*strength;
   c.beginPath();c.moveTo(x-dx*span,py-dy*.29*span);
   c.quadraticCurveTo(x+nx*1.4,py+sin(seed+clock)*1.2,x+dx*span,py+dy*.29*span);c.stroke();
  }
 }
 c.restore();
}
function boatAndGlints(L){
 c.save();c.translate((t*5+570)%1000-70,horizonY()+8+sin(t*3)*.7);
 c.fillStyle='#f4efdd';c.fillRect(-5,-9,10,7);c.fillRect(-3,-16,1,10);c.fillStyle='#233c4b';c.fillRect(-4,-8,7,3);c.beginPath();c.moveTo(-15,-4);c.lineTo(16,-5);c.lineTo(11,1);c.lineTo(-11,1);c.fill();
 for(let j=0;j<45;j++){c.fillStyle='rgba(255,255,255,'+rand(j)*.58+')';c.fillRect(-12-(j*4+t*14)%99,rand(j+22)*3,4,.7)}c.restore();
 if(L.night>.5||rainy)return;
 for(let i=0;i<280;i++){
 let x=L.x+(rand(i)+rand(i*9)-1)*205,y=horizonY()+7+rand(i+88)*470;
 let v=max(0,sin(t*(2+rand(i)*4)+i*7))**12;
 c.fillStyle='rgba(255,241,209,'+v*.34*L.power+')';c.fillRect(x+sin(t+i)*4,y,1+v*5,v*2)}
}
function layer(w,h){const s=document.createElement('canvas');s.width=w;s.height=h;return s.getContext('2d')}
const litBank=document.createElement('canvas'),litWalls=document.createElement('canvas');
 let bankTintKey='',wallTintKey='',bankSource=null,wallSource=null;
 let bank,skyPhoto,prevCm,heading='북동풍',dir=-.7;
function initCoast(photo,lava,relief){
 skyPhoto=photo;
 const h=layer(851,490);
 let seed=245,r=()=>rand(++seed);
 h.drawImage(relief,0,0);
 const heights=h.getImageData(0,0,851,490).data;
 // Shore photo coordinates. Leave the existing outcrops visible through
 // the exposed intertidal shelf, including their darker lower faces.
 const summits=layer(851,490);
 summits.translate(0,288);
 summits.fillStyle='white';
 summits.shadowColor='white';summits.shadowBlur=4;
 for(const path of [
 [8,148,12,133,29,116,54,111,75,113,93,119,113,130,122,130,138,143,106,157,58,161,20,154],
 [152,151,164,142,184,139,198,150,181,157],
 [151,98,166,82,193,74,217,75,239,84,228,93,188,100,162,104],
 [260,19,294,-5,309,-2,321,-2,344,9,337,20,348,25,321,40,291,39,267,31],
 [245,137,252,124,276,107,302,102,315,95,337,96,362,103,367,118,381,127,368,132,364,145,342,158,313,160,281,150,255,145],
 [388,133,402,122,420,127,433,137,416,142],
 [417,163,432,141,448,133,466,117,485,110,503,96,516,87,537,90,550,96,575,104,593,108,596,127,570,132,582,143,562,156,530,167,496,179,454,176],
 [546,183,554,166,573,159,583,140,607,132,616,132,625,121,650,122,671,132,687,151,669,162,677,182,658,189,610,184,586,189],
 [687,156,702,139,718,134,748,141,756,150,774,153,747,171,720,169],
 [763,130,778,115,798,108,826,116,849,129,813,141],
 [657,59,674,48,687,36,708,40,736,47,745,61,723,69,680,65]
 ]){
 summits.beginPath();
 for(let j=0;j<path.length;j+=2)summits.lineTo(path[j],path[j+1]);
 summits.closePath();summits.fill()
 }
 const crowns=summits.getImageData(0,0,851,490).data;
 h.drawImage(lava,0,0);
 const original=h.getImageData(0,0,851,490),baseRGB=original.data;
 const enriched=h.createImageData(851,490),graded=h.createImageData(851,490);
 let prevDetail=false,prevBankOpening;
 // Patchy olive and dark green growth between crowns and low pockets. The exact
 // surveyed relief alpha below still controls what is covered, including inland pools.
 function detailBank(){
  const a=enriched.data,m=materials.pixels;a.set(baseRGB);
  for(let y=0;y<490;y++)for(let x=0;x<851;x++){
   const i=(y*851+x)*4,z=heights[i]*.5+20;
   if(z<37||z>126||crowns[i+3]>220)continue;
   const r=a[i],g=a[i+1],b=a[i+2];
   if(b-g>8&&g-r>17)continue;
   const zones=.34*sin(x*.048+y*.071)+.22*sin(x*.105-y*.093)+.17*cos(x*.033+y*.12)+.13*sin(x*.267+y*.316);
   const strata=.26+.74*smoothstepPath((y-13)/260);
   const profile=smoothstepPath((z-37)/13)*smoothstepPath((127-z)/31);
   const patch=smoothstepPath((zones+.20-(r+g+b)/1400)/.69)*profile*strata;
   if(patch<.02)continue;
   const u=((x+((y*.44)|0))%192),v=(y+((x*.14)|0))%192,j=(v*192+u)*4;
   const luminance=.22*r+.66*g+.12*b;
   const albedo=.80+.58*clamp(luminance/134);
   const w=.88*patch*(.33+.67*(1-crowns[i+3]/255));
   a[i]+=(m[j]*albedo-a[i])*w;
   a[i+1]+=(m[j+1]*albedo-a[i+1])*w;
   a[i+2]+=(m[j+2]*albedo-a[i+2])*w;
  }
 }
 const glints=[];
 for(let i=0;i<3000;i++){
 const x=Math.floor(rand(i)*842),y=Math.floor(rand(i+4000)*488),j=(y*851+x)*4;
 if(baseRGB[j+1]-baseRGB[j]>39&&baseRGB[j+2]>baseRGB[j+1])glints.push([x,y,j,i])
 }
 bank=(cm,L,detailed,opening)=>{
 if(cm>=130)return;
 if(detailed&&materialChanged){detailBank();materialChanged=false;}
 const source=(detailed?enriched:original).data,rgb=graded.data;
 const sameTide=cm===prevCm&&detailed===prevDetail&&opening===prevBankOpening;
 if(!sameTide){
 rgb.set(source);
 const bankFilm=opening?0:smoothstepPath((130-cm)/10);
 for(let i=3;i<rgb.length;i+=4){
 const z=heights[i-3]*.5+20-cm;
 const original=clamp((z+9)/10);
 const thin=z<0?original+bankFilm*(.90*smoothstepPath((z+15)/15)-original):original;
 rgb[i]=(255-crowns[i])*thin;
 if(z<0&&thin>0&&bankFilm){
  const tint=bankFilm*smoothstepPath(-z/3);
  rgb[i-3]*=1-.16*tint;rgb[i-2]+=(10-.11*rgb[i-2])*tint;rgb[i-1]+=(16-.07*rgb[i-1])*tint;
 }
 }
 h.putImageData(graded,0,0);prevCm=cm;prevDetail=detailed;prevBankOpening=opening
 }
 const key=L.terrain?.join(',')??'';
 if(!key){bankSource=h.canvas;bankTintKey='';}
 else if(!sameTide||key!==bankTintKey){bankSource=window.tintCoastTerrain(litBank,h.canvas,0,0,851,490,L.terrain,true);bankTintKey=key;}
 c.drawImage(bankSource||h.canvas,0,1020);
 c.save();c.fillStyle='#cef9ff';
 for(const [x,y,j,i] of glints){
 const a=sin(t*(1.4+rand(i)*1.5)+i);
 if(a<.8)continue;
 c.globalAlpha=.30*a**12*rgb[j+3]/255*L.power;
 c.fillRect(x+sin(t+i),1020+y,1+rand(i)*4,.9)
 }
 c.restore()
 };
}
function atmosphere(L,drawClouds){
 const {night,gold,gray,moon,x,y,orb}=L;
 const snow=weather==='눈',rain=rainy,fog=weather==='안개';
 const horizon=horizonY();
 c.save();c.beginPath();c.rect(0,0,851,horizon);c.clip();

 function wash(color,a,y=0,height=1848){c.globalAlpha=clamp(a);c.fillStyle=color;c.fillRect(0,y,851,height);c.globalAlpha=1}
 function skyGradient(top,middle,bottom){
  const gradient=c.createLinearGradient(0,0,0,horizon);
  gradient.addColorStop(0,top);
  gradient.addColorStop(.62,middle);
  gradient.addColorStop(1,bottom);
  return gradient;
 }
 wash(skyGradient('#3177ae','#7faed0','#bdcfd6'),1);
 wash(skyGradient('#435261','#626e79','#849098'),gray);
 wash(skyGradient('#353655','#9d6374','#e5a377'),gold*.92*(1-gray*.82));
 wash(skyGradient('#101b2e','#1b2b42','#35495a'),night);
 wash(skyGradient('#1d2534','#2c3747','#435260'),night*gray);
 if(night>.3)for(let i=0;i<145;i++)washStar(i,night*(1-gray));
 if(moon){
  if(orb.alt>0)window.CoastalMoon?.paint(c,x,y,24,orb.lit,sin(orb.phase)>0?1:-1,night*(1-gray)**2*clamp(orb.alt*16));
 }else{
  const halo=c.createRadialGradient(x,y,0,x,y,136);
  halo.addColorStop(0,'#fffdef');halo.addColorStop(.26,'#ffe3a96a');halo.addColorStop(1,'#ffebce00');
  c.globalAlpha=L.power;c.fillStyle=halo;c.fillRect(x-136,y-136,272,272);
  c.fillStyle='#fffbe5';c.beginPath();c.arc(x,y,23,0,PI*2);c.fill();c.globalAlpha=1;
 }
 drawClouds?.(c,851,sceneHeight,horizon);
 c.restore();
 wash('#e6804a',gold*.29*(1-gray),horizon-1);wash('#314758',gray*(.30-.16*night),horizon-1);wash('#20394e',night*.22,horizon-1);
 if(fog){let haze=c.createLinearGradient(0,0,0,1550);haze.addColorStop(0,'#abc1cb88');haze.addColorStop(.47,'#bfced6ff');haze.addColorStop(1,'#d2dadf00');wash(haze,.94-night*.5)}
 if(weather==='뇌우'&&t>0&&t%9<.11)wash('#daeaff',.32);
 if(rain||snow){
 c.strokeStyle=snow?'#ffffffae':'#d5efff68';c.lineCap='round';
 for(let i=0;i<(snow?175:295);i++){
 let k=.45+rand(i)*.9,X=(rand(i+34)*960+t*wind*dir*23*k%960+960+sin(t+i)*13)%960-40,Y=(rand(i+18)*1900+t*(snow?95:1350)*k)%1900-40;
 c.lineWidth=k*(snow?4:1.65);c.beginPath();c.moveTo(X,Y);c.lineTo(X+(snow?1:wind*dir*.54),Y+(snow?1:25*k));c.stroke()
 }
 }
}
function washStar(i,a){c.fillStyle='rgba(237,245,255,'+a*(.55+.35*sin(t+i))+')';c.fillRect(rand(i)*851,rand(i+25)*650,1.8,1.8)}
// Low-precision geocentric lunar orbit with topocentric altitude correction.
function lunar(ms){
 const R=PI/180,D=ms/86400000-10957.5,L=(218.316+13.176396*D)*R,M=(134.963+13.064993*D)*R,F=(93.272+13.22935*D)*R;
 const G=(357.529+.98560028*D)*R,S=(280.459+.98564736*D)*R+R*(1.915*sin(G)+.02*sin(2*G)),E=L-S;
 const lon=L+R*(6.289*sin(M)+1.274*sin(2*E-M)+.658*sin(2*E)+.214*sin(2*M)-.186*sin(G)-.114*sin(2*F));
 const lat=R*(5.128*sin(F)+.28*sin(M+F)+.277*sin(M-F)+.173*sin(2*E-F));
 const tilt=23.439*R,phi=33.558*R;
 const ra=Math.atan2(sin(lon)*cos(tilt)-Math.tan(lat)*sin(tilt),cos(lon));
 const dec=Math.asin(sin(lat)*cos(tilt)+cos(lat)*sin(tilt)*sin(lon));
 const ha=(280.46062+360.98564737*D+126.751)*R-ra;
 const altitude=Math.asin(sin(phi)*sin(dec)+cos(phi)*cos(dec)*cos(ha));
 const az=Math.atan2(sin(ha),cos(ha)*sin(phi)-Math.tan(dec)*cos(phi));
 return {alt:altitude-.0166*cos(altitude),az,phase:lon-S,lit:(1-cos(lon-S)*cos(lat))/2};
}
function lightFrame(o){
 const daylightHours=max(1,o.set-o.rise);
 const p=(o.hour-o.rise)/daylightHours;
 const twilight=min(o.hour-o.rise,o.set-o.hour);
 const night=clamp((.20-twilight)/.85);
 const gold=clamp(1-abs(twilight)*1.25)*(1-night);
 const moon=p<0||p>1,orb=lunar(o.ms),x=moon?425+367*sin(orb.az):50+750*p;
 const y=741-42-(moon?510*max(0,sin(orb.alt)):450*sin(PI*p));
 const cover=clamp(max(o.cover??0,weather==='맑음'?0:weather==='구름 조금'?.22:.86));
 const gray=max(cover*.8,weather==='맑음'?0:weather==='구름 조금'?.14:.93);
 const power=(1-gray)**2*(moon?night*clamp(orb.alt*16)*orb.lit:1-night);
 return {night,gold,moon,orb,x,y,gray,cover,power};
}
function ripples(L){
 if(!rainy)return;
 c.save();c.lineWidth=1.15;
 for(let j=0;j<125;j++){
 const f=(t*2.1+rand(j))%1,x=rand(j+220)*851,y=787+rand(j+21)*482;
 if(y>1180&&level<.35)continue;
 c.strokeStyle='rgba(209,243,248,'+((1-f)*.45)+')';
 c.beginPath();c.ellipse(x,y,1+f*10,.6+f*3,0,0,2*PI);c.stroke()
 }
 c.restore()
}
function shade(L,cm){
 c.save();
 c.shadowColor='rgba(0,17,23,'+L.power*.63+')';
 c.shadowOffsetX=(425-L.x)*.075;c.shadowOffsetY=4+L.gold*9;c.shadowBlur=6;
 const key=L.terrain?.join(',')??'';
 if(!key){c.drawImage(masonry,0,920,851,350,0,920,851,350);wallTintKey='';}
 else {
  const terrainKey=key+':'+masonryRev;
  if(terrainKey!==wallTintKey){wallSource=window.tintCoastTerrain(litWalls,masonry,0,920,851,350,L.terrain,true);wallTintKey=terrainKey;}
  c.drawImage(wallSource,0,920);
 }
 c.restore();
}
// Canvas fallback: attenuate baked direct sunlight on the photographic sea
// separately from the neutral sky grade; dry rocks and masonry are not touched.
let diffuseSea;
function indirectSeaPhoto(){
 if(diffuseSea)return diffuseSea;
 const g=layer(851,1848);g.drawImage(skyPhoto,0,0);
 const begin=photoHorizon,end=1265,p=g.getImageData(0,begin,851,end-begin),d=p.data;
 for(let y=0;y<end-begin;y++)for(let x=0;x<851;x++){
  const k=(y*851+x)*4,lum=d[k]*.2126+d[k+1]*.7152+d[k+2]*.0722;
  const weight=clamp((x/851-.64)/.24)*clamp((lum-119)/105)*(.81-.45*clamp(y/255));
  d[k]+=(41-d[k])*weight;d[k+1]+=(92-d[k+1])*weight;d[k+2]+=(112-d[k+2])*weight;
 }
 g.putImageData(p,0,begin);diffuseSea=g.canvas;return diffuseSea;
}
// The bottom of the original plate contains a fixed stone wall and timber,
 // outside the dynamic masonry cutout. Feather only its first few rows so the
 // lighting follows the real foreground without drawing a line in the surf.
const litForecourt=document.createElement('canvas');
const forecourtY=1494;
let forecourtTint='';
function shadeForecourt(rgb){
 if(!rgb||rgb.every(x=>x===1))return;
 const key=rgb.join(',');
 if(key!==forecourtTint){
  forecourtTint=key;
  const h=sceneHeight-forecourtY;
  window.tintCoastTerrain(litForecourt,skyPhoto,0,forecourtY,851,h,rgb);
  const ctx=litForecourt.getContext('2d'),fade=ctx.createLinearGradient(0,0,0,43);
  fade.addColorStop(0,'transparent');fade.addColorStop(1,'white');
  ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle=fade;ctx.fillRect(0,0,851,h);ctx.restore();
 }
 c.drawImage(litForecourt,0,forecourtY);
}
let ready=false,failed=false;
function image(name){return new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=new URL('gim/'+name,baseURL).href})}
function start(){
 image('cg-material-v1.webp').then(materialAtlas).catch(()=>{});
 Promise.all(['shore.webp','gim-basalt.webp','gim-stone.webp','lava.webp','relief.png'].map(image)).then(([photo,stone,top,lava,relief])=>{
 pattern=g.createPattern(stone,'repeat');topPattern=g.createPattern(top,'repeat');
 initCoast(photo,lava,relief);
 sea.width=851;sea.height=seaBottom-seaTop;
 try{water=waterSurface(sea,photo)}catch(err){console.warn(err)}
 sea.addEventListener('webglcontextlost',()=>{water=null});
 ready=true
 }).catch(err=>{failed=true;console.warn('Gimnyeong assets unavailable',err)})
}
let started=false;
window.prepareGimnyeong=()=>{if(!started){started=true;start()}};
window.paintGimnyeong=function(ctx,o){
 if(failed)return false;
 if(!started){started=true;start()}
 if(!ready)return false;
 try{
 const actual=max(0,min(300,o.cm));
 const cm=renderTideCm(actual);
 level=clamp((cm-48)/172);horizonLevel=level;
 // Preserve the calibrated range and the opening. Only the outer horizon
 // continues to move; water-contact, cliffs and wall elevations are unchanged.
 if(!o.opening){
   const tail=d=>29/172*(1-Math.exp(-d/29));
   if(actual<48)horizonLevel=-tail(48-actual);
   else if(actual>220)horizonLevel=1+tail(actual-220);
 }
 t=o.elapsed;wind=o.wind;dir=-sin((o.direction??45)*PI/180);
 const w=o.code;
 weather=w>=95?'뇌우':w>=85||w>=71&&w<80?'눈':w>=51?'비':w>=45?'안개':w===3?'흐림':w?'구름 조금':'맑음';
 rainy=w>=51&&weather!=='눈';
 const L=lightFrame(o);
 if(!o.opening&&window.coastTerrainLight)L.terrain=window.coastTerrainLight('day',
  {cover:L.cover,rain:rainy?.70:0,key:weather==='안개'?'fog':''},
  {night:.67*L.night,gold:L.gold});
 const A=o.marine||{},i=o.i,read=(key,def)=>Number.isFinite(A[key]?.[i])?A[key][i]:def;
 const windWaves=min(5,read('wave_height',wind*.09));
 const measured=o.previewWeather?.waveHeight;
 const waves=Number.isFinite(measured)&&measured>=0?min(5,measured):windWaves;
 // A significant-height reading is not an observed swell height/direction.
 const swell=min(4,read('swell_wave_height',windWaves*.45));
 clock+=o.dt*(.57+wind*.055+.13*waves);
 c.drawImage(skyPhoto,0,0);
 shadeForecourt(L.terrain);
 if(water){
 water(clock,min(1,wind/18),level,horizonY()/sceneHeight,(o.direction??45)*PI/180,waves,swell,max(2,read('swell_wave_period',8)),read('swell_wave_direction',o.direction??45)*PI/180,t,L.x/851,L.power,L.gold,L.night,rainy?1:0,L.gray,o.previewSharedWater?1:0);
 c.drawImage(sea,0,seaTop)
 }else{
  const horizon=horizonY(),join=998;
  const diffuse=o.previewWeather&&(o.previewWeather.cover>.60||L.night>.50)?indirectSeaPhoto():skyPhoto;
  c.drawImage(diffuse,0,photoHorizon,851,join-photoHorizon,0,horizon,851,join-horizon);
  if(o.previewSharedWater)window.kimnyeongCanvasWater?.(c,diffuse,horizon/sceneHeight,cm,clock,L,o.previewWeather);
 }
 const detailed=!!materials&&!o.opening&&o.nativeRockDetail!==false;
 const plinth=!o.opening&&o.nativeWallFooting!==false&&(o.nativeWallFooting==='low'?'low':o.nativeWallFooting==='high'?'high':'bottom');
 if(!o.opening){submergedApproach(cm,actual);contactFilm(cm,actual,L);}
 if(plinth==='bottom')lowerFootingContact(cm);
 stones(cm,actual,!!o.opening,detailed,plinth);boatAndGlints(L);if(o.previewFoam!==false)(o.previewSharedWater?sharedMasonryFoam:surf)(cm,actual,!!o.opening);ripples(L);bank(cm,L,detailed,!!o.opening);shade(L,cm);atmosphere(L,o.drawClouds);
 ctx.drawImage(c.canvas,0,0,o.width,o.height);
 return true
 }catch(err){failed=true;console.warn('Using existing coast',err);return false}
}
})();
