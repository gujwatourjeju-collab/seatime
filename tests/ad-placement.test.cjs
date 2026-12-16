const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const dir=path.resolve(__dirname,'..');
require(path.join(dir,'assets/ads/detail-placement.js'));
const api=globalThis.BadangttaeAdPlacement;
const sample={enabled:true,entry:'main',detail:true,dataReady:true,loading:false,sheetOpen:false,viewerPresent:true,plan:'free',proEntitlement:false,foreground:true};
assert.equal(api.canShow(sample),true);
for(const [k,v] of Object.entries({enabled:false,entry:'loading',detail:false,dataReady:false,loading:true,sheetOpen:true,viewerPresent:false,plan:'pro',proEntitlement:true,foreground:false})){
 assert.equal(api.canShow({...sample,[k]:v}),false,k);
}
for(const plan of ['unknown','guest','invalid',undefined,null])assert.equal(api.canShow({...sample,plan}),false);
for(const h of ['localhost','127.0.0.1','[::1]'])assert.equal(api.isLocalPreview(h,'?adPreview=1'),true);
for(const h of ['example.com','localhost.example.com','appassets.androidplatform.net','gujwatourjeju-collab.github.io'])assert.equal(api.isLocalPreview(h,'?adPreview=1'),false);
assert.equal(api.isLocalPreview('localhost',''),false);
const events=[],ctx={...sample};
const p=api.create({enabled:true,readContext:()=>ctx,render:visible=>events.push(visible)});
assert.equal(p.sync(),false);
const stale=p.beginPlan(),fresh=p.beginPlan();
assert.equal(p.settlePlan(stale,'free'),false);
assert.equal(p.settlePlan(fresh,'free'),true);
ctx.detail=false;assert.equal(p.sync(),false);
ctx.detail=true;ctx.loading=true;assert.equal(p.sync(),false);
ctx.loading=false;ctx.sheetOpen=true;assert.equal(p.sync(),false);
ctx.sheetOpen=false;assert.equal(p.sync(),true);
const next=p.beginPlan();assert.equal(p.settlePlan(next,'pro'),false);
const reopen=p.beginPlan();assert.equal(p.settlePlan(reopen,'free'),true);
ctx.proEntitlement=true;assert.equal(p.sync(),false);
assert.equal(p.settlePlan(reopen,'free'),false);
p.destroy();assert.equal(p.settlePlan(p.beginPlan(),'free'),false);
assert.deepEqual(events,[true,false,true,false,true,false]);
const off=api.create({readContext:()=>sample,render:()=>assert.fail('default must remain disabled')});
assert.equal(off.settlePlan(off.beginPlan(),'free'),false);
const html=fs.readFileSync(path.join(dir,'index.html'),'utf8'),source=fs.readFileSync(path.join(dir,'assets/ads/detail-placement.js'),'utf8'),sw=fs.readFileSync(path.join(dir,'sw.js'),'utf8');
assert.equal((html.match(/id="bt-detail-ad"/g)||[]).length,1);
assert(/id="bt-detail-ad"[^>]* hidden/.test(html));
assert(html.indexOf('id="bt-detail-ad"')>html.indexOf('id="tide-list"'));
assert(!/adsbygoogle|googlesyndication|doubleclick|data-ad-client/.test(html+sw+source));
assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|document\.cookie)\b/.test(source));
assert(sw.includes('/seatime/assets/ads/detail-placement.js?v=mock1'));
for(const script of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)){
 if(script[1].includes('src=')||script[1].includes('json'))continue;
 new Function(script[2]);
}
console.log('PASS: fail-closed gate, plan-race/Pro/visibility/consent-safe layout, no legacy SDK/network, shell syntax.');
