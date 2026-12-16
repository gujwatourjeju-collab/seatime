// Pure policy for already-verified Apple data / Google subscriptionsv2 API result.
// Not an Edge endpoint. Do not pass client-decoded JWS or client-supplied user IDs here.
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const activeGoogle=new Set(['SUBSCRIPTION_STATE_ACTIVE','SUBSCRIPTION_STATE_IN_GRACE_PERIOD','SUBSCRIPTION_STATE_CANCELED']);
const okTime=(time,now)=>Number.isFinite(time)&&time>now;
export async function playAccountId(uid){
 if(typeof uid!=='string'||!uuid.test(uid))return null;
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('badangttae:play:'+uid.toLowerCase())));
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export async function planPlay(purchase,{uid,product,now}){
 const account=await playAccountId(uid);
 if(!account||!product||!Number.isFinite(now)||!activeGoogle.has(purchase?.subscriptionState)||
  purchase.externalAccountIdentifiers?.obfuscatedExternalAccountId!==account)return null;
 const lines=(Array.isArray(purchase.lineItems)?purchase.lineItems:[]).filter(x=>x?.productId===product);
 const valid=lines.map(x=>Date.parse(x.expiryTime)).filter(t=>okTime(t,now));
 if(!valid.length)return null;
 return {plan:'pro',expiresAt:Math.max(...valid)};
}
export function planApple(tx,{uid,product,bundle,environment,now}){
 if(typeof uid!=='string'||!uuid.test(uid)||!product||!bundle||!['Sandbox','Production'].includes(environment)||
  !Number.isFinite(now)||tx?.productId!==product||tx.bundleId!==bundle||tx.environment!==environment||
  typeof tx.appAccountToken!=='string'||tx.appAccountToken.toLowerCase()!==uid.toLowerCase()||
  tx.revocationDate!=null||tx.isUpgraded===true||!okTime(tx.expiresDate,now))return null;
 if(!/^\d+$/.test(tx.originalTransactionId??'')||!/^\d+$/.test(tx.transactionId??''))return null;
 return {plan:'pro',expiresAt:tx.expiresDate,originalTransactionId:tx.originalTransactionId};
}