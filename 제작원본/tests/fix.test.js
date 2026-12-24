import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import E from '../src/engine.cjs'; import * as R from '../src/trip.js'; import * as B from '../src/backup.js'; import { weather } from '../src/net.js'; import { autoPlan, itemOf } from '../src/planner.js'; import { curate } from '../src/picks.js'; import { CITIES } from '../src/cities.js';
const J = f => JSON.parse(fs.readFileSync('data/' + f)), D = J('places.json'), FOOD = J('food.json');
const trip = (id, back, n = 3, out) => { const city = CITIES.find(c => c.id === id), t = { id: 't' + id, title: city.name + ' 여행', city, start: '2027-01-14', days: Array.from({ length: n }, () => ({ items: [] })), places: {}, opts: { from: 570, to: 1260, pace: 'mid', interests: [] }, people: 2, fly: R.newFly(city), stay: {}, cost: {}, done: {}, extra: [], weather: {}, must: [], seed: 1, saved: 1000 }; if (back) t.fly.back.dep = back; if (out) t.fly.out.dep = out; return t; };
const fill = t => { const spans = R.spansOf(t), r = autoPlan(curate(t.city.id, D[t.city.id]), { days: t.days.length, start: t.start, pace: 'mid', seed: 1, dayStart: 570, dayEnd: 1260, spans, base: R.areaOf(t), foods: FOOD[t.city.id] || [] }); t.days = r.days; t.places = r.places; return t; };
const back = t => R.deadlines(t).find(x => x.key === 'back');

test('새벽 귀국편은 전날 날짜로 안내하고 마지막 날을 비운다', () => {
  const t = fill(trip('bangkok', '01:30')), b = back(t), s = R.spansOf(t);
  assert.equal(b.big, '전날(1월 15일) 22:30까지 수완나품공항'); assert.match(b.body, /전날\(1월 15일\) 22:00에는/); assert.equal(b.when, '1월 16일 01:30 출발');
  assert.equal(t.days[2].items.length, 0); assert.equal(s[1].eve, 1320); assert.equal(R.nights(t), 1); assert.deepEqual(R.stayDays(t), [0, 1]);
  const late = R.spansOf(trip('danang', '23:00')); assert.equal(late[1].eve, undefined); assert.equal(R.nights(trip('danang', '23:00')), 2);
});
test('새벽에 떠나는 날 남은 장소를 알려 주고 그날로 옮기지 않는다', () => {
  const t = fill(trip('bangkok', '22:00')); t.fly.back.dep = '01:30'; assert.ok(t.days[2].items.length); const o = { days: t.days, places: t.places, start: t.start, spans: R.spansOf(t), base: R.areaOf(t) }, is = E.review(o);
  assert.ok(is.some(i => i.kind === '돌아가는 날' && i.day === 2)); assert.ok(!is.some(i => i.fix && i.fix.to === 2));
});
test('전날 밤에 나서야 하면 전날 일정이 그 전에 끝난다', () => { for (const dep of ['00:10', '01:00', '02:30']) { const t = trip('danang', dep); t.opts.to = 1380; const s = R.spansOf(t); fill(t); const r = E.simulate(t.days[1].items, t.places, s[1].from, R.areaOf(t)).at(-1); assert.ok(r.start + r.stay <= Math.min(1260, s[1].eve) + 20, dep); } });
test('자정 직후 떠나는 가는 편도 전날로 안내한다', () => { assert.equal(R.deadlines(trip('bangkok', null, 3, '00:30')).find(x => /인천공항/.test(x.big)).big, '전날(1월 13일) 21:30까지 인천공항'); assert.equal(R.deadlines(trip('bangkok')).find(x => /인천공항/.test(x.big)).big, '06:30까지 인천공항'); });

test('여행 중에도 날씨를 받는다', async () => {
  const real = globalThis.fetch, urls = []; const p = n => String(n).padStart(2, '0'), iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  globalThis.fetch = async u => { urls.push(u); const time = [-1, 0, 1, 2].map(iso); return { ok: true, json: async () => ({ daily: { time, weather_code: [0, 3, 61, 0], temperature_2m_max: [1, 2, 3, 4], temperature_2m_min: [0, 0, 0, 0], precipitation_probability_max: [0, 0, 90, 0] } }) }; };
  try { const w = await weather(CITIES[0], iso(-1), 4); assert.match(urls[0], /past_days=1&/); assert.deepEqual(Object.keys(w), ['0', '1', '2', '3']); assert.equal(w[2].rain, 90); urls.length = 0; assert.deepEqual(await weather(CITIES[0], iso(-5), 3), {}); assert.equal(urls.length, 0); } finally { globalThis.fetch = real; }
});

