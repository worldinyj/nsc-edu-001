// Entry point of the AI Studio preview package: safe defaults for a private preview, so nobody has to patch a key into the code.
import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
export function previewEnv(env,random=randomBytes){
 const out={RELEASE_PROFILE:'preview',STORAGE_MODE:'memory',CATALOG_MODE:'snapshot',ENABLE_CONTENT_ADMIN:'false',ALLOW_FIREBASE_CLOUD:'false'};
 // AI Studio passes the address of the preview as APP_URL. Only the origin is used, for the QR code.
 if(!env.PUBLIC_ORIGIN&&env.APP_URL){try{const u=new URL(env.APP_URL);if(u.protocol==='https:')out.PUBLIC_ORIGIN=u.origin;}catch{}}
 const temporary=!env.TEACHER_KEY;if(temporary)out.TEACHER_KEY=random(24).toString('base64url');
 return {env:out,temporary};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const {env,temporary}=previewEnv(process.env);Object.assign(process.env,env);
 await import('./server.mjs');
 // Shown only in the server log of the preview's owner; it changes at every start and unlocks nothing but this in-memory preview.
 if(temporary)console.log(`[SAFE CHOICE preview] TEACHER_KEY is not set. Temporary instructor key until the next restart: ${env.TEACHER_KEY}`);
}
