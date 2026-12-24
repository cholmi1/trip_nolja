// 항공편·숙소·비용·준비물 계산. 화면 없이 혼자 동작한다.
import E from './engine.cjs';
import { CITY, COUNTRY, PORTS, PORT_LOCAL, hourOf } from './guide.js';
export const isRail = code => /역$/.test(code || '');
export const portOf = (code, F) => { const p = PORTS[code]; return p ? { code, name: p[0], lat: p[1], lon: p[2], n: PORT_LOCAL[code] || '' } : F && F.ports && F.ports[code] ? { code, ...F.ports[code] } : { code, name: code || '' }; };
export const guideOf = c => CITY[c.id] || null;
export const landOf = c => { const l = COUNTRY[c.country]; return l && !(l.label && c.id !== 'hongkong') ? { name: l.label || c.country, ...l } : c.country === '홍콩' ? { name: '홍콩', ...COUNTRY['중국'] } : null; };
export const tzOf = c => c.tz || (landOf(c) || {}).tz || 'Asia/Seoul';
const KO = new Set(['ICN', 'GMP', 'PUS', 'CJU', 'TAE', 'CJJ']);
export const origins = to => isRail(to) ? Object.keys(PORTS).filter(k => isRail(k) && k !== to) : to === 'CJU' ? ['GMP', 'PUS', 'TAE', 'CJJ'] : to === 'GMP' || to === 'PUS' ? [...KO].filter(k => k !== to && k !== 'ICN') : ['ICN', 'PUS', 'GMP', 'TAE', 'CJJ', 'CJU'];

