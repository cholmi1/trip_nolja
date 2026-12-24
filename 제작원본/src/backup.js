// 일정 백업 묶음을 만들고, 읽고, 합친다. 화면 없이 혼자 동작하며 서버(api/backup.mjs)와 같은 모양을 쓴다.
// 백업에는 일정만 담는다. AI 키와 화면 설정은 넣지 않는다.
export const APP = 'tteonaljido', VER = 1, MAX = 500;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

/* 예약번호와 메모를 뺀 사본 */
export function hush(t) {
  const c = JSON.parse(JSON.stringify(t));
  for (const d of c.days || []) for (const i of d.items || []) i.memo = '';
  for (const k of ['out', 'back']) if (c.fly && c.fly[k]) c.fly[k].code = '';
  if (c.stay) { if (own(c.stay, 'code')) c.stay.code = ''; if (own(c.stay, 'memo')) c.stay.memo = ''; }
  return c;
}
export const pack = (trips, { plain = false, at = new Date() } = {}) => ({ app: APP, v: VER, at: at.toISOString(), ...(plain ? { plain: true } : {}), trips: plain ? trips.map(hush) : trips });

/* 밖에서 온 자료를 다듬는다. 화면에 그대로 끼워 넣는 값은 정해진 모양만 받는다. */
const ID = /^[\w.\-+]{1,80}$/, NUM = new Set(['lat', 'lon', 'km', 'min', 'max', 'rain', 'year', 'stay', 'time', 'people', 'price', 'score', 'fame', 'seed', 'saved', 'from', 'to', 'arrDay', 'area']);
const IDK = new Set(['id', 'pid', 'fid']);
function scrub(v, key = '', depth = 0) {
  if (depth > 9) return null;
  if (v === null || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string') {
    if (IDK.has(key)) return ID.test(v) ? v : '';
    if (key === 'source' || key === 'url') return /^https:\/\/[^\s"'<>]+$/.test(v) ? v.slice(0, 2000) : '';
    return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, 4000);
  }
  if (Array.isArray(v)) return v.slice(0, 600).map(x => scrub(x, key, depth + 1));
  if (typeof v === 'object') { const o = {}; for (const k of Object.keys(v).slice(0, 1500)) if (k !== '__proto__' && k !== 'constructor' && k !== 'prototype') o[k] = scrub(v[k], k, depth + 1); return o; }
  return null;
}
// 숫자여야 하는 칸이 글자면 지운다. 항공편의 from·to·공항 코드는 글자라서 따로 둔다.
function numbers(o, skip = false) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) return o.forEach(x => numbers(x));
  for (const k of Object.keys(o)) { const v = o[k]; if (NUM.has(k) && !skip && typeof v === 'string') o[k] = v.trim() !== '' && Number.isFinite(+v) ? +v : null; else if (v && typeof v === 'object') numbers(v, k === 'fly'); }
}
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : null;
export function clean(raw) {
  const t = obj(scrub(raw)); if (!t || !t.id || !obj(t.city) || !t.city.id || !Array.isArray(t.days) || !t.days.length || t.days.length > 14) return null;
  numbers(t); if (!Number.isFinite(t.city.lat) || !Number.isFinite(t.city.lon) || !t.city.name) return null;
  t.title = String(t.title || t.city.name).slice(0, 40); t.start = /^\d{4}-\d{2}-\d{2}$/.test(t.start) ? t.start : '';
  const places = {}; for (const [k, p] of Object.entries(obj(t.places) || {})) if (ID.test(k) && obj(p)) { if (!Number.isFinite(p.lat) || !Number.isFinite(p.lon)) { delete p.lat; delete p.lon; } if (p.closedDays != null) p.closedDays = Array.isArray(p.closedDays) ? p.closedDays.filter(x => Number.isInteger(x) && x >= 0 && x < 7) : undefined; places[k] = p; }
  t.places = places; const seen = new Set();
  t.days = t.days.map(d => ({ items: (Array.isArray(d?.items) ? d.items : []).filter(i => obj(i) && i.id && i.name && !seen.has(i.id) && seen.add(i.id)).map(i => ({ ...i, name: String(i.name), query: String(i.query ?? i.name), memo: String(i.memo ?? ''), time: Number.isFinite(i.time) ? i.time : null, ...(i.stay != null && !Number.isFinite(i.stay) ? { stay: 60 } : {}) })) }));
  const o = obj(t.opts) || {}; t.opts = { pace: ['slow', 'mid', 'full'].includes(o.pace) ? o.pace : 'mid', interests: Array.isArray(o.interests) ? o.interests.filter(x => /^[a-z]{2,12}$/.test(x)) : [], from: Number.isFinite(o.from) ? o.from : 570, to: Number.isFinite(o.to) ? o.to : 1260 };
  const w = {}; for (const [k, x] of Object.entries(obj(t.weather) || {})) if (/^\d{1,2}$/.test(k) && obj(x) && Number.isFinite(x.min) && Number.isFinite(x.max)) w[k] = { type: x.type === 'forecast' ? 'forecast' : 'past', text: String(x.text || ''), max: x.max, min: x.min, rain: Number.isFinite(x.rain) ? x.rain : 0, year: Number.isFinite(x.year) ? x.year : 0 };
  t.weather = w;
  // 공항 코드와 역 이름은 고르기 칸에 그대로 들어가므로 모양을 본다
  const PORT = /^([A-Z0-9]{3,4}|[가-힣]{1,8}역)$/, ports = v => { const o = {}; for (const [k, p] of Object.entries(obj(v) || {})) if (PORT.test(k) && obj(p) && Number.isFinite(p.lat) && Number.isFinite(p.lon)) o[k] = { name: String(p.name || k), lat: p.lat, lon: p.lon }; return o; };
  if (t.ports != null) t.ports = ports(t.ports); const f = obj(t.fly); if (f && f.ports) f.ports = ports(f.ports);
  t.fly = f && PORT.test(f.from) && PORT.test(f.to) && obj(f.out) && obj(f.back) ? f : null;
  t.stay = obj(t.stay) || {}; if (t.stay.lat != null && !Number.isFinite(t.stay.lon)) t.stay = {};
  const cost = {}; for (const [k, v] of Object.entries(obj(t.cost) || {})) if (/^[a-z]{2,8}$/.test(k) && Number.isFinite(v)) cost[k] = v; t.cost = cost;
  t.done = obj(t.done) || {}; t.extra = (Array.isArray(t.extra) ? t.extra : []).filter(x => typeof x === 'string'); t.must = (Array.isArray(t.must) ? t.must : []).filter(x => ID.test(x));
  t.people = Math.max(1, Math.min(12, Math.round(t.people) || 2)); t.seed = Math.max(1, Math.round(t.seed) || 1); t.saved = Number.isFinite(t.saved) ? t.saved : 0;
  for (const k of ['foods', 'aiFoods', 'notes']) if (t[k] != null) t[k] = (Array.isArray(t[k]) ? t[k] : []).filter(x => obj(x) && x.id);
  return t;
}
/* 백업을 읽는다. 떠날지도 백업이 아니면 null */
export function unpack(text) {
  let o = text; if (typeof text === 'string') try { o = JSON.parse(text.replace(/^\ufeff/, '')); } catch { return null; }
  if (!obj(o) || o.app !== APP || !Array.isArray(o.trips)) return null;
  const all = o.trips.slice(0, MAX), trips = all.map(clean).filter(Boolean);
  return { at: typeof o.at === 'string' ? o.at : '', plain: !!o.plain, trips, bad: all.length - trips.length };
}
/* 같은 일정이면 나중에 고친 쪽을 남긴다. 지금 있는 일정은 지우지 않는다. */
export function merge(cur, inc) {
  const by = new Map(cur.map(t => [t.id, t])); let added = 0, updated = 0, same = 0;
  for (const t of inc) { const c = by.get(t.id); if (!c) { by.set(t.id, t); added++; } else if ((t.saved || 0) > (c.saved || 0)) { by.set(t.id, t); updated++; } else same++; }
  return { list: [...by.values()].sort((a, b) => (b.saved || 0) - (a.saved || 0)), added, updated, same };
}
export const said = r => [r.added && `${r.added}개를 가져왔습니다.`, r.updated && `${r.updated}개를 새 내용으로 바꿨습니다.`, r.same && `${r.same}개는 이미 있습니다.`].filter(Boolean).join(' ') || '가져올 일정이 없습니다.';
