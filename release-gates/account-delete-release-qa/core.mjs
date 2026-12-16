import {appleRevocation} from './apple-revocation.mjs';
const PROJECT='https://zvpyqqrtljiuoswchlfu.supabase.co';
const BUCKET='account-delete-qa';
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const response=(code,status,more={})=>Response.json({code,...more},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const unavailable=()=>response('UNAVAILABLE',503);
function sessionId(access){
 try{
  const pieces=access.split('.');
  if(pieces.length!==3)return null;
  const payload=pieces[1].replace(/-/g,'+').replace(/_/g,'/');
  const s=JSON.parse(atob(payload)).session_id;
  return typeof s==='string'&&uuid.test(s)?s:null;
 }catch{return null;}
}
export function accountDelete(config,fetcher=fetch){
 const {url,enabled,fixtureUid,apiKey,serviceKey}=config;
 const apple=appleRevocation(config.apple,fetcher);
 return async req=>{
  if(url!==PROJECT||enabled!=='isolated-fixture-v1'||typeof fixtureUid!=='string'||!uuid.test(fixtureUid)||!apiKey||!serviceKey)return unavailable();
  if(req.method!=='POST')return response('METHOD',405);
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return response('FORMAT',415);
  const access=req.headers.get('authorization')?.match(/^Bearer ([\w.-]{20,8192})$/i)?.[1],sid=access?sessionId(access):null;
  if(!sid)return response('AUTH_REQUIRED',401);
  const call=(path,key,token,method='GET',body)=>{
   const JSONbody=body===undefined?{}:{body:JSON.stringify(body),headers:{apikey:key,Authorization:'Bearer '+token,'Content-Type':'application/json'}};
   return fetcher(url+path,{method,headers:{apikey:key,Authorization:'Bearer '+token},...JSONbody,redirect:'error',signal:AbortSignal.timeout(8000)});
  };
  const service=(path,method,body)=>call(path,serviceKey,serviceKey,method,body);
  try{
   const body=req.body?.getReader();if(!body)return response('CONFIRMATION_REQUIRED',400);
   const buffer=new Uint8Array(768);let len=0;
   for(;;){const {done,value}=await body.read();if(done)break;if(len+value.length>buffer.length){await body.cancel();return response('FORMAT',413);}buffer.set(value,len);len+=value.length;}
   let input;try{input=JSON.parse(new TextDecoder().decode(buffer.subarray(0,len)));}catch{return response('CONFIRMATION_REQUIRED',400);}
   const wantsChallenge=input?.action==='APPLE_CHALLENGE'&&Object.keys(input).length===1;
   const appleDelete=input?.confirm==='DELETE_ACCOUNT'&&typeof input.apple_challenge==='string'&&typeof input.apple_code==='string'&&Object.keys(input).length===3;
   const plainDelete=input?.confirm==='DELETE_ACCOUNT'&&Object.keys(input).length===1;
   if(!wantsChallenge&&!appleDelete&&!plainDelete)return response('CONFIRMATION_REQUIRED',400);
   // GoTrue validates the JWT before a decoded session ID is used; a separate RPC checks its live owner and age.
   const verified=await call('/auth/v1/user',apiKey,access);
   if(verified.status===401||verified.status===403)return response('AUTH_REQUIRED',401);
   if(!verified.ok)return unavailable();
   const user=await verified.json(),uid=user.id;
   if(uid!==fixtureUid||user.app_metadata?.account_delete_qa!==true)return response('FIXTURE_ONLY',403);
   const identities=user.identities?.map?.(x=>x?.provider),providers=user.app_metadata?.providers;
   if(!Array.isArray(identities)||!identities.length||!Array.isArray(providers)||!providers.length)return unavailable();
   const appleLinked=[...identities,...providers,user.app_metadata?.provider].includes('apple');
   if([...identities,...providers].some(x=>x!=='email'&&x!=='apple'))return response('FIXTURE_ONLY',403);
   if(appleLinked&&(!apple||(!appleDelete&&!wantsChallenge)))return response('APPLE_REVOCATION_REQUIRED',409);
   if(!appleLinked&&!plainDelete)return response('CONFIRMATION_REQUIRED',400);
   const manifest=async ()=>{
    const r=await service('/rest/v1/rpc/account_delete_release_qa_manifest','POST',{target:uid,session_id:sid});
    if(!r.ok)throw Error('manifest unavailable');return r.json();
   };
   const rows=await manifest();
   if(rows===null)return response('RECENT_AUTH_REQUIRED',403);
   if(!Array.isArray(rows)||rows.length>50)return unavailable();
   const nameRx=new RegExp('^'+uid+'/[a-zA-Z0-9_-]{1,100}\\.[a-zA-Z0-9]{1,12}$');
   const seen=new Set();
   for(const row of rows){
    if(row?.bucket_id!==BUCKET||row.owner_id!==uid||(row.owner!==null&&row.owner!==uid)||typeof row.name!=='string'||!nameRx.test(row.name)||seen.has(row.name))return response('STORAGE_OWNERSHIP_UNRESOLVED',409);
    seen.add(row.name);
   }
   // Resolve Apple ownership and token revocation after all read-only checks but before any mutation.
   if(wantsChallenge){
    const issued=await apple.issue(user,sid);
    return issued?response('APPLE_CHALLENGE',200,issued):response('APPLE_REVOCATION_REQUIRED',409);
   }
   if(appleLinked&&!await apple.revoke({user,sid,challenge:input.apple_challenge,code:input.apple_code}))return response('APPLE_REVOCATION_FAILED',409);
   if(seen.size){
    const rm=await service('/storage/v1/object/'+BUCKET,'DELETE',{prefixes:[...seen]});if(!rm.ok)return unavailable();
    const remaining=await manifest();if(!Array.isArray(remaining)||remaining.length)return unavailable();
   }
   const deleted=await service('/auth/v1/admin/users/'+uid,'DELETE',{should_soft_delete:false});
   if(!deleted.ok)return unavailable();
   return response('DELETED',200,{deleted:true});
  }catch{return unavailable();}
 };
}
