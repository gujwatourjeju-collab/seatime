const BASE='/seatime/', AUTH='/operator/', SESSION='__Host-badang-operator', PKCE='__Host-badang-pkce';
const CALLBACK='/auth/callback';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=a=>btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));
const rng=n=>crypto.getRandomValues(new Uint8Array(n));
const now=()=>Math.floor(Date.now()/1000);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const safeHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'};
function resp(body,status=200,type='text/plain; charset=utf-8',cookies=[]){
 const h=new Headers({...safeHeaders,'Content-Type':type});
 for(const c of cookies)h.append('Set-Cookie',c);
 return new Response(body,{status,headers:h});
}
function go(where,cookies=[]){
 const h=new Headers({...safeHeaders,Location:where});
 for(const v of cookies)h.append('Set-Cookie',v);
 return new Response(null,{status:303,headers:h});
}
const cookie=(k,v,t)=>`${k}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${t}`;
const clear=k=>cookie(k,'',0);
function fromCookie(r,k){
 const ss=r.headers.get('cookie')?.split(';').map(x=>x.trim()).filter(x=>x.startsWith(k+'='))??[];
 return ss.length===1?ss[0].slice(k.length+1):'';
}
function config(env,u){
 let base;
 try{base=new URL(env.ORIGIN);}catch{return null;}
 const users=(env.ADMIN_USER_IDS??'').toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
 if(base.origin!==u.origin||base.protocol!=='https:'||base.pathname!=='/'||base.search||base.hash||!users.length||
    users.some(x=>!uuid.test(x))||!env.APP_BUCKET||!env.SUPABASE_PUBLISHABLE_KEY||!/^[-\w]{43}$/.test(env.SESSION_KEY??''))return null;
 const key=un64(env.SESSION_KEY);
 return key.length===32?{users:new Set(users),key,origin:base.origin,api:env.SUPABASE_PUBLISHABLE_KEY}:null;
}
const SUPA='https://raykkfvchlfsjtlkbpji.supabase.co/auth/v1/';
async function key(c){return crypto.subtle.importKey('raw',c.key,'AES-GCM',false,['encrypt','decrypt']);}
async function seal(c,name,v){
 const iv=rng(12),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(name)},await key(c),enc.encode(JSON.stringify(v)));
 return b64(iv)+'.'+b64(new Uint8Array(cipher));
}
async function open(c,name,v){
 try{
  if(!/^[-\w]{16}\.[-\w]{1,3900}$/.test(v))return null;
  const [a,b]=v.split('.'),plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(a),additionalData:enc.encode(name)},await key(c),un64(b));
  const data=JSON.parse(dec.decode(plain));return data.exp>now()?data:null;
 }catch{return null;}
}
async function api(c,path,{body,access,fetcher}){
 const r=await fetcher(SUPA+path,{method:body?'POST':'GET',headers:{apikey:c.api,...(access?{Authorization:'Bearer '+access}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(8000)});
 return r.ok?await r.json():null;
}
function login(failed=false){
 return resp(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>바당때 운영자</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#102b39;color:#f7fbfd;font:16px system-ui}main{width:min(340px,85vw)}button{display:block;width:100%;margin:12px 0;padding:15px;background:#e6f3f7;color:#102b39;border:0;border-radius:12px;font:inherit}p{color:#bedbe2}</style><main><h1>바당때 운영자</h1><p>${failed?'로그인을 확인하지 못했습니다. 권한이 있는 계정으로 다시 시도해 주세요.':'운영자 계정으로 로그인해 주세요.'}</p><form method="post" action="/operator/start"><button name="provider" value="google">Google로 계속</button><button name="provider" value="apple">Apple로 계속</button></form></main>`,200,'text/html; charset=utf-8');
}
const MIME={'html':'text/html; charset=utf-8','js':'text/javascript; charset=utf-8','mjs':'text/javascript; charset=utf-8','css':'text/css; charset=utf-8','json':'application/json','svg':'image/svg+xml','png':'image/png','jpg':'image/jpeg','jpeg':'image/jpeg','webp':'image/webp','woff2':'font/woff2','ico':'image/x-icon','txt':'text/plain; charset=utf-8','wasm':'application/wasm','mp4':'video/mp4'};
export async function handle(req,env,fetcher=fetch){
 const u=new URL(req.url),p=u.pathname,c=config(env,u);
 if(!c)return resp('운영자 접속을 설정 중입니다.',503);
 if(!['GET','HEAD','POST'].includes(req.method))return resp('요청을 처리할 수 없습니다.',405);
 if(p===AUTH+'start'&&req.method==='POST'){
  if(req.headers.get('origin')!==c.origin||!req.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded'))return resp('잘못된 요청입니다.',403);
  if(Number(req.headers.get('content-length'))>512)return resp('잘못된 요청입니다.',413);
  const body=await req.text();if(body.length>512)return resp('잘못된 요청입니다.',413);
  const provider=new URLSearchParams(body).get('provider');
  if(!['google','apple'].includes(provider))return resp('잘못된 요청입니다.',400);
  const verifier=b64(rng(32)),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
  const loc=new URL('authorize',SUPA);loc.search=new URLSearchParams({provider,redirect_to:c.origin+CALLBACK,code_challenge:challenge,code_challenge_method:'s256'});
  return go(loc.toString(),[cookie(PKCE,await seal(c,PKCE,{verifier,exp:now()+600}),600)]);
 }
 if(p===CALLBACK&&req.method==='GET'){
  const flow=await open(c,PKCE,fromCookie(req,PKCE)),code=u.searchParams.get('code');
  const deny=()=>go(AUTH+'login?retry=1',[clear(PKCE),clear(SESSION)]);
  if(!flow||!code||code.length>512||u.searchParams.has('error'))return deny();
  const tokens=await api(c,'token?grant_type=pkce',{body:{auth_code:code,code_verifier:flow.verifier},fetcher}).catch(()=>null);
  if(!tokens?.access_token||!tokens?.refresh_token)return deny();
  const user=await api(c,'user',{access:tokens.access_token,fetcher}).catch(()=>null);
  if(typeof user?.id!=='string'||!c.users.has(user.id.toLowerCase()))return deny();
  const ttl=Math.min(900,Math.floor(Number(tokens.expires_in))-20);
  if(!Number.isFinite(ttl)||ttl<1)return deny();
  const value=await seal(c,SESSION,{uid:user.id.toLowerCase(),at:tokens.access_token,rt:tokens.refresh_token,exp:now()+ttl});
  return value.length>3800?deny():go(BASE,[clear(PKCE),cookie(SESSION,value,ttl)]);
 }
 if(p===AUTH+'login'&&req.method==='GET')return login(u.searchParams.has('retry'));
 if(p===AUTH+'logout'&&req.method==='POST'){
  if(req.headers.get('origin')!==c.origin)return resp('잘못된 요청입니다.',403);
  return go(AUTH+'login',[clear(SESSION),clear(PKCE)]);
 }
 if(req.method==='POST')return resp('요청을 처리할 수 없습니다.',405);
 if(p==='/')return go(BASE);
 if(!p.startsWith(BASE))return resp('찾을 수 없습니다.',404);
 // Gate before reading private assets. Only fixed safe keys are mapped to storage.
 let path;
 try{path=decodeURIComponent(p.slice(BASE.length))||'index.html';}catch{return resp('찾을 수 없습니다.',404);}
 if(!/^[-\w./]+$/.test(path)||path.split('/').some(x=>!x||x.startsWith('.'))||path==='sw.js')return resp('찾을 수 없습니다.',404);
 const session=await open(c,SESSION,fromCookie(req,SESSION));
 if(!session||!c.users.has(session.uid))return path==='index.html'?go(AUTH+'login',[clear(SESSION)]):resp('운영자 로그인이 필요합니다.',401);
 if(path==='index.html'||path==='__session'){
  const user=await api(c,'user',{access:session.at,fetcher}).catch(()=>null);
  if(user?.id?.toLowerCase()!==session.uid)return path==='index.html'?go(AUTH+'login',[clear(SESSION)]):resp('운영자 로그인이 필요합니다.',401,'text/plain; charset=utf-8',[clear(SESSION)]);
  if(path==='__session'){
   if(req.method!=='GET'||req.headers.get('sec-fetch-site')!=='same-origin'||req.headers.get('x-badang-operator')!=='1')return resp('잘못된 요청입니다.',403);
   return resp(JSON.stringify({access_token:session.at,refresh_token:session.rt} ),200,'application/json');
  }
 }
 const ext=path.split('.').pop().toLowerCase();
 if(!MIME[ext])return resp('찾을 수 없습니다.',404);
 const obj=await env.APP_BUCKET.get('app/'+path);
 if(!obj)return resp('찾을 수 없습니다.',404);
 return resp(req.method==='HEAD'?null:obj.body,200,MIME[ext]);
}
export default {async fetch(req,env){try{return await handle(req,env);}catch{return resp('운영자 접속을 확인하지 못했습니다.',503);}}};
