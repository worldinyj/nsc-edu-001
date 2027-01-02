import {execFile,execFileSync} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
// APPROVED_CASES_ONLY=true offers only reviewer-approved cases. Built-in demos stay drafts, so they disappear too.
export function approvedOnly(catalog,env=process.env,allowEmpty=false){
 const flag=env.APPROVED_CASES_ONLY;if(flag===undefined||flag===''||flag==='false')return catalog;if(flag!=='true')throw Error('APPROVED_CASES_ONLY must be true or false');
 const approved=catalog.filter(c=>c.status==='published');if(!approved.length&&!allowEmpty)throw Error('APPROVED_CASES_ONLY is set but no approved case exists');return approved;
}
export function loadCatalog(args=[]){
 const mode=process.env.CATALOG_MODE||'python';
 if(mode==='snapshot')return JSON.parse(readFileSync(new URL('../content/catalog.snapshot.json',import.meta.url),'utf8'));
 if(mode!=='python')throw Error('Invalid CATALOG_MODE');
 return JSON.parse(execFileSync('python3',[script,...args],options));
}
const script=fileURLToPath(new URL('../scripts/catalog.py',import.meta.url)),options={encoding:'utf8',maxBuffer:8*1024*1024,timeout:20000};
// Current cases for new sessions; running sessions keep their own copy. Reloads run one at a time, so the newest decision wins.
// Retiring the last approved case may leave an empty list, which is safer than still offering it.
export function liveCatalog(read=async()=>JSON.parse((await promisify(execFile)('python3',[script],options)).stdout),first=approvedOnly(loadCatalog())){
 let cases=first,tail=Promise.resolve();
 return {current:()=>cases,reload(){const job=tail.then(async()=>{cases=approvedOnly(await read(),process.env,true);});tail=job.catch(()=>{});return job;}};
}
