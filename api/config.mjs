// 화면이 로그인 창을 여는 데 쓰는 공개 설정과, 서버 설정이 끝났는지 알려 준다. 비밀값은 내보내지 않는다.
import { env, send } from './_lib.mjs';
export default function handler(req, res) {
  let web = null; try { const c = JSON.parse(env('FIREBASE_WEB_CONFIG')); web = { apiKey: c.apiKey, authDomain: c.authDomain, projectId: c.projectId, appId: c.appId }; } catch { /* 아직 설정하지 않음 */ }
  const ready = !!(web && web.apiKey && web.projectId === env('FIREBASE_PROJECT_ID') && env('GOOGLE_OAUTH_CLIENT_ID') && env('GOOGLE_OAUTH_CLIENT_SECRET') && env('GOOGLE_DRIVE_REFRESH_TOKEN'));
  send(res, 200, { ready, firebase: ready ? web : null });
}
