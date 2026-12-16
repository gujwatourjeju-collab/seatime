import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,verify} from 'node:crypto';
import {verifyQA} from './core.mjs';
import {playAccountId} from '../receipt-policy.mjs';
const now=Date.now(),uid='00000000-1111-4444-aaaa-123456789012',other='00000000-1111-4444-aaaa-000000000000';
const origin='https://zvpyqqrtljiuoswchlfu.supabase.co',sku='pro_monthly', token='synthetic_test_token_123';
const {privateKey,publicKey}=generateKeyPairSync('rsa',{modulusLength:2048});
const sa=JSON.stringify({type:'service_account',client_email:'sandbox@example.iam.gserviceaccount.com',private_key:privateKey.export({type:'pkcs8',format:'pem'}),token_uri:'https://unused.invalid'});
const c={origin,sku,uid,mode:'play-licensed-fixture-v1',api:'fake-api',service:'fake-service',sa};
const account=await playAccountId(uid);
const authUser={id:uid,app_metadata:{play_purchase_qa:true}};
const expiry=new Date(now+3600000).toISOString();
const purchase={kind:'androidpublisher#subscriptionPurchaseV2',testPurchase:{},subscriptionState:'SUBSCRIPTION_STATE_ACTIVE',externalAccountIdentifiers:{obfuscatedExternalAccountId:account},lineItems:[{productId:sku,expiryTime:expiry,offerDetails:{basePlanId:'monthly'},autoRenewingPlan:{autoRenewEnabled:true}}]};
function request(body={purchase_token:token},auth='Bearer mock.zz.zzzzzzzzzzzzzzzzz'){
 return new Request(origin+'/functions/v1/google-receipt-release-qa',{method:'POST',headers:{authorization:auth,'content-type':'application/json'},body:JSON.stringify(body)});
}
function simulate(p={}) {
 const calls=[];const ledger=p.ledger??new Map();
 const f=async (url,o)=>{
  calls.push(url);assert.equal(o.redirect,'error');
  if(url===origin+'/auth/v1/user'){
   assert.equal(o.headers.apikey,c.api);assert.match(o.headers.Authorization,/mock/);
   return Response.json(p.user??authUser,{status:p.auth_status??200});
  }
  if(url==='https://oauth2.googleapis.com/token'){
   const [header,claims,sig]=o.body.get('assertion').split('.');
   const payload=JSON.parse(Buffer.from(claims,'base64url'));
   assert.equal(payload.aud,url);assert.equal(payload.scope,'https://www.googleapis.com/auth/androidpublisher');
   assert(verify('RSA-SHA256',Buffer.from(header+'.'+claims),publicKey,Buffer.from(sig,'base64url')));
   return Response.json({token_type:'Bearer',access_token:'fake-google-token-only-for-mock'});
  }
  if(url.startsWith('https://androidpublisher.googleapis.com/')){
   assert.equal(url,'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.badangttae.app/purchases/subscriptionsv2/tokens/'+token);
   assert.equal(o.headers.Authorization,'Bearer fake-google-token-only-for-mock');
   return Response.json(p.purchase??purchase,{status:p.google_status??200});
  }
  if(url===origin+'/rest/v1/rpc/play_receipt_release_qa_claim'){
   assert.equal(o.headers.apikey,c.service);
   const {subject,receipt_hash,sku:product,valid_until}=JSON.parse(o.body);
   assert.equal(product,sku);assert.equal(valid_until,expiry);assert.match(receipt_hash,/^[a-f0-9]{64}$/);
   if(p.rpc_status)return Response.json(null,{status:p.rpc_status});
   const owner=p.boundOther??ledger.get(receipt_hash);
   if(owner&&owner!==subject)return Response.json(false);
   ledger.set(receipt_hash,subject);
   return Response.json(true);
  }
  throw Error('Unexpected URL');
 };
 return {calls,ledger,run:(r)=>verifyQA(c,f,()=>now)(r??request()),f};
}
test('feature disabled, production target, and SKU mismatches make no backend calls',async ()=>{
 for(const cfg of [{...c,origin:'https://raykkfvchlfsjtlkbpji.supabase.co'},{...c,mode:undefined},{...c,sku:'other'}]){
  const s=simulate();assert.equal((await verifyQA(cfg,s.f,()=>now)(request())).status,503);assert.equal(s.calls.length,0);
 }
});
test('no signed-in session, client supplied UID, and forged test fixture never reach Play',async ()=>{
 const s=simulate();
 assert.equal((await s.run(request(undefined,''))).status,401);
 assert.equal((await s.run(request({purchase_token:token,user_id:other}))).status,400);
 assert.equal(s.calls.length,0);
 for(const opt of [{auth_status:401},{user:{...authUser,id:other}},{user:{id:uid,user_metadata:{play_purchase_qa:true}}}]){
  const b=simulate(opt);assert([401,403].includes((await b.run()).status));assert.deepEqual(b.calls,[origin+'/auth/v1/user']);
 }
});
test('unmarked live, wrong owner, wrong SKU, linked and expired receipts never persist',async ()=>{
 const cases=[
  {...purchase,testPurchase:undefined},
  {...purchase,externalAccountIdentifiers:{obfuscatedExternalAccountId:'wrong'}},
  {...purchase,lineItems:[{...purchase.lineItems[0],productId:'wrong'}]},
  {...purchase,linkedPurchaseToken:'older'},
  {...purchase,lineItems:[{...purchase.lineItems[0],expiryTime:new Date(now-1).toISOString()}]},
  {...purchase,subscriptionState:'SUBSCRIPTION_STATE_PENDING'},
 ];
 for(const x of cases){const s=simulate({purchase:x});assert.equal((await s.run()).status,422);assert.equal(s.calls.length,3);}
});
test('only successful checked persistence returns a test entitlement; repeat is idempotent',async ()=>{
 const s=simulate();
 for(let i=0;i<2;i++){const r=await s.run();assert.equal(r.status,200);assert.deepEqual(await r.json(),{code:'VERIFIED_TEST_ENTITLEMENT',verified:true,environment:'test',expires_at:expiry});}
 assert.equal(s.ledger.size,1);assert.equal([...s.ledger.values()][0],uid);
});
test('receipt replay owned by another account and DB errors fail closed',async ()=>{
 for(const [opts,status] of [[{boundOther:other},409],[{rpc_status:500},503],[{google_status:403},503]]){
  const s=simulate(opts);assert.equal((await s.run()).status,status);assert.equal(s.ledger.size,0);
 }
});

test('only the undiscounted monthly auto-renewing base plan can grant an isolated entitlement',async ()=>{
 const line=purchase.lineItems[0];
 for(const patch of [
  {offerDetails:undefined}, {offerDetails:{basePlanId:'annual'}},
  {offerDetails:{basePlanId:'monthly',offerId:'introductory'}},
  {autoRenewingPlan:undefined,prepaidPlan:{}}, {autoRenewingPlan:{installmentDetails:{}}},
 ]){
  const s=simulate({purchase:{...purchase,lineItems:[{...line,...patch}]}});
  assert.equal((await s.run()).status,422);assert.equal(s.calls.length,3);
 }
});
