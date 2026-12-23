// 자동 일정: 가까운 곳끼리 하루씩 묶기 → 순서 정하기 → 그 길목의 식당 넣기
import E from './engine.cjs';
import { stayFor } from './places.js';
export const PACE = { slow: { n: 3, label: '여유롭게' }, mid: { n: 4, label: '적당하게' }, full: { n: 6, label: '알차게' } };
let seq = 0;
export const uid = () => 'i' + Date.now().toString(36) + (seq++).toString(36);
export function itemOf(p, more = {}) {
  const id = uid();
  return { item: { id, name: p.name, query: p.name, time: null, depart: false, ride: null, stay: stayFor(p.cat, p.name), kind: 'place', memo: '', pid: p.id, ...more }, place: { lat: p.lat, lon: p.lon, cat: p.cat, img: p.img || null, desc: p.desc || '', hours: p.hours || null, pid: p.id, ...(p.n ? { n: p.n } : {}), ...(p.addr ? { addr: p.addr } : {}) } };
}
export const foodPlace = f => ({ lat: f.lat, lon: f.lon, cat: 'food', img: null, desc: f.desc || '', menu: f.menu || '', price: f.price || 0, hours: f.hours || null, n: f.n || '', addr: f.addr || '', fid: f.id, live: !!f.live, ...(f.ai ? { ai: f.ai } : {}) });
export const foodItem = (f, slot) => ({ id: uid(), name: f.name, query: f.name, time: null, depart: false, ride: null, stay: 60, kind: 'meal', slot, memo: '', fid: f.id });
// 적은 이름과 추천 장소를 잇는다. 「서울역」이 「서울역사박물관」에 붙지 않도록 낱말이 같거나 대부분 겹칠 때만 같은 곳으로 본다.
export function sameName(pool, q) {
  const n = s => s.replace(/\s/g, ''), k = n(q || '');
  if (!k) return undefined;
  return pool.find(p => n(p.name) === k) || pool.find(p => p.name.split(/[·\s(),]+/).includes(q.trim())) || (/역$/.test(k) || k.length < 3 ? undefined : pool.find(p => n(p.name).includes(k) && k.length / n(p.name).length >= 0.6));
}
export const meal = (name, slot) => ({ id: uid(), name, query: name, time: null, depart: false, ride: null, stay: 60, kind: 'meal', slot, memo: '' });
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const NIGHT = /타워|야시장|전망|스카이|브리지|대교|다리|광장$|거리$|해변|해수욕장|월지|피크|도톤보리|타임스|클라크키|아시아티크|롱교|란콰이퐁|마리나|샌즈|루프탑/;
// 끼니가 되기 어려운 간식 가게. 맛집 목록에는 보이지만 점심·저녁으로 넣지 않는다.
export const SNACK = /젤라토|마카롱|쿠키|커피|핫초콜릿|디저트|빙수|탕위안|바클라바|보자|피자 비앙카|멸치튀김|수플리|다코야키|돼지고기만두|밀크티|고등어케밥|카야토스트|파인애플번|김밥|토스트/;
const closedOn = (p, date) => { const s = E.status({ query: p.name }, p, date); return s.known && s.closed; };
const big = p => stayFor(p.cat, p.name) >= 240;

