// 백업 서버를 가짜 구글로 시험한다. 실제 드라이브에는 연결하지 않는다.
import test from 'node:test'; import assert from 'node:assert/strict'; import { generateKeyPairSync, sign } from 'node:crypto'; import { Readable } from 'node:stream';
const P = 'demo-app', { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 }), other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
Object.assign(process.env, { FIREBASE_PROJECT_ID: P, FIREBASE_WEB_CONFIG: JSON.stringify({ apiKey: 'k', authDomain: 'a', projectId: P, appId: 'i', extra: 'no' }), GOOGLE_OAUTH_CLIENT_ID: 'c', GOOGLE_OAUTH_CLIENT_SECRET: 'SEC', GOOGLE_DRIVE_REFRESH_TOKEN: 'REF' });
const files = new Map(); let n = 0, clock = Date.parse('2026-01-01T00:00:00Z');
const json = (o, s = 200, h = {}) => new Response(s === 204 ? null : JSON.stringify(o), { status: s, headers: h });
globalThis.fetch = async (u, o = {}) => {
  u = new URL(u); const m = o.method || 'GET';
  if (u.pathname.includes('/jwk/')) return json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }, 200, { 'cache-control': 'max-age=600' });
  if (u.hostname === 'oauth2.googleapis.com') return json({ access_token: 'T', expires_in: 3600 });
  const id = /files\/([\w-]+)$/.exec(u.pathname)?.[1];
  if (id) { const f = files.get(id); if (!f) return json({}, 404); if (m === 'DELETE') { files.delete(id); return json(null, 204); } return u.searchParams.get('alt') ? new Response(f.body) : json(f); }
  if (m === 'POST') {
    const parts = u.pathname.startsWith('/upload') ? o.body.split('\r\n\r\n').slice(1).map(x => x.split('\r\n--')[0]) : [o.body];
    const f = { ...JSON.parse(parts[0]), id: 'file-number-' + ++n, trashed: false, createdTime: new Date(clock).toISOString(), body: parts[1], size: String((parts[1] || '').length) }; files.set(f.id, f); return json(f);
  }
  const q = u.searchParams.get('q'), need = [...q.matchAll(/key='(\w+)' and value='([^']*)'/g)], folder = q.includes("mimeType='");
  return json({ files: [...files.values()].filter(f => need.every(([, k, v]) => f.appProperties[k] === v) && (!folder || /folder/.test(f.mimeType))).sort((a, b) => b.createdTime.localeCompare(a.createdTime)) });
};
const { default: backup } = await import('../../api/backup.mjs'), { default: config } = await import('../../api/config.mjs');
const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(uid, over = {}, key = privateKey, head = {}) {
  const now = Math.floor(Date.now() / 1000), s = b64({ alg: 'RS256', kid: 'k1', ...head }) + '.' + b64({ aud: P, iss: 'https://securetoken.google.com/' + P, sub: uid, iat: now - 5, auth_time: now - 5, exp: now + 3000, email: uid + '@example.com', email_verified: true, firebase: { sign_in_provider: 'google.com' }, ...over });
  return s + '.' + sign('RSA-SHA256', Buffer.from(s), key).toString('base64url');
}
async function call(h, method, { t, id, body } = {}) {
  const q = Readable.from(body ? [Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))] : []); Object.assign(q, { method, url: '/api/backup' + (id ? '?id=' + id : ''), headers: t ? { authorization: 'Bearer ' + t } : {} });
  const r = { setHeader() {}, end(x) { this.body = JSON.parse(x); } }; await h(q, r); return [r.statusCode, r.body];
}
const pack = (k = 1) => ({ app: 'tteonaljido', v: 1, trips: Array.from({ length: k }, (_, i) => ({ id: 't' + i, title: '여행 \'"', days: [] })) });
const of = uid => [...files.values()].filter(f => f.appProperties.uid === uid);

test('로그인하지 않았거나 위조한 로그인은 막는다', async () => {
  const past = Math.floor(Date.now() / 1000) - 1;
  for (const t of [undefined, 'a.b.c', token('u', {}, other), token('u', { aud: 'x' }), token('u', { iss: 'https://securetoken.google.com/x' }), token('u', { exp: past }), token('u', { sub: "x' or" }), token('u', {}, privateKey, { alg: 'none' }), token('u', {}, privateKey, { kid: 'zz' })]) assert.equal((await call(backup, 'GET', { t }))[0], 401);
  for (const over of [{ firebase: { sign_in_provider: 'password' } }, { email_verified: false }]) assert.equal((await call(backup, 'GET', { t: token('u', over) }))[0], 403);
  assert.equal(files.size, 0);
});
test('저장하고 불러오고, 다섯 개까지만 남긴다', async () => {
  const t = token('amy'); for (let i = 1; i <= 7; i++) { clock += 60000; assert.equal((await call(backup, 'POST', { t, body: pack(i) }))[0], 200); }
  const [s, r] = await call(backup, 'GET', { t }); assert.equal(s, 200); assert.deepEqual(r.list.map(x => x.trips), [7, 6, 5, 4, 3]); assert.equal(of('amy').length, 6); // 백업 5개와 폴더 1개
  const [, g] = await call(backup, 'GET', { t, id: r.list[0].id }); assert.equal(g.trips.length, 7); assert.equal(g.trips[0].title, '여행 \'"');
});
test('다른 사람의 백업은 보거나 지울 수 없다', async () => {
  const amy = (await call(backup, 'GET', { t: token('amy') }))[1].list[0].id, t = token('bob');
  assert.deepEqual((await call(backup, 'GET', { t }))[1].list, []); assert.equal((await call(backup, 'GET', { t, id: amy }))[0], 404); assert.equal((await call(backup, 'GET', { t, id: '../x' }))[0], 400);
  assert.equal((await call(backup, 'GET', { t: token('amy'), id: of('amy').find(f => f.appProperties.kind === 'user').id }))[0], 404);
  await call(backup, 'DELETE', { t }); assert.ok(files.has(amy));
});
test('이상하거나 너무 큰 자료, 너무 잦은 저장은 받지 않는다', async () => {
  const t = token('eve'); for (const body of ['x', '[]', { app: 'z' }, { ...pack(), trips: [] }, { ...pack(), trips: [5] }]) assert.equal((await call(backup, 'POST', { t, body }))[0], 400);
  assert.equal((await call(backup, 'POST', { t, body: 'a'.repeat(3.1e6) }))[0], 413); assert.equal((await call(backup, 'PUT', { t }))[0], 405);
  clock = Date.now(); assert.equal((await call(backup, 'POST', { t, body: pack() }))[0], 200); assert.equal((await call(backup, 'POST', { t, body: pack() }))[0], 429);
});
test('모두 지우면 내 폴더까지 사라지고 다시 저장할 수 있다', async () => {
  const t = token('amy'); assert.equal((await call(backup, 'DELETE', { t }))[1].gone, 5); assert.equal(of('amy').length, 0);
  assert.equal((await call(backup, 'POST', { t, body: pack() }))[0], 200); assert.ok(files.has(of('amy').find(f => f.appProperties.kind === 'backup').parents[0]));
});
test('공개 설정에 비밀값이 나가지 않는다', async () => { const [, c] = await call(config, 'GET'); assert.equal(c.ready, true); assert.ok(!/SEC|REF|extra/.test(JSON.stringify(c))); });
