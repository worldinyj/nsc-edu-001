// Firebase browser adapter; loaded only in Firebase mode.
export async function browserAuth(config, load = () => import('/firebase-client.js')) {
  if (!config?.apiKey || !config?.projectId) throw Error('Firebase 웹 설정 누락');
  const sdk = await load();
  const auth = sdk.getAuth(sdk.initializeApp({apiKey:config.apiKey,projectId:config.projectId,authDomain:config.authDomain}));
  if(config.emulatorUrl) sdk.connectAuthEmulator(auth,config.emulatorUrl,{disableWarnings:true});
  await sdk.setPersistence(auth,sdk.browserLocalPersistence);
  await auth.authStateReady();
  return {
    get user(){return auth.currentUser;},
    async guest(){if(!auth.currentUser)await sdk.signInAnonymously(auth);if(!auth.currentUser.isAnonymous)throw Error('강사 계정에서 로그아웃 후 참가하세요.');},
    async login(email,password){await sdk.signInWithEmailAndPassword(auth,email,password);},
    async teacher(email,password){await sdk.signInWithEmailAndPassword(auth,email,password);const claim=await auth.currentUser.getIdTokenResult(true);if(claim.claims.teacher!==true){await sdk.signOut(auth);throw Error('강사 권한 없음');}},
    async token(){return auth.currentUser ? auth.currentUser.getIdToken() : null;},
    async signOut(){await sdk.signOut(auth);}
  };
}
export async function authHeaders(roomToken,auth){const headers={Authorization:'Bearer '+(roomToken||'')};const id=await auth?.token();if(id)headers['X-Firebase-ID-Token']=id;return headers;}
