// Public files: read once at start, then served compressed with an ETag so phones re-download nothing on reload.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json; charset=utf-8',svg:'image/svg+xml'};
const ROUTES={'/':'index.html','/projector':'index.html','/guide':'guide.html','/admin':'admin.html','/coverage':'coverage.html','/favicon.ico':'icon.svg'};
for(const name of ['app.js','auth.js','firebase-client.js','style.css','guide.js','admin.js','content-inspect.js','coverage.js','aggregate-core.mjs','coverage-attributes.json','icon.svg'])ROUTES['/'+name]=name;
export const acceptsGzip=req=>/\bgzip\b(?!\s*;\s*q=0(?:\.0*)?(?:\s*,|\s*$))/.test(String(req.headers['accept-encoding']??''));
// Phones ask for the lesson state every second; late in a long lesson it is about 9 KB, or 2 KB compressed.
export function sendJson(req,res,value){
 let body=Buffer.from(JSON.stringify(value));res.setHeader('Content-Type','application/json; charset=utf-8');
 // Only GET answers: replies that carry a new token (create, join, resume, projector) are POST and stay uncompressed.
 if(req.method==='GET'&&body.length>1400){res.setHeader('Vary','Accept-Encoding');if(acceptsGzip(req)){body=gzipSync(body,{level:1});res.setHeader('Content-Encoding','gzip');}}
 res.setHeader('Content-Length',body.length);res.end(body);
}
function load(name,root){
 let body;try{body=readFileSync(new URL(name,root));}catch(e){if(e.code==='ENOENT'&&name==='firebase-client.js')return null;throw e;}
 return {type:TYPES[name.split('.').pop()],body,gzip:gzipSync(body),etag:`"${createHash('sha256').update(body).digest('base64url').slice(0,22)}"`};
}
export function staticFiles(root=new URL('../public/',import.meta.url)){
 const loaded=new Map();for(const name of new Set([...Object.values(ROUTES),'404.html']))loaded.set(name,load(name,root));
 function send(req,res,name,status=200){
  const f=loaded.get(name);if(!f)return false;
  res.setHeader('Content-Type',f.type);res.setHeader('Vary','Accept-Encoding');
  if(status===200){res.setHeader('Cache-Control','no-cache');res.setHeader('ETag',f.etag);
   // A compressing proxy may weaken the tag (W/"..."); the content hash is still the same file.
   if(String(req.headers['if-none-match']??'').split(',').some(t=>t.trim().replace(/^W\//,'')===f.etag)){res.statusCode=304;res.end();return true;}}
  const zipped=acceptsGzip(req);
  const body=zipped?f.gzip:f.body;if(zipped)res.setHeader('Content-Encoding','gzip');
  res.statusCode=status;res.setHeader('Content-Length',body.length);res.end(req.method==='HEAD'?undefined:body);return true;
 }
 return {serve:(req,res,path)=>Object.hasOwn(ROUTES,path)&&send(req,res,ROUTES[path]),notFound:(req,res)=>send(req,res,'404.html',404)};
}
