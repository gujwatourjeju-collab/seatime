/* KMA nearshore buoy measurements. Not a forecast or a navigation product. */
(() => {
'use strict';
const base = document.currentScript.src;
const source = 'https://www.weather.go.kr/w/weather/ocean/buoy-cosmos.do';
const basin = {west:['서해중부','서해남부'],south:['남해서부','남해동부'],east:['동해중부','동해남부'],jeju:['제주해상']};
const exactAlias = {'제주':'제주항','울릉도':'울릉읍','청굴물':'김녕','김녕':'김녕','추자도':'추자도'};
const offshore = [
 ['22102','칠발도','서해남부',34+47/60+36/3600,125+46/60+37/3600],
 ['22183','신안','서해남부',34+44/60,126+14/60+30/3600]
];
const offshoreSource='https://www.weather.go.kr/w/weather/ocean/buoy-obs.do';
// Explicit same-area reference, not a measurement at the selected beach.
const regionalBuoy=Object.freeze({'연평도':'22525'});

const isNum = (x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const ageOK = (stamp,now=Date.now())=>typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&now-Date.parse(stamp)>=-120000&&now-Date.parse(stamp)<=90*60000;
const valid = (o,now)=>o?.schema===1&&o.source==='KMA'&&Array.isArray(o.rows)&&o.rows.length<=120&&ageOK(o.observedAt,now);
const distance=(a,b,c,d)=>{const r=Math.PI/180,h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));};
function select(data,catalog,point,now,regional=false){
 if(!valid(data,now)||!point||!basin[point.region]||!isNum(point.lat,30,40)||!isNum(point.lng,120,135)||!Array.isArray(catalog))return null;
 const rows=new Map(data.rows.filter(Array.isArray).map(r=>[r[0],r]));
 const name=Object.hasOwn(exactAlias,point.name)?exactAlias[point.name]:point.name;
 const choices=[];
 for(const [id,label,sea,lat,lon] of catalog){
  if(regional&&(!Object.hasOwn(regionalBuoy,point.name)||regionalBuoy[point.name]!==id))continue;
  const r=rows.get(id);
  if(!r||r[1]!==label||r[2]!==sea)continue;
  const exact=label===name;
  if(!basin[point.region].includes(sea)&&!(exact&&point.name==='추자도'&&sea==='남해서부'))continue;
  // The old app coordinates put 추자도 far east of the island. Prefer its exact,
  // independently verified, same-name buoy; do not display a synthetic distance.
  const km=exact&&point.name==='추자도'?null:distance(point.lat,point.lng,lat,lon);
  if(km!==null&&(!Number.isFinite(km)||km>(regional?55:35)))continue;
  const wave=isNum(r[3],0,25)?r[3]:null,temp=isNum(r[4],-4,45)?r[4]:null;
  if(wave===null&&temp===null)continue;
  choices.push({label,sea,km,exact,wave,temp,at:data.observedAt,regional});
 }
 return choices.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.km-b.km)[0]??null;
}
const json=async url=>{
 const r=await fetch(url,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(4500)});
 if(!r.ok)throw Error('marine source unavailable');
 return r.json();
};
let registry=null,staticRequest=null,networkRequest=null,lastRequest=0,networkData=null;
let offshoreData=null,offshoreRequest=null,offshoreAt=0;
async function offshoreSnapshot(get){
 if(!offshoreRequest&&Date.now()-offshoreAt>=5*60000){
  offshoreAt=Date.now();offshoreRequest=Promise.resolve().then(get).then(x=>{if(valid(x)&&(!offshoreData||Date.parse(x.observedAt)>=Date.parse(offshoreData.observedAt)))offshoreData=x;}).catch(()=>{}).finally(()=>offshoreRequest=null);
 }
 if(!valid(offshoreData)&&offshoreRequest)await offshoreRequest;
 return valid(offshoreData)?offshoreData:null;
}
function catalogue(){return registry??=(json(new URL('buoys.json',base)).catch(()=>{registry=null;return [];}));}
function bundled(){return staticRequest??=(json(new URL('observations.json',base)).catch(()=>{staticRequest=null;return null;}));}
async function snapshot(remote){
 if(remote&&!networkRequest&&Date.now()-lastRequest>=5*60000){
  lastRequest=Date.now();
  networkRequest=Promise.resolve().then(remote).then(x=>{if(valid(x)&&(!networkData||Date.parse(x.observedAt)>=Date.parse(networkData.observedAt)))networkData=x;}).catch(()=>{}).finally(()=>networkRequest=null);
 }
 const seed=await bundled();
 if(valid(seed)||valid(networkData)){
  if(valid(networkData)&&(!valid(seed)||Date.parse(networkData.observedAt)>=Date.parse(seed.observedAt)))return networkData;
  return seed;
 }
 if(networkRequest)await networkRequest;
 return valid(networkData)?networkData:null;
}
const kst=t=>new Date(t+32400000).toISOString();
const obsTime=t=>{const iso=kst(Date.parse(t));return (iso.slice(0,10)===kst(Date.now()).slice(0,10)?'':iso.slice(5,10).replace('-','/')+' ')+iso.slice(11,16);};
let epoch=0;
function draw(node,record,message){
 if(!node?.isConnected)return;
 const values=document.createElement('div'),note=document.createElement('div'),link=document.createElement('a');
 values.className='marine-observation-values';note.className='marine-observation-source';
 values.textContent=record?[record.wave==null?'':'파고 '+record.wave.toFixed(1)+' m',record.temp==null?'':'수온 '+record.temp.toFixed(1)+'℃'].filter(Boolean).join(' · '):message;
 link.href=record?.offshore?offshoreSource:source;link.rel='noopener noreferrer';link.target='_blank';link.textContent='기상청';
 if(record)note.append(document.createTextNode((record.regional?'해역 참고 · ':'')+record.label+' 부이'+(record.regional?' ('+Math.round(record.km)+' km)':'')+' · '+obsTime(record.at)+' · '));
 note.append(link);
 node.replaceChildren(values,note);
}
// Visual motion accepts only validated, same-day nearshore measurements.
// It never falls back to regional-reference or distant offshore entries.
const todayStamp=(stamp,now)=>ageOK(stamp,now)&&now-Date.parse(stamp)>=0&&
 now-Date.parse(stamp)<=60*60000&&kst(Date.parse(stamp)).slice(0,10)===kst(now).slice(0,10);