test('붙여넣은 시각 범위와 번호를 바르게 읽는다', () => {
  const f = s => E.parsePlan(s).flatMap((d, n) => d.items.map(i => [n + 1, i.time == null ? '' : E.hm(i.time), i.name, i.stay ?? '']));
  assert.deepEqual(f('1일차\n10:00~12:00 경복궁\n13:00-14:30 북촌한옥마을\n10시~12시 창덕궁'), [[1, '10:00', '경복궁', 120], [1, '13:00', '북촌한옥마을', 90], [1, '10:00', '창덕궁', 120]]);
  assert.deepEqual(f('오후 1시~3시 종묘\n10~12시 남산\n11시~1시 인사동\n22:00-02:00 야시장\n9:30부터 11:00까지 덕수궁'), [[1, '13:00', '종묘', 120], [1, '10:00', '남산', 120], [1, '11:00', '인사동', 120], [1, '22:00', '야시장', 240], [1, '09:30', '덕수궁', 90]]);
  assert.deepEqual(f('1일차\n1. 63빌딩\n2. 경복궁\n3. 3.1운동기념관').map(x => x.slice(0, 3)), [[1, '', '63빌딩'], [1, '', '경복궁'], [1, '', '3.1운동기념관']]);
  assert.deepEqual(f('12.24(목) 경복궁\n12. 25 (금)\n명동\n12/26 남산\n12월 27일 종묘\n5일째\n북촌').map(x => [x[0], x[2]]), [[1, '경복궁'], [2, '명동'], [3, '남산'], [4, '종묘'], [5, '북촌']]);
  assert.equal(f('경복궁 (10:00)')[0][2], '경복궁'); const k = E.parsePlan('KTX 10:00~12:30 서울역')[0].items[0]; assert.ok(k.depart); assert.equal(k.stay, undefined);
});
test('하루 아홉 곳이 넘어도 가까운 순서를 찾는다', () => { const m = curate('seoul', D.seoul).slice(0, 12).map(x => itemOf(x)), places = Object.fromEntries(m.map(x => [x.item.id, x.place])), items = m.map(x => x.item), o = E.bestOrder(items, places); assert.ok(o.saved > 10); assert.equal(E.dayTravel(items, places).min - E.dayTravel(o.items, places).min, o.saved); assert.deepEqual(o.items.map(i => i.id).sort(), items.map(i => i.id).sort()); assert.equal(o.items[0], items[0]); });

test('백업했다 불러오면 일정이 그대로다', () => { for (const c of CITIES) { const t = fill(trip(c.id)); t.days.find(d => d.items.length).items[0].memo = '창가 "자리" <예약>'; const u = B.unpack(JSON.stringify(B.pack([t]))); assert.equal(u.bad, 0); assert.deepEqual(u.trips[0].days, JSON.parse(JSON.stringify(t.days)), c.id); assert.deepEqual(u.trips[0].fly, t.fly && JSON.parse(JSON.stringify(t.fly))); assert.deepEqual(Object.keys(u.trips[0].places), Object.keys(t.places)); assert.deepEqual(R.deadlines(u.trips[0]), R.deadlines(t)); } });
test('백업을 합칠 때 나중에 고친 쪽이 남고 지우지 않는다', () => { const a = { ...trip('seoul'), id: 'a', saved: 5 }, b = { ...trip('busan'), id: 'b', saved: 9 }, r = B.merge([a, b], [{ ...a, saved: 7, title: '새것' }, { ...b, saved: 2, title: '옛것' }, { ...trip('jeju'), id: 'c', saved: 1 }]); assert.deepEqual([r.added, r.updated, r.same], [1, 1, 1]); assert.equal(r.list.find(x => x.id === 'a').title, '새것'); assert.equal(r.list.find(x => x.id === 'b').title, '부산 여행'); });
test('예약번호와 메모를 빼고 백업할 수 있다', () => { const t = fill(trip('osaka')); t.fly.back.code = 'SECRET1'; t.stay = { id: 'h', name: '호텔', lat: 34, lon: 135, code: 'SECRET2', memo: 'SECRET3' }; t.days[0].items[0].memo = 'SECRET4'; assert.ok(!JSON.stringify(B.pack([t], { plain: true })).includes('SECRET')); assert.ok(JSON.stringify(t).includes('SECRET1')); });
test('이상한 백업은 거르고 위험한 값은 지운다', () => {
  for (const x of ['', '{}', '[]', '{"app":"tteonaljido"}', 'null', '{"app":"x","trips":[]}']) assert.equal(B.unpack(x), null); const t = fill(trip('paris')), id = t.days[1].items[0].id, bad = '"><img src=x onerror=alert(1)>';
  const e = JSON.parse(JSON.stringify(t)); e.places[id].pid = bad; e.places[id].ai = { source: 'javascript:alert(1)', t: '글' }; e.fly.to = bad; e.weather = { 0: { type: 'forecast', text: '맑음', max: bad, min: 1 }, [bad]: { max: 1, min: 1 } }; e.people = bad; e.cost = { [bad]: 1, stay: 5 }; e.days[1].items[1].id = bad; e.places[bad] = { lat: 1, lon: 1 };
  const c = B.unpack({ app: B.APP, v: 1, trips: [e, { id: bad }, 5, null] }); assert.equal(c.trips.length, 1); assert.equal(c.bad, 3); const s = JSON.stringify(c.trips[0]); assert.ok(!s.includes('onerror')); assert.ok(!s.includes('javascript:')); assert.equal(c.trips[0].fly, null); assert.equal(c.trips[0].people, 2); assert.deepEqual(c.trips[0].cost, { stay: 5 });
});
