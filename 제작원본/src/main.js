import E from './engine.cjs';
import DATA from '../data/places.json';
import INFO from '../data/info.json';
import FOOD from '../data/food.json';
import STAY from '../data/stay.json';
import { CITIES } from './cities.js';
import { CATS, fetchPlaces, photo, photoPage, stayFor } from './places.js';
import { curate } from './picks.js';
import { autoPlan, itemOf, meal, PACE, uid, sameName, foodItem, foodPlace, nearFood, SNACK } from './planner.js';
import * as R from './trip.js';
import * as V from './pages.js';
import * as AI from './ask.js';
import * as API from './api.js';
import * as CLIP from './clip.js';
import { kml, counts, fileName } from './kml.js';
import { brief } from './words.js';
import { DAY } from './colors.js';
import * as B from './backup.js';
import { SITE, OLD } from './site.js';
import { search, jpAddr, refs, findCity, weather, zone, airports, intros, foodsNear, rates } from './net.js';
import { picture } from './picture.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = V.esc;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasFinal = w => { const c = w.charCodeAt(w.length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 !== 0; };
const eul = w => w + (hasFinal(w) ? '을' : '를');
const ic = { grip: '<path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01" stroke-width="3"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M6 9l6 6 6-6"/>', undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>', meal: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 1-3 4-3 8h3zm0 0v18"/>', pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', check: '<path d="M5 12.500l4.500 4.500L19 7.500"/>', back: '<path d="M15 5l-7 7 7 7"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>' };
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic[n]}</svg>`;
const day0 = (n = 0) => { const t = new Date(); t.setDate(t.getDate() + n); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const mins = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };

/* ---------- 저장 ---------- */
const MOVED = !__WEB__ && location.origin === OLD;
const pref = (k, v) => { try { if (v == null) return JSON.parse(localStorage['ttj.' + k] || 'null'); localStorage['ttj.' + k] = JSON.stringify(v); } catch { return null; } };
const KEY = 'ttj.trips'; let saveFail = false; // __WEB__: 웹사이트 판(true)인지, 내려받아 쓰는 판(false)인지. build.mjs가 정한다
const trips = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const put = l => { try { localStorage.setItem(KEY, JSON.stringify(l)); saveFail = false; return true; } catch { if (!saveFail) toast('이 브라우저의 저장 공간이 모자랍니다. 백업한 뒤 지난 일정을 지워 주세요.'); saveFail = true; return false; } };
const keep = () => { T.saved = Date.now(); put([T, ...trips().filter(t => t.id !== T.id)]); };

/* ---------- 상태 ---------- */
// 예전에 저장한 AI 키가 남아 있으면 지운다
for (const st of ['localStorage', 'sessionStorage']) try { window[st].removeItem('ttj.key'); } catch { /* 저장소를 못 쓰는 브라우저 */ }
const told = (p, i = INFO[p.id] || {}) => ({ ...p, desc: i.t || p.desc, n: i.n || p.n || '' });
const pools = {}; CITIES.forEach(c => { pools[c.id] = curate(c.id, DATA[c.id]).map(p => told(p)); });
const descOf = pl => (pl.ai && pl.ai.t) || (INFO[pl.pid] || {}).t || pl.desc || '', nameOf = pl => pl.n || (INFO[pl.pid] || {}).n || '';
const foodsOf = t => [...(t.aiFoods || []), ...(FOOD[t.city.id] || t.foods || [])];
const F = { city: null, start: day0(21), days: 3, pace: 'mid', interests: [], must: [], people: 2 };
let T = null, UI = { view: 'home', fx: null, hotels: null, day: 0, tab: 'plan', sel: null, edit: null, q: '', cat: '', found: null, busy: '' }, undo = [], globe = null, map = null, mapFail = false;
let toastT;
function toast(m, act) { const t = $('#toast'); t.innerHTML = `<span>${esc(m)}</span>${act ? `<button type="button">${esc(act[0])}</button>` : ''}`; t.classList.add('on'); if (act) t.querySelector('button').onclick = () => { t.classList.remove('on'); act[1](); }; clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), act ? 7000 : 4200); }
function dialog(title, body, wire) {
  const d = document.createElement('dialog'); d.className = 'dlg'; d.setAttribute('aria-label', title);
  d.innerHTML = `<div class="dlg-in"><header><h2>${esc(title)}</h2><button type="button" class="ib" data-close aria-label="닫기">${svg('x')}</button></header>${body}</div>`;
  $('#layer').appendChild(d); d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.showModal(); wire && wire(d); return d;
}

/* ---------- 표지 ---------- */
const LINE = { seoul: '궁궐과 골목 사이를 걷는 도시', busan: '바다를 끼고 언덕을 오르는 도시', jeju: '오름과 폭포, 섬 속의 섬', gyeongju: '천 년 전 왕들의 동네', tokyo: '신사 옆에 마천루가 선 도시', osaka: '성에서 시장까지 지하철 몇 정거장', kyoto: '절과 정원이 이어지는 길', fukuoka: '공원과 바다가 가까운 도시', taipei: '낮에는 사당, 밤에는 야시장', hongkong: '산꼭대기에서 항구를 내려다보는 도시', bangkok: '강을 따라 사원이 이어지는 도시', danang: '해변과 산이 맞닿은 곳', singapore: '정원 안에 도시가 있는 곳', paris: '강변을 따라 미술관을 잇는 길', london: '다리와 탑, 넓은 공원', rome: '유적 사이로 광장이 열리는 도시', barcelona: '가우디의 건물과 바닷가 시장', istanbul: '두 대륙 사이의 첨탑과 시장', newyork: '공원 하나에 미술관 여럿', sydney: '항구를 따라 걷는 도시' };
function cover() {
  const l = trips(), max = day0(700);
  $('#cover').innerHTML = `
  <header class="top"><a class="logo" href="#" data-go="home">떠날지도</a>
    <button type="button" class="ib burger" aria-label="메뉴" aria-expanded="false" data-go="menu">${svg('menu')}</button>
    <nav aria-label="주요 메뉴"><a href="#pick" data-go="pick">장소 고르기</a><a href="#mine" data-go="mine">내 일정</a></nav></header>
  <main><section class="hero" aria-label="여행지 고르기"><div class="stick"><canvas id="globe" aria-hidden="true"></canvas><div class="pins" aria-hidden="true"></div><div class="veil"></div>
    <div class="hero-in"><h1>어디로 떠날까요?</h1>
      <form id="start" novalidate>
        <div class="fld wide"><label for="city">도시</label><div class="combo"><input id="city" type="text" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="cities" aria-describedby="city-e" placeholder="파리, 부산, 하노이"><ul id="cities" role="listbox" hidden></ul></div><p class="err" id="city-e" hidden></p></div>
        <div class="fld"><label for="date">떠나는 날</label><input id="date" type="date" min="${day0()}" max="${max}" value="${F.start}" aria-describedby="date-e"></div>
        <div class="fld"><span class="lab" id="dl">며칠</span><div class="step" role="group" aria-labelledby="dl"><button type="button" data-days="-1" aria-label="하루 줄이기">−</button><output id="days" aria-live="polite">${F.days}일</output><button type="button" data-days="1" aria-label="하루 늘리기">+</button></div></div>
        <p class="err wide" id="date-e" hidden></p>
        <button class="go wide" type="submit">일정 만들기</button>
        <div class="alt wide"><button class="txt" type="button" data-go="clip">캡처나 글로 만들기</button><button class="txt" type="button" data-go="manual">직접 짜기</button></div>
      </form>${MOVED ? `<div class="moved"><p>새 주소로 옮겼습니다. 이 주소는 더 고치지 않습니다.</p><button type="button" class="line" data-go="move">${l.length ? `일정 ${l.length}개 옮기기` : '새 주소로 가기'}</button></div>` : ''}</div>
    <div class="fall" aria-hidden="true"><p class="fall-n"></p><p class="fall-l"></p></div></div></section>
  <section id="pick" class="pick"></section>
  <section id="mine" class="mine"><h2>내 일정</h2>${l.length ? `<ul class="trips">${l.map(t => { const im = Object.values(t.places).find(p => p.img); return `<li><button type="button" class="trip" data-open="${esc(t.id)}">${im ? `<img src="${photo(im.img, 330)}" alt="" loading="lazy">` : '<i></i>'}<span><b>${esc(t.title)}</b><small>${t.start ? esc(t.start.replace(/-/g, '. ')) + ', ' : ''}${t.days.length}일</small></span></button><button type="button" class="ib" data-del="${esc(t.id)}" aria-label="${esc(t.title)} 지우기">${svg('x')}</button></li>`; }).join('')}</ul>` : '<p class="quiet">만든 일정이 여기에 모입니다. 이 브라우저에만 저장되니 가끔 백업해 두세요.</p>'}
    <div class="row"><button type="button" class="line" data-go="clip">캡처나 SNS 글로 만들기</button><button type="button" class="line" data-go="paste">적어 둔 일정 붙여넣기</button><button type="button" class="line" data-go="backup">백업하고 불러오기</button></div></section></main>
  <footer class="foot"><p>장소와 사진은 위키데이터·위키미디어 공용, 지도와 위치는 오픈스트리트맵·OpenFreeMap, 날씨는 Open-Meteo, 환율은 ExchangeRate-API의 공개 자료입니다. 장소 소개의 일부는 한국어 위키백과를 줄여 쓴 것입니다. 지구 사진은 NASA 자료를 가공한 것입니다.</p></footer>`;
  if (F.city) $('#city').value = F.city.name;
  picks(); wireCover();
}
function picks() {
  const c = F.city || CITIES.find(x => x.id === 'paris'), pool = pools[c.id];
  $('#pick').innerHTML = `<div class="pick-h"><div><h2>${esc(c.name)}에서 꼭 갈 곳</h2><p>고른 곳은 자동 일정에 반드시 들어갑니다.</p></div>
    <div class="chips" role="group" aria-label="도시">${CITIES.map(x => `<button type="button" data-city="${x.id}" aria-pressed="${x.id === c.id}">${x.name}</button>`).join('')}</div></div>
  ${pool ? `<ul class="cards">${pool.filter(p => p.img).slice(0, 10).map((p, i) => `<li class="${i === 0 ? 'big' : ''}"><button type="button" class="card" data-must="${p.id}" aria-pressed="${F.must.includes(p.id)}"><img src="${photo(p.img, i === 0 ? 960 : 500)}" alt="${esc(p.name)}" loading="lazy"><span><b>${esc(p.name)}</b><small>${esc(p.desc || CATS[p.cat])}</small></span><i>${svg('check')}</i></button></li>`).join('')}</ul>` : `<p class="quiet">일정을 만들 때 ${esc(c.name)}의 명소를 찾아옵니다.</p>`}
  <div class="taste"><fieldset><legend>좋아하는 것</legend><div class="chips">${Object.entries(CATS).map(([k, v]) => `<button type="button" data-int="${k}" aria-pressed="${F.interests.includes(k)}">${v}</button>`).join('')}</div></fieldset>
  <fieldset><legend>하루 속도</legend><div class="chips">${Object.entries(PACE).map(([k, v]) => `<button type="button" data-pace="${k}" aria-pressed="${F.pace === k}">${v.label}, ${v.n}곳</button>`).join('')}</div></fieldset>
  <button type="button" class="go2" data-go="build">${esc(c.name)} ${F.days}일 일정 만들기</button></div>`;
}
function setCity(c, fly = true) { if (!F.city || F.city.id !== c.id) F.must = []; F.city = c; const i = $('#city'); if (i) { i.value = c.name; fault('city', ''); } $('.fall-n').textContent = c.name; $('.fall-l').textContent = LINE[c.id] || c.country || ''; picks(); if (fly && globe) globe.focus(c); }
function fault(id, m) { const e = $(`#${id}-e`), i = $('#' + id); if (!e) return; e.textContent = m; e.hidden = !m; i.setAttribute('aria-invalid', m ? 'true' : 'false'); if (m) i.focus(); }
let coverWired = false;
function wireCover() {
  const inp = $('#city'), ul = $('#cities'); let act = -1, opts = [];
  const show = list => { opts = list; act = -1; ul.innerHTML = list.map((o, i) => `<li role="option" id="co${i}" data-i="${i}" aria-selected="false">${o.find ? `「${esc(o.find)}」 전 세계에서 찾기` : `<b>${esc(o.name)}</b> <small>${esc(o.addr || o.country)}</small>`}</li>`).join(''); ul.hidden = !list.length; inp.setAttribute('aria-expanded', String(!!list.length)); };
  const sug = () => { const q = inp.value.trim(), m = CITIES.filter(c => !q || c.name.includes(q) || c.country.includes(q)); show(q && !CITIES.some(c => c.name === q) ? [...m, { find: q }] : m); };
  const mark = n => { act = (n + opts.length) % opts.length; $$('li', ul).forEach((li, i) => { li.setAttribute('aria-selected', String(i === act)); if (i === act) li.scrollIntoView({ block: 'nearest' }); }); inp.setAttribute('aria-activedescendant', 'co' + act); };
  const take = async o => { if (o.find) { const r = await world(o.find); if (r) show(r); return; } show([]); setCity(o); };
  const world = async q => {
    fault('city', ''); ul.innerHTML = '<li class="wait">찾는 중입니다</li>';
    try { const r = await findCity(q); if (!r.length) { show([]); fault('city', `「${q}」라는 도시를 찾지 못했습니다. 도시 이름을 확인해 주세요.`); return null; } return r.map(x => ({ id: `w${x.lat.toFixed(3)}_${x.lon.toFixed(3)}`, name: x.name, country: x.country, addr: x.addr, lat: x.lat, lon: x.lon, km: 14, min: 3 })); }
    catch { show([]); fault('city', '도시를 찾지 못했습니다. 인터넷 연결을 확인해 주세요.'); return null; }
  };
  inp.addEventListener('focus', () => { inp.select(); show(CITIES); }); inp.addEventListener('input', sug); inp.addEventListener('change', () => { const c = CITIES.find(c => c.name === inp.value.trim()); if (c && (!F.city || F.city.id !== c.id)) setCity(c); });
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) show([]); }, 180));
  inp.addEventListener('keydown', e => { if (e.isComposing) return; if (e.key === 'ArrowDown' && opts.length) { e.preventDefault(); mark(act + 1); } else if (e.key === 'ArrowUp' && opts.length) { e.preventDefault(); mark(act - 1); } else if (e.key === 'Escape') show([]); else if (e.key === 'Enter' && act >= 0) { e.preventDefault(); take(opts[act]); } });
  ul.addEventListener('pointerdown', e => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); take(opts[+li.dataset.i]); } });
  $('#date').addEventListener('change', e => { F.start = e.target.value; });
  $('#start').addEventListener('submit', async e => { e.preventDefault(); if (await ready(world, show)) begin('auto'); });
  $('[data-go=manual]').addEventListener('click', async () => { if (await ready(world, show)) begin('manual'); });
  if (!coverWired) { coverWired = true; addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', () => { if (!$('#cover').hidden && globe) globe.resize(); }); }
  startGlobe();
}
async function ready(world, show) {
  const q = $('#city').value.trim();
  if (!F.city || F.city.name !== q) {
    const c = CITIES.find(x => x.name === q);
    if (c) setCity(c, false); else if (!q) { fault('city', '가고 싶은 도시를 적어 주세요.'); return false; } else { const r = await world(q); if (!r) return false; if (r.length > 1) { show(r); $('#city').focus(); show(r); fault2('같은 이름이 여러 곳입니다. 목록에서 골라 주세요.'); return false; } setCity(r[0], false); }
  }
  const d = $('#date').value; if (d && d < day0()) { fault('date', '오늘이나 그 뒤의 날짜를 골라 주세요.'); return false; } fault2(''); F.start = d || ''; return true;
}
const fault2 = m => { const e = $('#city-e'); e.textContent = m; e.hidden = !m; };
// 웹사이트에서는 첫 화면이 뜬 다음에 지구본을 받는다. 작은 화면은 작은 그림을 쓰고, 데이터 절약을 켰으면 받지 않는다.
const TEX = () => { if (!__WEB__) return window.TEX; const s = innerWidth < 860 ? 's' : 'l'; return Object.fromEntries(['day', 'night', 'brc'].map(k => [k, `img/${k}-${s}.webp`])); };
const calm = () => new Promise(r => { const go = () => (window.requestIdleCallback || (f => setTimeout(f, 200)))(r, { timeout: 1500 }); document.readyState === 'complete' ? go() : addEventListener('load', go, { once: true }); });
async function startGlobe() {
  if (globe) { globe.stop(); globe = null; }
  const cv = $('#globe'), hero = $('.hero');
  try {
    if (__WEB__) { if (navigator.connection && navigator.connection.saveData) throw new Error('데이터 절약'); await calm(); if (!cv.isConnected || $('#cover').hidden) return; }
    const { createGlobe } = await import('./globe.js'), made = await createGlobe(cv, { cities: CITIES, home: CITIES[0], textures: TEX(), labels: $('.pins'), still, onPick: c => setCity(c) });
    if (!cv.isConnected || $('#cover').hidden) return; globe = made;
    globe.start(); hero.classList.add('lit'); if (F.city) globe.focus(F.city); window.__globe = globe; onScroll();
    let p = null; const st = $('.stick');
    st.addEventListener('pointerdown', e => { if (e.target.closest('form,button,a,input,ul') || e.pointerType === 'touch') return; p = [e.clientX, e.clientY]; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', e => { if (p && globe) { globe.turn(e.clientX - p[0], e.clientY - p[1], true); p = [e.clientX, e.clientY]; } });
    ['pointerup', 'pointercancel'].forEach(n => st.addEventListener(n, () => { if (p && globe) globe.turn(0, 0, false); p = null; }));
  } catch (e) { console.warn('지구본을 그리지 못했습니다:', e.message); hero.classList.add('flat'); globe = null; }
}
function onScroll() {
  if ($('#cover').hidden) return; const h = $('.hero'); if (!h) return;
  const p = Math.max(0, Math.min(1, scrollY / (h.offsetHeight - innerHeight)));
  h.style.setProperty('--p', p.toFixed(4)); h.classList.toggle('down', p > 0.12); $('.top').classList.toggle('solid', scrollY > h.offsetHeight - 80);
  if (!F.city && p > 0.05) { const q = $('#city').value.trim(), c = CITIES.find(c => q ? c.name === q : c.id === 'paris'); if (c) setCity(c); } // 적어 둔 도시를 파리로 덮어쓰지 않는다
  if (globe) { globe.scroll(p); if (p >= 1) globe.stop(); else globe.start(); }
}
document.addEventListener('visibilitychange', () => { if (globe && !$('#cover').hidden) document.hidden ? globe.stop() : onScroll(); });

/* ---------- 일정 만들기 ---------- */
const span = () => ({ dayStart: T.opts.from, dayEnd: T.opts.to, spans: R.spansOf(T), base: R.areaOf(T) });
const sim = n => { const s = span(); return E.simulate(T.days[n].items, T.places, s.spans[n].from, s.base); };
// 예전에 저장한 일정에는 항공·숙소 칸이 없다
const norm = t => { if (t.people == null) Object.assign(t, { people: 2, fly: null, stay: { off: true }, cost: {}, done: {}, extra: [] }); delete t.wish; return t; };
async function poolOf(c) {
  if (pools[c.id]) return pools[c.id];
  const l = await fetchPlaces({ ...c, km: c.km || 14, min: c.min || 3 }, {}, AbortSignal.timeout(45000));
  return (pools[c.id] = curate(c.id, l.length < 12 ? await fetchPlaces({ ...c, km: 35, min: 1 }, {}, AbortSignal.timeout(45000)) : l));
}
function blank(c, n) { return { id: uid(), title: `${c.name} ${n > 1 ? `${n - 1}박 ${n}일` : '하루'}`, city: { ...c }, start: F.start || '', days: Array.from({ length: n }, () => ({ items: [] })), places: {}, weather: {}, opts: { pace: F.pace, interests: F.interests.slice(), from: 570, to: 1260 }, must: [], seed: 1, people: F.people, fly: R.newFly(c), stay: {}, cost: {}, done: {}, extra: [] }; }
const cover2 = on => { const o = $('#going'); if (on) { if (o) o.querySelector('p').textContent = on; else { const d = document.createElement('div'); d.id = 'going'; d.setAttribute('role', 'status'); d.innerHTML = `<div class="hop"><i></i></div><p>${esc(on)}</p>`; document.body.appendChild(d); } } else if (o) { o.classList.add('bye'); setTimeout(() => o.remove(), 450); } };
let going = false;
async function begin(how) { if (going) return; going = true; try { await begin2(how); } finally { going = false; } }
async function begin2(how) {
  const c = F.city; let pool = null;
  if (globe) await globe.dive(scrollY > innerHeight ? 1 : 1500);
  cover2(pools[c.id] ? `${c.name} 동선을 잇는 중입니다` : `${c.name} 주변 명소를 찾는 중입니다`);
  try { pool = await poolOf(c); } catch { cover2(''); if (globe) globe.reset(); if (how === 'auto') return toast(`${c.name}의 명소를 불러오지 못했습니다. 잠시 뒤 다시 시도하거나 직접 짜 주세요.`); }
  if (how === 'auto' && !(pool && pool.length)) { cover2(''); if (globe) globe.reset(); return toast(`${c.name} 주변에는 자료가 있는 명소가 없습니다. 직접 짜 주세요.`); }
  if (!DATA[c.id]) await extra(c, pool || []);
  T = blank(c, F.days); if (!DATA[c.id]) { const a = c.ports && Object.keys(c.ports)[0]; if (a) T.fly = { from: 'ICN', to: a, ports: c.ports, out: { dep: '10:00', no: '', arr: '', arrDay: null, code: '', sure: false }, back: { dep: '18:00', no: '', arr: '', arrDay: null, code: '', sure: false } }; T.foods = c.foods || []; T.ports = c.ports || null; delete T.city.foods; delete T.city.ports; }
  T.must = (pool || []).filter(p => F.must.includes(p.id)).map(p => p.id);
  if (how === 'auto') { fill(pool); UI = { ...UI, view: 'home', tab: 'plan' }; } else UI = { ...UI, view: 'plan', tab: 'add' };
  open();
}
// 목록에 없는 도시: 시간대·공항·소개·식당을 그때 찾는다. 못 찾아도 일정은 만든다.
async function extra(c, pool) {
  const top = pool.filter(p => p.score > 0).slice(0, 14), food = c.foods ? null : foodsNear(top.length ? top : [c]), [z, a, i, f] = await Promise.allSettled([c.tz || zone(c), c.ports || airports(c), pool.length && !pool[0].told ? intros(pool, c.country) : {}, c.foods || Promise.race([food, new Promise(r => setTimeout(r, 12000))])]);
  if (z.value) c.tz = z.value; if (a.value) c.ports = a.value; if (f.value) c.foods = f.value;
  if (i.value) pool.forEach(p => { const x = i.value[p.id]; if (x) { p.n = x.n; p.desc = brief(x.t, p.name) || p.desc; } p.told = true; });
  // 식당 자료가 늦으면 일정을 먼저 보여 주고, 도착하면 맛집 화면에 채운다
  if (food && !c.foods) { const name = c.id; food.then(l => { if (l.length && T && T.city.id === name && !(T.foods || []).length) { T.foods = l; keep(); draw(); } }); }
}
function fill(pool) { const r = autoPlan(pool, { days: T.days.length, start: T.start, pace: T.opts.pace, interests: T.opts.interests, must: pool.filter(p => T.must.includes(p.id)), seed: T.seed, foods: foodsOf(T), ...span() }); T.days = r.days; T.places = r.places; }
function open() {
  norm(T); UI = { ...UI, fx: null, hotels: null, day: 0, sel: null, edit: null, q: '', cat: '', found: null, busy: '' }; undo = []; keep();
  if (globe) { globe.stop(); globe.reset(); } $('#cover').hidden = true; $('#work').hidden = false; scrollTo(0, 0); document.title = `${T.title} · 떠날지도`;
  if (location.hash !== '#trip') history.pushState(null, '', '#trip');
  shell(); draw(); mountMap(); wx(); fx(); topUp(T); saveOff(T); setTimeout(() => cover2(''), still ? 0 : 500);
  poolOf(T.city).then(() => { if (UI.tab === 'add') panel(); }).catch(() => {});
}
function home() { if (map) { map.remove(); map = null; } T = null; $('#work').hidden = true; $('#work').innerHTML = ''; $('#cover').hidden = false; document.title = '떠날지도'; scrollTo(0, 0); cover(); }
addEventListener('popstate', () => { if (location.hash !== '#trip' && T) home(); });
let RATE = null; async function fx() { if (RATE) return; try { RATE = await rates(); pref('rate', RATE); } catch { RATE = pref('rate'); /* 인터넷이 없으면 지난번 환율을 쓴다 */ } if (T && RATE) draw(); }
// 인터넷이 없거나 지난 여행이면 마지막으로 받은 날씨를 그대로 둔다. 떠나는 날이 바뀌었으면 지운다.
async function wx() { const t = T, s = t.start; if (!s) { t.weather = {}; return; } let w = null; try { w = await weather(t.city, s, t.days.length); } catch { /* 아래에서 남길지 정한다 */ } if (T !== t || t.start !== s) return; if (w && Object.keys(w).length) { t.weather = w; t.wxAt = s; } else if ((t.wxAt ?? s) !== s) t.weather = {}; else return; keep(); draw(); }
/* 목록에 없는 도시는 공항과 식당을 따로 찾아야 한다. 붙여넣기·캡처로 만든 일정과 예전 일정도 열 때 채운다. */
let topping = null;
function topUp(t, force) {
  if (DATA[t.city.id] || (t.ports && (t.foods || []).length)) return Promise.resolve(); if (topping && topping.id === t.id && (!force || !topping.end)) return topping.done;
  const c = { ...t.city, ...(t.ports ? { ports: t.ports } : {}), ...((t.foods || []).length ? { foods: t.foods } : {}) }, pool = Object.values(t.places).filter(p => p.lat != null).map(p => ({ id: '', lat: p.lat, lon: p.lon, score: 1, told: true })), me = topping = { id: t.id, end: false };
  return (me.done = extra(c, pool).catch(() => {}).then(() => { me.end = true; if (c.ports) t.ports = c.ports; if (c.tz) t.city.tz = c.tz; if (c.foods && c.foods.length) t.foods = c.foods; if (T === t) { keep(); draw(); } }));
}
/* 인터넷이 끊겨도 보이도록 일정에 나오는 사진을 미리 받아 둔다. 보관은 sw.js가 한다. */
function saveOff(t) { if (!__WEB__ || !navigator.onLine || !navigator.serviceWorker?.controller || navigator.connection?.saveData) return; calm().then(() => { for (const f of [...new Set(Object.values(t.places).map(p => p.img).filter(Boolean))].slice(0, 60)) new Image().src = photo(f, 250); }); }

/* ---------- 작업판 ---------- */
const VIEWS = [['home', '한눈에'], ['plan', '일정'], ['go', '항공·교통'], ['stay', '숙소'], ['eat', '맛집'], ['cost', '비용'], ['pack', '준비물']];
function shell() {
  $('#work').innerHTML = `<header class="bar"><button type="button" class="ib" data-w="home" aria-label="처음으로">${svg('back')}</button><div class="ttl"><input id="title" value="${esc(T.title)}" aria-label="일정 이름" maxlength="40"><button type="button" class="when" data-w="cond"></button></div>
    <div class="acts"><button type="button" class="ib" data-w="undo" aria-label="되돌리기" disabled>${svg('undo')}</button><button type="button" class="line" data-w="ai">${asking ? '묻는 중' : 'AI 보강'}</button><button type="button" class="line" data-w="again">다시 만들기</button><button type="button" class="go2" data-w="save">저장·보내기</button></div></header>
  <nav class="views" aria-label="여행 정보">${VIEWS.map(([k, v]) => `<button type="button" data-v="${k}">${v}</button>`).join('')}</nav>
  <main id="page" class="page" tabindex="-1"></main><div class="body"><section class="side" aria-label="일정"><nav class="tabs" role="tablist">${[['plan', '일정'], ['add', '장소 추가'], ['check', '점검']].map(([k, v]) => `<button type="button" role="tab" id="t-${k}" data-tab="${k}" aria-controls="panel">${v}<em></em></button>`).join('')}</nav><div class="days" role="group" aria-label="날짜"></div><div id="panel" role="tabpanel" tabindex="-1"></div></section>
  <section class="mapw" aria-label="지도"><div id="map"></div><p class="mapmsg">지도를 펼치는 중입니다</p></section></div>`;
  $('#title').addEventListener('change', e => { T.title = e.target.value.trim() || T.title; e.target.value = T.title; document.title = `${T.title} · 떠날지도`; keep(); });
}
const pts = n => T.days[n].items.map(i => ({ ...T.places[i.id], id: i.id, name: i.name, eat: i.kind === 'meal' })).filter(p => p.lat != null);
async function mountMap() {
  if (map) { map.remove(); map = null; } mapFail = false; const t = T;
  try { const { createMap } = await import('./map.js'); if (T !== t) return; const m = await createMap($('#map'), { center: T.city, still, onPick: (n, id) => { UI.day = n; UI.tab = 'plan'; pickItem(id); } }); if (T !== t) return m.remove(); map = m; window.__map = m; $('.mapmsg').hidden = true; drawMap(); }
  catch (e) { console.warn(e.message); if (T !== t) return; mapFail = true; $('.mapmsg').textContent = '지도를 불러오지 못했습니다. 일정은 그대로 고칠 수 있습니다.'; }
}
const drawMap = () => { if (map && T && UI.view === 'plan') { map.resize(); map.draw(T.days.map((_, n) => pts(n)), UI.day, UI.sel, R.areaOf(T)); } };
const issues = () => E.review({ days: T.days, places: T.places, start: T.start, weather: T.weather, ...span() });
function change(f, msg) { undo.push(JSON.stringify([T.days, T.places, T.start, T.must, T.opts, T.fly, T.stay, T.cost, T.people, T.aiFoods || [], T.notes || []])); if (undo.length > 40) undo.shift(); f(); keep(); draw(); if (msg) toast(msg, ['되돌리기', back]); }
function back() { const u = undo.pop(); if (!u) return; const s = T.start; [T.days, T.places, T.start, T.must, T.opts, T.fly, T.stay, T.cost, T.people, T.aiFoods, T.notes] = JSON.parse(u); UI.day = Math.min(UI.day, T.days.length - 1); UI.edit = null; keep(); draw(); if (s !== T.start) wx(); }
function draw() {
  $$('[data-v]').forEach(x => { if (x.closest('.views')) x.setAttribute('aria-current', x.dataset.v === UI.view ? 'page' : 'false'); }); $('.body').hidden = UI.view !== 'plan'; $('#page').hidden = UI.view === 'plan'; $('#work').dataset.view = UI.view;
  if (UI.view !== 'plan') page();
  const is = issues(), a = E.dateOf(T.start, 0), b = E.dateOf(T.start, T.days.length - 1), f = d => `${d.getMonth() + 1}월 ${d.getDate()}일`;
  $('.when').textContent = (a ? (T.days.length > 1 ? `${f(a)} ~ ${f(b)}` : f(a)) : '날짜 미정') + `, ${PACE[T.opts.pace].label}`;
  $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', String(x.dataset.tab === UI.tab)));
  const em = $('#t-check em'); em.textContent = is.length || ''; em.className = is.some(i => i.level === 'bad') ? 'bad' : '';
  $('[data-w=undo]').disabled = !undo.length;
  $('.days').innerHTML = T.days.map((d, n) => { const dt = E.dateOf(T.start, n), w = T.weather[n]; return `<button type="button" data-day="${n}" aria-pressed="${n === UI.day}" style="--c:${DAY[n % DAY.length]}"><b>${n + 1}일차</b><small>${dt ? `${dt.getMonth() + 1}/${dt.getDate()} ${E.WD[dt.getDay()]}` : `${d.items.length}곳`}${w ? ` ${w.max}°` : ''}</small></button>`; }).join('') + (T.days.length < 14 ? `<button type="button" class="addday" data-w="addday" aria-label="하루 추가">${svg('plus')}</button>` : '');
  panel(is); drawMap();
}
let shown = '';
function page() {
  const p = $('#page'), y = shown === UI.view ? p.scrollTop : 0, a = document.activeElement, id = a && a.id, sel = a && p.contains(a) && !id ? [...a.attributes].filter(x => x.name.startsWith('data-')).map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join('') : '';
  p.innerHTML = UI.view === 'home' ? V.homePage(T, { rows: sim, descOf, rate: RATE }) : UI.view === 'go' ? V.goPage(T) : UI.view === 'stay' ? V.stayPage(T, STAY[T.city.id], UI.hotels) : UI.view === 'eat' ? V.eatPage(T, foodsOf(T), UI, !foodsOf(T).length && !!topping && topping.id === T.id && !topping.end) : UI.view === 'cost' ? V.costPage(T, RATE, UI) : V.packPage(T);
  p.scrollTop = y; shown = UI.view; const e = id ? p.querySelector('#' + CSS.escape(id)) : sel ? p.querySelector(sel) : null; if (e) e.focus({ preventScroll: true });
}
const view = v => { UI.view = v; UI.edit = null; draw(); $('#page').scrollTop = 0; const b = $(`.views [data-v="${v}"]`); if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' }); };
// 입력칸을 고친 뒤 곧바로 단추를 눌러도 눌림이 사라지지 않게, 손을 뗀 다음에 다시 그린다
let down = false; addEventListener('pointerdown', () => { down = true; }, true); ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => { down = false; }, true));
const later = f => down ? addEventListener('pointerup', () => setTimeout(f, 30), { once: true }) : setTimeout(f, 0);
function panel(is = issues()) {
  const p = $('#panel'), top = p.scrollTop, id = document.activeElement && document.activeElement.id; p.setAttribute('aria-labelledby', 't-' + UI.tab); $('.side').dataset.tab = UI.tab;
  p.innerHTML = UI.busy ? `<div class="busy" role="status"><i></i><p>${esc(UI.busy)}</p><button type="button" class="line" data-w="stop">그만두기</button></div>` : UI.tab === 'plan' ? planView(is) : UI.tab === 'add' ? addView() : checkView(is);
  p.scrollTop = top; if (id && p.querySelector('#' + CSS.escape(id))) { const e = p.querySelector('#' + CSS.escape(id)); e.focus(); if (id === 'q') e.setSelectionRange(e.value.length, e.value.length); }
}
function planView(is) {
  const d = T.days[UI.day], sp = R.spansOf(T)[UI.day], base = R.areaOf(T), rows = sim(UI.day), tr = E.dayTravel(d.items, T.places), w = T.weather[UI.day], c = DAY[UI.day % DAY.length];
  const end = rows.length ? rows.at(-1).start + rows.at(-1).stay : 0;
  let prev = base; const a = R.leg(T, false), b = R.leg(T, true), lastDay = UI.day === T.days.length - 1, ride = R.rideOf(T), first = d.items.map(i => T.places[i.id]).find(p => p && p.lat != null);
  const fix = (t, h, s) => `<li class="fixd"><span class="tm">${t}</span><span><b>${h}</b><small>${s}</small></span></li>`;
  const head = (sp.arrive && a ? fix(E.hm(a.arr), `${esc(a.to.name)} 도착`, `나오는 데 ${E.dur(R.landing(T))}, 시내까지 ${esc(ride.name)} 약 ${ride.min}분${ride.fare ? `, ${esc(ride.fare)}` : ''}`) : '') + (base && d.items.length ? fix(E.hm(sp.from), `${esc(base.name)}에서 출발`, base.guess ? '숙소를 정하면 그곳에서 출발하는 것으로 바뀝니다' : '정한 숙소') : '');
  const lastP = d.items.map(i => T.places[i.id]).filter(p => p && p.lat != null).at(-1), out = `${esc(ride.name)} 약 ${ride.min}분, ${E.dur(R.early(T))} 전 도착`, foot = (sp.eve != null && b ? fix(E.hm(sp.eve), `${esc(b.from.name)}으로 나섬`, `${out}. 비행기는 다음 날 ${E.hm(b.dep)}에 떠납니다`) : base && lastP && !(lastDay && b) ? fix(E.hm(end + Math.ceil(E.travelMin(lastP, base) * 1.15)), '숙소로 돌아옴', `이동 ${E.dur(E.travelMin(lastP, base))}`) : '') + (lastDay && b ? (sp.leave >= 0 ? fix(E.hm(sp.leave), `${esc(b.from.name)}으로 나섬`, out) : '') + fix(E.hm(b.dep), `${esc(b.from.name)} 출발`, `${b.no ? esc(b.no) + ', ' : ''}${E.hm(b.arr)} ${b.arrDay > b.day ? '다음 날 ' : ''}${esc(b.to.name)} 도착`) : '');
  const list = d.items.map((i, k) => {
    const r = rows[k], pl = T.places[i.id] || {}, bad = is.filter(x => x.item === i.id), ed = UI.edit === i.id;
    const gap = k ? r.start - (rows[k - 1].start + rows[k - 1].stay) - Math.ceil(r.go * 1.15) : 0;
    const q = prev && pl.lat != null ? `<a href="https://www.google.com/maps/dir/?api=1&origin=${prev.lat},${prev.lon}&destination=${pl.lat},${pl.lon}" target="_blank" rel="noreferrer">길찾기</a>` : '';
    const mv = k || (base && r.go) ? `<li class="mv" aria-hidden="${q ? 'false' : 'true'}">${r.go ? `<span>${E.km(prev, pl) * 1.35 <= 1.3 ? '걸어서' : '이동'} ${E.dur(r.go)}</span>${q}` : ''}${gap >= 40 ? `<span class="free">여유 ${E.dur(gap)}</span>` : ''}</li>` : '';
    if (pl.lat != null) prev = pl; const no = pl.lat != null ? pts(UI.day).findIndex(x => x.id === i.id) + 1 : '';
    return `${mv}<li class="it${i.kind === 'meal' ? ' meal' : ''}${UI.sel === i.id ? ' sel' : ''}" data-it="${i.id}"><button type="button" class="grip" data-grip="${i.id}" aria-label="${esc(i.name)} 끌어서 옮기기">${svg('grip')}</button><span class="tm">${E.hm(r.start)}</span>
      <button type="button" class="main" data-item="${i.id}" aria-expanded="${ed}">${pl.img ? `<img src="${photo(pl.img, 250)}" alt="" loading="lazy">` : `<i class="ph">${svg(i.kind === 'meal' ? 'meal' : 'pin')}</i>`}<span><b>${no ? `<em>${no}</em>` : ''}${esc(i.name)}</b><small>${esc(i.memo || (pl.menu ? `${pl.menu}. ${pl.desc}` : descOf(pl)) || (pl.cat ? CATS[pl.cat] : i.kind === 'meal' ? '눌러서 식당을 골라 넣으세요' : pl.lat == null ? '위치를 찾지 못했습니다' : ''))}</small>${bad.map(x => `<small class="w ${x.level}">${esc(x.kind)}: ${esc(x.title)}</small>`).join('')}</span><u>${E.dur(r.stay)}</u></button>${ed ? editView(i, pl) : ''}</li>`;
  }).join('');
  return `<div class="dayh" style="--c:${c}"><p>${w ? `${esc(w.text)}, ${w.min}~${w.max}°${w.type === 'forecast' ? `, 비 ${w.rain}%` : `<small>${w.year}년 같은 날 기준</small>`}` : ''}</p><p>${d.items.length ? `이동 ${E.dur(tr.min)}, ${E.hm(end)}쯤 마침` : ''}</p></div>
  ${d.items.length || sp.arrive || (lastDay && b) ? `<ol class="line-list" style="--c:${c}">${head}${list}${foot}</ol>` : ''}${d.items.length ? `<div class="under"><button type="button" class="line" data-tab="add">장소 추가</button><button type="button" class="line" data-w="meal">식사 추가</button><button type="button" class="line" data-w="tidy">가까운 순서로</button>${T.days.length > 1 ? `<button type="button" class="txt2" data-w="delday">이 날 지우기</button>` : ''}</div><p class="note">이동시간은 직선거리로 어림한 값입니다. 떠나기 전에 길찾기로 확인하세요.</p>`
      : `<div class="empty"><p>${UI.day + 1}일차${sp.fly ? '는 이동하는 날입니다' : sp.gone ? '는 돌아가는 날입니다' : '가 비어 있습니다'}.</p><button type="button" class="go2" data-w="fillday">이 날만 자동으로 채우기</button><button type="button" class="line" data-tab="add">장소 골라 넣기</button>${T.days.length > 1 ? `<button type="button" class="txt2" data-w="delday">이 날 지우기</button>` : ''}</div>`}`;
}
function editView(i, pl) {
  const k = T.days[UI.day].items.indexOf(i), n = T.days[UI.day].items.length;
  return `<form class="edit" data-edit="${i.id}"><label>이름<input id="e-name" name="name" value="${esc(i.name)}" maxlength="60"></label><div class="two"><label>도착 시각 고정<input id="e-time" name="time" type="time" value="${i.time != null ? E.hm(i.time) : ''}"></label><label>머무는 시간(분)<input id="e-stay" name="stay" type="number" min="0" max="720" step="5" value="${E.stayOf(i)}"></label></div>
  <label>메모<input id="e-memo" name="memo" value="${esc(i.memo)}" maxlength="120"></label>
  ${i.kind === 'meal' ? '' : descOf(pl) ? `<p class="full">${esc(descOf(pl))}</p>` : ''}${V.aiText(pl.ai, i.id)}
  <div class="row tools">${i.kind === 'meal' ? `<button type="button" class="line" data-w="food">${pl.lat != null ? '다른 식당으로 바꾸기' : '가까운 식당 고르기'}</button>` : ''}${pl.lat != null ? `<button type="button" class="line" data-card="${i.id}">기사에게 보여주기</button><a class="txt2" href="${esc(V.mapUrl(pl.fid || nameOf(pl) ? { q: `${nameOf(pl) || i.name} ${T.city.name}` } : pl))}" target="_blank" rel="noreferrer">지도에서 보기</a>` : ''}</div>${i.kind === 'meal' && pl.hours ? V.hoursText(pl.hours, E.dateOf(T.start, UI.day)) : ''}
  ${i.kind === 'meal' ? '' : `<fieldset><legend>쉬는 요일</legend><div class="wd">${[1, 2, 3, 4, 5, 6, 0].map(x => `<label><input type="checkbox" name="closed" value="${x}" ${(pl.closedDays || E.KNOWN_CLOSED[i.query.replace(/\s/g, '')] || []).includes(x) ? 'checked' : ''}><span>${E.WD[x]}</span></label>`).join('')}</div></fieldset>`}
  <div class="row"><button type="button" class="line" data-mv="-1" ${k ? '' : 'disabled'}>위로</button><button type="button" class="line" data-mv="1" ${k < n - 1 ? '' : 'disabled'}>아래로</button>${T.days.length > 1 ? `<label class="sel">다른 날로<select id="e-day" name="day">${T.days.map((_, x) => `<option value="${x}" ${x === UI.day ? 'selected' : ''}>${x + 1}일차</option>`).join('')}</select></label>` : ''}<button type="button" class="txt2 red" data-rm="${i.id}">빼기</button></div>
  ${pl.img ? `<a class="src" href="${photoPage(pl.img)}" target="_blank" rel="noreferrer">사진 출처 보기</a>` : ''}</form>`;
}
function addView() {
  const pool = pools[T.city.id], q = UI.q.trim(), used = new Set(T.days.flatMap(d => d.items.map(i => i.pid)));
  const l = (pool || []).filter(p => (!UI.cat || p.cat === UI.cat) && (!q || p.name.replace(/\s/g, '').includes(q.replace(/\s/g, ''))));
  return `<form class="find" data-find><label for="q">${esc(T.city.name)}에서 장소 찾기</label><div><input id="q" type="search" value="${esc(UI.q)}" placeholder="이름을 적으세요" autocomplete="off"><button type="submit" class="line">지도에서 찾기</button></div></form>
  <div class="chips sm" role="group" aria-label="종류"><button type="button" data-cat="" aria-pressed="${!UI.cat}">전체</button>${Object.entries(CATS).map(([k, v]) => `<button type="button" data-cat="${k}" aria-pressed="${UI.cat === k}">${v}</button>`).join('')}</div>
  ${UI.found ? `<h3>지도에서 찾은 곳</h3>${UI.found === 'wait' ? '<p class="quiet">찾는 중입니다</p>' : UI.found.length ? `<ul class="adds">${UI.found.map((f, k) => `<li><span class="tx"><b>${esc(f.name)}</b><small>${esc(f.addr)}</small></span><button type="button" class="line" data-addf="${k}" aria-label="${esc(f.name)} ${UI.day + 1}일차에 넣기">넣기</button></li>`).join('')}</ul>` : `<p class="quiet">지도에서 찾지 못했습니다. <button type="button" class="txt2" data-w="raw">이름만 넣기</button></p>`}` : ''}
  <h3>추천 장소</h3>${pool ? l.length ? `<ul class="adds">${l.slice(0, 50).map(p => `<li>${p.img ? `<img src="${photo(p.img, 250)}" alt="" loading="lazy">` : `<i class="ph">${svg('pin')}</i>`}<span class="tx"><b>${esc(p.name)}</b><small>${esc(p.desc || CATS[p.cat])}</small></span>${used.has(p.id) ? '<span class="in">넣음</span>' : `<button type="button" class="line" data-add="${p.id}" aria-label="${esc(p.name)} ${UI.day + 1}일차에 넣기">넣기</button>`}</li>`).join('')}</ul>` : '<p class="quiet">추천 목록에는 없습니다. 「지도에서 찾기」를 눌러 보세요.</p>' : '<p class="quiet">추천 장소를 불러오는 중입니다.</p>'}`;
}
function checkView(is) {
  const fx = is.filter(i => i.fix), all = T.days.flatMap((d, n) => d.items.filter(i => i.kind !== 'meal').map(i => ({ i, n }))), known = all.filter(({ i, n }) => E.status(i, T.places[i.id], E.dateOf(T.start, n)).known).length;
  return `<div class="chk"><p class="sum">${!all.length ? '점검할 장소가 아직 없습니다.' : is.length ? `손볼 곳이 ${is.length}건 있습니다.` : '걸리는 곳이 없습니다.'}</p>${fx.length > 1 ? `<button type="button" class="go2" data-w="fixall">고칠 수 있는 ${fx.length}건 한 번에 고치기</button>` : ''}
  <ul class="iss">${is.map((i, k) => `<li class="${i.level}"><small>${i.day + 1}일차 ${esc(i.kind)}</small><b>${esc(i.title)}</b><p>${esc(i.body)}</p><div>${i.fix ? `<button type="button" class="line" data-fix="${k}">${esc(i.fix.label)}</button>` : ''}<button type="button" class="txt2" data-see="${k}">일정에서 보기</button></div></li>`).join('')}</ul>
  ${all.length ? `<div class="cov"><h3>확인한 범위</h3><p>${T.start ? `${all.length}곳 가운데 ${known}곳의 쉬는 날을 확인했습니다. 나머지는 자료가 없어 확인하지 못했습니다.` : '떠나는 날을 정하면 쉬는 날과 날씨도 점검합니다.'} 공휴일과 임시 휴무는 반영되지 않습니다.</p>${T.start && known < all.length ? '<button type="button" class="line" data-w="hours">지도 자료에서 영업시간 더 찾기</button>' : ''}</div>` : ''}</div>`;
}
/* 가까운 식당 고르기. at이 있으면 그 자리의 식사를 바꾼다. */
function foodDlg(id) {
  const n = UI.day, it = T.days[n].items, k = id ? it.findIndex(i => i.id === id) : it.length, spot = i => i && T.places[i.id] && T.places[i.id].lat != null ? T.places[i.id] : null, rows = sim(n);
  const prev = it.slice(0, k).reverse().map(spot).find(Boolean) || R.areaOf(T), next = id ? it.slice(k + 1).map(spot).find(Boolean) : null, used = new Set(T.days.flatMap(d => d.items.map(i => i.fid)).filter(Boolean)), at = id ? rows[k].start : rows.length ? rows.at(-1).start + rows.at(-1).stay : null;
  const l = nearFood(foodsOf(T), { prev, next, at, date: E.dateOf(T.start, n), used }, 40).filter((x, j, a) => a.findIndex(y => y.f.name === x.f.name) === j).slice(0, 12);
  dialog(id ? '이 식사를 어디서 할까요?' : `${n + 1}일차에 식사 넣기`, `${l.length ? `<p class="quiet">앞뒤 장소에서 가깝고 그 시각에 여는 순서입니다.</p><ul class="adds">${l.map((x, j) => `<li><span class="tx"><b>${esc(x.f.name)}</b><small>${esc(x.f.menu)}, 약 ${x.go}분. ${esc(x.f.desc)}</small></span><button type="button" class="line" data-pickf="${j}" aria-label="${esc(x.f.name)} 넣기">넣기</button></li>`).join('')}</ul>` : '<p class="quiet">가까운 곳에 고를 식당이 없습니다.</p>'}<div class="row end"><button type="button" class="txt2" data-own>식당 이름 직접 적기</button></div>`, d => d.addEventListener('click', e => {
    const b = e.target.closest('[data-pickf],[data-own]'); if (!b) return; d.close();
    if (b.dataset.own != null) { if (id) { UI.edit = id; draw(); $('#e-name')?.select(); return; } const m = meal('식사'); UI.edit = m.id; change(() => it.push(m)); return; }
    const f = l[+b.dataset.pickf].f, old = id && it[k], m = foodItem(f, old ? old.slot : null); if (old) { m.stay = old.stay; m.time = old.time; }
    UI.edit = null; UI.sel = m.id; change(() => { T.places[m.id] = foodPlace(f); id ? it.splice(k, 1, m) : it.push(m); }, `${eul(f.name)} 넣었습니다.`);
  }));
}
/* 맛집 화면에서 점심·저녁·간식 자리에 넣기 */
function eat(fid, slot) {
  const f = foodsOf(T).find(x => x.id === fid), n = UI.day, it = T.days[n].items, m = foodItem(f, slot), rows = sim(n); if (slot === '간식') m.stay = 30;
  change(() => {
    T.places[m.id] = foodPlace(f); const k = it.findIndex((i, j) => i.kind === 'meal' && (i.slot === slot || (!i.slot && (slot === '점심' ? rows[j].start < 900 : slot === '저녁' && rows[j].start >= 990))));
    if (slot !== '간식' && k >= 0) { m.time = it[k].time; m.stay = it[k].stay; it.splice(k, 1, m); return; }
    if (slot === '점심') { const j = rows.findIndex(r => r.start + r.stay >= 690); it.splice(j < 0 ? it.length : j + 1, 0, m); return; }
    if (slot === '저녁') { m.time = rows.length && rows.at(-1).start + rows.at(-1).stay > 1050 ? null : 1050; it.push(m); return; }
    let at = it.length, best = 1e9; for (let j = 1; j <= it.length; j++) { const t = it.slice(); t.splice(j, 0, m); const c = E.dayTravel(t, T.places).min; if (c < best) { best = c; at = j; } } it.splice(at, 0, m);
  }, `${n + 1}일차 ${slot}에 ${eul(f.name)} 넣었습니다.`);
}
/* 현지어 이름과 주소를 크게 보여 준다 */
function cardDlg(id) {
  const s = R.areaOf(T), hot = id === 'hotel', i = hot ? null : T.days.flatMap(d => d.items).find(x => x.id === id), p = hot ? s : T.places[id], name = hot ? s.name : i.name, n = nameOf(p) || name, go = V.goPhrase(T.city), l = R.landOf(T.city), lang = l ? l.lang : 'en';
  dialog('기사에게 보여주기', `<div class="drv"><p class="drv-s" lang="${lang}">${esc(go)}</p><p class="drv-n" lang="${lang}">${esc(n)}</p>${p.addr ? `<p class="drv-a" lang="${lang}">${esc(p.addr)}</p>` : ''}${n !== name ? `<p class="quiet">${esc(name)}</p>` : ''}<p class="note">${p.addr ? '' : '주소 자료가 없어 이름만 보여 줍니다. '}지도 화면을 함께 보여 주면 더 확실합니다.</p><div class="row end"><button type="button" class="line" data-copy>글로 복사</button><a class="go2 a" href="${esc(V.mapUrl({ lat: p.lat, lon: p.lon }))}" target="_blank" rel="noreferrer">지도 열기</a></div></div>`, d => { $('[data-copy]', d).onclick = () => copy([n, p.addr].filter(Boolean).join('\n'), d); });
}
const sayDlg = k => { const p = V.phrasesOf(T.city)[k], l = R.landOf(T.city); dialog(p.ko, `<div class="drv"><p class="drv-n" lang="${l ? l.lang : 'en'}">${esc(p.lo)}</p><p class="quiet">${esc(p.say)}</p></div>`); };
async function copy(x, box = document.body) { let ok = true; try { await navigator.clipboard.writeText(x); } catch { const ta = document.createElement('textarea'); ta.value = x; box.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } toast(ok ? '글로 복사했습니다.' : '복사하지 못했습니다. 그림으로 내려받아 주세요.'); }
const setHotel = h => { change(() => { T.stay = { id: h.id || '', name: h.name, n: h.n || '', lat: h.lat, lon: h.lon, addr: h.addr || '', in: '15:00', out: '11:00', code: '', memo: '' }; }, `${h.name}에서 출발하고 돌아오는 것으로 바꿨습니다.`); };
function pickItem(id) { UI.sel = id; UI.edit = null; draw(); const e = $(`[data-it="${id}"]`); if (e) e.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' }); const p = T.places[id]; if (p && p.lat != null && map) map.go(p); }
function add(p, more) { const m = itemOf(p, more), n = UI.day; change(() => { T.places[m.item.id] = m.place; const it = T.days[n].items; let at = it.length;
  // 가장 덜 돌아가는 자리에 넣는다
  let best = 1e9; for (let k = Math.min(1, it.length); k <= it.length; k++) { const t = it.slice(); t.splice(k, 0, m.item); const c = E.dayTravel(t, T.places).min + (k < it.length ? 0.5 : 0); if (c < best) { best = c; at = k; } } it.splice(at, 0, m.item); }, `${n + 1}일차에 ${eul(p.name)} 넣었습니다.`); }
const loc = id => { for (let n = 0; n < T.days.length; n++) { const k = T.days[n].items.findIndex(i => i.id === id); if (k >= 0) return [n, k]; } return null; };
function move(id, n, k) { const [a, b] = loc(id); if (a === n && (k === b || k === b + 1)) return; change(() => { const [it] = T.days[a].items.splice(b, 1); T.days[n].items.splice(a === n && k > b ? k - 1 : k, 0, it); }, a !== n ? `${n + 1}일차로 옮겼습니다.` : ''); }

/* 끌어서 옮기기: 마우스와 손가락 모두 */
function dragStart(e, id) {
  const li = $(`[data-it="${id}"]`), box = li.getBoundingClientRect(), g = li.cloneNode(true), dy = e.clientY - box.top, dx = e.clientX - box.left; let to = null, live = false; const sx = e.clientX, sy = e.clientY, pane = $('#panel');
  g.classList.add('ghost'); g.style.width = box.width + 'px'; const bar = document.createElement('div'); bar.className = 'drop'; let ay = 0, tick = 0;
  const mv = ev => {
    if (!live) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; live = true; document.body.append(g, bar); li.classList.add('away'); document.body.classList.add('dragging'); tick = setInterval(() => { if (ay) pane.scrollTop += ay; }, 16); }
    ev.preventDefault(); g.style.transform = `translate(${ev.clientX - dx}px,${ev.clientY - dy}px) rotate(1deg)`;
    const pr = pane.getBoundingClientRect(); ay = ev.clientY > pr.bottom - 50 ? 9 : ev.clientY < pr.top + 40 && ev.clientY > pr.top - 10 ? -9 : 0;
    $$('.days [data-day]').forEach(b => b.classList.remove('over')); const over = document.elementsFromPoint(ev.clientX, ev.clientY).map(x => x.closest && x.closest('.days [data-day]')).find(Boolean);
    if (over) { over.classList.add('over'); to = [+over.dataset.day, T.days[+over.dataset.day].items.length]; bar.style.opacity = 0; return; }
    const its = $$('.it', pane); let k = its.findIndex(x => { const r = x.getBoundingClientRect(); return ev.clientY < r.top + r.height / 2; }); if (k < 0) k = its.length;
    const r = (its[k] || its.at(-1)).getBoundingClientRect(); to = [UI.day, k]; bar.style.opacity = 1; bar.style.width = r.width + 'px'; bar.style.transform = `translate(${r.left}px,${k < its.length ? r.top - 3 : r.bottom + 1}px)`;
  };
  const up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); clearInterval(tick); g.remove(); bar.remove(); document.body.classList.remove('dragging'); li.classList.remove('away'); $$('.over').forEach(x => x.classList.remove('over')); if (live && to && ev.type === 'pointerup') move(id, ...to); };
  addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

