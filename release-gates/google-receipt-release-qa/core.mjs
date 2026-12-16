import { planPlay } from '../receipt-policy.mjs';
const PROJECT='https://zvpyqqrtljiuoswchlfu.supabase.co';
const PACKAGE='com.badangttae.app', PRODUCT='pro_monthly', BASE_PLAN='monthly';
const SCOPE='https://www.googleapis.com/auth/androidpublisher';
const TOKEN='https://oauth2.googleapis.com/token';
const TEST='play-licensed-fixture-v1';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const receipt=/^[-\w.]{10,2048}$/;
const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...b)).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
export async function exchangeSA(json,fetcher=fetch,now=Date.now()){
 const sa=JSON.parse(json);
 if(sa.type!=='service_account'||!/^[a-zA-Z0-9.+_-]+@[a-zA-Z0-9.-]+\.iam\.gserviceaccount\.com$/.test(sa.client_email??'')
 ||typeof sa.private_key!=='string'||!/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----\s*$/.test(sa.private_key))throw Error('CONFIG');
 const iat=Math.floor(now/1000),header={typ:'JWT',alg:'RS256'};
 if(typeof sa.private_key_id==='string'&&/^[a-f0-9]{40}$/i.test(sa.private_key_id))header.kid=sa.private_key_id;
 const claim={iss:sa.client_email,scope:SCOPE,aud:TOKEN,iat,exp:iat+600};
 const raw=sa.private_key.replace(/-----\w+ PRIVATE KEY-----/g,'').replace(/\s/g,'');
 const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(raw),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const msg=b64(enc.encode(JSON.stringify(header)))+'.'+b64(enc.encode(JSON.stringify(claim)));
 const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(msg));
 const r=await fetcher(TOKEN,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},
 body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:msg+'.'+b64(new Uint8Array(signature))}),
 redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!r.ok)throw Error('GOOGLE_AUTH');
 const data=await r.json();
 if(typeof data.access_token!=='string'||!/^[-\w.]{20,4096}$/.test(data.access_token)||String(data.token_type).toLowerCase()!=='bearer')throw Error('GOOGLE_AUTH');
 return data.access_token;
}
const result=(code,status,data={})=>Response.json({code,...data},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const down=()=>result('UNAVAILABLE',503);
async function boundedJSON(req){
 if(!req.body)return null;
 const reader=req.body.getReader(),buffer=new Uint8Array(2300);let size=0;
 for(;;){const {value,done}=await reader.read();if(done)break;if(size+value.length>buffer.length){await reader.cancel();return null;}buffer.set(value,size);size+=value.length;}
 try{return JSON.parse(new TextDecoder().decode(buffer.subarray(0,size)));}catch{return null;}
}
export function verifyQA(c,fetcher=fetch,now=()=>Date.now()){
 return async req=>{
  if(c.origin!==PROJECT||c.mode!==TEST||c.sku!==PRODUCT||!c.api||!c.service||!c.sa||!uuid.test(c.uid??''))return down();
  if(req.method!=='POST')return result('METHOD',405);
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return result('FORMAT',415);
  const access=req.headers.get('authorization')?.match(/^Bearer ([\w.-]{20,8192})$/i)?.[1];
  if(!access)return result('AUTH_REQUIRED',401);
  try{
   const body=await boundedJSON(req);
   if(!body||Object.keys(body).length!==1||typeof body.purchase_token!=='string'||!receipt.test(body.purchase_token))return result('FORMAT',400);
   const auth=await fetcher(PROJECT+'/auth/v1/user',{headers:{apikey:c.api,Authorization:'Bearer '+access},redirect:'error',signal:AbortSignal.timeout(7000)});
   if([401,403].includes(auth.status))return result('AUTH_REQUIRED',401);
   if(!auth.ok)return down();
   const user=await auth.json();
   if(user.id!==c.uid||user.app_metadata?.play_purchase_qa!==true)return result('FIXTURE_ONLY',403);
   const google=await exchangeSA(c.sa,fetcher,now());
   const url='https://androidpublisher.googleapis.com/androidpublisher/v3/applications/'+PACKAGE+'/purchases/subscriptionsv2/tokens/'+encodeURIComponent(body.purchase_token);
   const res=await fetcher(url,{headers:{Authorization:'Bearer '+google},redirect:'error',signal:AbortSignal.timeout(7000)});
   if([400,404,410].includes(res.status))return result('RECEIPT_REJECTED',422);
   if(!res.ok)return down();
   const p=await res.json();
   if(p?.kind!=='androidpublisher#subscriptionPurchaseV2'||!p.testPurchase||typeof p.testPurchase!=='object'||Array.isArray(p.testPurchase))return result('TEST_RECEIPT_REQUIRED',422);
   if(p.linkedPurchaseToken!=null)return result('REPLACEMENT_UNSUPPORTED',422);
   const eligible=(Array.isArray(p.lineItems)?p.lineItems:[]).filter(item=>item?.productId===PRODUCT
     &&item.offerDetails?.basePlanId===BASE_PLAN
     &&!Object.hasOwn(item.offerDetails,'offerId')
     &&item.autoRenewingPlan&&typeof item.autoRenewingPlan==='object'&&!Array.isArray(item.autoRenewingPlan)
     &&!item.autoRenewingPlan.installmentDetails&&!item.prepaidPlan);
   const plan=await planPlay({...p,lineItems:eligible},{uid:user.id,product:PRODUCT,now:now()});
   if(!plan)return result('RECEIPT_REJECTED',422);
   const claim=await fetcher(PROJECT+'/rest/v1/rpc/play_receipt_release_qa_claim',{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json'},
    body:JSON.stringify({subject:user.id,receipt_hash:await hash('play:test:'+PACKAGE+':'+body.purchase_token),sku:PRODUCT,valid_until:new Date(plan.expiresAt).toISOString()}),redirect:'error',signal:AbortSignal.timeout(7000)});
   if(!claim.ok)return down();
   if(await claim.json()!==true)return result('OWNERSHIP_CONFLICT',409);
   return result('VERIFIED_TEST_ENTITLEMENT',200,{verified:true,environment:'test',expires_at:new Date(plan.expiresAt).toISOString()});
  }catch{return down();}
 };
}
