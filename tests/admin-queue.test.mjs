import test from 'node:test';
import assert from 'node:assert/strict';
import {createBridgeQueue} from '../src/admin.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};};
test('expired queued mutation never executes',async()=>{const gate=deferred(),seen=[];const q=createBridgeQueue(async x=>{seen.push(x);if(x===1)await gate.promise;return x;},{maxWaitMs:30});const first=q.run(1);await assert.rejects(q.run(2),{status:503});gate.resolve();assert.equal(await first,1);assert.equal(await q.run(3),3);assert.deepEqual(seen,[1,3]);});
test('queue rejects overflow and drains without starting queued work on close',async()=>{const gate=deferred(),seen=[];const q=createBridgeQueue(async x=>{seen.push(x);await gate.promise;return x;},{maxPending:2});const first=q.run(1);await Promise.resolve();const second=q.run(2);const rejected=assert.rejects(second,{status:503});await assert.rejects(q.run(3),{status:503});q.close();gate.resolve();await first;await rejected;await assert.rejects(q.run(4),{status:503});assert.deepEqual(seen,[1]);});
