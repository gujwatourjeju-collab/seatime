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
// Shared dry-shore material exposure. Work in display RGB to retain photographed grain.
window.coastTerrainLight=(light,wx={},local=null)=>{
 const cover=Math.max(0,Math.min(1,wx?.cover??0));
 const rain=Math.max(0,Math.min(1,wx?.rain??0));
 const shade=Math.max(0,(cover-.16)/.84);
 const fog=wx?.key==='fog'?1:0;
 const daylight=Number.isFinite(wx?.daylight)?Math.max(0,Math.min(1,wx.daylight)):null;
 const night=local?.night??(light==='night'?1:light==='dusk'&&daylight!==null?.46*(1-daylight):0);
 const warm=(local?.gold??(light==='dusk'?1:0))*(1-.80*shade)*(1-.72*rain);
 // Keep ambient light even when the sky is moonless and heavily overcast.
 const cool=.15*shade+.12*rain+.10*fog;
 const nightTones=[.65,.74,.85];
 return [1-.015*warm-1.20*cool,1-.16*warm-.83*cool,1-.32*warm-.51*cool].map(
  (v,i)=>Math.round(Math.max(.19,v*(1-night+night*nightTones[i]))*255)/255);
};
window.coastNightWaterLight=Object.freeze([.59,.70,.82]);
const terrainTint=rgb=>'rgb('+rgb.map(x=>Math.round(255*x)).join(',')+')';
// No Canvas CSS filters: this also works in iOS WebViews. The mask retains
// the source alpha and the multiply leaves rock texture, cracks and moss intact.
window.tintCoastTerrain=(buffer,source,sx,sy,w,h,rgb,masked=false)=>{
 if(rgb.every(x=>x===1)&&!masked)return source;
 if(buffer.width!==w)buffer.width=w;
 if(buffer.height!==h)buffer.height=h;
 const ctx=buffer.getContext('2d');
 ctx.clearRect(0,0,w,h);ctx.save();
 ctx.drawImage(source,sx,sy,w,h,0,0,w,h);
 ctx.globalCompositeOperation='multiply';
 ctx.fillStyle=terrainTint(rgb);ctx.fillRect(0,0,w,h);
 if(masked){ctx.globalCompositeOperation='destination-in';ctx.drawImage(source,sx,sy,w,h,0,0,w,h);}
 ctx.restore();return buffer;
};
})();
