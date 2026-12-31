import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {summarize as core} from '../public/aggregate-core.mjs';
const attrs=JSON.parse(readFileSync(new URL('../content/attributes.json',import.meta.url),'utf8'));
export const summarize=records=>core(records,attrs);
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{const files=process.argv.slice(2);if(!files.length)throw Error('Provide one or more aggregate JSON files');console.log(JSON.stringify(summarize(files.map(f=>JSON.parse(readFileSync(f,'utf8')))),null,2));}catch(e){console.error('Aggregate input rejected: '+e.message);process.exitCode=1;}}
