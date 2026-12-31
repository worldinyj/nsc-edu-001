// Read-only report. External evidence is deliberately never inferred from local tests.
import {inspectDependencyState} from './dependency-readiness.mjs';
const dependencies=inspectDependencyState();
const checks={
  exactDirectDependencies:dependencies.errors.every(x=>!x.includes('exact direct version')) ,
  lockfile:dependencies.lockfile,
  dependencyAudit:false,
  firebaseEmulator:false,
  browser:false,
  docker:false,
  aiStudio:false,
  remoteSync:false,
  fieldPilot:false,
  operatorApproval:false
};
console.log(JSON.stringify({releaseAllowed:false,checks,dependencyReadiness:dependencies,notice:'External checks require independently reviewed evidence; this script never authorizes deployment.'},null,2));
process.exitCode=2;