function visualReading(data,cat,point,offset,now=Date.now()){
 if(offset!==0||!valid(data,now)||!todayStamp(data.observedAt,now))return null;
 const rows=data.rows.filter(r=>Array.isArray(r)&&isNum(r[3],0,25));
 const best=select({...data,rows},cat,point,now);
 if(!best||!isNum(best.km,0,35)||!basin[point.region].includes(best.sea))return null;
 return {meters:best.wave,at:best.at,source:'KMA',station:point.name,region:point.region};
}
function visualHeight(reading,station,region,offset,now=Date.now()){
 return offset===0&&reading?.source==='KMA'&&reading.station===station&&reading.region===region&&
  isNum(reading.meters,0,25)&&todayStamp(reading.at,now)?reading.meters:null;
}
async function readVisual(point,offset,remote){
 if(offset!==0||!point||!basin[point.region])return null;
 const [seed,cat]=await Promise.all([snapshot(remote),catalogue()]);
 if(networkRequest)await networkRequest;
 const data=valid(networkData)&&(!valid(seed)||Date.parse(networkData.observedAt)>=Date.parse(seed.observedAt))?networkData:seed;
 return visualReading(data,cat,point,offset);
}
window.BadangMarine=Object.freeze({select,visualReading,visualHeight,readVisual,render(node,point,offset,remote,offshoreRemote){
 const id=++epoch;
 if(offset!==0){draw(node,null,'현재 관측만 제공');return;}
 if(!point){draw(node,null,'주변 부이 자료 없음');return;}
 draw(node,null,'부이 자료 확인 중');
 const compute=async()=>{
  const [data,cat]=await Promise.all([snapshot(remote),catalogue()]);
  let r=select(data,cat,point);
  if(!r&&point.region==='west'&&offshoreRemote){
   const o=select(await offshoreSnapshot(offshoreRemote),offshore,point);
   if(o)r={...o,offshore:true};
  }
  if(!r)r=select(data,cat,point,undefined,true);
  if(id===epoch)draw(node,r,valid(data)?'주변 부이 자료 없음':'최신 부이 자료 없음');
 };
 void compute().then(async()=>{if(networkRequest){await networkRequest;await compute();}}).catch(()=>{if(id===epoch)draw(node,null,'최신 부이 자료 없음');});
}});
})();
