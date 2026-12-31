// Preserve UTF-8 across network chunk boundaries and bound bytes before parsing.
const bad=(message,status)=>Object.assign(Error(message),{status});
export function bearer(value){return typeof value==='string'?/^Bearer ([^\s]+)$/i.exec(value)?.[1]:undefined;}
export async function readJson(stream,maxBytes){
 const chunks=[];let size=0;
 for await(const chunk of stream){const bytes=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);size+=bytes.length;if(size>maxBytes)throw bad('요청 크기 초과',413);chunks.push(bytes);}
 try{const text=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));const value=JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value))throw Error();return value;}catch{throw bad('JSON 오류',400);}
}
