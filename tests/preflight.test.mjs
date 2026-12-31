import test from 'node:test';import assert from 'node:assert/strict';import {preflight} from '../src/preflight.mjs';
const base={TEACHER_KEY:'x'.repeat(24),PUBLIC_ORIGIN:'http://localhost:3000'};
test('local and private preview configuration',()=>{assert.equal(preflight(base).ok,true);assert.equal(preflight({...base,RELEASE_PROFILE:'preview'}).ok,false);assert.equal(preflight({...base,RELEASE_PROFILE:'preview',PUBLIC_ORIGIN:'https://example.org',CATALOG_MODE:'snapshot'}).ok,true);});
test('production and unsafe configurations fail closed',()=>{for(const change of [{RELEASE_PROFILE:'production'},{PORT:'0'},{TEACHER_KEY:'short'},{PUBLIC_ORIGIN:'https://a:b@example.org'},{ENABLE_CONTENT_ADMIN:'true',CATALOG_MODE:'snapshot'},{STORAGE_MODE:'firebase'}])assert.equal(preflight({...base,...change}).ok,false);});
test('preflight never outputs credentials',()=>{assert.ok(!JSON.stringify(preflight(base)).includes(base.TEACHER_KEY));});
