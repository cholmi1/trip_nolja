// 일정 백업. 운영자 드라이브의 「떠날지도_백업/<이메일>」 폴더에 사람별로 나눠 둔다.
// 로그인한 사람은 자기 백업만 보고, 받고, 지울 수 있다.
import { Fail, drive, folder, forget, prop, q, send, whoIs } from './_lib.mjs';
const KEEP = 5, LIMIT = 3e6, GAP = 10e3, ID = /^[\w-]{10,100}$/, FIELDS = 'id,createdTime,size,appProperties';
const mine = (uid, more = '') => `trashed=false and ${prop('kind', 'backup')} and ${prop('uid', uid)}${more}`;
const list = async uid => (await drive('files', { query: { q: mine(uid), fields: `files(${FIELDS})`, orderBy: 'createdTime desc', pageSize: '50' } })).files;
const show = f => ({ id: f.id, at: f.createdTime, size: +f.size || 0, trips: +f.appProperties?.trips || 0 });

async function read(req) {
  if (+(req.headers['content-length'] || 0) > LIMIT) throw new Fail(413, '백업이 너무 큽니다. 지난 일정을 지우고 다시 해 주세요.');
  let b; try { b = req.body; } catch { throw new Fail(400, '백업 내용을 읽지 못했습니다.'); }
  if (b === undefined) { const l = []; let n = 0; for await (const c of req) { n += c.length; if (n > LIMIT) throw new Fail(413, '백업이 너무 큽니다. 지난 일정을 지우고 다시 해 주세요.'); l.push(c); } b = Buffer.concat(l).toString('utf8'); }
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') try { b = JSON.parse(b); } catch { throw new Fail(400, '백업 내용을 읽지 못했습니다.'); }
  if (!b || b.app !== 'tteonaljido' || b.v !== 1 || !Array.isArray(b.trips) || !b.trips.length || b.trips.length > 500 || !b.trips.every(t => t && typeof t.id === 'string' && Array.isArray(t.days))) throw new Fail(400, '떠날지도 백업이 아닙니다.');
  const text = JSON.stringify({ app: b.app, v: 1, at: new Date().toISOString(), ...(b.plain ? { plain: true } : {}), trips: b.trips }); if (Buffer.byteLength(text) > LIMIT) throw new Fail(413, '백업이 너무 큽니다. 지난 일정을 지우고 다시 해 주세요.');
  return { text, trips: b.trips.length };
}
async function save(me, req) {
  const { text, trips } = await read(req), old = await list(me.uid);
  if (old[0] && Date.now() - Date.parse(old[0].createdTime) < GAP) throw new Fail(429, '방금 백업했습니다. 10초 뒤에 다시 해 주세요.');
  const root = await folder('root', 'app', '떠날지도_백업'), dir = await folder('user', me.uid, me.email, root), line = 'tteonaljido-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const at = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 19).replace('T', ' ').replace(/:/g, '-');
  const meta = { name: `떠날지도 백업 ${at}.json`, mimeType: 'application/json', parents: [dir], appProperties: { kind: 'backup', uid: me.uid, trips: String(trips) } };
  const f = await drive('files', { method: 'POST', upload: true, query: { uploadType: 'multipart', fields: FIELDS }, type: `multipart/related; boundary=${line}`, body: `--${line}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${line}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${text}\r\n--${line}--` });
  await Promise.allSettled(old.slice(KEEP - 1).map(x => drive(`files/${x.id}`, { method: 'DELETE' })));
  return show(f);
}
async function own(uid, id) { if (!ID.test(id)) throw new Fail(400, '잘못된 요청입니다.'); const f = await drive(`files/${id}`, { query: { fields: 'id,trashed,appProperties' } }); if (f.trashed || f.appProperties?.kind !== 'backup' || f.appProperties?.uid !== uid) throw new Fail(404, '백업을 찾지 못했습니다.'); }

export default async function handler(req, res) {
  try {
    const me = await whoIs(req), id = new URL(req.url, 'http://x').searchParams.get('id');
    if (req.method === 'GET' && id) { await own(me.uid, id); const t = await drive(`files/${id}`, { query: { alt: 'media' }, raw: true }); return send(res, 200, JSON.parse(t)); }
    if (req.method === 'GET') return send(res, 200, { list: (await list(me.uid)).slice(0, KEEP).map(show) });
    if (req.method === 'POST') return send(res, 200, await save(me, req));
    if (req.method === 'DELETE') { // 내 백업을 모두 완전히 지운다. 폴더도 함께 지운다.
      const l = (await drive('files', { query: { q: `trashed=false and ${prop('uid', me.uid)}`, fields: 'files(id,appProperties)', pageSize: '100' } })).files, files = l.filter(f => f.appProperties?.kind === 'backup');
      for (const f of [...files, ...l.filter(f => f.appProperties?.kind === 'user')]) await drive(`files/${f.id}`, { method: 'DELETE' }).catch(e => { if (e.status !== 404) throw e; });
      forget(me.uid); return send(res, 200, { gone: files.length });
    }
    res.setHeader('Allow', 'GET, POST, DELETE'); throw new Fail(405, '쓸 수 없는 방법입니다.');
  } catch (e) { if (!(e instanceof Fail)) console.error('backup', e?.name || 'error'); send(res, e instanceof Fail ? e.status : 500, { error: e instanceof Fail ? e.message : '백업 서버에 문제가 있습니다. 잠시 뒤 다시 해 주세요.' }); }
}
