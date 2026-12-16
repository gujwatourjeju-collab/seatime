// Build a staging-only copy of the existing /seatime/ shell. No source mutations.
import {readFile,writeFile,cp,mkdir,stat} from 'node:fs/promises';
import {resolve} from 'node:path';
const root=resolve(new URL('..',import.meta.url).pathname);
const output=resolve(process.argv[2]??'operator-gateway/dist');
if(output===root)throw Error('Build destination must be separate from repository.');
try{await stat(output);throw Error('Select an empty, not-yet-created build path.');}catch(e){if(e.code!=='ENOENT')throw e;}
let html=await readFile(resolve(root,'index.html'),'utf8');
function one(search,replacement){
 if(html.split(search).length!==2)throw Error('Source changed: '+search.slice(0,55));
 html=html.replace(search,replacement);
}
one("const supabaseClient=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);", `const supabaseClient=supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:false}});
const operatorSignOut=()=>{const form=document.createElement('form');form.method='POST';form.action='/operator/logout';document.body.append(form);form.submit();};
const operatorReady=fetch('/seatime/__session',{headers:{'X-Badang-Operator':'1'},credentials:'same-origin',cache:'no-store'})
 .then(r=>{if(!r.ok)throw Error('Operator session unavailable');return r.json();})
 .then(pair=>supabaseClient.auth.setSession(pair)).then(result=>{if(result.error||!result.data?.session)throw Error('Operator session unavailable');})
 .catch(()=>location.replace('/operator/login?retry=1'));`);
one("if('serviceWorker' in navigator){\n  // The next explicit navigation", "if(false){\n  // The next explicit navigation");
one("  if(!confirm('로그아웃할까요?'))return;\n  supabaseClient.auth.signOut().then(()=>{","  if(!confirm('로그아웃할까요?'))return;\n  operatorSignOut();\n  /* protected app exits here */ if(false) supabaseClient.auth.signOut().then(()=>{");
one("supabaseClient.auth.getSession().then(({data:{session}})=>{","operatorReady.then(()=>supabaseClient.auth.getSession()).then(({data:{session}})=>{");
html=html.replace(/<script\s+async\s+src="https:\/\/pagead2\.googlesyndication\.com\/[^"]+"[^>]*><\/script>/gi,'');
if(html.includes('pagead2.googlesyndication.com'))throw Error('Unexpected third-party ad exec path');
html=html.replace(/<link[^>]+rel="manifest"[^>]*>/gi,'');
await mkdir(output,{recursive:true});
await writeFile(resolve(output,'index.html'),html);
for(const path of ['assets','logo.png','icon-192.png','icon-512.png','icon-maskable.png','tide-backup.json','privacy.html','support.html']){
 await cp(resolve(root,path),resolve(output,path),{recursive:true});
}
console.log('Operator build generated; no SW, no ad script, no public copy written.');
