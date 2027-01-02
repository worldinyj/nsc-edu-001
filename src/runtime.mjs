import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const execFileAsync=promisify(execFile);
export function webConfig(mode,env){
 const base={mode};let connectPolicy="connect-src 'self'; ";
 if(mode!=='firebase')return {public:base,connectPolicy};
 const firebase={apiKey:env.FIREBASE_WEB_API_KEY||'',projectId:env.FIREBASE_PROJECT_ID||'',authDomain:env.FIREBASE_AUTH_DOMAIN||''};
 if(env.FIREBASE_AUTH_EMULATOR_HOST){const u=new URL(env.FIREBASE_BROWSER_EMULATOR_URL||'http://'+env.FIREBASE_AUTH_EMULATOR_HOST);if(!['localhost','127.0.0.1','[::1]'].includes(u.hostname)||u.protocol!=='http:'||u.username||u.password||u.pathname!=='/'||u.search||u.hash||Number(u.port||80)!==Number(env.FIREBASE_AUTH_EMULATOR_HOST.split(':').at(-1)))throw Error('Browser emulator must use the configured loopback auth port');firebase.emulatorUrl=u.origin;connectPolicy=`connect-src 'self' ${u.origin}; `;}
 else connectPolicy="connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com; ";
 return {public:{...base,firebase},connectPolicy};
}
export async function qrPng(url){let qr;try{qr=await import('qrcode');}catch(e){if(e.code!=='ERR_MODULE_NOT_FOUND')throw e;try{const {stdout}=await execFileAsync('python3',['-c','import qrcode,sys; qrcode.make(sys.argv[1]).save(sys.stdout.buffer,format="PNG")',url],{timeout:15000,encoding:'buffer',maxBuffer:1024*1024});return stdout;}catch{throw Object.assign(Error('QR generation temporarily unavailable'),{status:503});}}return qr.default.toBuffer(url,{type:'png',width:512,margin:2,errorCorrectionLevel:'M'});}
