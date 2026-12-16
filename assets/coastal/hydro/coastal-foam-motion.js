(()=>{
'use strict';
const limit=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const smooth=(a,b,v)=>{const u=limit((v-a)/(b-a));return u*u*(3-2*u);};
// Progress is local to a group of short wave crests. They disappear before
// the phase wraps; no band can jump backward visibly. Distances are measured
// against the static tide line, independently of the small run-up/retreat.
window.coastalFoamAdvance=(time,x,tide,west=false)=>{
 const q=time*.89-x*1.62+.035*Math.sin(x*37)+.018*Math.sin(x*83);
 const p=q-Math.floor(q), u=smooth(.05,.90,p);
 const scale=west?.72:1;
 const reach=scale*(.021+.007*tide)*(.90+.10*Math.sin(x*22+1.4));
 const center=.0028+reach*(1-u)**1.07;
 const width=(.0030+.0031*(1-u))*(west?.82:1);
 const strength=smooth(.025,.23,p)*(1-smooth(.72,.98,p))*(west?.26+.59*smooth(.05,.67,tide):1);
 return [center,width,strength];
};
window.coastalFoamGLSL=`
vec3 coastalFoamAdvance(float t, float x, float level) {
 float p=fract(t*.89-x*1.62+.035*sin(x*37.)+.018*sin(x*83.));
 float u=smoothstep(.05,.90,p);
 float reach=.72*(.021+.007*level)*(.90+.10*sin(x*22.+1.4));
 return vec3(.0028+reach*pow(1.-u,1.07),(.0030+.0031*(1.-u))*.82,
  smoothstep(.025,.23,p)*(1.-smoothstep(.72,.98,p))*(.26+.59*smoothstep(.05,.67,level)));
}
`;
})();