/* 하루 묶음 만들기. 점수가 높은 곳을 씨앗으로 잡고, 이미 고른 곳에서 멀수록 점수를 깎으며 채운다. */
function group(pool, caps, { interests, must, start, base, rand, wild }) {
  const sc = new Map(pool.map(p => [p.id, (interests.length ? p.score * (interests.includes(p.cat) ? 1.25 : 0.4) : p.score) + (wild ? rand() * wild : 0)]));
  const left = new Set(pool), days = caps.map(() => []), req = new Set(must.map(p => p.id));
  // 도시 크기에 맞춘 거리 벌점: 명소가 촘촘한 도시일수록 조금만 멀어도 많이 깎는다
  const near = pool.slice(0, 16).map(p => pool.slice(0, 16).filter(q => q !== p).map(q => E.km(p, q)).sort((a, b) => a - b)[2] || 1).sort((a, b) => a - b), unit = Math.max(0.7, Math.min(5, near[near.length >> 1] || 1)), lam = 2.6 / unit;
  const cats = {}, order = caps.map((n, d) => d).filter(d => caps[d] > 0).sort((a, b) => caps[b] - caps[a] || a - b), take = (p, d) => { days[d].push(p); left.delete(p); cats[p.cat] = (cats[p.cat] || 0) + 1; };
  const bad = (p, d) => start && closedOn(p, E.dateOf(start, d));
  const skip = p => !req.has(p.id) && big(p) && !interests.includes('fun');
  for (const d of order) {
    let s = null, sv = -1e9;
    for (const p of left) { if (skip(p) || bad(p, d)) continue; const v = sc.get(p.id) + (req.has(p.id) ? 60 : 0) - (caps[d] <= 1 && base ? Math.min(6, E.km(p, base) * 0.5) : 0) - (caps[d] < 3 && big(p) ? 50 : 0); if (v > sv) { sv = v; s = p; } }
    if (!s) continue; take(s, d);
    let room = caps[d] - (big(s) ? 3 : 1);
    while (room > 0) {
      let b = null, bv = -1e9;
      for (const p of left) {
        if (skip(p) || bad(p, d) || big(p)) continue;
        const k = Math.min(...days[d].map(q => E.km(p, q))), far = Math.max(...days[d].map(q => E.km(p, q)));
        let v = sc.get(p.id) - k * lam - far * lam * 0.25 + (req.has(p.id) ? (k < unit * 4 ? 14 : 0) : 0);
        v -= days[d].filter(q => q.cat === p.cat).length * (interests.includes(p.cat) ? 0.3 : 1.1);
        if (k < 0.06) v -= 5; // 같은 자리의 다른 이름
        if (v > bv) { bv = v; b = p; }
      }
      if (!b || (days[d].length > 1 && bv < -9)) break;
      take(b, d); room--;
    }
  }
  // 꼭 갈 곳이 남았으면 가장 가까운 날에 넣고, 그날의 덜 중요한 곳을 뺀다
  for (const p of must) if (left.has(p)) {
    const c = order.filter(d => !bad(p, d)), d = (c.length ? c : order).reduce((a, b) => { const f = x => (days[x].length ? Math.min(...days[x].map(q => E.km(p, q))) : 0) + (days[x].some(q => !req.has(q.id)) ? 0 : 50); return f(b) < f(a) ? b : a; }, (c.length ? c : order)[0]);
    if (d == null) break;
    const out = days[d].filter(q => !req.has(q.id)).sort((a, b) => sc.get(a.id) - sc.get(b.id))[0];
    if (out && days[d].length >= caps[d]) days[d].splice(days[d].indexOf(out), 1);
    take(p, d);
  }
  const travel = days.reduce((s, g) => s + walk(route(g, base)), 0), val = days.flat().reduce((s, p) => s + sc.get(p.id), 0);
  return { days, value: val - travel * 0.055 };
}
const walk = l => l.reduce((s, p, i) => s + (i ? E.travelMin(l[i - 1], p) : 0), 0);
export function route(list, base = null) {
  if (list.length < 2) return list.slice();
  const cost = o => walk(o) + (base ? (E.travelMin(base, o[0]) + E.travelMin(o.at(-1), base)) * 0.6 : 0) + o.reduce((s, p, i) => s + (NIGHT.test(p.name) ? (o.length - 1 - i) * 3 : 0) + (p.cat === 'museum' && i === o.length - 1 ? 8 : 0), 0);
  let best = null, bc = 1e9;
  if (list.length <= 7) (function go(cur, rest) { if (!rest.length) { const c = cost(cur); if (c < bc) { bc = c; best = cur; } return; } rest.forEach((p, i) => go([...cur, p], rest.filter((_, j) => j !== i))); })([], list);
  else {
    best = [list[0]]; const rest = list.slice(1);
    while (rest.length) { const l = best.at(-1); rest.sort((a, b) => E.km(l, a) - E.km(l, b)); best.push(rest.shift()); }
  }
  return best;
}
/* 앞뒤 장소에서 가장 덜 돌아가고, 그 시각에 문을 여는 식당 */
export function nearFood(foods, { prev, next, at, date, used = new Set(), menus = [] }, n = 1) {
  const a = prev || next; if (!a) return [];
  const list = [];
  for (const f of foods) {
    if (f.lat == null || used.has(f.id) || used.has('=' + f.name) || SNACK.test(f.menu || '')) continue;
    const h = date && f.hours ? E.hoursOn(f.hours, date) : null;
    if (h && (!h.open || (at != null && !h.spans.some(([x, y]) => at >= x - 10 && at + 40 <= y)))) continue;
    const go = E.travelMin(a, f), extra = next && prev ? go + E.travelMin(f, next) - E.travelMin(prev, next) : go;
    list.push({ f, extra, go, v: Math.max(extra, go * 0.8) + (menus.includes(f.menu) ? 6 : 0) + (f.price === 3 ? 4 : 0) + (f.live ? 3 : 0) });
  }
  return list.sort((x, y) => x.v - y.v).slice(0, n);
}
export function withMeals(items, places, dayStart, dayEnd, o = {}) {
  const out = items.filter(i => i.kind !== 'meal'), used = o.used || new Set(), menus = o.menus || [], foods = o.foods || [], base = o.base || null;
  if (!out.length) return out;
  const spot = i => i && places[i.id] && places[i.id].lat != null ? places[i.id] : null;
  const put = (slot, from) => {
    const sim = () => E.simulate(out, places, dayStart, base), rows = sim(), k = rows.findIndex(r => r.start + r.stay >= from), end = rows.at(-1).start + rows.at(-1).stay;
    let at;
    if (slot === '점심' && dayStart >= 750) at = 0; // 점심때 도착한 날은 먹고 시작한다
    else if (slot === '저녁') {
      // 야경이 좋은 곳은 저녁 식사 뒤에 둔다
      const last = out.at(-1); at = out.length > 1 && last.kind !== 'meal' && NIGHT.test(last.name) && last.stay <= 80 ? out.length - 1 : out.length;
      if (end < 930 && at === out.length && dayEnd - end < 300) return;
    } else if (k < 0) { if (end < from - 90) return; at = out.length; } else at = rows[k].start + rows[k].stay > from + 90 && k > 0 ? k : k + 1; // 다음 장소를 마친 뒤가 너무 늦으면 그 앞에 넣는다
    const prev = spot(out[at - 1]) || base, next = spot(out[at]), t0 = at ? rows[at - 1].start + rows[at - 1].stay : dayStart, t = Math.max(t0 + 10, slot === '저녁' ? 1050 : 660);
    const hit = nearFood(foods, { prev, next, at: t, date: o.date, used, menus })[0], ok = hit && hit.go <= (o.reach || 35);
    const m = ok ? foodItem(hit.f, slot) : meal(`${slot} 식사`, slot);
    if (ok) { places[m.id] = foodPlace(hit.f); used.add(hit.f.id); used.add('=' + hit.f.name); menus.push(hit.f.menu); }
    out.splice(at, 0, m);
    const r = E.simulate(out, places, dayStart, base)[at], min = slot === '저녁' ? 1050 : 660;
    if (r.start < min) m.time = min;
  };
  if (dayStart < 840 && (dayStart < 750 || dayEnd - dayStart >= 240)) put('점심', 690);
  if (dayEnd >= 1140) put('저녁', 1050);
  return out;
}
export function buildDay(list, places, o) {
  let keep = route(list, o.base), all = [];
  const req = new Set((o.must || []).map(p => p.id));
  while (keep.length) {
    const made = keep.map(p => itemOf(p)), items = made.map(m => m.item), mine = {};
    made.forEach(m => { mine[m.item.id] = m.place; });
    // 하루가 넘치면 머무는 시간을 최소 60%까지만 줄이고, 그래도 넘치면 덜 중요한 곳을 뺀다
    for (let t = 0; t < 5; t++) {
      const used = new Set(o.used || []), menus = (o.menus || []).slice(), pl = { ...mine };
      all = withMeals(items, pl, o.dayStart, o.dayEnd, { ...o, used, menus });
      const r = E.simulate(all, pl, o.dayStart, o.base).at(-1);
      if (r.start + r.stay <= o.dayEnd + (o.hard ? 0 : 20) || (t === 4 && !keep.some(p => !req.has(p.id)))) { Object.assign(places, pl); used.forEach(x => o.used && o.used.add(x)); if (o.menus) o.menus.splice(0, 9, ...menus); return all; }
      if (t < 4) items.forEach(i => { i.stay = Math.max(30, Math.round(i.stay * 0.9 / 5) * 5); });
    }
    const drop = keep.filter(p => !req.has(p.id)).sort((a, b) => a.score - b.score)[0] || keep.at(-1);
    keep = route(keep.filter(p => p !== drop), o.base);
  }
  return [];
}
// spans: [{from,to,hard}] 날마다 쓸 수 있는 시간. 없으면 dayStart~dayEnd를 매일 쓴다.
export function autoPlan(pool, o) {
  const N = PACE[o.pace || 'mid'].n, places = {}, must = o.must || [], interests = o.interests || [], base = o.base || null;
  const spans = o.spans || Array.from({ length: o.days }, () => ({ from: o.dayStart, to: o.dayEnd }));
  const caps = spans.map(s => { const free = s.to - s.from; return free < 75 ? 0 : Math.max(1, Math.min(N, Math.floor((free - 20) / (N > 4 ? 95 : N > 3 ? 120 : 150)))); });
  if (must.length > caps.reduce((a, b) => a + b, 0)) caps.forEach((c, d) => { if (c) caps[d] = Math.max(c, Math.ceil(must.length / Math.max(1, caps.filter(Boolean).length))); });
  const ban = o.ban || new Set(), use = pool.filter(p => !ban.has(p.id)), rand = rng((o.seed || 1) * 7919), wild = (o.seed || 1) > 1 ? 3 : 0;
  // 갈 만한 곳보다 칸이 많으면 날마다 고르게 줄인다
  const have = use.filter(p => must.includes(p) || !big(p) || interests.includes('fun')).length;
  while (caps.reduce((x, y) => x + y, 0) > have) { const m = Math.max(...caps); if (m <= 1) break; caps[caps.lastIndexOf(m)]--; }
  // 씨앗을 조금씩 바꿔 여러 번 묶어 보고, 볼 것이 많으면서 이동이 적은 것을 고른다
  let best = null; for (let k = 0; k < 10; k++) { const g = group(use, caps, { interests, must, start: o.start, base, rand, wild: k ? 1.6 + wild : wild }); if (!best || g.value > best.value + 0.01) best = g; if (wild && k === 3) break; }
  const used = o.used || new Set(), menus = [];
  return { days: best.days.map((g, d) => ({ items: buildDay(g, places, { dayStart: spans[d].from, dayEnd: spans[d].to, hard: spans[d].hard, base, must, foods: o.foods || [], used, menus, date: o.start ? E.dateOf(o.start, d) : null }) })), places };
}
