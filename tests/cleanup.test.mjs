import test from 'node:test';
import assert from 'node:assert/strict';
import {firestoreStore,purgeFirestoreExpired} from '../src/store.mjs';
import {game} from '../src/game.mjs';
const key='cleanup-test-key-123456789';
function fixture(code,expires){const g=game(key);const room=g.create(key);const s=g.exportRoom(room.code);s.room.code=code;s.room.expires=expires;return {snapshot:JSON.stringify(s),expiresAt:new Date(expires)};}
test('cleanup rechecks current full snapshot and preserves corrupt or recycled records',async()=>{
 const docs=new Map([['111111',fixture('111111',100)],['222222',fixture('222222',500)],['333333',{...fixture('333333',100),expiresAt:new Date(99)}],['444444',{snapshot:'{',expiresAt:new Date(100)}],['555555',fixture('666666',100)],['777777',fixture('777777',100)]]);
 const ids=['444444','111111','222222','333333','555555','888888','777777'];
 const db={collection:()=>({where(field,op,date){assert.equal(field,'expiresAt');assert.equal(op,'<=');assert.equal(+date,200);return {limit(n){return {get:async()=>({docs:ids.slice(0,n).map(id=>({id,ref:id}))})};}};}}),runTransaction:async fn=>fn({get:async ref=>({exists:docs.has(ref),data:()=>docs.get(ref)}),delete:ref=>docs.delete(ref)})};
 assert.deepEqual(await purgeFirestoreExpired(db,200),{scanned:7,deleted:2,invalid:3});assert.deepEqual([...docs.keys()],['222222','333333','444444','555555']);
 await assert.rejects(purgeFirestoreExpired(db,200,101));
});
test('transient transaction failure is sanitized without application retry',async()=>{
 let attempts=0;const db={collection:()=>({doc:x=>x}),runTransaction:async()=>{attempts++;throw Object.assign(Error('private backend detail'),{code:14});}};
 await assert.rejects(firestoreStore(db).run('123456',()=>{}),e=>e.status===503&&!e.message.includes('private'));assert.equal(attempts,1);
});
