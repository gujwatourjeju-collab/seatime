/* KMA nearshore buoy measurements. Not a forecast or a navigation product. */
(() => {
'use strict';
const base = document.currentScript.src;
const source = 'https://www.weather.go.kr/w/weather/ocean/buoy-cosmos.do';
const basin = {west:['서해중부','서해남부'],south:['남해서부','남해동부'],east:['동해중부','동해남부'],jeju:['제주해상']};
const exactAlias = {'제주':'제주항','울릉도':'울릉읍','청굴물':'김녕','김녕':'김녕','추자도':'추자도'};
const isNum = (x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const ageOK = (stamp,now=Date.now())=>typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))&&now-Date.parse(stamp)>=-120000&&now-Date.parse(stamp)<=90*60000;
const valid = (o,now)=>o?.schema===1&&o.source==='KMA'&&Array.isArray(o.rows)&&o.rows.length<=120&&ageOK(o.observedAt,now);
const distance=(a,b,c,d)=>{const r=Math.PI/180,h=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 6371*2*Math.asin(Math.sqrt(Math.min(1,h)));};
function select(data,catalog,point,now){
 if(!valid(data,now)||!point||!basin[point.region]||!isNum(point.lat,30,40)||!isNum(point.lng,120,135)||!Array.isArray(catalog))return null;
 const rows=new Map(data.rows.filter(Array.isArray).map(r=>[r[0],r]));
 const name=Object.hasOwn(exactAlias,point.name)?exactAlias[point.name]:point.name;
 const choices=[];
 for(const [id,label,sea,lat,lon] of catalog){
  const r=rows.get(id);
  if(!r||r[1]!==label||r[2]!==sea)continue;
  const exact=label===name;
  if(!basin[point.region].includes(sea)&&!(exact&&point.name==='추자도'&&sea==='남해서부'))continue;
  const km=distance(point.lat,point.lng,lat,lon);
  if(!Number.isFinite(km)||km>35)continue;
  const wave=isNum(r[3],0,25)?r[3]:null,temp=isNum(r[4],-4,45)?r[4]:null;
  if(wave===null&&temp===null)continue;
  choices.push({label,sea,km,exact,wave,temp,at:data.observedAt});
 }
 return choices.sort((a,b)=>Number(b.exact)-Number(a.exact)||a.km-b.km)[0]??null;
}
const json=async url=>{
 const r=await fetch(url,{cache:'no-cache',credentials:'omit',signal:AbortSignal.timeout(4500)});
 if(!r.ok)throw Error('marine source unavailable');
 return r.json();
};
let registry=null,staticRequest=null,networkRequest=null,lastRequest=0,networkData=null;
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
const format=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
let epoch=0;
function draw(node,record,message){
 if(!node?.isConnected)return;
 const values=document.createElement('div'),note=document.createElement('div'),link=document.createElement('a');
 values.className='marine-observation-values';note.className='marine-observation-source';
 values.textContent=record?'유의파고 '+(record.wave==null?'관측 없음':record.wave.toFixed(1)+' m')+' · 수온 '+(record.temp==null?'관측 없음':record.temp.toFixed(1)+'℃'):message;
 link.href=source;link.rel='noopener noreferrer';link.target='_blank';link.textContent='기상청 파고부이';
 if(record)note.append(document.createTextNode(record.label+' 부이 · 약 '+record.km.toFixed(1)+' km · '+format.format(new Date(record.at))+' 관측 · '));
 note.append(link);
 node.replaceChildren(values,note);
}
window.BadangMarine=Object.freeze({select,render(node,point,offset,remote){
 const id=++epoch;
 if(offset!==0){draw(node,null,'파고·수온은 현재 관측만 제공');return;}
 if(!point){draw(node,null,'이 지점의 파고·수온 관측 없음');return;}
 draw(node,null,'주변 부이 관측 확인 중');
 const compute=async()=>{
  const [data,cat]=await Promise.all([snapshot(remote),catalogue()]);
  const r=select(data,cat,point);
  if(id===epoch)draw(node,r,'최신 파고·수온 관측 없음');
 };
 void compute().then(async()=>{if(networkRequest){await networkRequest;await compute();}}).catch(()=>{if(id===epoch)draw(node,null,'최신 파고·수온 관측 없음');});
}});
})();
