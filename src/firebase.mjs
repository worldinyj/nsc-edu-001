import {randomBytes} from 'node:crypto';
import {firestoreStore,purgeFirestoreExpired} from './store.mjs';
import {firestoreCases,caseRegistry} from './case-registry.mjs';
import {callBridge} from './admin.mjs';
export async function firebaseBackend(env=process.env){
 const projectId=env.FIREBASE_PROJECT_ID,sharedCases=firestoreCases(env);
 if(!projectId)throw Error('FIREBASE_PROJECT_ID required');
 const emulator=env.FIREBASE_AUTH_EMULATOR_HOST||env.FIRESTORE_EMULATOR_HOST;
 if(emulator&&(!env.FIREBASE_AUTH_EMULATOR_HOST||!env.FIRESTORE_EMULATOR_HOST||!projectId.startsWith('demo-')))throw Error('Both emulators and demo-* project required');
 if(emulator&&![env.FIREBASE_AUTH_EMULATOR_HOST,env.FIRESTORE_EMULATOR_HOST].every(h=>/^(localhost|127\.0\.0\.1):[0-9]{1,5}$/.test(h)&&Number(h.split(':')[1])>0&&Number(h.split(':')[1])<=65535))throw Error('Emulators must use loopback host and valid port');
 if(!emulator&&env.ALLOW_FIREBASE_CLOUD!=='true')throw Error('Cloud connection disabled; explicit deployment approval required');
 const {initializeApp,applicationDefault}=await import('firebase-admin/app');
 const {getAuth}=await import('firebase-admin/auth');const {getFirestore}=await import('firebase-admin/firestore');
 const app=initializeApp({projectId,...(emulator?{}:{credential:applicationDefault()})});const auth=getAuth(app);
 const db=getFirestore(app),store=firestoreStore(db);
 // Deleting cloud data is opt-in: the institution decides retention first. Expired rooms are unusable either way.
 if(env.FIRESTORE_AUTO_PURGE==='true')store.purgeExpired=async()=>{const r=await purgeFirestoreExpired(db);if(r.invalid)console.error(JSON.stringify({event:'cleanup_skipped_invalid',count:r.invalid}));return r.deleted;};
 return {store,...(sharedCases?{registry:caseRegistry(db,callBridge)}:{}),purgeEveryMs:600000,key:randomBytes(32).toString('hex'),verify:async token=>{const claims=await auth.verifyIdToken(token,true);return {uid:claims.uid,contentRole:claims.firebase?.sign_in_provider==='anonymous'?null:claims.contentRole,teacher:claims.teacher===true&&claims.firebase?.sign_in_provider!=='anonymous'};}};
}
