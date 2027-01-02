import {existsSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {proxyHops} from './security.mjs';
import {firestoreCases} from './case-registry.mjs';
// Production runtime must explicitly select the restricted preview profile.
export function startupPolicy(env=process.env){
 draftPreview(env);
 if(env.NODE_ENV==='production'&&env.RELEASE_PROFILE!=='preview')throw Error('Production runtime requires explicit preview profile; release gate closed');
 if(env.RELEASE_PROFILE){const result=preflight(env);if(!result.ok)throw Error(result.errors.join('; '));}
}
// Unreviewed drafts of real events: only for trying them out on the reviewer's own computer.
export function draftPreview(env=process.env){
 const flag=env.PREVIEW_DRAFT_CASES;if(flag===undefined||flag===''||flag==='false')return false;
 if(flag!=='true')throw Error('PREVIEW_DRAFT_CASES must be true or false');
 if(env.NODE_ENV==='production'||(env.RELEASE_PROFILE||'local')!=='local'||(env.STORAGE_MODE||'memory')!=='memory'||(env.CATALOG_MODE||'python')!=='python'||(env.APPROVED_CASES_ONLY||'false')!=='false')throw Error('PREVIEW_DRAFT_CASES is for a local memory-mode review only');
 return true;
}
export function preflight(env=process.env, {bundle=existsSync(new URL('../public/firebase-client.js',import.meta.url))}={}) {
 const errors=[], warnings=[]; const mode=env.STORAGE_MODE||'memory', catalog=env.CATALOG_MODE||'python', profile=env.RELEASE_PROFILE||'local';
 if(!['local','preview','production'].includes(profile)) errors.push('Invalid RELEASE_PROFILE');
 if(!['memory','file','firebase'].includes(mode)) errors.push('Invalid STORAGE_MODE');
 if(!['python','snapshot'].includes(catalog)) errors.push('Invalid CATALOG_MODE');
 if(!/^\d+$/.test(env.PORT||'3000')||Number(env.PORT||3000)<1||Number(env.PORT||3000)>65535) errors.push('Invalid PORT');
 if(mode!=='firebase'&&(!env.TEACHER_KEY||env.TEACHER_KEY.length<24)) errors.push('TEACHER_KEY must contain at least 24 characters');
 try {const u=new URL(env.PUBLIC_ORIGIN);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash||(profile!=='local'&&u.protocol!=='https:'))throw Error();}catch{errors.push('PUBLIC_ORIGIN must be an origin; HTTPS required outside local profile');}
 try{proxyHops(env.TRUST_PROXY_HOPS);}catch(e){errors.push(e.message);}
 try{firestoreCases(env);}catch(e){errors.push(e.message);}
 try{draftPreview(env);}catch(e){errors.push(e.message);}
 if(env.ENABLE_CONTENT_ADMIN==='true'&&(catalog==='snapshot'||profile!=='local'))errors.push('Content admin requires local Python catalog');
 if(mode==='firebase'){
  if(!bundle)errors.push('Firebase browser bundle missing');
  if(!env.FIREBASE_PROJECT_ID||!env.FIREBASE_WEB_API_KEY||!env.FIREBASE_AUTH_DOMAIN)errors.push('Firebase public configuration incomplete');
  const hosts=[env.FIREBASE_AUTH_EMULATOR_HOST,env.FIRESTORE_EMULATOR_HOST];
  if(hosts.some(Boolean)){if(!hosts.every(h=>h&&/^(localhost|127\.0\.0\.1):\d{1,5}$/.test(h)&&Number(h.split(':')[1])>0&&Number(h.split(':')[1])<=65535)||!env.FIREBASE_PROJECT_ID?.startsWith('demo-'))errors.push('Both loopback emulators and demo project required');if(profile!=='local')errors.push('Emulators are local only');}
  else if(env.ALLOW_FIREBASE_CLOUD!=='true')errors.push('Cloud connection not approved');
 }
 if(profile==='production')errors.push('Production release gate closed: external validation and approval pending');
 if(mode==='memory')warnings.push('Sessions lost on restart');
 if(profile==='preview'&&(mode!=='memory'||catalog!=='snapshot'))errors.push('Private preview must use memory and snapshot modes');
 return {ok:errors.length===0,errors,warnings};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const r=preflight();console.log(JSON.stringify(r,null,2));if(!r.ok)process.exitCode=1;}
