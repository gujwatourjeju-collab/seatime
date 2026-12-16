import test from 'node:test';
import assert from 'node:assert/strict';
import {playAccountId,planPlay,planApple} from './receipt-policy.mjs';
const uid='00000000-1111-4444-aaaa-123456789012', product='pro_monthly', now=Date.now(), future=now+60000;
test('Google requires ownership, known SKU and future expiry; canceled remains until expiry',async ()=>{
 const g={subscriptionState:'SUBSCRIPTION_STATE_CANCELED', externalAccountIdentifiers:{obfuscatedExternalAccountId:await playAccountId(uid)},lineItems:[{productId:product,expiryTime:new Date(future).toISOString()}]};
 assert.equal((await planPlay(g,{uid,product,now})).expiresAt,future);
 for(const x of [{...g,externalAccountIdentifiers:{}},{...g,subscriptionState:'SUBSCRIPTION_STATE_PENDING'},{...g,subscriptionState:'SUBSCRIPTION_STATE_ON_HOLD'}, {...g,lineItems:[{productId:'different',expiryTime:new Date(future).toISOString()}]}, {...g,lineItems:[{productId:product,expiryTime:new Date(now).toISOString()}]}])assert.equal(await planPlay(x,{uid,product,now}),null);
});
test('Apple requires verified owner-bound unexpired correct bundle, SKU and environment',()=>{
 const config={uid,product,bundle:'com.badangttae.app',environment:'Sandbox',now};
 const a={productId:product,bundleId:config.bundle,environment:'Sandbox',appAccountToken:uid,expiresDate:future,originalTransactionId:'1230',transactionId:'1231'};
 assert.equal(planApple(a,config).expiresAt,future);
 for(const x of [{...a,revocationDate:now},{...a,environment:'Production'},{...a,appAccountToken:undefined},{...a,isUpgraded:true},{...a,expiresDate:now},{...a,bundleId:'com.other'},{...a,productId:'other'}])assert.equal(planApple(x,config),null);
});