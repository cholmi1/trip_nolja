// 구글 로그인과 드라이브 백업. 웹사이트 판에서 백업 창을 열 때만 불러온다.
import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, browserLocalPersistence, browserPopupRedirectResolver, indexedDBLocalPersistence, initializeAuth, signInWithPopup, signOut } from 'firebase/auth';
let auth = null, opening = null;
const open = () => opening || (opening = (async () => {
  const r = await fetch('/api/config', { cache: 'no-store', signal: AbortSignal.timeout(12000) }), j = await r.json(); if (!j.ready) throw new Error('드라이브 백업을 준비하고 있습니다. 지금은 파일로 백업해 주세요.');
  auth = initializeAuth(initializeApp(j.firebase), { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
  auth.languageCode = 'ko'; await auth.authStateReady();
})().catch(e => { opening = null; throw e; }));
export async function user() { await open(); const u = auth.currentUser; return u ? { email: u.email } : null; }
export async function login() {
  await open(); const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
  try { await signInWithPopup(auth, p); } catch (e) {
    if (/popup-closed|cancelled-popup/.test(e.code)) return null;
    throw new Error(/popup-blocked/.test(e.code) ? '로그인 창이 막혔습니다. 이 사이트의 팝업을 허용해 주세요.' : /network/.test(e.code) ? '인터넷 연결을 확인해 주세요.' : '구글 로그인에 실패했습니다. 잠시 뒤 다시 해 주세요.');
  }
  return user();
}
export async function logout() { await open(); await signOut(auth); }
async function call(method, { id, body } = {}) {
  await open(); if (!auth.currentUser) throw new Error('구글로 다시 로그인해 주세요.');
  let r; try { r = await fetch('/api/backup' + (id ? '?id=' + encodeURIComponent(id) : ''), { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + await auth.currentUser.getIdToken(), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(45000) }); } catch { throw new Error('백업 서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.'); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || (r.status === 413 ? '백업이 너무 큽니다. 지난 일정을 지우고 다시 해 주세요.' : '백업 서버에 문제가 있습니다. 잠시 뒤 다시 해 주세요.')); return j;
}
export const list = async () => (await call('GET')).list;
export const get = id => call('GET', { id });
export const save = body => call('POST', { body });
export const wipe = () => call('DELETE');
