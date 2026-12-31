import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
export function loadCatalog(){
 const mode=process.env.CATALOG_MODE||'python';
 if(mode==='snapshot')return JSON.parse(readFileSync(new URL('../content/catalog.snapshot.json',import.meta.url),'utf8'));
 if(mode!=='python')throw Error('Invalid CATALOG_MODE');
 return JSON.parse(execFileSync('python3',[fileURLToPath(new URL('../scripts/catalog.py',import.meta.url))],{encoding:'utf8',maxBuffer:8*1024*1024,timeout:20000}));
}
