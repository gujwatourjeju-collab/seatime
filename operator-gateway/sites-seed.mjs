// Read both secret values from inherited secret env; never print them or the request headers.
import {readdir,readFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
const [dest,path]=process.argv.slice(2);
const origin=new URL(dest);
const service=process.env.SITES_PRIVATE_ACCESS,seed=process.env.SITES_BOOTSTRAP_TOKEN;
if(origin.protocol!=='https:'||origin.pathname!=='/'||origin.search||origin.hash||origin.username||origin.password||!service||!/^[-\w]{43}$/.test(seed??''))throw Error('Require exact owner-private HTTPS Site origin, Sites bypass token and bootstrap secret');
let count=0;
async function upload(prefix=''){
 for(const e of await readdir(join(resolve(path),prefix),{withFileTypes:true})){
  if(!/^[-\w.]+$/.test(e.name)||e.name.startsWith('.'))throw Error('Unsafe filename');
  const key=prefix+e.name;
  if(e.isDirectory()){await upload(key+'/');continue;}
  if(!e.isFile())throw Error('Asset is not a regular file');
  const body=await readFile(join(resolve(path),key));
  const res=await fetch(new URL('/__operator_private_seed/'+key,origin),{method:'PUT',redirect:'error',body,headers:{'OAI-Sites-Authorization':'Bearer '+service,'X-Badang-Seed':seed,'Content-Length':String(body.length)},signal:AbortSignal.timeout(30000)});
  if(![201,204].includes(res.status))throw Error('Import halted at '+key+' (HTTP '+res.status+')');
  count++;
 }
}
await upload();
console.log('Private assets verified: '+count+'; remove SITES_BOOTSTRAP_TOKEN and redeploy.');
