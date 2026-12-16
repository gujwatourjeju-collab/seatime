/* Approximate intertidal bathymetry for this illustration, not survey data. */
(()=>{
'use strict';
const vertex=`
attribute vec2 point;
varying vec2 view;
void main(){gl_Position=vec4(point,0.,1.);view=vec2(point.x*.5+.5,.5-point.y*.5);}
`;
const fragment=`
precision highp float;
varying vec2 view;
uniform vec4 framing;
uniform vec2 pix;
uniform vec3 terrainLight;
uniform float tide, time, foam, dusk, night, windDrive, windDrift, cover, rainfall, longWaveGain;
uniform sampler2D bedTex, seaTex;
const float horizon=.230;
float pulse(float a){return .5+.5*sin(a);}
float soft(float a,float b,float v){return smoothstep(a,b,v);}
${window.coastalFoamGLSL}
${window.coastalWaveShader}
vec3 grade(vec3 c){return mix(mix(c,c*vec3(1.05,.83,.72),dusk*.55),c*vec3(${window.coastNightWaterLight.join(",")}),night);}
void main(){
 vec2 p=(view-framing.xy)/framing.zw;
 vec3 land=texture2D(bedTex,p).rgb;
 float t=time;
 float front=.266+.64*(.18*tide+.82*pow(tide,1.44));
 float shoal=p.y-front
    +( .006+tide*.014 )*sin(p.x*11.7+.8)
    +( .002+tide*.008 )*sin(p.x*26.+1.7)
    +.0025*sin(p.x*61.+2.4)
    +.0012*sin(p.x*151.+p.y*76.);
 float phase=p.x*17.-t*3.0*(1.+windDrive*.42)+sin(p.x*15.+1.3)*.49;
 float group=.52+.25*sin(p.x*22.-t*.88)+.23*sin(p.x*9.+t*.44);
 float swash=(.0022+.0067*tide)*group*(pulse(phase)-.41)*(1.+windDrive*.52)*longWaveGain;
 float signedDepth=swash-shoal;
 float AA=max(.0013,pix.y/framing.w*.94);
 float seaGate=soft(horizon+.001,horizon+.006,p.y);
 float wet=soft(-AA,AA,signedDepth)*seaGate;
 float soaked=seaGate*soft(-.024,-.002,signedDepth)*(1.-wet)*(.62+.38*group);
 vec3 sand=land*(1.-.24*soaked)+vec3(.028,.031,.030)*soaked;
 if(wet<.001){
   // The isolated pools belong to the base photo. Just a slight reflection
   // scales with their footprint; it is never projected across dry sediment.
   float pool=max(max(1.-soft(.55,1.,length((p-vec2(.513,.882))/vec2(.166,.026))),
                      1.-soft(.52,1.,length((p-vec2(.105,.484))/vec2(.079,.019)))),
                      1.-soft(.5,1.,length((p-vec2(.894,.409))/vec2(.135,.016))));
   float glint=.009*sin(p.y*510.-t*.95+p.x*56.)*pool*(1.-tide);
   gl_FragColor=vec4((sand+glint)*terrainLight,1.);return;
 }
 float depth=max(0.,signedDepth);
 float middle=soft(.019,.133,depth), deep=soft(.147,.352,depth);
 float optic=1.-exp(-9.6*depth);
 float y=max(0.,p.y-horizon);
 float q=log(1.+12.*y);
 // Crests move towards higher image y (toward the land); crossing wind ripples
 // change their normals instead of carrying the entire surface as a scrolling image.
 vec2 angles=coastalWaveAt(p.x+windDrift*windDrive*.038*q,q,t*(1.+windDrive*.64));
 float wavePhase=angles.x,chopPhase=angles.y;
 float longPhase=wavePhase*.68-p.x*6.;
 float ripple=sin(longPhase)*(.58+.34*middle)*longWaveGain+sin(chopPhase)*(.14+.11*deep);
 vec2 shift=vec2(.005*sin(chopPhase)+.004*sin(p.x*19.+q*15.-t*1.8),
                 .010*sin(longPhase)*(.28+.72*middle)+.003*sin(chopPhase));
 vec2 surfUV=vec2(.18+.64*p.x, .115+q*.31)+shift;
 vec3 photo=texture2D(seaTex,surfUV).rgb;
 // Second displaced reflection breaks repeating photographic rings at high
 // tide. The shallow edge keeps its own foreground grain and phase.
 vec2 crossUV=vec2(.73-.48*p.x+.024*sin(q*3.1+t*.77),.18+q*.249+.015*sin(chopPhase*.83-p.x*6.));
 photo=mix(photo,texture2D(seaTex,crossUV).rgb,.36*deep*tide);
 float lum=dot(photo,vec3(.299,.587,.114));
 vec2 refract=vec2(cos(chopPhase),sin(wavePhase))*vec2(.0015,.0027)*soft(.001,.026,depth);
 vec3 bottom=texture2D(bedTex,p+refract).rgb;
 vec3 bed=bottom*vec3(.79,.83,.82);
 vec3 shallow=vec3(.469,.574,.566), shelf=vec3(.322,.472,.516), offshore=vec3(.196,.343,.426);
 vec3 volume=mix(mix(shallow,shelf,middle),offshore,deep);
 float gloss=1.-.36*tide*deep;
 vec3 reflected=volume+(photo-vec3(.40,.44,.46))*(.25+.26*middle)*gloss+ripple*(.011+.025*middle)*gloss*(1.+windDrive*.72)+rainfall*(.002*sin(wavePhase)+.0025*sin(chopPhase));
 reflected+=vec3(.12,.145,.147)*exp(-25.*y)*(.6+.4*pulse(p.x*8.+.5));
 vec3 body=mix(bed,reflected,.18+.80*optic);
 float traveling=pow(pulse(longPhase+.24*sin(8.*p.x)),7.);
 body+=vec3(.060,.081,.092)*traveling*middle*gloss*(.28+.62*soft(.35,.59,lum))*(1.-max(0.,cover-.10)*.59);
 // Breaking lip plus disjoint sheets of lace. The distance-from-shore mask
 // confines the entire effect to water, including the fringe and anti-aliasing.
 vec3 adv=coastalFoamAdvance(t*(1.+windDrive*.39),p.x,tide);
 float stillDepth=-shoal+.0012*sin(p.x*151.+p.y*76.);
 float valid=soft(AA*1.05,AA+.0028,depth);
 float chip=soft(.22,.72,pulse(p.x*129.+p.y*83.-t*1.57)*.54+pulse(p.x*59.-p.y*51.+t*1.1)*.46);
 float filament=(.0008+.0013*chip)*sin(p.x*193.+p.y*116.);
 float ribbon=1.-soft(adv.y*.23,adv.y,abs(stillDepth-adv.x+filament));
 float grain=pulse(p.x*397.+p.y*784.+.54*sin(p.x*132.+p.y*263.)-t*1.64);
 float lace=soft(.24,.69,chip)*(.38+.62*soft(.19,.75,grain));
 float irregular=soft(.17,.81,sin(p.x*41.+t*.44)*.56+sin(p.x*16.-t*.33)*.44);
 float churn=.16+.84*soft(.29,.83,pulse(phase-.4)*.67+group*.33);
 float lip=valid*(1.-soft(.0032,.0088,depth));
 float remnant=lip*.12*lace*churn*(.30+.70*soft(.05,.6,tide));
 float veil=(1.-soft(adv.y*.29,adv.y*1.52,abs(stillDepth-adv.x-adv.y*.39)))*.19*lace;
 float bubbles=foam*seaGate*min(.76,valid*(ribbon*.94*lace+veil)*adv.z*(.42+.58*irregular)+remnant);
 // Shallow swash transmits the real sediment before it fades into blue water.
 // Use the moving signed edge, never a fixed stroke or a separate tide plane.
 float thin=1.-soft(.004,.057,depth);
 vec3 film=bottom*vec3(.79,.85,.86)+vec3(.019,.059,.075);
 float seam=soft(.0,.009,depth)*(1.-soft(.012,.047,depth));
 float narrowShoal=soft(.003,.019,depth)*(1.-soft(.037,.104,depth));
 body=mix(body,film,.70*thin)+seam*vec3(.020,.068,.077)+narrowShoal*vec3(.004,.027,.031)*(.68+.32*(1.-tide));
 body=mix(body,vec3(.90,.935,.91),bubbles);
 vec3 waterLight=mix(terrainLight,grade(vec3(1.)),soft(.008,.116,depth));
 gl_FragColor=vec4(mix(sand*terrainLight,body*waterLight,wet),1.);
}
`;
window.createWestWater=function(target,assets){
 const surface=document.createElement('canvas');
 const gl=surface.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'low-power'});
 if(!gl)return null;
 function compile(stage,src){
  const sh=gl.createShader(stage);gl.shaderSource(sh,src);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh;
 }
 try{
  const program=gl.createProgram(), vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const q=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,q);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const point=gl.getAttribLocation(program,'point');gl.enableVertexAttribArray(point);gl.vertexAttribPointer(point,2,gl.FLOAT,false,0,0);
  const names=['framing','pix','terrainLight','tide','time','foam','dusk','night','windDrive','windDrift','cover','rainfall','longWaveGain','bedTex','seaTex'];
  const u=Object.fromEntries(names.map(n=>[n,gl.getUniformLocation(program,n)]));
  const textures=assets.map((img,i)=>{
   gl.activeTexture(gl.TEXTURE0+i);
   const tx=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tx);
   for(const wrap of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,wrap,gl.CLAMP_TO_EDGE);
   for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   gl.uniform1i(u[i===0?'bedTex':'seaTex'],i);
   return tx;
  });
  let lost=false;
  surface.addEventListener('webglcontextlost',()=>{lost=true});
  return function draw(w,h,level,time,light,foam,box,wx){
   if(lost||gl.isContextLost()||textures.length!==2)return false;
   const d=Math.min(1.45,target.canvas.width/w),rw=Math.round(w*d),rh=Math.round(h*d);
   if(surface.width!==rw||surface.height!==rh){surface.width=rw;surface.height=rh;}
   gl.viewport(0,0,rw,rh);gl.uniform4f(u.framing,...box);
   gl.uniform2f(u.pix,1/rw,1/rh);
   gl.uniform3f(u.terrainLight,...window.coastTerrainLight(light,wx));
   gl.uniform1f(u.tide,level);gl.uniform1f(u.time,time);gl.uniform1f(u.foam,foam?1:0);
   gl.uniform1f(u.dusk,light==='dusk'?1:0);gl.uniform1f(u.night,light==='night'?1:0);
   gl.uniform1f(u.windDrive,wx?.drive??0);gl.uniform1f(u.windDrift,wx?.drift??0);gl.uniform1f(u.longWaveGain,wx?.longWaveGain??1);
   gl.uniform1f(u.cover,wx?.cover??.10);gl.uniform1f(u.rainfall,wx?.rain??0);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);target.drawImage(surface,0,0,w,h);
   return true;
  };
 }catch(e){console.warn('West coast water renderer falling back',e);return null;}
};
})();
