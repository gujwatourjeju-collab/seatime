import gateway from './worker.mjs';
const SEC={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};
const answer=(status)=>new Response(null,{status,headers:SEC});
const sync='/__operator_private_seed/';
const max=10*1024*1024;
const valid=(value)=>typeof value==='string'&&/^[-\w]{43}$/.test(value);
async function digest(body){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',body)),x=>x.toString(16).padStart(2,'0')).join('');}
export function sitesWorker(manifest, fallback=gateway){
 return {async fetch(req,env){
  const url=new URL(req.url);
  if(!url.pathname.startsWith(sync))return fallback.fetch(req,env);
  try{
   const token=env.SITES_BOOTSTRAP_TOKEN, presented=req.headers.get('X-Badang-Seed');
   if(req.method!=='PUT'||!valid(token)||!valid(presented)||url.origin!==new URL(env.ORIGIN).origin||url.search)return answer(404);
   const [a,b]=await Promise.all([digest(new TextEncoder().encode(token)),digest(new TextEncoder().encode(presented))]);
   let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);
   if(diff)return answer(404);
   const file=url.pathname.slice(sync.length);
   if(!Object.hasOwn(manifest,file))return answer(404);
   const {size,sha}=manifest[file];
   if(size>max||Number(req.headers.get('content-length'))!==size||!req.body)return answer(413);
   const bytes=new Uint8Array(size),reader=req.body.getReader();let offset=0;
   for(;;){const {value,done}=await reader.read();if(done)break;if(offset+value.byteLength>size){await reader.cancel();return answer(413);}bytes.set(value,offset);offset+=value.byteLength;}
   if(offset!==size||await digest(bytes)!==sha)return answer(422);
   const bucket=env.APP_BUCKET;
   // Conditional create only. A second identical import is harmless; never replace a pre-existing object.
   if(await bucket.put('app/'+file,bytes,{onlyIf:{etagDoesNotMatch:'*'}}))return answer(201);
   const stored=await bucket.get('app/'+file);
   return stored&&await digest(await stored.arrayBuffer())===sha?answer(204):answer(409);
  }catch{return answer(503);}
 }};
}
