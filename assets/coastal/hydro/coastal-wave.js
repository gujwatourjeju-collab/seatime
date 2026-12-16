/* Two crossed wave trains and view-depth projection, common to all coasts. */
(()=>{
'use strict';
window.coastalWaveAt= (x,q,t,out,drive=0,drift=0)=>{
 t*=1.+drive*.64;x+=drift*drive*.038*q;
 out[0]=76*q+15*x-t*3.9+.99*Math.sin(13*x+8*q-t*.6);
 out[1]=128*q-37*x-t*4.8+.78*Math.sin(x*39+15*q+t*.85);
};
window.coastalWaveShader=`
vec2 coastalWaveAt(float x,float q,float t) {
 return vec2(76.*q+15.*x-t*3.9+.99*sin(13.*x+8.*q-t*.6),
             128.*q-37.*x-t*4.8+.78*sin(x*39.+15.*q+t*.85));
}
`;
})();
