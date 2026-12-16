import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sitesWorker} from './sites-worker.mjs';
const origin='https://operator.invalid',key='private.js',secret='k'.repeat(43),bytes='test';
const sha=createHash('sha256').update(bytes).digest('hex'), manifest={[key]:{size:4,sha}};
const path='/__operator_private_seed/'+key;
const req=(body=bytes,token=secret,dest=path,base=origin,method='PUT')=>new Request(base+dest,{method,headers:{'X-Badang-Seed':token,'Content-Length':String(body.length)},...(method==='PUT'?{body}:{})});
test('private import fails closed with unset secret, mismatch, alternate origin and no read method',async()=>{
 let writes=0;
 const w=sitesWorker(manifest), env={ORIGIN:origin,APP_BUCKET:{put(){writes++;}}};
 assert.equal((await w.fetch(req(),env)).status,404);
 env.SITES_BOOTSTRAP_TOKEN=secret;
 for(const r of [req(bytes,'z'.repeat(43)),req(bytes,secret,path,'https://wrong.invalid'),req('',secret,path,origin,'GET'),req(bytes,secret,'/__operator_private_seed/constructor')])assert.equal((await w.fetch(r,env)).status,404);
 assert.equal(writes,0);
});
test('integrity checked, no overwrite, seed endpoint never serves bytes',async()=>{
 const env={ORIGIN:origin,SITES_BOOTSTRAP_TOKEN:secret};let current;
 env.APP_BUCKET={
  async put(k,v,options){assert.equal(k,'app/'+key);assert.equal(options.onlyIf.etagDoesNotMatch,'*');if(current)return null;current=v;return {};},
  async get(k){assert.equal(k,'app/'+key);return {arrayBuffer:()=>current};}
 };
 const w=sitesWorker(manifest);
 assert.equal((await w.fetch(req('bad!'),env)).status,422);
 assert.equal((await w.fetch(req('five!'),env)).status,413);
 assert.equal((await w.fetch(req(),env)).status,201);
 assert.equal((await w.fetch(req(),env)).status,204);
 current=new TextEncoder().encode('oops');
 assert.equal((await w.fetch(req(),env)).status,409);
 assert.equal((await w.fetch(req('',secret,path,origin,'GET'),env)).status,404);
});
test('non-seed requests always delegate to the closed gate',async()=>{
 let forwarded;
 const worker=sitesWorker(manifest,{fetch(r){forwarded=new URL(r.url).pathname;return new Response(null,{status:401});}});
 const out=await worker.fetch(new Request(origin+'/seatime/'+key),{});
 assert.equal(out.status,401);assert.equal(forwarded,'/seatime/'+key);
});
