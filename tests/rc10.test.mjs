import test from 'node:test';import assert from 'node:assert/strict';
import {game} from '../src/game.mjs';import {validateSnapshot} from '../src/snapshot.mjs';
const key='rc10-local-test-key-123456';
function snapshot(){const g=game(key);const a=g.create(key);const b=g.join(a.code);g.projector(a.token);g.action(a.token,'open');g.vote(b.token,1,'B');return g.exportRoom(a.code);}
test('valid persisted snapshot with guest and projector',()=>{const s=snapshot();assert.equal(validateSnapshot(s,s.room.code),s);});
test('reject malformed roles, duplicate credentials and unauthorized votes',()=>{const s=snapshot();for(const mutate of [x=>x.auth[0][1].role='admin',x=>x.auth.push(x.auth[0]),x=>x.room.votes[0][0][0]=x.auth[0][0],x=>x.room.votes[0].push(x.room.votes[0][0]),x=>x.room.votes[0][0][1]='D',x=>x.room.members=[]]){const x=structuredClone(s);mutate(x);assert.throws(()=>validateSnapshot(x,s.room.code),/Invalid session snapshot/);}});
test('reject inconsistent history and malformed content',()=>{const s=snapshot();for(const mutate of [x=>x.room.history.push({questionIndex:0,results:[]}),x=>x.room.content.questions[0].options=[],x=>x.room.cycle=0,x=>x.room.phase='lobby']){const x=structuredClone(s);mutate(x);assert.throws(()=>validateSnapshot(x,s.room.code));}});