/* 시간대: 그 도시의 벽시계와 세계표준시의 차이(분) */
export function offset(tz, date) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(date).map(x => [x.type, +x.value]));
    return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - date.getTime()) / 60000);
  } catch { return 540; }
}
export const gap = (a, b, date) => offset(b, date) - offset(a, date);
// 비행시간 어림: 서쪽으로 갈 때는 맞바람을 조금 더한다
export function flyMin(a, b, back) {
  if (a.lat == null || b.lat == null) return 120;
  const k = E.km(a, b);
  if (isRail(a.code) && isRail(b.code)) return Math.round((k * 1.25 / 170 * 60 + 15) / 5) * 5;
  return Math.round((k / 820 * 60 + 35 + (back ? -1 : 1) * Math.max(0, k - 5000) / 90) / 5) * 5;
}
export function legMin(T, back) {
  const f = T.fly, g = guideOf(T.city), given = back ? f.back.min : f.out.min;
  if (given) return given;
  if (g && f.from === g.from && f.to === g.ports[0]) return g.min[back ? 1 : 0];
  const a = portOf(f.from, f), b = portOf(f.to, f);
  if (g && !isRail(f.to) && KO.has(f.from)) return Math.round((g.min[back ? 1 : 0] + (E.km(a, b) - E.km(portOf(g.from), b)) / 820 * 60) / 5) * 5;
  return flyMin(back ? b : a, back ? a : b, back);
}
export function newFly(city) {
  const g = guideOf(city);
  if (!g || city.id === 'seoul') return null;
  return { from: g.from, to: g.ports[0], out: { dep: g.dep[0], no: '', arr: '', arrDay: null, code: '', sure: false }, back: { dep: g.dep[1], no: '', arr: '', arrDay: null, code: '', sure: false } };
}
const stamp = (start, n, min, tz) => { const d = E.dateOf(start, n), u = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + min * 6e4; return u - offset(tz, new Date(u)) * 6e4; };
/* 한 편의 출발·도착(각 도시 시각). day는 여행 첫날을 0으로 센 날짜 */
export function leg(T, back) {
  const f = T.fly; if (!f) return null;
  const L = back ? f.back : f.out, dep = hourOf(L.dep), day = back ? T.days.length - 1 : 0, home = 'Asia/Seoul', away = tzOf(T.city);
  if (dep == null) return null;
  const min = legMin(T, back), start = T.start || '2027-03-10', t0 = stamp(start, day, dep, back ? away : home), dt = new Date(t0 + min * 6e4), to = back ? home : away;
  const local = dt.getTime() + offset(to, dt) * 6e4, d0 = E.dateOf(start, 0), base = Date.UTC(d0.getFullYear(), d0.getMonth(), d0.getDate());
  let arrDay = Math.floor((local - base) / 864e5), arr = Math.round((local - base) / 6e4) - arrDay * 1440;
  if (hourOf(L.arr) != null) { const given = hourOf(L.arr), guess = arr; arr = given; if (L.arrDay != null) arrDay = day + L.arrDay; else if (guess - given > 720) arrDay++; else if (given - guess > 720) arrDay--; }
  return { dep, arr, day, arrDay, min, from: portOf(back ? f.to : f.from, f), to: portOf(back ? f.from : f.to, f), no: L.no, sure: L.sure, rail: isRail(f.to), code: L.code };
}
const intl = T => { const l = landOf(T.city); return !(l && l.home); };
export const early = T => { const f = T.fly; return !f ? 0 : isRail(f.to) ? 25 : intl(T) ? 180 : 75; }; // 출발 전에 도착해 있을 시간
export const landing = T => { const f = T.fly; return !f ? 0 : isRail(f.to) ? 10 : intl(T) ? 60 : 25; }; // 내려서 밖으로 나오는 시간
export const rideOf = T => { const g = guideOf(T.city), f = T.fly; if (!g || !f) return { min: 50, name: '', fare: '', note: '' }; const l = g.ride.filter(r => rideFits(T, r)), r = l.find(x => x[0] === f.ride) || l[0] || g.ride[0]; return { name: r[0], min: r[1], fare: r[2], note: r[3] }; };
export const rideFits = (T, r) => { const f = T.fly; if (!f || T.city.id !== 'tokyo') return true; const hnd = /하네다/.test(r[3]); return f.to === 'HND' ? hnd : !hnd; };
export function areaOf(T) { const g = guideOf(T.city), s = T.stay || {}; if (s.lat != null) return s; const a = g && (g.areas[s.area || 0]); return a ? { name: a[0] + ' 근처', lat: a[1], lon: a[2], guess: true } : null; }
/* 날마다 쓸 수 있는 시간. 도착하는 날과 돌아가는 날은 항공편에 맞춘다. */
export function spansOf(T) {
  const n = T.days.length, o = T.opts, S = Array.from({ length: n }, () => ({ from: o.from, to: o.to })), a = leg(T, false), b = leg(T, true), ride = rideOf(T).min, w = T.fly && isRail(T.fly.to) ? '기차 시각에 맞추려면' : '비행기 시각에 맞추려면';
  if (a) {
    for (let k = 0; k < Math.min(n, a.arrDay); k++) S[k] = { from: o.to, to: o.to, fly: true };
    if (a.arrDay >= 0 && a.arrDay < n) { const t = Math.ceil((a.arr + landing(T) + ride) / 10) * 10; S[a.arrDay].from = Math.min(1435, Math.max(o.from, t)); S[a.arrDay].arrive = true; }
  }
  if (b) { const s = S[n - 1], t = Math.floor((b.dep - early(T) - ride) / 10) * 10; if (t < s.to) { s.to = Math.max(0, t); s.hard = w; } s.leave = t;
    // 아침 6시 전에 나서야 하면 그날은 들를 시간이 없다. 전날 밤에 나서야 하면 전날 일정도 그 시각에 맞춘다.
    if (t < 360) { s.gone = `${b.rail ? '열차' : '비행기'}가 ${E.hm(b.dep)}에 떠납니다.`; const p = S[n - 2]; if (t < 0 && p) { p.eve = 1440 + t; if (p.eve < p.to) { p.to = p.eve; p.hard = w; } } }
    else if (s.from > s.to) s.from = Math.min(s.from, s.to);
  }
  return S;
}
/* 숙소에 들어가는 날과 나오는 날. 새벽 비행기라 전날 밤에 나서면 하루 일찍 나온다. */
export const stayDays = T => { const a = leg(T, false), k = Math.min(a ? Math.max(0, a.arrDay) : 0, T.days.length - 1), out = T.days.length - 1 - (leg(T, true) && spansOf(T).at(-1).leave < 0 ? 1 : 0); return [k, Math.max(k, out)]; };
export const nights = T => { const [a, b] = stayDays(T); return b - a; };
const pad = n => String(n).padStart(2, '0');
export const iso = d => d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '';