/* ---------- 대화 상자 ---------- */
function condDlg() {
  const o = T.opts;
  dialog('여행 조건', `<form class="form" method="dialog"><div class="two"><label>떠나는 날<input type="date" name="start" min="${T.start && T.start < day0() ? T.start : day0()}" value="${T.start}"></label><label>며칠<input type="number" name="n" min="1" max="14" value="${T.days.length}"></label></div><div class="two"><label>하루 시작<input type="time" name="from" value="${E.hm(o.from)}"></label><label>하루 마침<input type="time" name="to" value="${E.hm(o.to)}"></label></div><p class="err" hidden></p>
  <fieldset><legend>하루 속도</legend><div class="wd w3">${Object.entries(PACE).map(([k, v]) => `<label><input type="radio" name="pace" value="${k}" ${o.pace === k ? 'checked' : ''}><span>${v.label}</span></label>`).join('')}</div></fieldset>
  <fieldset><legend>좋아하는 것</legend><div class="wd w3">${Object.entries(CATS).map(([k, v]) => `<label><input type="checkbox" name="int" value="${k}" ${o.interests.includes(k) ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
  <div class="row end"><button type="button" class="line" data-ok="keep">일정은 두고 조건만 바꾸기</button><button type="button" class="go2" data-ok="new">이 조건으로 새로 만들기</button></div></form>`, d => {
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-ok]'); if (!b) return; const f = new FormData($('form', d)), er = $('.err', d), from = mins(f.get('from')), to = mins(f.get('to')), n = Math.round(+f.get('n')), s = f.get('start');
      const bad = !(n >= 1 && n <= 14) ? '며칠인지는 1에서 14 사이로 적어 주세요.' : from == null || to == null || to - from < 180 ? '하루 마침은 시작보다 3시간 이상 늦어야 합니다.' : s && s !== T.start && s < day0() ? '오늘이나 그 뒤의 날짜를 골라 주세요.' : ''; er.textContent = bad; er.hidden = !bad; if (bad) return;
      const lost = b.dataset.ok === 'keep' ? T.days.slice(n).reduce((x, y) => x + y.items.length, 0) : 0;
      let pool; if (b.dataset.ok === 'new') try { pool = await poolOf(T.city); } catch { er.textContent = '명소 자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'; er.hidden = false; return; }
      d.close(); const moved = s !== T.start || n !== T.days.length, auto = /^.+ (\d+박 \d+일|하루)$/.test(T.title);
      change(() => { T.start = s; T.opts = { pace: f.get('pace'), interests: f.getAll('int'), from, to }; if (n < T.days.length) T.days.length = n; while (T.days.length < n) T.days.push({ items: [] }); UI.day = Math.min(UI.day, n - 1); UI.edit = null; if (auto) { T.title = `${T.city.name} ${n > 1 ? `${n - 1}박 ${n}일` : '하루'}`; $('#title').value = T.title; } if (pool) { fill(pool); UI.tab = 'plan'; } }, pool ? '새 조건으로 만들었습니다.' : lost ? `줄어든 날의 ${lost}곳이 빠졌습니다.` : '조건을 바꿨습니다.');
      if (moved) wx();
    });
  });
}
let abort = null;

/* ---------- AI에게 물어 보강하기 ---------- */
let LINK = null, asking = null; // asking: 창을 닫아도 이어지는 질문
async function call(path, body, ms = 20000) { const r = await fetch(`http://127.0.0.1:${LINK.port}${path}`, { method: body ? 'POST' : 'GET', headers: { 'x-token': LINK.token, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) }), j = await r.json(); if (!r.ok) throw new Error(j.error || '연결 오류'); return j; }
// 「AI 연결 시작」이 켜질 때 만드는 app/link.js에서 연결 번호를 읽는다
const WEB = /^https?:$/.test(location.protocol); // 웹사이트로 열면 이 PC의 AI 도구에는 이을 수 없다
const plug = () => WEB ? Promise.resolve(null) : new Promise(done => { const s = document.createElement('script'), end = async () => { s.remove(); LINK = window.LINK || null; delete window.LINK; if (!LINK) return done(null); try { done(await call('/state', null, 17000)); } catch { LINK = null; done(null); } }; s.onload = s.onerror = end; s.src = `app/link.js?${Date.now()}`; document.head.appendChild(s); });
const wait = ms => new Promise(r => setTimeout(r, ms));
/* 키는 이 브라우저에만 둔다. 기억하기를 고르지 않으면 화면을 닫을 때 사라진다. */
const KEYS = {}, keyOf = id => KEYS[id] ?? (KEYS[id] = pref('key.' + id) || '');
const setKey = (id, v, keep) => { KEYS[id] = v; try { if (v && keep) localStorage['ttj.key.' + id] = JSON.stringify(v); else localStorage.removeItem('ttj.key.' + id); } catch { /* 저장이 막힌 브라우저 */ } };
const LISTS = {};
function aiDlg() {
  if (asking) return askingDlg();
  let who = pref('ai') || 'claude', want = ['places', 'foods', 'notes'], st, live = true, svc = pref('ai.svc') || 'deepseek', more = '', ans = '', open = false, msg = '', typed = false; if (!AI.WHO[who]) who = 'claude'; if (svc !== 'copy' && !API.SVC[svc]) svc = 'deepseek';
  dialog('AI에게 물어 보강하기', '<div class="form ai"></div>', d => {
    const box = $('.ai', d); d.addEventListener('close', () => { live = false; });
    const S = () => { const s = API.SVC[svc]; return s && (s.free ? { ...s, base: API.goodBase(pref('ai.base')) } : s); }, api = () => who === 'other' && svc !== 'copy';
    const spot = () => api() ? svc : who, model = () => (pref('ai.model') || {})[spot()] ?? (api() ? API.SVC[svc].model : ''), setModel = v => pref('ai.model', { ...(pref('ai.model') || {}), [spot()]: v });
    const make = () => AI.prompt(T, want, more, day0()), auto = () => st && st[who] && st[who].found && st[who].login !== false;
    const pick = (l, cur, none) => { const free = l.filter(m => m.free), rest = l.filter(m => !m.free), op = m => `<option value="${esc(m.id)}" ${m.id === cur ? 'selected' : ''}>${esc(m.name)}</option>`; return `${none ? `<option value="">${none}</option>` : ''}${cur && !l.some(m => m.id === cur) ? op({ id: cur, name: cur }) : ''}${free.length ? `<optgroup label="무료">${free.map(op).join('')}</optgroup><optgroup label="유료">${rest.map(op).join('')}</optgroup>` : rest.map(op).join('')}`; };
    const setup = () => {
      const s = API.SVC[svc], l = LISTS[svc] || [], m = model();
      return `<label>연결할 서비스<select id="ai-svc"><option value="copy" ${svc === 'copy' ? 'selected' : ''}>키 없이 복사해서 물어보기</option>${Object.entries(API.SVC).map(([k, v]) => `<option value="${k}" ${k === svc ? 'selected' : ''}>${v.label || v.name}</option>`).join('')}</select></label>${!s ? '' : `<p class="note">${esc(s.cost)}</p>
      ${s.free ? `<label>서비스 주소<input id="ai-base" type="url" value="${esc(pref('ai.base') || '')}" placeholder="https://api.groq.com/openai/v1"></label>` : ''}
      ${s.nokey ? '' : `<label for="ai-key">API 키</label><div class="row keyr"><input id="ai-key" type="password" autocomplete="off" spellcheck="false"><button type="button" class="line" data-ai="wipe">지우기</button></div><label class="ck one"><input type="checkbox" id="ai-keep" ${pref('ai.keep') ? 'checked' : ''}><span>이 브라우저에 기억하기. 여럿이 쓰는 컴퓨터에서는 켜지 마세요.</span></label>`}
      ${s.get ? `<a class="txt2 lk" href="${s.get}" target="_blank" rel="noreferrer">${s.nokey ? 'Ollama 받는 곳' : `${s.name} 키 받는 곳`}</a>` : ''}
      <label for="${typed || (!l.length && !m) ? 'ai-mt' : 'ai-model'}">모델</label><div class="row keyr">${typed || (!l.length && !m) ? `<input id="ai-mt" value="${esc(m)}" spellcheck="false" placeholder="모델 이름">` : `<select id="ai-model">${pick(l, m)}<option value="*">직접 적기</option></select>`}<button type="button" class="line" data-ai="list">목록 불러오기</button></div>
      <p class="note">${s.web(m) ? 'AI가 웹을 검색해서 답합니다.' : '이 모델은 웹 검색을 하지 못해 위키백과와 위키보이지 자료를 함께 보냅니다. 영업시간과 휴무는 최신이 아닐 수 있습니다.'} 적은 키와 질문은 ${s.nokey ? '이 PC 밖으로 나가지 않습니다' : `${s.free ? '적은 주소' : s.name}로만 바로 보냅니다`}.</p>`}`;
    };
    const grab = () => { const v = (q, x) => { const e = $(q, d); return e ? e.value : x; }; more = v('#ai-more', more); ans = v('#ai-ans', ans); open = !!$('details', d)?.open; };
    const paint = () => {
      grab(); const direct = api() || (auto() && !ans.trim()), f = document.activeElement?.id, s = st && st[who];
      const note = who === 'other' ? '' : WEB ? `${AI.WHO[who].name}에 복사해서 물어봅니다. 무료로 쓰셔도 됩니다.${who === 'claude' ? '' : ' 구독으로 바로 물어보려면 앱을 내려받아 쓰세요.'}` : st === undefined ? '이 PC의 연결을 확인하는 중입니다.' : s && s.blocked ? 'Claude는 회사 약관에 따라, 나눠 받은 앱에서 구독으로 바로 연결할 수 없습니다. 아래처럼 복사해서 물어보세요.' : direct ? `이 PC의 ${s.name} 구독으로 바로 물어봅니다. 1분에서 6분쯤 걸리고 구독 사용량이 줄어듭니다.` : !st ? '바로 물어보려면 떠날지도 폴더의 「AI 연결 시작」을 두 번 누르세요. 켜지면 여기가 저절로 바뀝니다. 켜지 않아도 아래처럼 복사해서 물어볼 수 있습니다.' : auto() ? '연결되었습니다. 붙여넣은 글을 지우면 바로 물어볼 수 있습니다.' : !s.found ? `${s.name} 도구가 이 PC에 없습니다. 아래처럼 복사해서 물어보세요.` : `${s.name} 로그인이 필요합니다. 터미널에서 ${s.how} 를 실행하거나, 아래처럼 복사해서 물어보세요.`;
      box.innerHTML = `<fieldset><legend>어느 AI에게 물을까요?</legend><div class="wd w4">${Object.entries(AI.WHO).map(([k, v]) => `<label><input type="radio" name="who" id="w-${k}" value="${k}" ${k === who ? 'checked' : ''}><span>${v.name}</span></label>`).join('')}</div></fieldset>
      ${note ? `<p class="note" role="status">${esc(note)}</p>` : ''}${who === 'other' ? setup() : direct && !s.models ? '<p class="note">모델을 고르려면 켜 둔 「AI 연결 시작」 창을 닫고 다시 켜 주세요.</p>' : direct && s.models.length ? `<label>모델<select id="ai-model">${pick(s.models.map(([id, name]) => ({ id, name })), s.models.some(m => m[0] === model()) ? model() : '', '알아서 고르기')}</select></label>` : ''}
      <fieldset><legend>무엇을 물을까요?</legend><div class="cks">${Object.entries(AI.WANT).map(([k, v]) => `<label class="ck"><input type="checkbox" name="want" id="k-${k}" value="${k}" ${want.includes(k) ? 'checked' : ''}><span>${v}</span></label>`).join('')}</div></fieldset>
      <label>더 부탁할 것<input id="ai-more" maxlength="300" value="${esc(more)}" placeholder="아이와 갈 만한 식당으로"></label>
      <details ${open ? 'open' : ''}><summary>AI에게 보내는 내용 보기</summary><p class="note">도시, 날짜, 장소 이름만 보냅니다. 예약번호, 메모, 숙소, 비용은 보내지 않습니다.</p><pre class="q">${esc(make().text)}</pre></details>
      ${direct ? `<p class="err" ${msg ? '' : 'hidden'} role="alert">${esc(msg)}</p><div class="row end"><button type="button" class="go2" data-ai="ask">물어보기</button></div>` : `<ol class="how"><li><div class="row"><button type="button" class="line" data-ai="copy">질문 복사하기</button><a class="line" href="${AI.WHO[who].url}" target="_blank" rel="noreferrer">${who === 'other' ? '퍼플렉시티' : AI.WHO[who].name} 열기</a></div><small>${who === 'other' ? '쓰시는 다른 AI를 여셔도 됩니다. 웹 검색이 되는 AI라야 내용이 정확합니다.' : ''}</small></li><li><label for="ai-ans">받은 답을 통째로 붙여넣으세요</label><textarea id="ai-ans" rows="5">${esc(ans)}</textarea></li></ol><p class="err" hidden role="alert"></p><div class="row end"><button type="button" class="go2" data-ai="paste">답 확인하기</button></div>`}`;
      const k = $('#ai-key', d); if (k) k.value = keyOf(svc); if (f && f !== 'ai-key' && d.contains(document.getElementById(f))) document.getElementById(f).focus();
    };
    const err = m => { msg = m; const e = $('.err', d); if (e) { e.textContent = m; e.hidden = !m; if (m) e.scrollIntoView({ block: 'nearest' }); } else if (m) toast(m); };
    const list = async quiet => { const id = svc, s = S(); if (!s || !s.base || (!s.open && !keyOf(id))) return quiet ? 0 : err(!s.base ? '서비스 주소를 적어 주세요. 이 PC 밖의 주소는 https로 시작해야 합니다.' : 'API 키를 먼저 넣어 주세요.'); try { const l = await API.models(s, keyOf(id)); LISTS[id] = l; if (!live || svc !== id) return; msg = ''; if (l.length && !l.some(m => m.id === model())) setModel((l.find(m => m.free) || (s.kind === 'gemini' && l.find(m => /flash/.test(m.id))) || l[0]).id); typed = false; paint(); if (!quiet) toast(l.length ? `모델 ${l.length}개를 불러왔습니다.` : '고를 수 있는 모델이 없습니다.'); } catch (e) { if (live && svc === id && !quiet) err(e.message); } };
    paint(); if (api()) list(true); (async () => { while (live) { const n = await plug(); if (!live) return; if (JSON.stringify(n) !== JSON.stringify(st)) { st = n; if (who !== 'other') paint(); } if (WEB) return; await wait(n ? 15000 : 4000); } })();
    d.addEventListener('change', e => {
      const t = e.target, v = t.value; if (t.name === 'who') { who = v; msg = ''; typed = false; pref('ai', who); paint(); if (api() && !LISTS[svc]) list(true); }
      else if (t.name === 'want') { want = $$('[name=want]:checked', d).map(x => x.value); paint(); } else if (t.id === 'ai-more') { grab(); $('.q', d).textContent = make().text; }
      else if (t.id === 'ai-svc') { svc = v; msg = ''; typed = false; pref('ai.svc', svc); paint(); if (api() && !LISTS[svc]) list(true); }
      else if (t.id === 'ai-key') { setKey(svc, API.cleanKey(v), pref('ai.keep')); err(''); list(false); } else if (t.id === 'ai-keep') { pref('ai.keep', t.checked); for (const k of Object.keys(API.SVC)) if (keyOf(k)) setKey(k, keyOf(k), t.checked); }
      else if (t.id === 'ai-base') { pref('ai.base', v.trim()); delete LISTS[svc]; err(v.trim() && !API.goodBase(v) ? '주소를 다시 확인해 주세요. 이 PC 밖의 주소는 https로 시작해야 합니다.' : ''); list(true); }
      else if (t.id === 'ai-model') { if (v === '*') { typed = true; paint(); $('#ai-mt', d).focus(); } else { setModel(v); paint(); } } else if (t.id === 'ai-mt') setModel(v.trim());
    });
    d.addEventListener('click', async e => {
      const b = e.target.closest('[data-ai]'); if (!b) return; const w = b.dataset.ai; grab();
      if (w === 'wipe') { setKey(svc, ''); delete LISTS[svc]; paint(); return toast('키를 지웠습니다.'); } if (w === 'list') return list(false);
      if (!want.length) return toast('물을 것을 하나 이상 골라 주세요.');
      const q = make(); if (w === 'copy') return copy(q.text, d);
      if (w === 'paste') { const v = ans.trim(); if (!v) return err('AI에게 받은 답을 붙여넣어 주세요.'); const r = AI.read(v, q.ids); if (!r) return err('답에서 자료를 찾지 못했습니다. AI의 답을 처음부터 끝까지 복사했는지 확인해 주세요.'); if (!AI.count(r)) return err('AI가 확인해서 적은 내용이 없습니다. 웹 검색을 켜고 다시 물어봐 주세요.'); d.close(); return check(r, AI.WHO[who].name); }
      if (api()) { const s = S(), m = model(); if (!s.base) return err('서비스 주소를 적어 주세요. 이 PC 밖의 주소는 https로 시작해야 합니다.'); if (!s.nokey && !s.free && !keyOf(svc)) return err('API 키를 넣어 주세요.'); if (!m) return err('모델을 골라 주세요.'); d.close(); return runApi(s, keyOf(svc), m, want, more); }
      b.disabled = true; try { const m = model(), j = await call('/ask', { who, prompt: q.text, model: (st[who].models || []).some(x => x[0] === m) ? m : '' }); d.close(); run(j.id, who, q.ids); } catch (x) { b.disabled = false; toast(x.message === 'Failed to fetch' ? '연결이 끊겼습니다. 「AI 연결 시작」을 다시 켜 주세요.' : x.message); }
    });
  });
}
/* 키를 넣은 서비스에 바로 묻는다. 웹 검색을 못 하면 위키백과와 위키보이지 자료를 함께 보낸다. */
async function runApi(s, key, model, want, more) {
  const n = s.free ? 'AI' : s.name, c = new AbortController(), a = asking = { t: T, title: `${n}에게 묻는 중`, now: '질문을 보내고 있습니다', cut: () => c.abort() }, t0 = Date.now(); mark(); askingDlg(); let web = s.web(model), r = null, why = '', seen = {}, q, len = 0;
  const lim = setTimeout(() => { why = '8분이 지나도 답이 끝나지 않아 멈췄습니다.'; c.abort(); }, 8 * 60e3), tick = setInterval(() => { const x = Math.round((Date.now() - t0) / 1000); tell(a, `${n} 답을 ${len ? '받는' : '기다리는'} 중입니다. ${x >= 60 ? `${Math.floor(x / 60)}분 ` : ''}${x % 60}초 지남`); }, 1000);
  try {
    for (;;) {
      const names = T.days.flatMap(d => d.items).map(i => i.name).filter(x => !/^(점심|저녁|식사)/.test(x)), rf = web ? null : await refs(names, T.city.name); if (a.stop) return; if (rf && !rf.length) throw new API.ApiError('함께 보낼 자료를 찾지 못했습니다. 웹 검색이 되는 모델을 골라 주세요.');
      q = AI.prompt(T, want, more, day0(), rf); seen = {}; for (const x of rf || []) seen[x.url] = [seen[x.url], x.title, x.text].filter(Boolean).join(' ');
      try { const o = await API.ask(s, { key, model, text: q.text, web, signal: c.signal, tell: k => { len = k; } }); Object.assign(seen, o.seen); r = AI.read(o.text, q.ids); break; }
      catch (e) { if (web && s.kind === 'gemini' && [400, 403, 429].includes(e.status) && !a.stop) { web = false; len = 0; toast('이 계정으로는 웹 검색을 쓸 수 없어 위키백과 자료를 함께 보냅니다.'); continue; } throw e; }
    }
    if (!r) why = `${n}의 답을 읽지 못했습니다. 한 번 더 물어보거나 다른 모델을 골라 주세요.`; else if (!AI.count(r)) why = `${n}가 확인한 내용이 없다고 답했습니다.`;
  } catch (e) { why = why || (e instanceof API.ApiError ? e.message : `${n}의 답을 받다가 문제가 생겼습니다. 다시 해 주세요.`); } finally { clearInterval(tick); clearTimeout(lim); }
  if (a.stop) return; asking = null; if (a.d) a.d.close(); mark(); if (T !== a.t) return toast('다른 일정을 열어서 AI의 답을 넣지 않았습니다.'); if (why) return toast(why); check(r, n, seen);
}
/* 답을 기다리는 동안에도 일정을 볼 수 있다 */
function askingDlg() { const a = asking; dialog(a.title, `<div class="busy" role="status"><i></i><p class="now">${esc(a.now)}</p><small>창을 닫아도 계속됩니다. 끝나면 알려 드립니다.</small><button type="button" class="line" data-halt>그만두기</button></div>`, d => { a.d = d; d.addEventListener('close', () => { if (a.d === d) a.d = null; }); $('[data-halt]', d).onclick = () => { a.stop = true; if (a.cut) a.cut(); if (LINK && a.job) call('/stop', {}).catch(() => {}); if (asking === a) asking = null; mark(); d.close(); }; }); }
const mark = () => { const b = $('[data-w=ai]'); if (b) b.textContent = asking ? '묻는 중' : 'AI 보강'; };
const tell = (a, m) => { a.now = m; if (a.d) $('.now', a.d).textContent = m; };
async function run(id, who, ids) {
  const n = AI.WHO[who].name, a = asking = { t: T, title: `${n}에게 묻는 중`, now: `${n}가 웹에서 찾아보고 있습니다`, job: id }; mark(); askingDlg(); let bad = 0, r = null, why = '';
  while (!a.stop) { await wait(2000); if (a.stop) return; try { const j = await call(`/job?id=${id}`); bad = 0; if (j.state === 'run') { tell(a, `${n} 답을 기다리는 중입니다. ${j.sec >= 60 ? `${Math.floor(j.sec / 60)}분 ` : ''}${j.sec % 60}초 지남`); continue; } if (j.state === 'fail') why = j.error; else { r = AI.read(j.text, ids); if (!r) why = `${n}의 답을 읽지 못했습니다. 한 번 더 물어봐 주세요.`; else if (!AI.count(r)) why = `${n}가 확인한 내용이 없다고 답했습니다.`; } break; } catch (x) { if (++bad > 4) { why = '연결이 끊겼습니다. 「AI 연결 시작」을 다시 켜 주세요.'; break; } } }
  if (a.stop) return; asking = null; if (a.d) a.d.close(); mark(); if (T !== a.t) return toast('다른 일정을 열어서 AI의 답을 넣지 않았습니다.'); if (why) return toast(why); check(r, n);
}
/* 이름으로 지도에서 찾고, 없으면 번지까지 맞는 주소로 찾는다. 이름이 다른 곳은 쓰지 않는다. */
async function locate(x, c) {
  const near = h => E.km(h, c) < (c.km || 14) * 2.5;
  for (const q of [...new Set([x.local, x.en, x.name].filter(Boolean))]) { try { const h = (await search(q, c, 5)).find(v => AI.sameSpot(v, x) && near(v)); if (h) { x.lat = h.lat; x.lon = h.lon; x.hours = goodH(h.hours) || x.hours; x.at = h.addr; return true; } } catch { /* 지도 서버가 답하지 않으면 못 찾은 것으로 둔다 */ } }
  if (!x.addr) return false; const jp = /[\u3040-\u30ff\u4e00-\u9fff]/.test(x.addr) && /일본/.test(c.country || '일본');
  try { const h = jp ? await jpAddr(AI.plainAddr(x.addr)) : (await search(x.addr, c, 1)).find(v => v.no && x.addr.includes(v.no)); if (h && near(h)) { x.lat = h.lat; x.lon = h.lon; x.spot = 'addr'; x.at = x.addr; return true; } } catch { /* 못 찾은 것으로 둔다 */ }
  return false;
}
/* 받은 식당과 장소를 지도에서 찾고, 근거 주소를 열어 본다 */
async function check(r, by, seen = {}) {
  const a = asking = { t: T, title: '받은 답을 확인하는 중', now: '근거 주소를 열어 보고 있습니다' }; mark(); askingDlg();
  const nm = id => { const i = T.days.flatMap(d => d.items).find(x => x.id === id), p = T.places[id] || {}; return i ? [i.name, nameOf(p), p.n].filter(Boolean) : []; };
  const all = [...r.places.map(x => [x, nm(x.id)]), ...r.foods.map(x => [x, [x.local, x.name].filter(Boolean)]), ...r.adds.map(x => [x, [x.local, x.name].filter(Boolean)]), ...r.notes.map(x => [x, [x.title]])].filter(([x]) => x.source);
  for (const [x, names] of all) x.link = AI.seenIn(seen, x.source, names);
  const links = LINK && all.length ? call('/links', { list: all.slice(0, 40).map(([x, names]) => ({ url: x.source, names })) }, 90000).then(l => l.forEach((v, k) => { all[k][0].link = v.state; if (/^https:/.test(v.url || '') && v.state !== 'dead') all[k][0].source = v.url; })).catch(() => {}) : null;
  const spots = [...r.foods, ...r.adds]; let k = 0;
  for (const x of spots) { if (a.stop) return; tell(a, `지도에서 찾는 중입니다. ${spots.length}곳 가운데 ${++k}번째`); await locate(x, T.city); }
  tell(a, '근거 주소를 열어 보고 있습니다'); await links; if (a.stop) return; asking = null; if (a.d) a.d.close(); mark(); if (T !== a.t) return toast('다른 일정을 열어서 AI의 답을 넣지 않았습니다.'); resultDlg(r, by);
}
const goodH = h => AI.goodHours(h || '');
function resultDlg(r, by) {
  const nm = id => T.days.flatMap(d => d.items).find(x => x.id === id)?.name || '', row = (k, x, n, title, body) => { const t = AI.trust(k, x); return `<li><label class="ck"><input type="checkbox" data-r="${k}.${n}" ${t.ok ? 'checked' : ''}><span><b>${title}</b>${body.filter(Boolean).map(v => `<span>${v}</span>`).join('')}<small class="${t.ok ? 'okk' : 'unk'}">${t.ok ? '' : '미확인. '}${t.text}</small></span></label>${x.source ? `<a class="txt2" href="${esc(x.source)}" target="_blank" rel="noreferrer" aria-label="${title} 근거 보기">근거</a>` : ''}</li>`; };
  r.places = r.places.filter(x => nm(x.id));
  const sec = (k, t, f) => r[k].length ? `<section><h3>${t}</h3><ul class="res">${r[k].map((x, n) => f(x, n)).join('')}</ul></section>` : '', near = x => { const v = nm(x.near); return v && !/^(점심|저녁|식사)/.test(v) ? `${esc(v)} 근처` : ''; };
  dialog(`${by}의 답에서 고르기`, `<div class="form"><p class="quiet">근거가 확인된 것만 미리 골라 두었습니다. 내용이 맞는지는 「근거」를 눌러 직접 확인해 주세요.</p>
  ${sec('places', '일정에 있는 곳', (x, n) => row('places', x, n, esc(nm(x.id)), [x.closed && `<strong>${esc(x.closed)}</strong>`, esc(x.t), esc(x.tip), x.hours && `영업시간 ${esc(AI.sayHours(x.hours))}`, x.booking && `예약 ${esc(x.booking)}`, x.fee && `요금 ${esc(x.fee)}`]))}
  ${sec('foods', '새로 찾은 식당', (x, n) => row('foods', x, n, `${esc(x.name)}${x.local && x.local !== x.name ? ` <i>${esc(x.local)}</i>` : ''}`, [[esc(x.menu), near(x)].filter(Boolean).join(', '), esc(x.why)]))}
  ${sec('adds', '가까운 가 볼 곳', (x, n) => row('adds', x, n, `${esc(x.name)}${x.local && x.local !== x.name ? ` <i>${esc(x.local)}</i>` : ''}`, [near(x), esc(x.why)]))}
  ${sec('notes', '알아 둘 것', (x, n) => row('notes', x, n, esc(x.title), [esc(x.body)]))}
  <div class="row end stick2"><button type="button" class="go2" data-put></button></div></div>`, d => {
    const b = $('[data-put]', d), sum = () => { const n = $$('[data-r]:checked', d).length; b.textContent = n ? `고른 ${n}개 넣기` : '고른 것이 없습니다'; b.disabled = !n; }; sum(); d.addEventListener('change', sum);
    b.onclick = () => { const s = { places: [], foods: [], adds: [], notes: [] }; $$('[data-r]:checked', d).forEach(x => { const [k, n] = x.dataset.r.split('.'); s[k].push(r[k][+n]); }); d.close(); putAi(s, by); };
  });
}
function putAi(s, by) {
  const at = day0(), src = x => ({ by, at, source: x.source, ok: x.link === 'named' }); let filled = 0;
  change(() => {
    T.places = { ...T.places };
    for (const x of s.places) { const p = T.places[x.id] || {}; T.places[x.id] = { ...p, ...(x.hours && x.link === 'named' ? { hours: x.hours } : {}), ai: { ...src(x), t: x.t, tip: x.tip, closed: x.closed, booking: x.booking, fee: x.fee, hours: x.hours } }; }
    const have = new Set((T.aiFoods || []).map(f => f.name)), fs = s.foods.filter(x => !have.has(x.name)).map(x => ({ id: 'a' + uid(), name: x.name, n: x.local || x.name, lat: x.lat, lon: x.lon, menu: x.menu || '식당', price: x.price, desc: x.why, hours: x.hours || null, addr: x.addr, ai: { ...src(x), t: x.why } })); T.aiFoods = [...fs, ...(T.aiFoods || [])];
    // 비어 있던 끼니는 새로 찾은 식당 가운데 가까운 곳으로 채운다
    const used = new Set(T.days.flatMap(d => d.items.map(i => i.fid)).filter(Boolean));
    T.days.forEach((d, n) => d.items.forEach((i, k) => { if (i.kind !== 'meal' || i.fid || (T.places[i.id] && T.places[i.id].lat != null) || !/^(점심|저녁|식사)/.test(i.name)) return; const spot = l => l.map(v => T.places[v.id]).find(p => p && p.lat != null), hit = nearFood(fs.filter(f => f.lat != null), { prev: spot(d.items.slice(0, k).reverse()) || R.areaOf(T), next: spot(d.items.slice(k + 1)), at: sim(n)[k].start, date: E.dateOf(T.start, n), used })[0]; if (!hit || hit.go > 30) return; const m = foodItem(hit.f, i.slot); m.stay = i.stay; m.time = i.time; d.items[k] = m; T.places[m.id] = foodPlace(hit.f); used.add(hit.f.id); filled++; }));
    for (const x of s.adds) {
      const { item, place } = itemOf({ id: 'a' + uid(), name: x.name, n: x.local, lat: x.lat, lon: x.lon, cat: null, desc: x.why, hours: x.hours || null }); place.ai = { ...src(x), t: x.why }; T.places[item.id] = place; let n = UI.day, pos = null, best = Infinity;
      if (x.lat != null) T.days.forEach((d, k) => { if (!d.items.length) return; const c0 = E.dayTravel(d.items, T.places).min; for (let j = 0; j <= d.items.length; j++) { const t = d.items.slice(); t.splice(j, 0, item); const v = E.dayTravel(t, T.places).min - c0 + d.items.length; if (v < best) { best = v; n = k; pos = j; } } }); else T.days.forEach((d, k) => { if (d.items.some(i => i.id === x.near)) n = k; });
      T.days[n].items.splice(pos ?? T.days[n].items.length, 0, item);
    }
    T.notes = [...s.notes.map(x => ({ id: uid(), title: x.title, body: x.body, ...src(x) })), ...(T.notes || [])].slice(0, 20);
  }, [s.places.length && `${s.places.length}곳의 내용을 고쳤습니다.`, s.foods.length && `맛집에 ${s.foods.length}곳을 더했습니다.`, filled && `빈 끼니 ${filled}번을 채웠습니다.`, s.adds.length && `가 볼 곳 ${s.adds.length}곳을 넣었습니다.`, s.notes.length && '알아 둘 것은 「한눈에」에 있습니다.'].filter(Boolean).join(' '));
}
async function cityOf(q, country = '') { const c = CITIES.find(x => x.name === q); if (c) return c; const l = await findCity(q), r = l.find(x => country && x.country === country) || l[0]; return r ? { id: `w${r.lat.toFixed(3)}_${r.lon.toFixed(3)}`, name: r.name, country: r.country, lat: r.lat, lon: r.lon, km: 14, min: 3 } : null; }
/* ---------- 캡처 사진과 SNS 글로 일정 만들기 ---------- */
let clip = { text: '', ans: '' }; // 창을 닫았다 열어도 적은 글이 남는다
function clipDlg() {
  let who = pref('ai') || 'claude'; if (!AI.WHO[who]) who = 'claude';
  dialog('캡처나 SNS 글로 만들기', `<div class="form ai"><p class="quiet">쓰시는 AI가 장소를 뽑고, 앱이 지도에서 위치를 확인해 일정으로 만듭니다. 무료 AI도 됩니다.</p><ol class="how">
  <li><label for="cl-t">SNS 글이나 메모를 붙여넣으세요</label><textarea id="cl-t" rows="4" maxlength="12000" placeholder="사진만 있으면 비워 두세요">${esc(clip.text)}</textarea></li>
  <li><fieldset><legend>AI에 질문을 붙여넣고 캡처 사진을 함께 올리세요</legend><div class="wd w4">${Object.entries(AI.WHO).map(([k, v]) => `<label><input type="radio" name="cw" value="${k}" ${k === who ? 'checked' : ''}><span>${v.name}</span></label>`).join('')}</div></fieldset><div class="row"><button type="button" class="line" data-c="copy">질문 복사하기</button><a class="line" id="cl-go" target="_blank" rel="noreferrer"></a></div><p class="note">사진은 이 앱에 올리지 않습니다. 이름, 얼굴, 예약번호가 보이면 가린 뒤 AI에 올리세요.</p></li>
  <li><label for="cl-a">받은 답을 통째로 붙여넣으세요</label><textarea id="cl-a" rows="4">${esc(clip.ans)}</textarea></li></ol>
  <p class="err" hidden role="alert"></p><div class="row end"><button type="button" class="go2" data-c="next">장소 확인하기</button></div></div>`, d => {
    const go = () => { const a = $('#cl-go', d); a.href = AI.WHO[who].url; a.textContent = `${who === 'other' ? '퍼플렉시티' : AI.WHO[who].name} 열기`; }, err = m => { const e = $('.err', d); e.textContent = m; e.hidden = !m; if (m) e.scrollIntoView({ block: 'nearest' }); }; go();
    d.addEventListener('input', e => { if (e.target.id === 'cl-t') clip.text = e.target.value; if (e.target.id === 'cl-a') { clip.ans = e.target.value; err(''); } });
    d.addEventListener('change', e => { if (e.target.name === 'cw') { who = e.target.value; go(); } });
    d.addEventListener('click', e => {
      const w = e.target.closest('[data-c]')?.dataset.c; if (w === 'copy') return copy(CLIP.ask(clip.text), d); if (w !== 'next') return;
      if (!clip.ans.trim()) return err('AI에게 받은 답을 붙여넣어 주세요.'); const r = CLIP.read(clip.ans);
      if (!r) return err('답에서 장소를 찾지 못했습니다. AI의 답을 처음부터 끝까지 복사했는지 확인해 주세요.'); if (!r.spots.length) return err('AI가 장소를 하나도 찾지 못했습니다. 글씨가 잘 보이는 사진으로 다시 물어봐 주세요.');
      d.close(); clipFind(r);
    });
  });
}
async function clipFind(r, city = r.city) {
  let stop = false, d; d = dialog('지도에서 찾는 중', `<div class="busy" role="status"><i></i><p class="now">${esc(city || '도시')} 위치를 찾고 있습니다</p><button type="button" class="line" data-close>그만두기</button></div>`, x => x.addEventListener('close', () => { stop = true; }));
  const now = m => { const e = $('.now', d); if (e) e.textContent = m; }; let c = null, off = false; try { c = city ? await cityOf(city, r.country) : null; } catch { off = true; } if (stop) return;
  if (!c) { d.close(); return cityDlg(r, off ? '인터넷에 연결되지 않아 위치를 찾지 못했습니다.' : city ? `「${city}」의 위치를 찾지 못했습니다.` : ''); }
  now(`${c.name}의 명소 자료를 불러오는 중입니다`); const pool = await poolOf(c).catch(() => []); if (stop) return; let k = 0;
  for (const x of r.spots) { now(`${r.spots.length}곳 가운데 ${++k}번째, ${x.name}`); for (const f of ['lat', 'lon', 'hit', 'at', 'spot', 'hours']) delete x[f]; const h = x.kind === 'place' && sameName(pool, x.name); if (h) { x.lat = h.lat; x.lon = h.lon; x.hit = h; x.hours = h.hours || null; } else { const f = x.kind !== 'place' ? (FOOD[c.id] || []).filter(v => v.lat != null && (v.name.replace(/\s/g, '') === x.name.replace(/\s/g, '') || (x.local && v.n === x.local))) : []; if (f.length === 1) { x.lat = f[0].lat; x.lon = f[0].lon; x.hours = f[0].hours || null; x.at = [f[0].n, f[0].addr].filter(Boolean).join(', '); } else await locate(x, c); } if (stop) return; }
  d.close(); clipPick(r, c);
}
function cityDlg(r, why) { dialog('어느 도시인가요?', `<form class="form"><label>도시<input name="q" value="${esc(r.city)}" required autocomplete="off"></label><p class="err" ${why ? '' : 'hidden'} role="alert">${esc(why)}</p><div class="row end"><button class="go2">찾기</button></div></form>`, d => { $('form', d).onsubmit = e => { e.preventDefault(); const q = e.target.elements.q.value.trim(); if (!q) return; d.close(); clipFind(r, q); }; }); }
/* 찾은 위치를 보여 주고 확인받는다 */
function clipPick(r, c) {
  const l = r.spots; l.forEach(x => { x.on = true; }); let asis = CLIP.dated(l) > 0, n = asis ? CLIP.dated(l) : CLIP.daysFor(l), start = F.start, busy = -1, edited = false;
  dialog('찾은 장소 확인하기', '<div class="form cl"></div>', d => {
    const box = $('.cl', d), on = () => l.filter(x => x.on), KN = { food: '식당', cafe: '카페' };
    const paint = () => {
      const f = document.activeElement?.id, miss = l.filter(x => x.lat == null).length, can = CLIP.dated(on()) > 0; if (!can) asis = false;
      box.innerHTML = `<p class="quiet">${esc(c.name)}에서 ${l.length}곳 가운데 ${l.length - miss}곳을 찾았습니다. 주소가 맞는지 확인해 주세요.${miss ? ' 못 찾은 곳은 이름을 고쳐 다시 찾을 수 있습니다.' : ''}</p>
      <ul class="res">${l.map((x, k) => `<li><label class="ck"><input type="checkbox" id="cp-${k}" data-on="${k}" ${x.on ? 'checked' : ''}><span><b>${esc(x.name)}</b>${x.local && x.local !== x.name ? ` <i>${esc(x.local)}</i>` : ''}<span>${[x.day && `${x.day}일차${x.time != null ? ' ' + E.hm(x.time) : ''}`, KN[x.kind], esc(x.why)].filter(Boolean).join(', ')}</span>${x.lat != null ? `<small class="okk">${x.hit ? '명소 자료에 있는 곳' : `${x.spot === 'addr' ? '주소로 찾음. ' : ''}${esc(String(x.at || '').slice(0, 90))}`}</small>` : '<small class="unk">미확인. 지도에서 찾지 못했습니다</small>'}</span></label>${x.lat != null ? `<a class="txt2" href="https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lon}" target="_blank" rel="noreferrer" aria-label="${esc(x.name)} 지도에서 보기">지도</a>` : ''}${x.lat == null ? `<div class="row keyr again"><input id="cq-${k}" value="${esc(x.local || x.name)}" aria-label="${esc(x.name)} 다시 찾을 이름"><button type="button" class="line" data-re="${k}" ${busy >= 0 ? 'disabled' : ''}>${busy === k ? '찾는 중' : '다시 찾기'}</button></div>` : ''}</li>`).join('')}</ul>
      ${can ? `<fieldset><legend>날짜 나누기</legend><div class="wd w3"><label><input type="radio" name="as" id="as-1" value="1" ${asis ? 'checked' : ''}><span>글에 적힌 대로</span></label><label><input type="radio" name="as" id="as-0" value="" ${asis ? '' : 'checked'}><span>가까운 곳끼리</span></label></div></fieldset>` : ''}
      <div class="two"><label>떠나는 날<input type="date" id="cp-s" min="${day0()}" max="${day0(700)}" value="${start}"></label><label>며칠<input type="number" id="cp-n" min="1" max="14" value="${asis ? CLIP.dated(on()) : n}" ${asis ? 'disabled' : ''}></label></div>
      <p class="err" hidden role="alert"></p><div class="row end stick2"><button type="button" class="go2" data-mk ${on().length && busy < 0 ? '' : 'disabled'}>${on().length ? `${on().length}곳으로 일정 만들기` : '고른 것이 없습니다'}</button></div>`;
      if (f && d.contains(document.getElementById(f))) document.getElementById(f).focus();
    }; paint();
    d.addEventListener('change', e => { const t = e.target; if (t.dataset.on) { l[+t.dataset.on].on = t.checked; if (!edited && !asis && on().length) n = CLIP.daysFor(on()); paint(); } else if (t.name === 'as') { asis = !!t.value; paint(); } else if (t.id === 'cp-s') start = t.value; else if (t.id === 'cp-n') { n = +t.value; edited = true; } });
    d.addEventListener('click', async e => {
      const re = e.target.closest('[data-re]'), mk = e.target.closest('[data-mk]'); if (re) { const k = +re.dataset.re, x = l[k], q = $(`#cq-${k}`, d).value.trim(); if (!q || busy >= 0) return; busy = k; paint(); $(`#cq-${k}`, d).value = q; const y = { name: q, local: '', addr: x.addr }, ok = await locate(y, c); busy = -1; if (!d.open) return; x.local = /[가-힣]/.test(q) ? x.local : q; if (/[가-힣]/.test(q)) x.name = q; if (ok) Object.assign(x, { lat: y.lat, lon: y.lon, at: y.at, spot: y.spot, hours: y.hours }); paint(); return toast(ok ? '위치를 찾았습니다. 주소를 확인해 주세요.' : '이 이름으로도 찾지 못했습니다. 현지어 이름으로 바꿔 보세요.'); }
      if (!mk) return; const days = asis ? CLIP.dated(on()) : n, bad = !(Number.isInteger(days) && days >= 1 && days <= 14) ? '며칠인지는 1에서 14 사이로 적어 주세요.' : start && start < day0() ? '오늘이나 그 뒤의 날짜를 골라 주세요.' : ''; if (bad) { const er = $('.err', d); er.textContent = bad; er.hidden = false; return; }
      d.close(); T = blank(c, days); T.fly = null; T.stay = { off: true }; T.start = start; const s = span(), p = CLIP.plan(on(), { n: days, asis, start, pace: T.opts.pace, from: s.dayStart, to: s.dayEnd, spans: s.spans, base: s.base }); T.days = p.days; T.places = p.places; clip = { text: '', ans: '' };
      const miss = on().filter(x => x.lat == null).length; UI.tab = miss ? 'check' : 'plan'; UI.view = 'plan'; open(); toast(miss ? `${miss}곳은 위치를 모릅니다. 점검에서 확인해 주세요.` : `${on().length}곳으로 일정을 만들었습니다.`);
    });
  });
}
function pasteDlg() {
  dialog('적어 둔 일정 붙여넣기', `<form class="form"><label>도시<input name="city" value="${esc(F.city ? F.city.name : '')}" placeholder="서울" list="cl"><datalist id="cl">${CITIES.map(c => `<option value="${c.name}">`).join('')}</datalist></label><label>일정<textarea name="t" rows="9" placeholder="1일차\n10:00 경복궁\n북촌한옥마을 → 광장시장\n\n2일차\n국립중앙박물관"></textarea></label><p class="err" hidden></p><div class="row end"><button type="submit" class="go2">불러오기</button></div></form>`, d => $('form', d).addEventListener('submit', async e => {
    e.preventDefault(); const f = new FormData(e.target), er = $('.err', d), b = $('.go2', d), say = m => { er.textContent = m; er.hidden = !m; b.disabled = false; b.textContent = '불러오기'; }, q = f.get('city').trim(), ds = E.parsePlan(f.get('t'));
    if (!q) return say('도시를 적어 주세요.'); if (!ds.length) return say('장소를 찾지 못했습니다. 한 줄에 한 곳씩 적어 주세요.'); if (ds.length > 14) return say('14일까지 불러올 수 있습니다.');
    b.disabled = true; b.textContent = '위치를 찾는 중입니다'; let c; try { c = await cityOf(q); } catch { return say('인터넷에 연결되지 않아 위치를 찾지 못했습니다.'); } if (!c) return say('도시를 찾지 못했습니다. 이름을 확인해 주세요.');
    const pool = await poolOf(c).catch(() => []), t = blank(c, ds.length); t.fly = null; t.stay = { off: true }; t.start = F.start; let miss = 0;
    for (let k = 0; k < ds.length; k++) for (const i of ds[k].items) { const it = { ...i, id: uid(), memo: '', kind: /^(점심|저녁|아침|식사)/.test(i.name) ? 'meal' : 'place' }; if (it.depart || it.ride) it.stay = 0; t.days[k].items.push(it); if (it.kind === 'meal') continue; const h = sameName(pool, i.query); if (h) { it.pid = h.id; t.places[it.id] = { lat: h.lat, lon: h.lon, cat: h.cat, img: h.img, desc: h.desc, pid: h.id, n: h.n }; it.stay ??= stayFor(h.cat, h.name); } else if (i.query) { b.textContent = `「${i.query}」 찾는 중`; const r = (await search(i.query, c, 1).catch(() => []))[0]; if (r) t.places[it.id] = { lat: r.lat, lon: r.lon, hours: r.hours, type: r.type }; else miss++; } }
    d.close(); T = t; UI.tab = miss ? 'check' : 'plan'; UI.view = 'plan'; open(); toast(miss ? `${miss}곳은 위치를 찾지 못했습니다. 점검에서 확인해 주세요.` : '일정을 불러왔습니다.');
  }));
}
const tripLines = () => { const l = [[false, '가는 편'], [true, '오는 편']].map(([b, t]) => { const x = R.leg(T, b); return x ? `${t}  ${x.no ? x.no + ' ' : ''}${x.from.name} ${E.hm(x.dep)} → ${x.to.name} ${E.hm(x.arr)}${x.arrDay > x.day ? ' (다음 날)' : ''}${x.sure ? '' : ' (예시 시각)'}` : ''; }).filter(Boolean), s = R.areaOf(T); if (s) l.push(`숙소  ${s.name}${s.guess ? ' (아직 정하지 않음)' : ''}`); return l; };
/* 구글 마이맵스에 올릴 파일. 올리는 일은 구글에 로그인한 사용자가 직접 한다. */
function mapDlg() {
  const { pins, miss } = counts(T);
  dialog('구글 지도로 보내기', !pins ? '<p>위치를 아는 장소가 없습니다. 일정에 장소를 먼저 넣어 주세요.</p>' : `<div class="form"><p class="quiet">장소 ${pins}곳을 날짜별 색으로 나눠 담습니다. 메모, 예약번호, 숙소, 비용은 넣지 않습니다.</p>${miss.length ? `<p class="unk">위치를 몰라 빠지는 곳: ${esc(miss.join(', '))}</p>` : ''}<ol class="how">
  <li><div class="row"><button type="button" class="go2" data-k>지도 파일 내려받기</button></div></li>
  <li><div class="row"><a class="line" href="https://www.google.com/maps/d/" target="_blank" rel="noreferrer">구글 마이맵스 열기</a></div><p class="note">PC에서 구글에 로그인한 뒤 「새 지도 만들기」, 「가져오기」를 차례로 눌러 받은 파일을 올리세요.</p></li>
  <li><p>휴대폰 구글 지도 앱에서 봅니다</p><p class="note">같은 계정으로 로그인하고 「내 페이지」 맨 아래의 「지도」를 누르세요. 메뉴 이름은 앱 판에 따라 다를 수 있습니다.</p></li></ol>
  <p class="note">지도의 선은 장소를 잇는 직선입니다. 일정을 고치면 파일을 다시 받아 올려야 합니다.</p></div>`, d => { const b = $('[data-k]', d); if (b) b.onclick = () => { const u = URL.createObjectURL(new Blob([kml(T, sim, descOf)], { type: 'application/vnd.google-earth.kml+xml' })), a = document.createElement('a'); a.href = u; a.download = fileName(T.title); a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast('지도 파일을 내려받았습니다.'); }; });
}
function saveDlg() {
  dialog('저장하고 나누기', `<div class="form"><img class="prev" alt="일정 그림 미리보기"><div class="row end"><button type="button" class="line" data-s="backup">백업</button><button type="button" class="line" data-s="map">구글 지도로</button><button type="button" class="line" data-s="text">글로 복사</button><button type="button" class="line" data-s="print">인쇄</button><button type="button" class="go2" data-s="png">그림 내려받기</button></div></div>`, async d => {
    const blob = await picture(T, sim, tripLines()), u = URL.createObjectURL(blob); const pv = $('.prev', d); pv.src = u; pv.decode().catch(() => {}).then(() => pv.classList.add('ok')); d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(u), 3000));
    d.addEventListener('click', async e => { const s = e.target.closest('[data-s]'); if (!s) return; if (s.dataset.s === 'map') { d.close(); mapDlg(); } else if (s.dataset.s === 'backup') { d.close(); backupDlg(); } else if (s.dataset.s === 'png') { const a = document.createElement('a'); a.href = u; a.download = `${T.title}.png`; a.click(); toast('그림을 내려받았습니다.'); } else if (s.dataset.s === 'print') { const f = document.createElement('iframe'); f.className = 'pr'; document.body.appendChild(f); f.contentDocument.body.innerHTML = `<img src="${u}" style="width:100%">`; const im = f.contentDocument.images[0]; const go = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 1500); }; im.complete ? go() : im.onload = go; } else copy(`${T.title}\n${tripLines().join('\n')}\n\n${T.days.map((d, n) => { const r = sim(n), dt = E.dateOf(T.start, n); return `${n + 1}일차${dt ? ` ${dt.getMonth() + 1}/${dt.getDate()}(${E.WD[dt.getDay()]})` : ''}\n${d.items.map((i, k) => `- ${E.hm(r[k].start)} ${i.name}${(T.places[i.id] || {}).menu ? ` (${T.places[i.id].menu})` : ''}${i.memo ? `: ${i.memo}` : ''}`).join('\n')}`; }).join('\n\n')}`, d); });
  });
}
/* ---------- 백업 ---------- */
const save = (name, text, type) => { const u = URL.createObjectURL(new Blob([text], { type })), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 3000); };
/* 백업에서 온 일정을 지금 있는 일정에 합친다. 지금 있는 일정은 지우지 않는다. */
function bring(p) { const r = B.merge(trips(), p.trips); if (!r.added && !r.updated) return B.said(r); if (!put(r.list)) return ''; if (T) { const n = trips().find(t => t.id === T.id); if (n && n.saved !== T.saved) { T = norm(n); undo = []; UI.edit = UI.sel = null; UI.day = Math.min(UI.day, T.days.length - 1); $('#title').value = T.title; draw(); } } else { const y = scrollY; cover(); scrollTo(0, y); } return B.said(r) + (p.bad ? ` 읽지 못한 일정이 ${p.bad}개 있습니다.` : ''); }
let cloudP = null; const cloud = () => cloudP || (cloudP = (__WEB__ ? import('./cloud.js') : Promise.reject(new Error())).catch(() => { cloudP = null; throw new Error('인터넷 연결을 확인해 주세요.'); }));
const when = s => { const d = new Date(s); return isNaN(d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 ${E.hm(d.getHours() * 60 + d.getMinutes())}`; };
function backupDlg() {
  dialog('백업하고 불러오기', '<div class="form bk"></div>', d => {
    const box = $('.bk', d), n = trips().length; let me, l = null, msg = '', good = false, busy = '', sure = false, down = '';
    const paint = () => {
      const f = document.activeElement && document.activeElement.id, off = busy ? 'disabled' : '', ok = !!pref('bk.ok');
      const drv = !__WEB__ ? `<p class="quiet">드라이브 백업은 웹사이트에서 쓸 수 있습니다. 여기서 받은 백업 파일을 웹사이트에서 불러오면 됩니다.</p><div class="row"><a class="line" href="${SITE}" target="_blank" rel="noreferrer">웹사이트 열기</a></div>`
        : me === undefined ? `<p class="quiet" role="status">${esc(down || '로그인 상태를 확인하는 중입니다.')}</p>`
        : !me ? `<p class="quiet">구글로 로그인하면 휴대폰과 다른 PC에서도 백업을 불러올 수 있습니다.</p><div class="row"><button type="button" class="go2" data-b="in" ${off}>구글로 로그인</button></div>`
        : `<p class="who2"><span>${esc(me.email)}</span><button type="button" class="txt2" data-b="out" ${off}>로그아웃</button></p>
          <label class="ck one"><input type="checkbox" id="bk-plain" ${pref('bk.plain') ? 'checked' : ''}><span>예약번호와 메모는 빼고 백업하기</span></label>
          <label class="ck one"><input type="checkbox" id="bk-ok" ${ok ? 'checked' : ''}><span>내 일정이 이 앱 운영자의 구글 드라이브에 저장되고, 운영자가 볼 수 있다는 것에 동의합니다.</span></label>
          <div class="row"><button type="button" class="go2" data-b="save" ${off || !ok || !n ? 'disabled' : ''}>${busy === 'save' ? '백업하는 중' : `일정 ${n}개 백업`}</button></div>
          ${l && l.length ? `<ul class="bks">${l.map(x => `<li><span><b>${when(x.at)}</b><small>일정 ${+x.trips}개</small></span><button type="button" class="line" data-get="${esc(x.id)}" ${off} aria-label="${when(x.at)} 백업 불러오기">${busy === x.id ? '불러오는 중' : '불러오기'}</button></li>`).join('')}</ul><p class="note">최근 5번까지 보관합니다.</p><div class="row"><button type="button" class="txt2 red" data-b="wipe" ${off}>${sure ? '정말 지우기. 되돌릴 수 없습니다' : '드라이브 백업 모두 지우기'}</button></div>` : l ? '<p class="quiet">아직 드라이브에 백업이 없습니다.</p>' : ''}`;
      box.innerHTML = `<p class="quiet">일정은 이 브라우저에만 있어서, 방문 기록을 지우면 함께 사라질 수 있습니다. 불러올 때는 지금 있는 일정에 합치고 지우지 않습니다. AI 키는 백업하지 않습니다.</p>
      <p class="${good ? 'okk' : 'err'}" role="${good ? 'status' : 'alert'}" ${msg ? '' : 'hidden'}>${esc(msg)}</p>
      <section><h3>구글 드라이브</h3>${drv}</section>
      <section><h3>파일</h3><div class="row"><button type="button" class="line" data-b="file" ${n ? '' : 'disabled'}>백업 파일 내려받기</button><button type="button" class="line" data-b="pick">백업 파일 불러오기</button><input type="file" id="bk-f" accept=".json,application/json" hidden></div></section>`;
      if (f && d.contains(document.getElementById(f))) document.getElementById(f).focus();
    }, say = (m, g = false) => { msg = m; good = g; busy = ''; if (d.open) paint(); };
    const take = p => { if (!p) return say('떠날지도 백업이 아닙니다. 파일을 다시 확인해 주세요.'); if (!p.trips.length) return say('백업에 읽을 수 있는 일정이 없습니다.'); const m = bring(p); if (m) { d.close(); toast(m); } };
    const look = async () => { try { const c = await cloud(); me = await c.user(); paint(); if (me) { l = await c.list(); if (d.open) paint(); } } catch (e) { if (me) say(e.message); else { down = e.message; if (d.open) paint(); } } };
    paint(); if (__WEB__) look();
    d.addEventListener('change', async e => { const t = e.target; if (t.id === 'bk-plain') pref('bk.plain', t.checked); else if (t.id === 'bk-ok') { pref('bk.ok', t.checked); paint(); } else if (t.id === 'bk-f' && t.files[0]) { if (t.files[0].size > 2e7) return say('파일이 너무 큽니다.'); take(B.unpack(await t.files[0].text())); } });
    d.addEventListener('click', async e => {
      const g = e.target.closest('[data-get]'), w = e.target.closest('[data-b]')?.dataset.b; if (busy || (!g && !w)) return; if (w !== 'wipe') sure = false;
      if (w === 'file') { save(`떠날지도 백업 ${day0()}.json`, JSON.stringify(B.pack(trips())), 'application/json'); return say('백업 파일을 내려받았습니다. 예약번호와 메모도 들어 있으니 잘 보관하세요.', true); }
      if (w === 'pick') return $('#bk-f', d).click();
      if (w === 'wipe' && !sure) { sure = true; return paint(); }
      try {
        const c = await cloud(); if (w === 'in') { const p = c.login(); msg = ''; me = await p; paint(); if (me) { l = await c.list(); paint(); } return; }
        busy = g ? g.dataset.get : w; msg = ''; paint();
        if (g) { const p = B.unpack(await c.get(g.dataset.get)); busy = ''; return take(p); }
        if (w === 'out') { await c.logout(); me = null; l = null; return say('로그아웃했습니다.', true); }
        if (w === 'save') { await c.save(B.pack(trips(), { plain: !!pref('bk.plain') })); l = await c.list(); return say('구글 드라이브에 백업했습니다.', true); }
        if (w === 'wipe') { sure = false; await c.wipe(); l = []; return say('드라이브 백업을 모두 지웠습니다.', true); }
      } catch (x) { say(x.message); }
    });
  });
}
/* ---------- 예전 주소에서 새 주소로 옮기기 ---------- */
function moveOut() {
  const l = trips(); if (!l.length) { location.href = SITE; return; }
  const w = window.open(SITE + '/#move', '_blank'); if (!w) return toast('새 창이 막혔습니다. 이 사이트의 팝업을 허용해 주세요.');
  const on = e => { if (e.origin !== SITE || e.source !== w || !e.data) return; if (e.data.type === 'tteonal-ready') w.postMessage({ type: 'tteonal-move', data: B.pack(trips()) }, SITE); else if (e.data.type === 'tteonal-done') { removeEventListener('message', on); toast('새 주소로 옮겼습니다. 앞으로는 새 주소를 써 주세요.'); } }; addEventListener('message', on);
}
function moveIn() {
  history.replaceState(null, '', location.pathname); const from = window.opener; if (!from) return; let got = false;
  addEventListener('message', e => {
    if (e.origin !== OLD || e.source !== from || got || !e.data || e.data.type !== 'tteonal-move') return; got = true; const p = B.unpack(e.data.data); if (!p || !p.trips.length) return toast('옮길 일정을 읽지 못했습니다. 예전 주소에서 백업 파일을 받아 불러와 주세요.');
    dialog('예전 주소의 일정 가져오기', `<div class="form"><p>예전 주소에 있던 일정 ${p.trips.length}개를 이 브라우저로 가져옵니다.</p><ul class="bks">${p.trips.slice(0, 8).map(t => `<li><span><b>${esc(t.title)}</b><small>${t.start ? esc(t.start.replace(/-/g, '. ')) + ', ' : ''}${t.days.length}일</small></span></li>`).join('')}</ul>${p.trips.length > 8 ? `<p class="note">그 밖에 ${p.trips.length - 8}개</p>` : ''}<p class="note">AI 키는 옮기지 않습니다. 쓰시던 키는 여기서 다시 넣어 주세요.</p><div class="row end"><button type="button" class="go2" data-in>가져오기</button></div></div>`, d => { $('[data-in]', d).onclick = () => { const m = bring(p); d.close(); if (!m) return; toast(m); from.postMessage({ type: 'tteonal-done' }, OLD); }; });
  });
  from.postMessage({ type: 'tteonal-ready' }, OLD);
}
async function hours() {
  const t = T, todo = T.days.flatMap((d, n) => d.items.filter(i => i.kind !== 'meal' && T.places[i.id] && T.places[i.id].lat != null && !E.status(i, T.places[i.id], E.dateOf(T.start, n)).known)); let hit = 0, stop = false; abort = { abort() { stop = true; } }; let fail = 0;
  for (let k = 0; k < todo.length && !stop && T === t; k++) { UI.busy = `영업시간을 찾는 중입니다. ${todo.length}곳 가운데 ${k + 1}번째`; panel(); try { const r = (await search(todo[k].query, T.places[todo[k].id], 3)).find(x => x.hours && E.km(x, T.places[todo[k].id]) < 1.5); if (r) { T.places[todo[k].id].hours = r.hours; hit++; } } catch { fail++; } }
  if (T !== t) return; UI.busy = ''; keep(); draw(); toast(fail === todo.length ? '지도 자료에 연결하지 못했습니다.' : hit ? `${hit}곳의 영업시간을 찾아 다시 점검했습니다.` : '지도 자료에 영업시간이 적힌 곳이 없습니다.');
}

const seoulFly = () => { const c = T.city, k = T.ports ? Object.keys(T.ports)[0] : c.id === 'seoul' ? '서울역' : ''; if (!k) { toast(T.ports ? '가까운 곳에 큰 공항이 없습니다. 이동 시간을 일정에 직접 넣어 주세요.' : '공항 자료를 받지 못했습니다. 인터넷 연결을 확인하고 다시 눌러 주세요.'); return null; } const L = d => ({ dep: d, no: '', arr: '', arrDay: null, code: '', sure: false }); return { from: k === '서울역' ? '부산역' : 'ICN', to: k, ...(T.ports ? { ports: T.ports } : {}), out: L('09:00'), back: L('18:00') }; };
/* ---------- 누르기 ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest('button,a'); if (!b || b.closest('dialog')) return; const D = b.dataset;
  if (D.go) {
    if (D.go !== 'manual' && b.tagName === 'A') e.preventDefault(); const nav = $('.top'); if (D.go === 'menu') { const o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); return; } nav.classList.remove('open'); $('.burger').setAttribute('aria-expanded', 'false');
    const to = s => s.scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
    if (D.go === 'home') scrollTo({ top: 0, behavior: still ? 'auto' : 'smooth' }); else if (D.go === 'pick') { if (!F.city) setCity(CITIES.find(c => c.id === 'paris')); to($('#pick')); } else if (D.go === 'mine') to($('#mine')); else if (D.go === 'paste') pasteDlg(); else if (D.go === 'clip') clipDlg(); else if (D.go === 'backup') backupDlg(); else if (D.go === 'move') moveOut(); else if (D.go === 'build') { if (!F.city) setCity(CITIES.find(c => c.id === 'paris'), false); F.start = $('#date').value; begin('auto'); }
    return;
  }
  if (D.days) { F.days = Math.max(1, Math.min(10, F.days + +D.days)); $('#days').textContent = F.days + '일'; picks(); return; }
  if (D.city) { const y = $('.chips', $('#pick')).scrollLeft; setCity(CITIES.find(c => c.id === D.city)); $('.chips', $('#pick')).scrollLeft = y; $(`[data-city="${D.city}"]`).focus({ preventScroll: true }); return; }
  const tog = (l, v) => l.includes(v) ? l.filter(x => x !== v) : [...l, v];
  if (D.must) { F.must = tog(F.must, D.must); b.setAttribute('aria-pressed', String(F.must.includes(D.must))); return; }
  if (D.int) { F.interests = tog(F.interests, D.int); b.setAttribute('aria-pressed', String(F.interests.includes(D.int))); return; }
  if (D.pace) { F.pace = D.pace; $$('[data-pace]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.pace === F.pace))); return; }
  if (D.open) { T = trips().find(t => t.id === D.open); if (T) { UI.tab = 'plan'; UI.view = 'home'; open(); } return; }
  if (D.del) { const l = trips(), k = l.findIndex(t => t.id === D.del), [g] = l.splice(k, 1); put(l); const y = scrollY, re = () => { cover(); scrollTo(0, y); }; re(); toast(`${eul(g.title)} 지웠습니다.`, ['되돌리기', () => { const x = trips(); x.splice(k, 0, g); put(x); re(); }]); return; }
  if (!T) return;
  if (D.v) return view(D.v);
  if (D.goday != null) { UI.day = +D.goday; UI.tab = 'plan'; view('plan'); $('#panel').scrollTop = 0; return; }
  if (D.eday != null) { UI.day = +D.eday; return page(); }
  if (D.eat) return eat(D.fid, D.eat);
  if (D.card) return cardDlg(D.card);
  if (D.say != null) return sayDlg(+D.say);
  if (D.ride) return change(() => { T.fly.ride = D.ride; });
  if (D.area != null) return change(() => { T.stay = { area: +D.area }; }, `${R.guideOf(T.city).areas[+D.area][0]} 근처에서 묵는 것으로 바꿨습니다.`);
  if (D.hotel) return setHotel(STAY[T.city.id].find(h => h.id === D.hotel));
  if (D.hf != null) { const h = UI.hotels[+D.hf]; UI.hotels = null; return setHotel(h); }
  if (D.ppl) { change(() => { T.people = Math.max(1, Math.min(12, (T.people || 2) + +D.ppl)); }); F.people = T.people; return; }
  if (D.unnote) return change(() => { T.notes = T.notes.filter(x => x.id !== D.unnote); }, '지웠습니다.');
  if (D.unai) return change(() => { const p = { ...T.places[D.unai] }; delete p.ai; T.places = { ...T.places, [D.unai]: p }; }, 'AI가 적은 내용을 지웠습니다.');
  if (D.unx) { T.extra = T.extra.filter(x => x !== D.unx); keep(); return page(); }
  if (D.p === 'flyon' && !DATA[T.city.id] && !T.ports) { const t = T; b.disabled = true; b.textContent = '가까운 공항을 찾는 중입니다'; await topUp(t, true); if (T !== t) return; if (!t.ports || !Object.keys(t.ports).length) { seoulFly(); return draw(); } }
  if (D.p === 'flyon') return change(() => { T.fly = R.newFly(T.city) || seoulFly(); if (T.stay && T.stay.off) T.stay = {}; });
  if (D.p === 'flyoff') return change(() => { T.fly = null; }, '가는 편과 오는 편을 뺐습니다.');
  if (D.p === 'nohotel') return change(() => { T.stay = {}; }, '숙소를 정하지 않은 것으로 되돌렸습니다.');
  if (D.tab) { UI.tab = D.tab; UI.edit = null; draw(); $('#panel').scrollTop = 0; return; }
  if (D.day != null) { UI.day = +D.day; UI.edit = UI.sel = null; if (UI.tab === 'check') UI.tab = 'plan'; draw(); $('#panel').scrollTop = 0; return; }
  if (D.item) { const id = D.item, on = UI.edit !== id; UI.edit = on ? id : null; UI.sel = on ? id : null; draw(); const p = T.places[id]; if (on && p && p.lat != null && map) map.go(p); return; }
  if (D.cat != null) { UI.cat = D.cat; panel(); return; }
  if (D.add) return add(pools[T.city.id].find(p => p.id === D.add));
  if (D.addf) { const f = UI.found[+D.addf]; UI.found = null; UI.q = ''; return add({ id: 'n' + uid(), name: f.name, lat: f.lat, lon: f.lon, hours: f.hours, cat: null, desc: '' }); }
  if (D.rm) { const [n, k] = loc(D.rm), nm = T.days[n].items[k].name; UI.edit = UI.sel = null; return change(() => { T.days[n].items.splice(k, 1); }, `${eul(nm)} 뺐습니다.`); }
  if (D.mv) { const [n, k] = loc(UI.edit); return move(UI.edit, n, +D.mv > 0 ? k + 2 : k - 1); }
  if (D.fix) { const i = issues()[+D.fix]; return change(() => { T.days = E.applyFix(T.days, i.fix); }, '고쳤습니다.'); }
  if (D.see) { const i = issues()[+D.see]; UI.day = i.day; UI.tab = 'plan'; if (i.item) pickItem(i.item); else draw(); return; }
  const w = D.w; if (!w) return;
  if (w === 'home') { history.replaceState(null, '', location.pathname + location.search); home(); }
  else if (w === 'undo') back(); else if (w === 'cond') condDlg(); else if (w === 'save') saveDlg(); else if (w === 'ai') aiDlg(); else if (w === 'hours') hours();
  else if (w === 'stop') { if (abort) abort.abort(); UI.busy = ''; draw(); }
  else if (w === 'again') { if (UI.busy) return; let p; try { p = await poolOf(T.city); } catch { return toast('명소 자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); } if (!p.length) return toast('이 도시에는 추천할 자료가 없습니다.'); UI.tab = 'plan'; UI.edit = UI.sel = null; change(() => { T.seed++; fill(p); }, '다른 조합으로 다시 만들었습니다.'); }
  else if (w === 'addday') { UI.day = T.days.length; UI.edit = UI.sel = null; UI.tab = 'plan'; change(() => T.days.push({ items: [] })); wx(); }
  else if (w === 'delday') { const n = UI.day; UI.edit = UI.sel = null; UI.day = Math.max(0, n - 1); change(() => T.days.splice(n, 1), `${n + 1}일차를 지웠습니다.`); wx(); }
  else if (w === 'meal') foodDlg(null); else if (w === 'food') foodDlg(UI.edit);
  else if (w === 'refit') { let p; try { p = await poolOf(T.city); } catch { return toast('명소 자료를 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'); } change(() => fill(p), '항공편 시각에 맞춰 일정을 다시 만들었습니다.'); UI.tab = 'plan'; view('home'); }
  else if (w === 'tidy') { const o = E.bestOrder(T.days[UI.day].items, T.places); if (o.saved < 1) return toast('이미 가까운 순서입니다.'); change(() => { T.days[UI.day].items = o.items; }, `이동을 ${E.dur(o.saved)} 줄였습니다.`); }
  else if (w === 'fixall') { const r = E.fixAll({ days: T.days, places: T.places, start: T.start, weather: T.weather, ...span() }); change(() => { T.days = r.days; }, `${r.count}건을 고쳤습니다.`); }
  else if (w === 'fillday') { let p; try { p = await poolOf(T.city); } catch { return toast('명소 자료를 불러오지 못했습니다.'); } const used = new Set(T.days.flatMap(d => d.items.map(i => i.pid))), dt = E.dateOf(T.start, UI.day), free = p.filter(x => { const s = E.status({ query: x.name }, x, dt); return !used.has(x.id) && !(s.known && s.closed); }); if (!free.length) return toast('더 추천할 곳이 없습니다.'); const sp = span(), one = [sp.spans[UI.day]]; if (one[0].to - one[0].from < 75) return toast('이날은 이동 시간이 길어 넣을 자리가 없습니다.'); const r = autoPlan(free, { days: 1, start: dt ? R.iso(dt) : '', pace: T.opts.pace, interests: T.opts.interests, seed: T.seed, foods: foodsOf(T), used: new Set(T.days.flatMap(d => d.items.map(i => i.fid)).filter(Boolean)), ...sp, spans: one }); change(() => { T.days[UI.day].items = r.days[0].items; Object.assign(T.places, r.places); }, `${UI.day + 1}일차를 채웠습니다.`); }
  else if (w === 'raw') { const n = UI.q.trim(); UI.found = null; UI.q = ''; add({ id: 'n' + uid(), name: n, lat: null, lon: null, cat: null, desc: '' }); }
});
document.addEventListener('pointerdown', e => { const g = e.target.closest('[data-grip]'); if (g && e.button === 0) { e.preventDefault(); dragStart(e, g.dataset.grip); } });
document.addEventListener('keydown', e => { const g = e.target.closest && e.target.closest('[data-grip]'); if (g && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); const id = g.dataset.grip, [n, k] = loc(id), t = e.key === 'ArrowUp' ? k - 1 : k + 2; if (t >= 0 && t <= T.days[n].items.length) { move(id, n, t); const x = $(`[data-grip="${id}"]`); x && x.focus(); } } });
document.addEventListener('input', e => { const fxk = e.target.dataset.fx; if (fxk && RATE) { const k = RATE.rates[R.landOf(T.city).cur], v = +e.target.value.replace(/[^\d.]/g, '') || 0; if (fxk === 'a') { UI.fx = v; $('#fx-b').value = Math.round(v / k).toLocaleString('ko-KR'); } else { UI.fx = Math.round(v * k * 100) / 100; $('#fx-a').value = UI.fx; } return; } if (e.target.id === 'q' && !e.isComposing) { UI.q = e.target.value; UI.found = null; panel(); } });
document.addEventListener('compositionend', e => { if (e.target.id === 'q') { UI.q = e.target.value; UI.found = null; panel(); } });
document.addEventListener('submit', async e => { if (e.target.matches('.edit')) e.preventDefault(); if (e.target.matches('[data-xadd]')) { e.preventDefault(); const v = $('#xa').value.trim(); if (v && !(T.extra || []).includes(v)) { T.extra = [...(T.extra || []), v]; keep(); page(); $('#xa').focus(); } return; }
  if (e.target.matches('[data-hfind]')) { e.preventDefault(); const q = $('#hq').value.trim(), t = T; if (!q) return $('#hq').focus(); UI.hotels = 'wait'; page(); $('#hq').value = q; try { const r = await search(q, T.city); if (T !== t) return; UI.hotels = r; } catch { if (T !== t) return; UI.hotels = null; toast('지도 자료에 연결하지 못했습니다.'); } if (UI.view === 'stay') { page(); $('#hq').value = q; } return; }
  if (e.target.matches('[data-find]')) { e.preventDefault(); const q = UI.q.trim(); if (!q) return $('#q').focus(); const t = T; UI.found = 'wait'; panel(); try { const r = await search(q, T.city); if (T === t && UI.q.trim() === q) { UI.found = r; panel(); } } catch { if (T === t) { UI.found = null; panel(); toast('지도 자료에 연결하지 못했습니다.'); } } } });
document.addEventListener('change', e => {
  const x = e.target.dataset;
  if (T && x.f) return later(() => { const v = e.target.value; change(() => { const [a, b] = x.f.split('.'), f = T.fly; if (!b) { f[a] = v; if (a === 'to') { delete f.ride; const o = R.origins(v); if (!o.includes(f.from)) f.from = o[0]; } ['out', 'back'].forEach(k => { f[k].arr = ''; }); } else { f[a][b] = v; if (b === 'dep' || b === 'arr') f[a].sure = true; } }); });
  if (T && x.s2) return later(() => { T.stay[x.s2] = e.target.value; keep(); });
  if (T && x.c) return later(() => { const v = e.target.value.replace(/[^\d]/g, ''); change(() => { T.cost = { ...T.cost }; if (v === '') delete T.cost[x.c]; else T.cost[x.c] = Math.min(1e9, +v); }); });
  if (T && x.done) { T.done = { ...T.done, [x.done]: e.target.checked }; keep(); return page(); }
  const f = e.target.closest('.edit'); if (!f) return; const id = f.dataset.edit, [n, k] = loc(id), i = T.days[n].items[k], v = e.target.value;
  if (e.target.name === 'day') { UI.edit = UI.sel = null; return move(id, +v, T.days[+v].items.length); }
  change(() => { if (e.target.name === 'name' && v.trim()) { i.name = v.trim(); if (i.kind !== 'meal' && !(T.places[id] || {}).lat) i.query = i.name; } if (e.target.name === 'time') i.time = mins(v); if (e.target.name === 'stay') i.stay = Math.max(0, Math.min(720, +v || 0)); if (e.target.name === 'memo') i.memo = v.trim(); if (e.target.name === 'closed') (T.places[id] = T.places[id] || {}).closedDays = $$('[name=closed]:checked', f).map(x => +x.value); });
  if (e.target.name === 'name' && i.kind !== 'meal' && (T.places[id] || {}).lat == null && v.trim()) search(v.trim(), T.city, 1).then(r => { if (T && r[0] && loc(id)) { T.places[id] = { ...T.places[id], lat: r[0].lat, lon: r[0].lon, hours: r[0].hours }; keep(); draw(); } }).catch(() => {});
});
addEventListener('offline', () => toast('인터넷이 끊겼습니다. 저장한 일정은 그대로 볼 수 있습니다.'));
if (__WEB__ && 'serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
if (__WEB__ && location.hash === '#move') { cover(); moveIn(); } else if (location.hash === '#trip' && trips()[0]) { T = trips()[0]; UI.tab = 'plan'; UI.view = 'home'; cover(); open(); } else cover();
