import test from 'node:test';
import assert from 'node:assert/strict';
import {accountDelete} from './core.mjs';
const uid='11111111-1111-4444-aaaa-111111111111',other='22222222-2222-4444-aaaa-222222222222';
const sid='33333333-3333-4444-aaaa-333333333333';
const origin='https://zvpyqqrtljiuoswchlfu.supabase.co';
const access='header.'+btoa(JSON.stringify({session_id:sid})).replace(/=+$/,'')+'.testSignature';
const make=(body={confirm:'DELETE_ACCOUNT'},token=access)=>new Request(origin+'/functions/v1/account-delete-release-qa',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(body)});
const config={url:origin,enabled:'isolated-fixture-v1',fixtureUid:uid,apiKey:'mockPublic',serviceKey:'mockService'};
const user={id:uid,app_metadata:{account_delete_qa:true,providers:['email']},identities:[{provider:'email'}]};
const row={bucket_id:'account-delete-qa',owner:null,owner_id:uid,name:uid+'/photo.jpg'};
function mock({u=user,objects=[row],after=[],remove=200,auth=200,admin=200}={}){
 const calls=[];let lists=0;
 return {calls,fetch:async (url,options)=>{
  const p=new URL(url).pathname;calls.push([p,options]);
  if(p==='/auth/v1/user')return Response.json(u,{status:auth});
  if(p.endsWith('_manifest'))return Response.json(lists++===0?objects:after);
  if(p.startsWith('/storage/'))return Response.json({}, {status:remove});
  if(p.startsWith('/auth/v1/admin/'))return Response.json({}, {status:admin});
  throw Error('unexpected');
 }};
}
test('disabled and production target make no backend calls',async ()=>{
 const m=mock();for(const c of [{...config,enabled:''},{...config,url:'https://raykkfvchlfsjtlkbpji.supabase.co'}]) assert.equal((await accountDelete(c,m.fetch)(make())).status,503);
 assert.deepEqual(m.calls,[]);
});
test('missing auth and client-supplied target rejected before backend',async ()=>{
 const m=mock();const fn=accountDelete(config,m.fetch);
 assert.equal((await fn(make(undefined,'bad'))).status,401);
 assert.equal((await fn(make({confirm:'DELETE_ACCOUNT',user_id:other}))).status,400);
 assert.deepEqual(m.calls,[]);
});
test('other, spoofed fixture, revoked session and Apple identities stop before mutation',async ()=>{
 for(const [u,auth,want] of [[{...user,id:other},200,403],[{...user,app_metadata:{providers:['email']},user_metadata:{account_delete_qa:true}},200,403],[user,401,401],[{...user,identities:[{provider:'apple'}]},200,409]]){
  const m=mock({u,auth});const r=await accountDelete(config,m.fetch)(make());assert.equal(r.status,want);assert.equal(m.calls.length,1);
  if(want===409)assert.equal((await r.json()).code,'APPLE_REVOCATION_REQUIRED');
 }
});
test('never deletes unknown owner, bucket, prefix, stale session or wrong fixture',async ()=>{
 for(const [objects,want] of [[null,403],[[{...row,owner_id:other}],409],[[{...row,owner:other}],409],[[{...row,bucket_id:'other'}],409],[[{...row,name:other+'/p.jpg'}],409],[[{...row,name:uid+'/../p.jpg'}],409]]){
  const m=mock({objects});assert.equal((await accountDelete(config,m.fetch)(make())).status,want);assert.equal(m.calls.length,2);
 }
});
test('deletes only own exact keys; checks emptied storage before hard delete',async ()=>{
 const m=mock();const r=await accountDelete(config,m.fetch)(make());assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{code:'DELETED',deleted:true});
 assert.deepEqual(m.calls.map(([p])=>p),['/auth/v1/user','/rest/v1/rpc/account_delete_release_qa_manifest','/storage/v1/object/account-delete-qa','/rest/v1/rpc/account_delete_release_qa_manifest','/auth/v1/admin/users/'+uid]);
 assert.deepEqual(JSON.parse(m.calls[1][1].body),{target:uid,session_id:sid});
 assert.deepEqual(JSON.parse(m.calls[2][1].body),{prefixes:[row.name]});
 assert.equal(JSON.parse(m.calls[4][1].body).should_soft_delete,false);
});
test('storage failure or remaining objects prevent account deletion; admin failure not success',async ()=>{
 for(const opts of [{remove:500},{after:[row]},{admin:500}]){
  const m=mock(opts);assert.equal((await accountDelete(config,m.fetch)(make())).status,503);
  if(!opts.admin)assert(!m.calls.some(([p])=>p.includes('/admin/')));
 }
});
