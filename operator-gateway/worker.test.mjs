import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from './worker.mjs';
const origin='https://ops.example.test', owner='11111111-2222-4333-8444-555555555555', outsider='66666666-7777-4888-9999-aaaaaaaaaaaa';
const secret=Buffer.alloc(32,1).toString('base64url');
let reads=0;
const env={ORIGIN:origin,ADMIN_USER_IDS:owner,SESSION_KEY:secret,SUPABASE_PUBLISHABLE_KEY:'public-test',APP_BUCKET:{get:async path=>{reads++;return {body:path};}}};
const req=(path,o)=>new Request(origin+path,o);
const noBackend=()=>{throw Error('unexpected auth API call')};
const first=r=>r.headers.getSetCookie()[0].split(';')[0];
const start=p=>req('/operator/start',{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:'provider='+p});
async function flow(userId,provider='google'){
 const r=await handle(start(provider),env,noBackend),pk=first(r);
 const auth=new URL(r.headers.get('location'));
 assert.equal(auth.hostname,'raykkfvchlfsjtlkbpji.supabase.co');
 assert.equal(auth.pathname,'/auth/v1/authorize');
 assert.equal(auth.searchParams.get('redirect_to'),origin+'/operator/callback');
 assert.equal(auth.searchParams.get('provider'),provider);
 const mock=async (url,opt)=>{
  if(url.includes('grant_type=pkce')){
   const body=JSON.parse(opt.body);
   assert.match(body.code_verifier,/^[\w-]{43}$/);
   assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.code_verifier))).toString('base64url'),auth.searchParams.get('code_challenge'));
   return Response.json({access_token:'mock-token',refresh_token:'mock-refresh',expires_in:3600});
  }
  assert.equal(opt.headers.Authorization,'Bearer mock-token');
  return Response.json({id:userId});
 };
 const r2=await handle(req('/operator/callback?code=mock-code',{headers:{Cookie:pk}}),env,mock);
 return {r2,mock};
}
test('default closed before any object read; direct asset alias denied',async()=>{
 assert.equal((await handle(req('/seatime/'),env,noBackend)).status,303);
 assert.equal((await handle(req('/seatime/assets/private.png'),env,noBackend)).status,401);
 assert.equal((await handle(req('/assets/private.png'),env,noBackend)).status,404);
 assert.equal((await handle(req('/seatime/'),{...env,ADMIN_USER_IDS:''},noBackend)).status,503);
 assert.equal(reads,0);
});
test('Google and Apple PKCE start; no external redirect injection',async()=>{
 for(const p of ['google','apple']){
  const x=await handle(start(p),env,noBackend);
  assert.equal(new URL(x.headers.get('location')).searchParams.get('provider'),p);
  assert.match(first(x),/^__Host-badang-pkce=/);
  assert.match(x.headers.get('set-cookie'),/HttpOnly; SameSite=Lax/);
 }
 assert.equal((await handle(start('evil'),env,noBackend)).status,400);
 assert.equal((await handle(req('/operator/start',{method:'POST',headers:{Origin:'https://untrusted.example'}}),env,noBackend)).status,403);
});
test('authenticated non-operator is denied without private bytes',async()=>{
 const {r2}=await flow(outsider,'apple');assert.match(r2.headers.get('location'),/login/);assert(!r2.headers.getSetCookie().some(v=>v.startsWith('__Host-badang-operator=')&&!v.startsWith('__Host-badang-operator=;')));
});
test('verified owner gets shell/assets; cookies alone cannot change users or leak token cross-origin',async()=>{
 const {r2,mock}=await flow(owner);assert.equal(r2.headers.get('location'),'/seatime/');
 const k=r2.headers.getSetCookie()[1].split(';')[0],headers={Cookie:k};
 const shell=await handle(req('/seatime/',{headers}),env,mock);assert.equal(await shell.text(),'app/index.html');assert.equal(shell.headers.get('cache-control'),'private, no-store');
 const art=await handle(req('/seatime/assets/private.png',{headers}),env,noBackend);assert.equal(await art.text(),'app/assets/private.png');
 assert.equal((await handle(req('/seatime/sw.js',{headers}),env,noBackend)).status,404);
 assert.equal((await handle(req('/seatime/__session',{headers}),env,mock)).status,403);
 const s=await handle(req('/seatime/__session',{headers:{...headers,'Sec-Fetch-Site':'same-origin','X-Badang-Operator':'1'}}),env,mock);assert.equal((await s.json()).access_token,'mock-token');
 assert.equal((await handle(req('/seatime/',{headers}),{...env,ADMIN_USER_IDS:outsider},noBackend)).status,303);
 const t=k.replace(/=.*/,v=>v.slice(0,-4)+'aaaa');
 assert.equal((await handle(req('/seatime/assets/private.png',{headers:{Cookie:t}}),env,noBackend)).status,401);
 const out=await handle(req('/operator/logout',{method:'POST',headers:{...headers,Origin:origin}}),env,noBackend);
 assert.match(out.headers.getSetCookie()[0],/Max-Age=0/);
});
