import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
const publisher = readFileSync('scripts/publish-development-branch.sh', 'utf8');
const externalProbe = readFileSync('scripts/check-external-connectivity.sh', 'utf8');
const generator = readFileSync('scripts/prepare-ai-studio.py', 'utf8');
const verifier = readFileSync('scripts/verify-ai-studio-package.py', 'utf8');

test('RC16 package scripts point to RC16 preview archive', () => {
  assert.equal(packageJson.version, '1.0.0-rc.16');
  assert.match(packageJson.scripts['prepare:ai-studio'], /SAFE_CHOICE_AI_STUDIO_RC16\.zip/);
  assert.match(packageJson.scripts['verify:ai-studio'], /SAFE_CHOICE_AI_STUDIO_RC16\.zip/);
});

test('RC16 preview generator and verifier agree on release version', () => {
  assert.match(generator, /1\.0\.0-rc\.16/);
  assert.match(verifier, /1\.0\.0-rc\.16/);
  assert.doesNotMatch(generator, /RC15|rc\.15/);
  assert.doesNotMatch(verifier, /rc\.15/);
});

test('GitHub publisher remains branch-safe and uses RC16 commit message', () => {
  const result = spawnSync('bash', ['-n', 'scripts/publish-development-branch.sh'], {encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
  assert.match(publisher, /TARGET_BRANCH="develop\/safe-choice"/);
  assert.match(publisher, /already exists\. Reconcile it manually/);
  assert.match(publisher, /feat: SAFE CHOICE RC16 integration/);
  assert.doesNotMatch(publisher, /push\s+--force|push\s+-f\b/);
});

test('external connectivity probe is read-only and syntactically valid', () => {
  const result = spawnSync('bash', ['-n', 'scripts/check-external-connectivity.sh'], {encoding:'utf8'});
  assert.equal(result.status, 0, result.stderr);
  assert.match(externalProbe, /git ls-remote/);
  assert.match(externalProbe, /npm ping/);
  assert.doesNotMatch(externalProbe, /git push|npm publish|firebase deploy|gcloud run deploy/);
});
