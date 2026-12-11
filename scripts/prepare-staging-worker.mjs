import {cp, mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {extname,join} from 'node:path';
import {createHash} from 'node:crypto';

const localTest=process.argv.includes('--local-test');
if(!localTest){
 const project=JSON.parse(await readFile('.openai/hosting.json','utf8'));
 if(!project.project_id||'static' in project||project.d1!=='DB')throw new Error('Staging must use its Worker manifest and private D1 binding');
}
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const assets={};
async function walk(path,prefix=''){
 for(const entry of await readdir(path,{withFileTypes:true})){
  const file=join(path,entry.name),name=prefix+'/'+entry.name;
  if(entry.isDirectory()){if(name==='/assets')await walk(file,name);continue;}
  const type=types[extname(name)];
  if(type&&(name==='/index.html'||name.startsWith('/assets/'))) assets[name]={type,encoded:(await readFile(file)).toString('base64')};
 }
}
await walk('dist');
if(!assets['/index.html']||Object.keys(assets).length<2)throw new Error('Missing Chord frontend build');
await mkdir('dist/server',{recursive:true});
if(!localTest){
 await mkdir('dist/.openai',{recursive:true});
 await cp('.openai/hosting.json','dist/.openai/hosting.json');
}
await cp('drizzle','dist/drizzle',{recursive:true});
const html=Buffer.from(assets['/index.html'].encoded,'base64').toString('utf8');
const scriptHashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!/(?:^|\s)src\s*=/.test(m[1])&&m[2].length>0)
 .map(m=>"'sha256-"+createHash('sha256').update(m[2]).digest('base64')+"'");
if(scriptHashes.length!==1)throw new Error('Unexpected inline script count; review before deployment');
const template=(await readFile('server/native-wakes.js','utf8'))+'\n'+(await readFile('server/staging-worker.js','utf8'));
await writeFile('dist/server/index.js', 'const WEB=' + JSON.stringify(assets) + ';\nconst SCRIPT_HASHES=' + JSON.stringify(scriptHashes) + ';\n' + template);
console.log('Prepared private Chord staging worker with',Object.keys(assets).length,'embedded web assets.');
