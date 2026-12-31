// Read-only diagnostic. No repair, deletion or content output.
import {lstatSync} from 'node:fs';
import {fileStore} from '../src/store.mjs';
const [dir,code]=process.argv.slice(2);
try{if(!dir||!/^\d{6}$/.test(code??''))throw Error();if(!lstatSync(dir).isDirectory())throw Error();const store=fileStore(dir);const result=await store.run(code,s=>({result:s?{status:'valid',expired:s.room.expires<=Date.now()}:{status:'missing'}}));console.log(JSON.stringify(result));if(result.status!=='valid')process.exitCode=2;}catch{console.log(JSON.stringify({status:'unavailable',notice:'Check permissions or snapshot integrity; no data changed.'}));process.exitCode=2;}
