// Isolated native Apple reauthentication; provider URLs are never caller-controlled.
const ISS='https://appleid.apple.com';
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=x=>btoa(String.fromCharCode(...x)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=x=>Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-x.length%4)%4)),v=>v.charCodeAt(0));
const json=x=>JSON.parse(dec.decode(un64(x)));
const rand=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const safe=x=>typeof x==='string'&&/^[-._~A-Za-z0-9]+$/.test(x);
const hex=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),v=>v.toString(16).padStart(2,'0')).join('');
const clock=now=>Math.floor(now()/1000);
const body=(x)=>({method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(x),redirect:'error',signal:AbortSignal.timeout(7000)});
function parsedJWT(t){
 if(typeof t!=='string'||t.length>9000)return null;
 const p=t.split('.');if(p.length!==3||p.some(x=>!safe(x)))return null;
 return {head:json(p[0]),claims:json(p[1]),signed:enc.encode(p[0]+'.'+p[1]),signature:un64(p[2])};
}
function trustedSub(user){
 const ids=user.identities?.filter(x=>x?.provider==='apple')??[];
 if(ids.length!==1)return null;
 const a=ids[0], sub=a.identity_data?.sub??a.provider_id;
 if(a.provider_id&&a.identity_data?.sub&&a.provider_id!==a.identity_data.sub)return null;
 return typeof sub==='string'&&sub.length<=255&&safe(sub)?sub:null;
}
export function appleRevocation(config={},fetcher=fetch,now=Date.now){
 const {mode,clientId,teamId,keyId,signingKey,challengeKey}=config;
 if(mode!=='apple-revoke-fixture-v1'||clientId!=='com.badangttae.app'||!/^[A-Z0-9]{10}$/.test(teamId??'')||!/^[A-Z0-9]{10}$/.test(keyId??'')||
    typeof signingKey!=='string'||!/^-----BEGIN PRIVATE KEY-----[\s\S]+-----END PRIVATE KEY-----\s*$/.test(signingKey)||
    !/^[-_\w]{43}$/.test(challengeKey??''))return null;
 const hmac=()=>crypto.subtle.importKey('raw',un64(challengeKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const signClient=async()=>{
  const iat=clock(now), head=b64(enc.encode(JSON.stringify({alg:'ES256',kid:keyId,typ:'JWT'})));
  const cla=b64(enc.encode(JSON.stringify({iss:teamId,iat,exp:iat+180,aud:ISS,sub:clientId})));
  const raw=signingKey.replace(/-----\w+ PRIVATE KEY-----/g,'').replace(/\s/g,'');
  const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(raw),v=>v.charCodeAt(0)),{name:'ECDSA',namedCurve:'P-256'},false,['sign']);
  return head+'.'+cla+'.'+b64(new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(head+'.'+cla))));
 };
 return {
  async issue(user,sid){
   if(!trustedSub(user))return null;
   const nonce=rand(),exp=clock(now)+180;
   const sig=b64(new Uint8Array(await crypto.subtle.sign('HMAC',await hmac(),enc.encode(user.id+'.'+sid+'.'+nonce+'.'+exp))));
   return {challenge:nonce+'.'+exp+'.'+sig,nonce:await hex(nonce),expires_in:180};
  },
  async revoke({user,sid,challenge,code}){
   try{
    const sub=trustedSub(user);
    if(!sub||!safe(code)||code.length<16||code.length>512||typeof challenge!=='string'||!/^[-\w]{43}\.\d{10}\.[-\w]{43}$/.test(challenge))return false;
    const [nonce,stamp,sig]=challenge.split('.'),exp=+stamp, t=clock(now);
    if(exp<t||exp>t+180||!await crypto.subtle.verify('HMAC',await hmac(),un64(sig),enc.encode(user.id+'.'+sid+'.'+nonce+'.'+exp)))return false;
    const client_secret=await signClient();
    const tokenResponse=await fetcher(ISS+'/auth/token',body({client_id:clientId,client_secret,code,grant_type:'authorization_code'}));
    if(!tokenResponse.ok)return false;
    const tokens=await tokenResponse.json(), jwt=parsedJWT(tokens.id_token);
    if(!jwt||jwt.head?.alg!=='RS256'||!safe(jwt.head?.kid))return false;
    const c=jwt.claims,clockNow=clock(now);
    if(c?.iss!==ISS||c.aud!==clientId||c.sub!==sub||c.nonce!==await hex(nonce)||
       !Number.isInteger(c.exp)||c.exp<=clockNow||!Number.isInteger(c.iat)||c.iat<exp-210||c.iat>clockNow+30)return false;
    const keys=await fetcher(ISS+'/auth/keys',{redirect:'error',signal:AbortSignal.timeout(7000)});
    if(!keys.ok)return false;
    const set=await keys.json(), matches=Array.isArray(set.keys)?set.keys.filter(k=>k.kid===jwt.head.kid&&k.kty==='RSA'&&k.alg==='RS256'&&k.use==='sig'):[];
    if(matches.length!==1||typeof matches[0].n!=='string'||matches[0].n.length<342)return false;
    const pub=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
    if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pub,jwt.signature,jwt.signed))return false;
    const refresh=typeof tokens.refresh_token==='string'?tokens.refresh_token:null;
    const token=refresh??tokens.access_token;
    if(typeof token!=='string'||token.length<8||token.length>8192)return false;
    const revoked=await fetcher(ISS+'/auth/revoke',body({client_id:clientId,client_secret,token,token_type_hint:refresh?'refresh_token':'access_token'}));
    return revoked.status===200;
   }catch{return false;}
  }
 };
}
