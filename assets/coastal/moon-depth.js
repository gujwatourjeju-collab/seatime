/* Phase-lit spherical moon illustration shared by the coastal sky renderers. */
(()=>{
'use strict';
const N=104, R=49, C=(N-1)/2, frames=new Map();
const limit=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const smooth=(a,b,x)=>{const z=limit((x-a)/(b-a));return z*z*(3-2*z)};
const fract=x=>x-Math.floor(x);
const hash=(x,y)=>fract(Math.sin(x*127.1+y*311.7)*43758.5453);
const noise=(x,y)=>{
 const a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b);
 return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;
};
// Soft basalt maria and irregular impact marks, drawn in surface space.
const maria=[[-.34,-.30,.27,.18,-.20],[-.13,-.12,.31,.26,-.22],[.35,-.23,.25,.22,-.21],[.61,-.08,.13,.15,-.17],[-.39,.17,.19,.26,-.15],[.09,.25,.18,.22,-.12]];
const craters=Array.from({length:44},(_,i)=>[(2*hash(i,17)-1)*.94,(2*hash(i,31)-1)*.93,.014+.095*hash(i,83)**3]);
craters.push([-.13,.57,.085],[.70,.40,.053],[-.43,-.52,.052]);
const surface=new Float32Array(N*N*4);
for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const u=(x-C)/R,v=(y-C)/R,d=Math.hypot(u,v),i=(y*N+x)*4;
 const edge=1-smooth(.976,1.013,d);
 if(edge===0)continue;
 const z=Math.sqrt(Math.max(0,1-u*u-v*v));
 let a=.78+.17*noise(6*u+13,6*v+28)+.12*(noise(17*u+5,16*v+7)-.50)+.06*(noise(44*u+25,44*v+5)-.50);
 for(const [mu,mv,sx,sy,shade] of maria){
  const q=((u-mu)/sx)**2+((v-mv)/sy)**2;
  a+=shade*Math.exp(-q*.86)*(.74+.46*noise(10*u+33,10*v+31));
 }
 for(const [mu,mv,rr] of craters){
  const q=Math.hypot(u-mu,v-mv)/rr;
  if(q>1.5)continue;
  if(q<1)a-=.10*(1-smooth(.34,1,q));
  a+=(.075+.036*limit((mu-u+v-mv)/rr,-1,1))*Math.exp(-(((q-.93)*7)**2));
 }
 surface.set([limit(a,.36,1),z,edge,u],i);
}
function phaseDisc(illum,dir){
 const step=Math.round(limit(illum)*64),sign=dir<0?-1:1,key=step*sign;
 if(frames.has(key))return frames.get(key);
 const c=document.createElement('canvas');c.width=c.height=N;
 const g=c.getContext('2d'),out=g.createImageData(N,N);
 const cz=step/32-1,sx=sign*Math.sqrt(Math.max(0,1-cz*cz));
 for(let i=0;i<surface.length;i+=4){
  const tex=surface[i],z=surface[i+1],edge=surface[i+2],u=surface[i+3];
  if(!edge)continue;
  const ray=sx*u+cz*z;
  const day=smooth(-.043,.09,ray);
  const diffuse=Math.sqrt(Math.max(0,ray));
  const rim=.66+.34*z**.68;
  const p=(.45+.55*diffuse)*rim*tex;
  const night=(1-day)*(.10+.19*tex)*(.56+.44*z);
  const earthshine=night*(1-step/91);
  // Leave the shadow side airy instead of punching a black circle into the sky.
  out.data[i]=(253*p*day+(55+93*earthshine)*(1-day))*1.03;
  out.data[i+1]=249*p*day+(69+111*earthshine)*(1-day);
  out.data[i+2]=238*p*day+(88+137*earthshine)*(1-day);
  out.data[i+3]=255*edge*(.17+.83*day);
 }
 g.putImageData(out,0,0);frames.set(key,c);
 if(frames.size>24)frames.delete(frames.keys().next().value);
 return c;
}
window.CoastalMoon={paint(c,x,y,r,illum,dir,visibility){
 if(!(r>0&&illum>=.025&&visibility>.015))return;
 c.save();c.globalAlpha*=limit(visibility);
 const glow=r*3.8,g=c.createRadialGradient(x,y,r*.27,x,y,glow), strength=.14+.19*illum;
 g.addColorStop(0,'rgba(177,202,229,'+strength+')');
 g.addColorStop(.29,'rgba(165,195,225,'+(strength*.32)+')');
 g.addColorStop(.65,'rgba(144,174,217,'+(strength*.071)+')');
 g.addColorStop(1,'rgba(144,174,217,0)');
 c.fillStyle=g;c.fillRect(x-glow,y-glow,2*glow,2*glow);
 const s=r*N/R;c.drawImage(phaseDisc(illum,dir),x-s/2,y-s/2,s,s);
 c.restore();
}};
})();