/* 비용 어림(원). 직접 적은 금액이 있으면 그것을 쓴다. */
export function costs(T) {
  const g = guideOf(T.city), n = T.people || 2, N = nights(T), own = T.cost || {}, day = g ? g.day : null, D = Math.max(1, T.days.length - (leg(T, false) ? Math.max(0, leg(T, false).arrDay) : 0));
  const rooms = Math.ceil(n / 2), rows = [];
  const push = (k, name, guess, how) => { const v = own[k]; rows.push({ k, name, how, guess, sum: v != null ? v : guess, own: v != null }); };
  if (T.fly) push('fly', isRail(T.fly.to) ? '기차 왕복' : '항공 왕복', null, `${n}명. 요금이 날마다 달라 어림하지 않았습니다`);
  if (N) push('stay', '숙박', day ? day[2] * N * rooms : null, day ? `방 ${rooms}개 × ${N}박, 1박 ${won(day[2])} 기준` : `방 ${rooms}개 × ${N}박`);
  push('food', '식사', day ? day[0] * D * n : null, day ? `${n}명 × ${D}일, 하루 ${won(day[0])} 기준` : `${n}명 × ${D}일`);
  push('move', T.city.id === 'jeju' ? '렌터카·교통' : '시내 교통', day ? day[1] * D * n : null, day ? `${n}명 × ${D}일, 하루 ${won(day[1])} 기준` : `${n}명 × ${D}일`);
  push('see', '입장료·체험', null, '갈 곳이 정해지면 적어 주세요');
  push('etc', '쇼핑·통신·보험', null, '');
  const base = rows.reduce((s, r) => s + (r.sum || 0), 0), spare = Math.round(base * 0.1 / 1e4) * 1e4;
  return { rows, base, spare, total: base + spare, noFly: !!T.fly && own.fly == null, people: n };
}
export const won = v => v >= 1e4 ? `${(Math.round(v / 1e3) / 10).toLocaleString('ko-KR')}만 원` : `${Math.round(v).toLocaleString('ko-KR')}원`;

/* 시간이나 날짜를 미리 정해야 들어가는 곳 */
const BOOK = { '루브르 박물관': '입장 시간', 에펠탑: '전망대 표', 생트샤펠: '입장 시간', '노트르담 대성당': '무료 입장 시간(줄 서기도 가능)', 콜로세움: '입장 시간', '포로 로마노': '콜로세움과 함께 쓰는 표', '바티칸 미술관': '입장 시간', '보르게세 미술관': '입장 시간(예약한 사람만)', '사그라다 파밀리아': '입장 시간', '구엘 공원': '입장 시간', '피카소 미술관': '입장 시간', '자유의 여신상': '배와 왕관 표', '유니버설 스튜디오 재팬': '날짜 표와 빠른 입장권', '유니버설 스튜디오 싱가포르': '날짜 표', '홍콩 디즈니랜드': '날짜 표', 창덕궁: '후원 해설 시간', 런던탑: '날짜 표', '런던 아이': '시간 표', '엠파이어 스테이트 빌딩': '시간 표', '시드니 오페라 하우스': '내부 안내 시간', '도쿄 스카이트리': '날짜 표가 조금 쌉니다' };
export const toBook = T => T.days.flatMap((d, n) => d.items.filter(i => BOOK[i.name] || BOOK[i.query]).map(i => ({ n, name: i.name, why: BOOK[i.name] || BOOK[i.query] })));

