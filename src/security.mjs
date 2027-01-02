// Response headers and client address used by every request.
export function securityHeaders(connectPolicy,env=process.env){
 const headers={
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=(), usb=()','Cross-Origin-Opener-Policy':'same-origin','Cross-Origin-Resource-Policy':'same-origin','X-Robots-Tag':'noindex, nofollow',
  'Content-Security-Policy':`default-src 'self'; img-src 'self' blob:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; ${connectPolicy}frame-ancestors 'none'`,
 };
 if(String(env.PUBLIC_ORIGIN??'').startsWith('https://'))headers['Strict-Transport-Security']='max-age=31536000';
 return headers;
}
export function proxyHops(value){if(value===undefined||value==='')return 0;const n=Number(value);if(!Number.isInteger(n)||n<0||n>5)throw Error('TRUST_PROXY_HOPS must be an integer 0-5');return n;}
// Only entries appended by our own proxies are trusted: count from the right, never from the client-controlled left.
export function clientAddress(req,hops=0){
 const direct=req.socket.remoteAddress||'unknown';if(!hops)return direct;
 const chain=String(req.headers['x-forwarded-for']??'').split(',').map(x=>x.trim()).filter(Boolean);
 const ip=chain[chain.length-hops];return ip&&ip.length<=45&&/^[0-9a-fA-F:.]+$/.test(ip)?ip:direct;
}
// One IPv6 customer controls a whole /64, so limits count that network as one client. IPv4 stays as is.
export function clientNetwork(ip){
 if(!ip.includes(':')||ip.includes('.'))return ip;
 const [head,tail]=ip.toLowerCase().split('::'),left=head?head.split(':'):[],right=tail?tail.split(':'):[];
 const full=tail===undefined?left:[...left,...Array(Math.max(0,8-left.length-right.length)).fill('0'),...right];
 return full.slice(0,4).map(x=>x.replace(/^0+(?=.)/,'')).join(':')+'::/64';
}
