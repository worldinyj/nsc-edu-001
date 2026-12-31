import {test} from 'node:test';import assert from 'node:assert/strict';
import {webConfig} from '../src/runtime.mjs';import {browserAuth,authHeaders} from '../public/auth.js';
import {readFileSync} from 'node:fs';import {execFileSync} from 'node:child_process';
test('public config excludes secrets and rejects unsafe emulator URL',()=>{
 const env={FIREBASE_PROJECT_ID:'demo-safe',FIREBASE_WEB_API_KEY:'public',TEACHER_KEY:'secret',GOOGLE_APPLICATION_CREDENTIALS:'/secret',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099'};
 const c=webConfig('firebase',env);assert.equal(c.public.firebase.emulatorUrl,'http://127.0.0.1:9099');assert.ok(!JSON.stringify(c).includes('secret'));assert.deepEqual(webConfig('memory',env).public,{mode:'memory'});assert.throws(()=>webConfig('firebase',{...env,FIREBASE_BROWSER_EMULATOR_URL:'https://evil.example'}));
});
test('mock browser auth roles and fresh token headers',async()=>{
 const state={currentUser:null,authStateReady:async()=>{}};const user=(anon,teacher)=>({isAnonymous:anon,getIdToken:async()=> 'fresh',getIdTokenResult:async()=>({claims:{teacher}})});const sdk={initializeApp:x=>x,getAuth:()=>state,setPersistence:async()=>{},signInAnonymously:async()=>{state.currentUser=user(true,false)},signInWithEmailAndPassword:async(a,email)=>{state.currentUser=user(false,email==='teacher')},signOut:async()=>{state.currentUser=null}};
 const a=await browserAuth({apiKey:'x',projectId:'demo'},async()=>sdk);await a.guest();assert.equal((await authHeaders('room',a))['X-Firebase-ID-Token'],'fresh');await assert.rejects(a.teacher('guest','pw'));assert.equal(a.user,null);await a.teacher('teacher','pw');await assert.rejects(a.guest());await a.signOut();assert.deepEqual(await authHeaders('room',a),{Authorization:'Bearer room'});
});
test('validated catalog snapshot matches registry output',()=>{assert.deepEqual(JSON.parse(readFileSync(new URL('../content/catalog.snapshot.json',import.meta.url))),JSON.parse(execFileSync('python3',['scripts/catalog.py'],{encoding:'utf8'})));});

test('browser emulator cannot target a different local port',()=>{const env={FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099'};assert.throws(()=>webConfig('firebase',{...env,FIREBASE_BROWSER_EMULATOR_URL:'http://localhost:8080'}));assert.equal(webConfig('firebase',{...env,FIREBASE_BROWSER_EMULATOR_URL:'http://localhost:9099'}).public.firebase.emulatorUrl,'http://localhost:9099');});
