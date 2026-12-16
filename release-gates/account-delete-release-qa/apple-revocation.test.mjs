import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,createSign,verify,randomBytes} from 'node:crypto';
import {appleRevocation} from './apple-revocation.mjs';
import {accountDelete} from './core.mjs';
const apple='https://appleid.apple.com',origin='https://zvpyqqrtljiuoswchlfu.supabase.co', clientId='com.badangttae.app';
const uuid='11111111-1111-4444-aaaa-111111111111', sid='33333333-3333-4444-aaaa-333333333333';
const now=Math.floor(Date.now()/1000), code='mock.apple.credential', sub='mock-apple-sub';
const signer=generateKeyPairSync('ec',{namedCurve:'prime256v1'}), appleSigner=generateKeyPairSync('rsa',{modulusLength:2048});
const jwk={...appleSigner.publicKey.export({format:'jwk'}),kid:'mockAppleKey',alg:'RS256',use:'sig'};
const cfg={mode:'apple-revoke-fixture-v1',clientId,teamId:'AB1234CDEF',keyId:'AA1234CDEF',signingKey:signer.privateKey.export({format:'pem',type:'pkcs8'}).toString(),challengeKey:randomBytes(32).toString('base64url')};
const user={id:uuid,app_metadata:{account_delete_qa:true,providers:['email','apple']},identities:[{provider:'email'},{provider:'apple',provider_id:sub,identity_data:{sub}}]};
const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
function token(claim,invalidSignature=false){
 const t=encode({kid:jwk.kid,alg:'RS256'})+'.'+encode(claim);
 return t+'.'+(invalidSignature?randomBytes(256):createSign('RSA-SHA256').update(t).sign(appleSigner.privateKey)).toString('base64url');
}
function network(opts={}){
 const seen=[];
 const f=async(url,o)=>{
  seen.push(url);
  if(url===origin+'/auth/v1/user')return Response.json(user);
  if(url.endsWith('_manifest'))return Response.json([]);
  if(url===origin+'/auth/v1/admin/users/'+uuid)return Response.json({});
  if(url===apple+'/auth/token'){
   assert.equal(o.body.get('code'),code);
   assert.equal(o.body.get('client_id'),clientId);
   assert.equal(o.body.get('grant_type'),'authorization_code');
   const [head,pay,sig]=o.body.get('client_secret').split('.');
   assert.equal(JSON.parse(Buffer.from(head,'base64url')).alg,'ES256');
   assert.equal(JSON.parse(Buffer.from(pay,'base64url')).sub,clientId);
   assert(verify('sha256',Buffer.from(head+'.'+pay),{key:signer.publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')));
   return Response.json({id_token:token({iss:apple,aud:clientId,exp:now+120,iat:now,sub,nonce:opts.nonce,...opts.claim},opts.badSignature),
    ...(opts.accessOnly?{access_token:'mock-apple-access-token'}:{refresh_token:'mock-apple-refresh-token'})}, {status:opts.tokenStatus??200});
  }
  if(url===apple+'/auth/keys')return Response.json({keys:[jwk]});
  if(url===apple+'/auth/revoke'){
   assert.equal(o.body.get('token'),opts.accessOnly?'mock-apple-access-token':'mock-apple-refresh-token');
   assert.equal(o.body.get('token_type_hint'),opts.accessOnly?'access_token':'refresh_token');
   return new Response(null,{status:opts.revokeStatus??200});
  }
  throw Error('unexpected call');
 };
 return {seen,f};
}
test('challenge bound to UID, session and expiry before Apple calls; unresolved provider identity fails closed',async()=>{
 const n=network(),a=appleRevocation(cfg,n.f,()=>now*1000);
 assert.equal(appleRevocation({...cfg,signingKey:''}),null);
 const issued=await a.issue(user,sid);
 assert.match(issued.nonce,/^[0-9a-f]{64}$/);
 assert.equal(await a.revoke({user,sid:'other',challenge:issued.challenge,code}),false);
 const late=appleRevocation(cfg,n.f,()=>now*1000+181000);
 assert.equal(await late.revoke({user,sid,challenge:issued.challenge,code}),false);
 const ambiguous={...user,identities:[...user.identities,{provider:'apple',provider_id:'other'}]};
 assert.equal(await a.issue(ambiguous,sid),null);
 assert.deepEqual(n.seen,[]);
});
test('Apple code exchange failures or wrong sub/nonce/audience/signature never reach revoke',async()=>{
 for(const base of [{claim:{sub:'other'}},{claim:{nonce:'bad'}},{claim:{aud:'other'}},{badSignature:true},{tokenStatus:400}]){
  const opts={...base},n=network(opts),a=appleRevocation(cfg,n.f,()=>now*1000);
  const issued=await a.issue(user,sid);opts.nonce=issued.nonce;
  assert.equal(await a.revoke({user,sid,challenge:issued.challenge,code}),false);
  assert.equal(n.seen.includes(apple+'/auth/revoke'),false);
 }
});
test('only verified Apple tokens are revoked; refresh preferred, valid access accepted and upstream failure denied',async()=>{
 for(const opts of [{},{accessOnly:true},{revokeStatus:503}]){
  const n=network(opts),a=appleRevocation(cfg,n.f,()=>now*1000);
  const issued=await a.issue(user,sid);opts.nonce=issued.nonce;
  assert.equal(await a.revoke({user,sid,challenge:issued.challenge,code}),!opts.revokeStatus);
  assert.deepEqual(n.seen,[apple+'/auth/token',apple+'/auth/keys',apple+'/auth/revoke']);
 }
});
test('isolated handler checks live fixture first, refuses to delete on failed Apple revoke and reports success only after Auth delete',async()=>{
 for(const opts of [{},{revokeStatus:503}]){
  const n=network(opts);const fn=accountDelete({url:origin,enabled:'isolated-fixture-v1',fixtureUid:uuid,apiKey:'testApi',serviceKey:'testService',apple:cfg},n.f);
  const access='header.'+encode({session_id:sid})+'.testSignature';
  const req=body=>new Request(origin+'/functions/v1/account-delete-release-qa',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+access},body:JSON.stringify(body)});
  const challenge=await fn(req({action:'APPLE_CHALLENGE'}));assert.equal(challenge.status,200);
  const payload=await challenge.json();opts.nonce=payload.nonce;
  assert.equal(n.seen.length,2);
  const r=await fn(req({confirm:'DELETE_ACCOUNT',apple_challenge:payload.challenge,apple_code:code}));
  assert.equal(r.status,opts.revokeStatus?409:200);
  assert.equal(n.seen.includes(origin+'/auth/v1/admin/users/'+uuid),!opts.revokeStatus);
  const end=await r.json();assert.equal(end.deleted===true,!opts.revokeStatus);
 }
});
