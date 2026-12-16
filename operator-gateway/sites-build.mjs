// Run with Node >=20 from a checkout of staging/operator-web-auth.
import {mkdir, readdir, readFile, writeFile, stat} from 'node:fs/promises';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
const [projectId,assetPath,buildPath]=process.argv.slice(2);
if(!projectId||!assetPath||!buildPath)throw Error('Usage: node sites-build.mjs SITE_PROJECT_ID PREPARED_PRIVATE_DIR SITE_OUTPUT_DIR');
const assets=resolve(assetPath),output=resolve(buildPath);
if(output===assets||output.startsWith(assets+'/')||assets.startsWith(output+'/'))throw Error('Asset and archive trees must remain separate');
await mkdir(output); // refuse to reuse output or accidentally ship a frontend directory
const manifest={};
async function walk(path=''){
 for(const item of (await readdir(join(assets,path),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
  if(!/^[-\w.]+$/.test(item.name)||item.name.startsWith('.'))throw Error('Unsafe asset name: '+item.name);
  const file=path+item.name;
  if(item.isDirectory()){await walk(file+'/');continue;}
  if(!item.isFile()||file==='sw.js'||file.endsWith('.webmanifest'))throw Error('Unexpected asset: '+file);
  const {size}=await stat(join(assets,file));
  if(size<1||size>10*1024*1024)throw Error('Invalid asset size: '+file);
  manifest[file]={size,sha:createHash('sha256').update(await readFile(join(assets,file))).digest('hex')};
 }
}
await walk();
if(!manifest['index.html'])throw Error('Missing prepared index');
const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');
const app=(await read('./worker.mjs')).replace('export default {async fetch', 'const gateway={async fetch');
const wrap=(await read('./sites-worker.mjs')).replace("import gateway from './worker.mjs';\n","");
await mkdir(join(output,'.openai'));await mkdir(join(output,'server'));
await writeFile(join(output,'.openai','hosting.json'),JSON.stringify({project_id:projectId,r2:'APP_BUCKET'},null,2)+'\n');
await writeFile(join(output,'server','index.js'),app+'\n'+wrap+'\nexport default sitesWorker('+JSON.stringify(manifest)+');\n');
console.log(Object.keys(manifest).length+' private assets hashed, not included in the Sites archive');
