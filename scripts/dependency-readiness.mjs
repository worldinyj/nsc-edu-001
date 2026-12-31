import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const exact = value => typeof value === 'string' && /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(value);

export function inspectDependencyState(root = process.cwd()) {
  const manifestPath = resolve(root, 'package.json');
  const lockPath = resolve(root, 'package-lock.json');
  const errors = [];
  let manifest;
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); }
  catch { return {ok:false, errors:['package.json missing or invalid'], lockfile:false}; }

  const groups = ['dependencies', 'optionalDependencies', 'devDependencies'];
  const direct = {};
  for (const group of groups) {
    for (const [name, version] of Object.entries(manifest[group] || {})) {
      direct[name] = version;
      if (!exact(version)) errors.push(`${name} must use an exact direct version`);
    }
  }
  if (manifest.packageManager !== 'npm@10.9.2') errors.push('packageManager must be npm@10.9.2');

  let lockfile = false;
  if (!existsSync(lockPath)) errors.push('reviewed package-lock.json missing');
  else {
    try {
      const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
      lockfile = true;
      if (!Number.isInteger(lock.lockfileVersion) || lock.lockfileVersion < 3) errors.push('package-lock.json must use lockfileVersion 3 or later');
      if (lock.name !== manifest.name || lock.version !== manifest.version) errors.push('lockfile package identity mismatch');
      const rootPackage = lock.packages?.[''];
      if (!rootPackage) errors.push('lockfile root package entry missing');
      else for (const group of groups) {
        const expected = manifest[group] || {};
        const actual = rootPackage[group] || {};
        if (JSON.stringify(Object.fromEntries(Object.entries(expected).sort())) !== JSON.stringify(Object.fromEntries(Object.entries(actual).sort()))) {
          errors.push(`lockfile ${group} does not match package.json`);
        }
      }
      for (const [name, version] of Object.entries(direct)) {
        const entry = lock.packages?.[`node_modules/${name}`];
        if (!entry || entry.version !== version || typeof entry.integrity !== 'string' || !entry.integrity.startsWith('sha')) {
          errors.push(`lockfile direct dependency missing or inconsistent: ${name}`);
        }
      }
      for (const [name, entry] of Object.entries(lock.packages || {})) {
        if (name && (!entry.version || !entry.integrity)) errors.push(`lockfile package lacks version or integrity: ${name}`);
      }
    } catch { errors.push('package-lock.json invalid JSON'); }
  }
  return {ok:errors.length===0, lockfile, packageManager:manifest.packageManager || null, direct, errors};
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname)) {
  const result = inspectDependencyState();
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok) process.exitCode = 2;
}
