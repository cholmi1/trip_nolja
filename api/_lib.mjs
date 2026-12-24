// 서버 공용 기능: 로그인 확인(Firebase ID 토큰)과 구글 드라이브 호출. 외부 라이브러리를 쓰지 않는다.
import { createPublicKey, verify } from 'node:crypto';

export class Fail extends Error { constructor(status, message) { super(message); this.status = status; } }
export const env = k => (process.env[k] || '').trim();
export function send(res, status, body) {
  res.statusCode = status; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}

/* ---------- 로그인 확인 ---------- */
const JWKS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keys = null, until = 0;
async function keyOf(kid) {
  if (!keys || Date.now() > until || !keys[kid]) {
    const r = await fetch(JWKS, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Fail(503, '로그인을 확인하지 못했습니다. 잠시 뒤 다시 해 주세요.');
    keys = Object.fromEntries((await r.json()).keys.map(k => [k.kid, k])); until = Date.now() + (+(/max-age=(\d+)/.exec(r.headers.get('cache-control') || '') || [0, 3600])[1]) * 1000;
  }
  return keys[kid];
}
const part = s => JSON.parse(Buffer.from(s, 'base64url').toString('utf8'));
export async function whoIs(req, now = Date.now() / 1000) {
  const no = () => new Fail(401, '구글로 다시 로그인해 주세요.'), project = env('FIREBASE_PROJECT_ID'); if (!project) throw new Fail(503, '백업 서버 설정이 끝나지 않았습니다.');
  const m = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(req.headers.authorization || ''); if (!m) throw no();
  let h, c; try { h = part(m[1]); c = part(m[2]); } catch { throw no(); }
  if (h.alg !== 'RS256' || typeof h.kid !== 'string') throw no();
  const jwk = await keyOf(h.kid); if (!jwk) throw no();
  if (!verify('RSA-SHA256', Buffer.from(`${m[1]}.${m[2]}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(m[3], 'base64url'))) throw no();
  if (c.aud !== project || c.iss !== `https://securetoken.google.com/${project}` || !(c.exp > now) || !(c.iat <= now + 60) || !(c.auth_time <= now + 60) || typeof c.sub !== 'string' || !/^[\w-]{1,128}$/.test(c.sub)) throw no();
  if (!c.email || c.email_verified !== true || c.firebase?.sign_in_provider !== 'google.com') throw new Fail(403, '구글 계정으로만 백업할 수 있습니다.');
  return { uid: c.sub, email: String(c.email).slice(0, 200) };
}

/* ---------- 구글 드라이브 ---------- */
let token = '', dies = 0;
async function access() {
  if (token && Date.now() < dies) return token;
  const id = env('GOOGLE_OAUTH_CLIENT_ID'), secret = env('GOOGLE_OAUTH_CLIENT_SECRET'), refresh = env('GOOGLE_DRIVE_REFRESH_TOKEN'); if (!id || !secret || !refresh) throw new Fail(503, '백업 서버 설정이 끝나지 않았습니다.');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: 'refresh_token' }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) { console.error('drive token', r.status); throw new Fail(503, '백업 보관소에 연결하지 못했습니다. 운영자에게 알려 주세요.'); }
  const j = await r.json(); token = j.access_token; dies = Date.now() + (j.expires_in - 120) * 1000; return token;
}
export async function drive(path, { method = 'GET', query = {}, body, type, upload, raw } = {}) {
  const u = new URL(`https://www.googleapis.com/${upload ? 'upload/' : ''}drive/v3/${path}`); for (const [k, v] of Object.entries(query)) u.searchParams.set(k, v);
  const r = await fetch(u, { method, headers: { Authorization: `Bearer ${await access()}`, ...(type ? { 'Content-Type': type } : {}) }, body, signal: AbortSignal.timeout(25000) });
  if (r.status === 404) throw new Fail(404, '백업을 찾지 못했습니다.');
  if (!r.ok) { console.error('drive', method, path.split('/')[0], r.status); throw new Fail(502, '백업 보관소가 응답하지 않습니다. 잠시 뒤 다시 해 주세요.'); }
  return raw ? r.text() : r.status === 204 ? null : r.json();
}
export const q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
export const prop = (k, v) => `appProperties has { key=${q(k)} and value=${q(v)} }`;
const FOLDER = 'application/vnd.google-apps.folder', roots = new Map();
export async function folder(kind, uid, name, parent) {
  const key = `${kind}:${uid}`; if (roots.has(key)) return roots.get(key);
  const l = await drive('files', { query: { q: `mimeType=${q(FOLDER)} and trashed=false and ${prop('kind', kind)} and ${prop('uid', uid)}`, fields: 'files(id)', orderBy: 'createdTime', pageSize: '1' } });
  const id = l.files[0]?.id || (await drive('files', { method: 'POST', query: { fields: 'id' }, type: 'application/json', body: JSON.stringify({ name, mimeType: FOLDER, appProperties: { kind, uid }, ...(parent ? { parents: [parent] } : {}) }) })).id;
  roots.set(key, id); return id;
}
export const forget = uid => { for (const k of roots.keys()) if (k.endsWith(':' + uid)) roots.delete(k); };