/* 놓치면 안 되는 것 */
export function deadlines(T) {
  const out = [], l = landOf(T.city), a = leg(T, false), b = leg(T, true), w = a && a.rail ? '역' : '공항', d = n => { const x = E.dateOf(T.start, n); return x ? `${x.getMonth() + 1}월 ${x.getDate()}일` : ''; };
  // 자정을 넘겨 전날이 되면 날짜를 함께 적는다
  const clock = (n, m) => (m < 0 ? `전날${T.start ? `(${d(n - 1)})` : ''} ` : '') + E.hm((m + 1440) % 1440);
  if (l && l.entry && l.entry.need) out.push({ big: l.entry.form, when: T.start ? (l.entry.days <= 3 ? `${d((a ? Math.max(0, a.arrDay) : 0) - l.entry.days)}부터 도착 전까지` : `늦어도 ${d(-l.entry.days)}까지`) : `도착 ${l.entry.days}일 전`, body: l.entry.note, url: l.entry.url, key: 'form' });
  if (a) out.push({ big: `${clock(0, a.dep - early(T))}까지 ${a.from.name}`, when: `${d(0) || '떠나는 날'} ${E.hm(a.dep)} 출발`, body: `${a.rail ? '열차' : '비행기'}가 떠나기 ${E.dur(early(T))} 전입니다.${a.sure ? '' : ' 아직 정하지 않은 예시 시각입니다.'}` });
  if (b) out.push({ big: `${clock(T.days.length - 1, b.dep - early(T))}까지 ${b.from.name}`, when: `${d(T.days.length - 1) || '돌아오는 날'} ${E.hm(b.dep)} 출발`, body: `시내에서 ${clock(T.days.length - 1, spansOf(T).at(-1).leave)}에는 나서야 합니다.${b.sure ? '' : ' 아직 정하지 않은 예시 시각입니다.'}`, key: 'back' });
  const k = toBook(T); if (k.length) out.push({ big: `미리 예약할 곳 ${k.length}곳`, when: k.map(x => x.name).slice(0, 3).join(', '), body: k.map(x => `${x.name}: ${x.why}`).join('. ') + '.', key: 'book' });
  return out;
}

/* 준비물 */
export function packing(T) {
  const l = landOf(T.city), home = l && l.home, W = Object.values(T.weather || {}), cold = W.some(w => w.min <= 5), hot = W.some(w => w.max >= 28), rain = W.some(w => w.rain >= 40 || /비|소나기|뇌우/.test(w.text || '')), rail = T.fly && isRail(T.fly.to), G = [];
  G.push(['한 달 전', [T.fly && [rail ? '왕복 기차표' : '왕복 항공권', 'ticket'], ['숙소 예약', 'hotel'], !home && ['여권 만료일이 6개월 넘게 남았는지 보기', 'pass'], l && l.entry && l.entry.need && l.entry.days > 3 && [`${l.entry.form} 신청${l.entry.fee ? `(${l.entry.fee})` : ''}`, 'form'], ...toBook(T).map(x => [`${x.name} ${x.why}`, 'b-' + x.name])]]);
  G.push(['일주일 전', [!home && ['로밍이나 이심(eSIM) 고르기', 'sim'], !home && ['여행자 보험', 'ins'], !home && l && [`${l.cn} 조금 바꾸기`, 'cash'], !home && ['해외에서 쓸 카드 확인', 'card'], T.city.id === 'jeju' && ['렌터카 예약과 면허증', 'car'], ['갈 식당이 문을 여는지 지도에서 다시 보기', 'food']]]);
  G.push(['사흘 전', [l && l.entry && l.entry.need && l.entry.days <= 3 && [`${l.entry.form} 적기`, 'form'], ['날씨 다시 보기', 'wx'], !home && ['지도 앱에서 도시를 미리 내려받기', 'map']]]);
  G.push(['짐 싸기', [!home && ['여권과 사본', 'p1'], [home ? '신분증' : '국제 결제 카드 두 장', 'p2'], !home && l && !/그대로|대체로/.test(l.plug) && [`전기 어댑터: ${l.plug.replace(/ 어댑터 필요/, '')}`, 'plug'], ['휴대폰 충전기와 보조 배터리(기내 가방에)', 'bat'], cold && ['두꺼운 겉옷과 장갑', 'cold'], hot && ['얇은 옷, 모자, 자외선 차단제', 'hot'], rain && ['접는 우산', 'umb'], T.days.some(d => d.items.some(i => /왕궁|프라깨오|왓 |모스크|사원|대성전/.test(i.name))) && ['어깨와 무릎을 가리는 옷', 'wear'], ['늘 먹는 약', 'med']]]);
  return G.map(([t, a]) => [t, a.filter(Boolean)]);
}
