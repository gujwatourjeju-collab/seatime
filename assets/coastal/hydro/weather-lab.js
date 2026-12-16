/* Controlled conditions for the visual lab, not live meteorological data. */
(()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mod=(v,m)=>((v%m)+m)%m;
const hash=n=>mod(Math.sin(82.627*n+1.243)*42816.487,1);
window.coastWeatherFromApp=(condition,wind,bearing,cover,daylight,openness,observedWave=null)=>{
 wind=clamp(Number(wind)||0,0,45);bearing=Number.isFinite(bearing)?bearing:52;
 cover=clamp(Number(cover)||0,0,1);
 const levels={drizzle:.33,rain:.64,shower:.74,storm:.86};
 const rain=Object.hasOwn(levels,condition)?levels[condition]:0;
 const waveHeight=Number.isFinite(observedWave)&&observedWave>=0&&observedWave<=25?observedWave:null;
 // Bounded visual gain for longer wave crests only. Wind still owns drift/chop.
 const longWaveGain=waveHeight===null?1:.69+.65*waveHeight/(waveHeight+1.55);
 return {key:condition,cover,rain,wind,bearing,waveHeight,longWaveGain,drift:Math.sin((bearing+180)*Math.PI/180),
  drive:clamp((wind-4)/10,0,1),daylight,openness,
  token:[condition,Math.round(wind*5),Math.round(bearing),Math.round(cover*100),waveHeight??'wind'].join('-')};
};
window.paintCoastWeather=(c,w,h,t,light,wx,edge,kind,wet)=>{
 const horizon=clamp(edge,.12,.84)*h, native=kind==='kim';
 c.save();
 // Kimnyeong already grades sunlight/weather in its original atmospheric pass.
 // Keep that result; the same weather also drives the projected sky motion.
 if(!native){
  if(wx.cover>.22){
   const veil=c.createLinearGradient(0,0,0,h);
   const strength=wx.cover*.38*(light==='night'?.63:1);
   const shade=light==='night'?'88,103,127':'145,155,159';
   veil.addColorStop(0,'rgba('+shade+','+strength+')');
   veil.addColorStop(edge,'rgba('+shade+','+(strength*.73)+')');
   veil.addColorStop(1,'rgba('+shade+','+(strength*.12)+')');
   c.fillStyle=veil;c.fillRect(0,0,w,h);
  }
  if(light==='dusk'&&kind!=='east'){
   const bloom=c.createLinearGradient(0,0,0,horizon*1.1);
   bloom.addColorStop(0,'rgba(81,69,124,.14)');
   bloom.addColorStop(.65,'rgba(249,160,107,'+(.31*(1-wx.cover*.56))+')');
   bloom.addColorStop(1,'rgba(247,149,105,0)');
   c.fillStyle=bloom;c.fillRect(0,0,w,horizon*1.1);
  }
 }
 if(wx.cover>.23&&native){
  c.save();c.beginPath();c.rect(0,0,w,horizon*.97);c.clip();
  const shade=light==='night'?'94,110,142':light==='dusk'?'187,139,132':'192,199,204';
  const speed=(.65+wx.wind*.31)*Math.sign(wx.drift);
  for(let i=0;i<13;i++){
   const size=w*(.17+hash(i+27)*.33), x=mod(hash(i)*w*1.7+t*speed*(.45+hash(i+5)),w*1.7)-w*.35;
   const y=horizon*(.08+hash(i+74)*.75), rh=horizon*(.045+hash(i+16)*.103);
   const opacity=wx.cover*(.13+hash(i+16)*.19);
   c.save();c.translate(x,y);c.scale(size,rh);
   const g=c.createRadialGradient(0,0,.07,0,0,1);
   g.addColorStop(0,'rgba('+shade+','+opacity+')');
   g.addColorStop(.48,'rgba('+shade+','+(opacity*.72)+')');
   g.addColorStop(1,'rgba('+shade+',0)');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
  }
  c.restore();
 }
 if(wx.rain>0){
  // Rain impacts remain on the visible open-water strip. The Kimnyeong
  // scene already generates its own contact rings underneath masonry.
  if(!native&&wet&&wet[1]-wet[0]>.018){
   const [a,b]=wet.map(y=>clamp(y,0,1)*h);
   // Keep the rain readable without covering the West Sea in white rings.
   const west=kind==='west';
   for(let i=0;i<(west?12:54);i++){
    const phase=mod(t*1.54+hash(i+505),1);
    const x=hash(i+740)*w,y=a+(b-a)*hash(i+919);
    const size=(1+phase*6.2)*(.56+.44*hash(i+64));
    c.beginPath();c.ellipse(x,y,size,.28*size,0,0,Math.PI*2);
    const opacity=wx.rain*(west?.16:.37)*(1-phase)**1.18;
    c.strokeStyle='rgba(214,237,240,'+opacity+')';c.lineWidth=west?.50:.62;c.stroke();
   }
  }
  const n=clamp(Math.round(w*h/3500),34,150);
  const drift=wx.drift*(.26+wx.wind*.027);
  for(let i=0;i<n;i++){
   const dy=(t*(220+hash(i+44)*155)+hash(i+195)*(h+64))%(h+64);
   const x=mod(hash(i+311)*(w+70)+dy*drift,w+70)-35,y=dy-23;
   const length=8+hash(i+17)*13;
   c.beginPath();c.moveTo(x,y);c.lineTo(x+length*drift,y+length);
   c.strokeStyle='rgba(213,231,241,'+(wx.rain*(.10+hash(i+17)*.24))+')';
   c.lineWidth=.56+hash(i+71)*.37;c.stroke();
  }
 }
 c.restore();
};
})();
