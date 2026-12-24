import { sayHours } from './ask.js';
// 한눈에·항공·숙소·맛집·비용·준비물 화면의 글과 틀
import E from './engine.cjs';
import { CITY, CHECKED, ENGLISH, GO, hourOf } from './guide.js';
import * as R from './trip.js';
import { SNACK } from './planner.js';
import { photo } from './places.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const out = (u, t, c = 'line') => `<a class="${c}" href="${esc(u)}" target="_blank" rel="noreferrer">${t}</a>`;
const md = d => d ? `${d.getMonth() + 1}월 ${d.getDate()}일(${E.WD[d.getDay()]})` : '';
const PRICE = { 1: '부담 없는 값', 2: '보통 값', 3: '비싼 편' };
export const mapUrl = p => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.q || `${p.lat},${p.lon}`)}`;
const plane = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M21 12c0-1-1-1.500-2-1.500h-4.500L10 3H8l2 7.500H6L4.200 8.500H3L4 12l-1 3.500h1.200L6 13.500h4L8 21h2l4.500-7.500H19c1 0 2-.5 2-1.500z"/></svg>', train = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="M6 4h12v12H6zM6 11h12M9 20l-2 1M15 20l2 1M9 16l-1.500 4M15 16l1.500 4"/></svg>';
const dd = (a, b) => b === a ? '' : b - a === 1 ? '다음 날 ' : b > a ? `${b - a}일 뒤 ` : '전날 ';

const dot = s => { const m = /^(\d+)-(\d+)-(\d+)/.exec(s || ''); return m ? `${+m[2]}월 ${+m[3]}일` : ''; };
const from = a => `<small class="by">${esc(a.by)}의 답, ${dot(a.at)}. ${a.ok ? '근거 페이지에 이름이 나옵니다.' : '미확인입니다.'}</small>`;
export const aiText = (a, id) => !a ? '' : `<div class="aitx">${a.closed ? `<p><strong>${esc(a.closed)}</strong></p>` : ''}${[a.tip, a.booking && `예약: ${a.booking}`, a.fee && `요금: ${a.fee}`, a.hours && `영업시간: ${sayHours(a.hours)}`].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('')}${from(a)}<div class="row">${a.source ? out(a.source, '근거 보기', 'txt2') : ''}<button type="button" class="txt2" data-unai="${id}">AI 내용 지우기</button></div></div>`;
/* ---------- 한눈에 ---------- */
export function homePage(T, { rows, descOf, rate }) {
  const a = R.leg(T, false), b = R.leg(T, true), area = R.areaOf(T), N = R.nights(T), c = R.costs(T), d0 = E.dateOf(T.start, 0), dl = R.deadlines(T), l = R.landOf(T.city), S = R.spansOf(T);
  const left = d0 ? Math.round((d0 - new Date().setHours(0, 0, 0, 0)) / 864e5) : null, sure = x => x.sure ? '' : '<i>예시 시각</i>';
  const seg = [];
  if (a) seg.push(`<li><b>${E.hm(a.dep)}</b><span>${esc(a.from.name)}</span>${sure(a)}</li><li class="leg">${a.rail ? train : plane}<span>${E.dur(a.min)}</span></li><li><b>${E.hm(a.arr)}</b><span>${dd(a.day, a.arrDay)}${esc(a.to.name)}</span></li>`);
  seg.push(`<li class="in"><b>${N ? `${N}박` : '당일'}</b><span>${esc(area ? area.name : T.city.name)}</span></li>`);
  if (b) seg.push(`<li><b>${E.hm(b.dep)}</b><span>${esc(b.from.name)}</span>${sure(b)}</li><li class="leg">${b.rail ? train : plane}<span>${E.dur(b.min)}</span></li><li><b>${E.hm(b.arr)}</b><span>${dd(b.day, b.arrDay)}${esc(b.to.name)}</span></li>`);
  return `<div class="ov"><section class="band"><div class="band-h"><h1>${esc(T.title)}</h1>${left != null ? `<p class="dday">${left > 0 ? `${left}일 남음` : left === 0 ? '오늘 출발' : '여행 중이거나 지난 여행'}</p>` : ''}</div>
    <p class="band-s">${d0 ? `${md(d0)}${T.days.length > 1 ? ` ~ ${md(E.dateOf(T.start, T.days.length - 1))}` : ''}` : '날짜 미정'} · ${T.people}명 · ${c.total ? `어림 ${R.won(c.total)}${c.noFly ? '(항공·기차 제외)' : ''}` : '비용 미정'}</p>
    <ol class="route" aria-label="여행 구간">${seg.join('')}</ol>${T.fly ? '' : `<button type="button" class="ghostb" data-v="go">가는 편과 오는 편 넣기</button>`}</section>
  ${dl.length ? `<section class="sec"><h2>놓치면 안 되는 것</h2><ul class="dead">${dl.map(x => `<li><small>${esc(x.when)}</small><b>${esc(x.big)}</b><p>${esc(x.body)}</p>${x.url ? out(x.url, '공식 사이트 열기', 'txt2') : ''}</li>`).join('')}</ul></section>` : ''}
  ${(T.notes || []).length ? `<section class="sec"><h2>알아 둘 것</h2><ul class="nts">${T.notes.map(x => `<li><b>${esc(x.title)}</b><p>${esc(x.body)}</p><small class="by">${esc(x.by)}의 답, ${dot(x.at)}</small><div class="row">${x.source ? out(x.source, '근거 보기', 'txt2') : '<span class="unk">근거 없음</span>'}<button type="button" class="txt2" data-unnote="${x.id}" aria-label="${esc(x.title)} 지우기">지우기</button></div></li>`).join('')}</ul></section>` : ''}
  <section class="sec"><h2>날짜별 일정</h2><ol class="dl">${T.days.map((d, n) => {
    const r = rows(n), w = T.weather[n], im = d.items.map(i => T.places[i.id]).find(p => p && p.img), dt = E.dateOf(T.start, n);
    return `<li><button type="button" data-goday="${n}"><span class="dl-d"><b>${n + 1}일차</b><small>${dt ? md(dt) : ''}${w ? `<br>${esc(w.text)} ${w.min}~${w.max}°` : ''}</small></span><span class="dl-l">${S[n].arrive && a ? `<span><i>${E.hm(a.arr)}</i>${esc(a.to.name)} 도착</span>` : ''}${d.items.length ? d.items.map((i, k) => `<span class="${i.kind === 'meal' ? 'm' : ''}"><i>${E.hm(r[k].start)}</i>${esc(i.name)}${i.kind === 'meal' && (T.places[i.id] || {}).menu ? `, ${esc(T.places[i.id].menu)}` : ''}</span>`).join('') : `<span>${S[n].fly ? '이동하는 날입니다' : S[n].arrive ? '도착해서 쉬는 날입니다' : b && n === T.days.length - 1 ? '돌아가는 날입니다' : '비어 있습니다'}</span>`}${S[n].eve != null && b ? `<span><i>${E.hm(S[n].eve)}</i>${esc(b.from.name)}으로 나섬</span>` : ''}${b && n === T.days.length - 1 ? `<span><i>${E.hm(b.dep)}</i>${esc(b.from.name)} 출발</span>` : ''}</span>${im ? `<img src="${photo(im.img, 330)}" alt="" loading="lazy">` : ''}</button></li>`;
  }).join('')}</ol></section>
  ${l ? facts(T, l, rate) : ''}</div>`;
}
function facts(T, l, rate) {
  const g = R.gap('Asia/Seoul', R.tzOf(T.city), E.dateOf(T.start, 0) || new Date()), k = rate && rate.rates[l.cur];
  return `<section class="sec"><h2>${esc(l.name)} 기본 정보</h2><dl class="facts">${l.home ? '' : `<div><dt>시차</dt><dd>${g ? `한국보다 ${E.dur(Math.abs(g))} ${g < 0 ? '늦음' : '빠름'}` : '한국과 같음'}</dd></div><div><dt>돈</dt><dd>${l.cn}${k ? `<small>1${unit(l.cur)}${l.cn} = ${Math.round(per(l.cur) / k).toLocaleString('ko-KR')}원, ${esc(rate.date)} 환율</small>` : ''}</dd></div><div><dt>전기</dt><dd>${l.volt}<small>${esc(l.plug)}</small></dd></div>`}<div><dt>급할 때</dt><dd>${esc(l.sos)}${l.home ? '' : '<small>영사콜센터 +82-2-3210-0404</small>'}</dd></div><div class="w2"><dt>결제</dt><dd class="t">${esc(l.pay)}</dd></div></dl></section>`;
}
const per = c => ({ JPY: 100, VND: 10000, KRW: 1000 }[c] || 1), unit = c => per(c) === 1 ? '' : per(c) === 100 ? '00' : '만 '.trim();

/* ---------- 항공·교통 ---------- */
export function goPage(T) {
  const f = T.fly, g = R.guideOf(T.city);
  if (!f) return `<div class="pg"><h1>항공·교통</h1><p class="lead">가는 편과 오는 편을 넣으면 첫날과 마지막 날 일정을 그 시각에 맞춥니다.</p><button type="button" class="go2" data-p="flyon">가는 편과 오는 편 넣기</button>${g ? inCity(T, g) : ''}</div>`;
  const rail = R.isRail(f.to), a = R.leg(T, false), b = R.leg(T, true), ports = g ? g.ports : Object.keys(f.ports || {}), from = R.portOf(f.from, f), to = R.portOf(f.to, f);
  const one = (L, x, back) => { const k = back ? 'back' : 'out', dt = E.dateOf(T.start, back ? T.days.length - 1 : 0); return `<section class="tk"><div class="tk-l"><h2>${back ? '오는 편' : '가는 편'}</h2><p class="tk-d">${md(dt) || '날짜 미정'}</p>${x ? `<div class="tk-r"><div><b>${E.hm(x.dep)}</b><span>${esc(x.from.name)}</span></div><div class="tk-m">${rail ? train : plane}<span>약 ${E.dur(x.min)}</span></div><div><b>${E.hm(x.arr)}</b><span>${dd(x.day, x.arrDay)}${esc(x.to.name)}</span></div></div>` : '<p>출발 시각을 적어 주세요.</p>'}<p class="note">${L.sure ? '적어 둔 시각입니다.' : '아직 예시 시각입니다. 표를 산 뒤 실제 시각으로 바꿔 주세요.'} 시각은 그 도시의 현지 시각입니다.</p></div>
    <div class="tk-f"><label>출발 시각<input id="f-${k}-dep" data-f="${k}.dep" type="time" value="${esc(L.dep)}"></label><label>도착 시각<input id="f-${k}-arr" data-f="${k}.arr" type="time" value="${esc(L.arr)}"></label><label>${rail ? '열차 번호' : '편명'}<input id="f-${k}-no" data-f="${k}.no" value="${esc(L.no)}" maxlength="12" placeholder="${rail ? 'KTX 101' : 'KE901'}" autocomplete="off"></label><label>예약번호<input id="f-${k}-code" data-f="${k}.code" value="${esc(L.code)}" maxlength="24" autocomplete="off"></label></div></section>`; };
  const D = T.start ? [E.dateOf(T.start, 0), E.dateOf(T.start, T.days.length - 1)].map(R.iso) : null, n = T.people || 1;
  const links = rail ? out('https://www.korail.com', '코레일에서 표 찾기') + (/서울역|부산역|경주역/.test(f.to) ? out('https://etk.srail.kr', 'SRT 표 찾기') : '')
    : D ? out(`https://www.google.com/travel/flights?hl=ko&q=${encodeURIComponent(`Flights from ${f.from} to ${f.to} on ${D[0]} through ${D[1]} for ${n} adults`)}`, '구글 항공권') + out(R.landOf(T.city)?.home ? `https://flight.naver.com/flights/domestic/${f.from}-${f.to}-${D[0].replace(/-/g, '')}/${f.to}-${f.from}-${D[1].replace(/-/g, '')}?adult=${n}&fareType=YC` : `https://flight.naver.com/flights/international/${f.from}-${f.to}-${D[0].replace(/-/g, '')}/${f.to}-${f.from}-${D[1].replace(/-/g, '')}?adult=${n}&fareType=Y`, '네이버 항공권') + out(`https://www.skyscanner.co.kr/transport/flights/${f.from.toLowerCase()}/${f.to.toLowerCase()}/${D[0].slice(2).replace(/-/g, '')}/${D[1].slice(2).replace(/-/g, '')}/?adultsv2=${n}`, '스카이스캐너') : '<p class="quiet">떠나는 날을 정하면 날짜가 채워진 검색을 열 수 있습니다.</p>';
  const rides = g ? g.ride.filter(r => R.rideFits(T, r)) : [], cur = R.rideOf(T);
  return `<div class="pg"><h1>항공·교통</h1>
  <div class="ends"><label>출발<select id="f-from" data-f="from">${R.origins(f.to).map(k => `<option value="${k}" ${k === f.from ? 'selected' : ''}>${esc(R.portOf(k, f).name)}</option>`).join('')}</select></label><label>도착<select id="f-to" data-f="to">${(ports.length ? ports : [f.to]).map(k => `<option value="${k}" ${k === f.to ? 'selected' : ''}>${esc(R.portOf(k, f).name)}</option>`).join('')}</select></label><button type="button" class="txt2" data-p="flyoff">가는 편과 오는 편 빼기</button></div>
  <div class="find-l"><h2>${rail ? '기차표' : '항공권'} 찾기</h2><p>날짜와 사람 수를 채워서 엽니다. 요금은 실시간으로 바뀌어 이 앱에는 적지 않습니다.</p><div class="row">${links}</div></div>
  ${one(f.out, a, false)}${one(f.back, b, true)}
  <p class="fit"><button type="button" class="go2" data-w="refit">이 시각에 맞춰 일정 다시 만들기</button></p>
  ${rides.length ? `<section class="sec"><h2>${esc(to.name)}에서 시내로</h2><ul class="rides" role="radiogroup" aria-label="시내로 가는 방법">${rides.map(r => `<li><button type="button" role="radio" aria-checked="${r[0] === cur.name}" data-ride="${esc(r[0])}"><b>${esc(r[0])}</b><span>약 ${r[1]}분</span><em>${r[2] ? esc(r[2]) : '요금은 현지에서 확인'}</em><p>${esc(r[3])}</p></button></li>`).join('')}</ul><p class="note">${CHECKED}에 확인한 요금입니다. 오르는 일이 잦으니 타기 전에 다시 보세요.</p></section>` : `<p class="note">${esc(to.name)}에서 시내까지는 50분으로 어림했습니다.</p>`}
  ${g ? inCity(T, g) : ''}</div>`;
}
const inCity = (T, g) => `<section class="sec"><h2>${esc(T.city.name)} 안에서 다니기</h2><p class="lead2">${esc(g.move)}</p></section>`;

/* ---------- 숙소 ---------- */
export function stayPage(T, stays, found) {
  const g = R.guideOf(T.city), s = T.stay || {}, area = R.areaOf(T), pts = T.days.flatMap(d => d.items.filter(i => i.kind !== 'meal').map(i => T.places[i.id])).filter(p => p && p.lat != null), avg = p => pts.length ? Math.round(pts.reduce((x, q) => x + E.travelMin(p, q), 0) / pts.length) : null;
  const [i0, i1] = R.stayDays(T), D = T.start ? [E.dateOf(T.start, i0), E.dateOf(T.start, i1)].map(R.iso) : null, n = T.people || 2;
  const book = q => D && D[0] !== D[1] ? out(`https://www.booking.com/searchresults.ko.html?ss=${encodeURIComponent(q)}&checkin=${D[0]}&checkout=${D[1]}&group_adults=${n}&no_rooms=${Math.ceil(n / 2)}`, '부킹닷컴') + out(`https://www.google.com/travel/search?q=${encodeURIComponent(q + ' 호텔')}&hl=ko`, '구글 호텔') : out(`https://www.google.com/travel/search?q=${encodeURIComponent(q + ' 호텔')}&hl=ko`, '구글 호텔');
  return `<div class="pg"><h1>숙소</h1><p class="lead">${s.lat != null ? `「${esc(s.name)}」에서 하루를 시작하고 마치는 것으로 계산합니다.` : area ? `아직 정하지 않아 ${esc(area.name)}에서 묵는 것으로 계산합니다.` : '숙소를 정하면 하루의 시작과 끝을 그곳에 맞춥니다.'}</p>
  ${s.lat != null ? `<section class="mine-h"><div><h2>${esc(s.name)}</h2><p>${esc(s.addr || '')}</p></div><div class="tk-f"><label>체크인<input id="s-in" data-s2="in" type="time" value="${esc(s.in || '15:00')}"></label><label>체크아웃<input id="s-out" data-s2="out" type="time" value="${esc(s.out || '11:00')}"></label><label>예약번호<input id="s-code" data-s2="code" value="${esc(s.code || '')}" maxlength="24" autocomplete="off"></label><label>메모<input id="s-memo" data-s2="memo" value="${esc(s.memo || '')}" maxlength="80"></label></div><div class="row"><button type="button" class="line" data-card="hotel">기사에게 보여주기</button>${out(mapUrl({ q: s.n || s.name, ...s }), '지도에서 보기')}<button type="button" class="txt2" data-p="nohotel">숙소 정하지 않기</button></div></section>` : ''}
  ${g ? `<section class="sec"><h2>묵기 좋은 동네</h2><ul class="areas">${g.areas.map((x, k) => { const m = avg({ lat: x[1], lon: x[2] }), on = s.lat == null && !s.off && (s.area || 0) === k; return `<li class="${on ? 'on' : ''}"><div><b>${esc(x[0])}</b><p>${esc(x[3])}</p>${m != null ? `<small>고른 장소까지 평균 ${m}분</small>` : ''}</div><div class="row">${on ? '<span class="in">이 동네로 계산 중</span>' : `<button type="button" class="line" data-area="${k}">이 동네로 계산</button>`}${book(`${T.city.name} ${x[0].split('·')[0]}`)}</div></li>`; }).join('')}</ul></section>` : `<div class="row">${book(T.city.name)}</div>`}
  ${stays && stays.length ? `<section class="sec"><h2>살펴볼 만한 호텔</h2><ul class="hs">${stays.map(h => `<li><div><b>${esc(h.name)}</b>${h.n && h.n !== h.name ? `<small lang="und">${esc(h.n)}</small>` : ''}<p>${esc(h.desc)}. ${PRICE[h.price]}${avg(h) != null ? `, 고른 장소까지 평균 ${avg(h)}분` : ''}</p></div><div class="row">${s.id === h.id ? '<span class="in">정한 숙소</span>' : `<button type="button" class="line" data-hotel="${h.id}">이곳으로 정하기</button>`}${book(h.n || h.name)}</div></li>`).join('')}</ul><p class="note">직접 고른 곳 가운데 오픈스트리트맵에 있는 호텔만 남겼습니다. 방값과 빈방은 예약 사이트에서 확인하세요.</p></section>` : ''}
  <section class="sec"><h2>다른 숙소 찾아 넣기</h2><form class="find" data-hfind><label for="hq">숙소 이름이나 주소</label><div><input id="hq" type="search" autocomplete="off" placeholder="예약한 숙소 이름"><button type="submit" class="line">찾기</button></div></form>${found === 'wait' ? '<p class="quiet">찾는 중입니다</p>' : found ? found.length ? `<ul class="hs">${found.map((h, k) => `<li><div><b>${esc(h.name)}</b><p>${esc(h.addr)}</p></div><button type="button" class="line" data-hf="${k}">이곳으로 정하기</button></li>`).join('')}</ul>` : '<p class="quiet">찾지 못했습니다. 현지어 이름이나 도로 주소로 다시 찾아보세요.</p>' : ''}</section></div>`;
}

/* ---------- 맛집 ---------- */
export function eatPage(T, foods, UI, busy) {
  const n = UI.day, d = T.days[n], stops = d.items.filter(i => i.kind !== 'meal').map(i => T.places[i.id]).filter(p => p && p.lat != null), live = foods.some(f => f.live);
  const near = f => stops.length && f.lat != null ? Math.min(...stops.map(p => E.travelMin(p, f))) : null, who = f => stops.length && f.lat != null ? d.items.filter(i => i.kind !== 'meal' && T.places[i.id] && T.places[i.id].lat != null).reduce((a, b) => E.km(T.places[a.id], f) <= E.km(T.places[b.id], f) ? a : b).name : '';
  const used = {}; T.days.forEach((x, k) => x.items.forEach(i => { if (i.fid) used[i.fid] = k; })); const usedN = new Set(foods.filter(f => used[f.id] != null).map(f => f.name));
  const seen = new Set(), l = foods.map(f => ({ f, m: near(f) })).sort((a, b) => (a.m ?? 99) - (b.m ?? 99)).filter(({ f }) => used[f.id] != null || (!usedN.has(f.name) && !seen.has(f.name) && seen.add(f.name)));
  const row = ({ f, m }) => `<li><div><b>${esc(f.name)}</b>${f.n && f.n !== f.name ? `<small lang="und">${esc(f.n)}</small>` : ''}<p><strong>${esc(f.menu)}</strong>${f.price ? `, ${PRICE[f.price]}` : ''}${m != null ? `<br>${esc(who(f))}에서 약 ${m}분` : ''}</p><p>${esc(f.desc)}</p>${f.ai ? from(f.ai).replace('미확인입니다.', f.lat != null ? '지도에는 있습니다.' : '미확인입니다.') : ''}${hoursText(f.hours, E.dateOf(T.start, n))}</div><div class="row">${used[f.id] != null ? `<span class="in">${used[f.id] + 1}일차에 넣음</span>` : SNACK.test(f.menu) ? `<button type="button" class="line" data-eat="간식" data-fid="${f.id}">간식으로 넣기</button>` : `<button type="button" class="line" data-eat="점심" data-fid="${f.id}" aria-label="${esc(f.name)} 점심으로">점심으로</button><button type="button" class="line" data-eat="저녁" data-fid="${f.id}" aria-label="${esc(f.name)} 저녁으로">저녁으로</button>`}${out(mapUrl({ q: `${f.n || f.name} ${T.city.name}` }), '지도', 'txt2')}${f.ai && f.ai.source ? out(f.ai.source, '근거', 'txt2') : ''}</div></li>`;
  const main = l.filter(x => !SNACK.test(x.f.menu)), snack = l.filter(x => SNACK.test(x.f.menu));
  return `<div class="pg"><h1>맛집</h1><p class="lead">${busy ? '근처 식당을 찾는 중입니다.' : !foods.length ? '이 도시는 식당 자료를 찾지 못했습니다. 일정에서 식당 이름을 직접 적을 수 있습니다.' : live ? '이 도시는 직접 고른 맛집 목록이 없어, 지도에 등록된 식당을 가까운 순서로 보여 줍니다. 맛집인지는 확인하지 못했습니다.' : '현지 사람들이 오래 드나든 집과 그 도시 음식으로 이름난 집을 골랐습니다. 고른 날의 장소에서 가까운 순서입니다.'}</p>
  <div class="chips dchips" role="group" aria-label="날짜">${T.days.map((_, k) => `<button type="button" data-eday="${k}" aria-pressed="${k === n}">${k + 1}일차</button>`).join('')}</div>
  ${main.length ? `<ul class="foods">${main.map(row).join('')}</ul>` : ''}${snack.length ? `<h2 class="sub">간식과 찻집</h2><ul class="foods">${snack.map(row).join('')}</ul>` : ''}
  ${foods.length ? `<p class="note">오픈스트리트맵에 있는 식당만 담았습니다. 지도 자료가 늦게 고쳐질 수 있으니, 가기 전에 「지도」를 눌러 영업 중인지 확인하세요. 후기 점수는 확인하지 않았습니다.</p>` : ''}</div>`;
}
export function hoursText(h, date) {
  if (!h || !date) return ''; const s = E.hoursOn(h, date); if (!s) return '';
  return `<p class="hr ${s.open ? '' : 'off'}">${s.open ? `이날 ${s.spans.map(x => `${E.hm(x[0])}~${E.hm(x[1])}`).join(', ')}` : '이날은 쉽니다'}</p>`;
}

/* ---------- 비용 ---------- */
export function costPage(T, rate, UI) {
  const c = R.costs(T), l = R.landOf(T.city), k = l && !l.home && rate ? rate.rates[l.cur] : null, g = R.guideOf(T.city);
  return `<div class="pg"><h1>비용</h1><div class="who"><span id="pl">여행하는 사람</span><div class="step2" role="group" aria-labelledby="pl"><button type="button" data-ppl="-1" aria-label="한 명 줄이기">−</button><output aria-live="polite">${c.people}명</output><button type="button" data-ppl="1" aria-label="한 명 늘리기">+</button></div></div>
  <table class="cost"><caption class="vh">항목별 비용</caption><thead><tr><th scope="col">항목</th><th scope="col">계산</th><th scope="col">금액(원)</th></tr></thead><tbody>${c.rows.map(r => `<tr><th scope="row">${r.name}</th><td>${esc(r.how)}</td><td><input id="c-${r.k}" data-c="${r.k}" inputmode="numeric" aria-label="${r.name} 금액" value="${r.sum != null ? r.sum.toLocaleString('ko-KR') : ''}" placeholder="직접 적기"><small>${r.own ? '적은 금액' : r.guess != null ? '어림값' : ''}</small></td></tr>`).join('')}<tr><th scope="row">예비비</th><td>위 합계의 10%</td><td class="n">${c.spare.toLocaleString('ko-KR')}</td></tr></tbody><tfoot><tr><th scope="row">합계</th><td>${c.people > 1 ? `한 사람에 ${R.won(c.total / c.people)}` : ''}</td><td class="n">${c.total.toLocaleString('ko-KR')}</td></tr></tfoot></table>
  <p class="note">${g ? '어림값은 중간 정도 숙소와 식당을 가정한 대략의 금액이며, 실제 시세를 조사한 값이 아닙니다.' : '이 도시는 어림값이 없습니다.'} 금액 칸을 고치면 그 값으로 계산하고, 비우면 어림값으로 돌아갑니다.${c.noFly ? ' 항공·기차 값은 아직 들어 있지 않습니다.' : ''}</p>
  ${k ? `<section class="sec"><h2>환율 계산</h2><div class="fx"><label>${l.cn}<input id="fx-a" data-fx="a" inputmode="decimal" value="${UI.fx ?? per(l.cur)}"></label><span aria-hidden="true">=</span><label>원<input id="fx-b" data-fx="b" inputmode="decimal" value="${Math.round((UI.fx ?? per(l.cur)) / k).toLocaleString('ko-KR')}"></label></div><p class="note">${esc(rate.date)} 기준 환율입니다. 카드 수수료와 환전 수수료는 들어 있지 않습니다.</p></section>` : ''}</div>`;
}

/* ---------- 준비물 ---------- */
export function packPage(T) {
  const l = R.landOf(T.city), P = R.packing(T), done = T.done || {}, all = P.flatMap(x => x[1]).concat((T.extra || []).map(x => [x, 'x-' + x])), n = all.filter(x => done[x[1]]).length, ph = l ? l.phrases === 'en' ? ENGLISH : l.phrases : ENGLISH, en = l && l.entry;
  const box = ([t, k]) => `<li><label class="ck"><input type="checkbox" data-done="${esc(k)}" ${done[k] ? 'checked' : ''}><span>${esc(t)}</span></label>${k.startsWith('x-') ? `<button type="button" class="txt2" data-unx="${esc(t)}" aria-label="${esc(t)} 지우기">지우기</button>` : ''}</li>`;
  return `<div class="pg"><h1>준비물</h1><p class="lead">${all.length}개 가운데 ${n}개를 마쳤습니다.</p><progress value="${n}" max="${all.length}" aria-label="준비한 정도"></progress>
  ${en ? `<section class="sec entry"><h2>입국 조건</h2><dl class="facts"><div><dt>머물 수 있는 기간</dt><dd class="t">${esc(en.visa)}</dd></div><div><dt>미리 할 것</dt><dd class="t">${esc(en.form)}${en.fee ? `, ${esc(en.fee)}` : ''}</dd></div></dl><p>${esc(en.note)}</p><div class="row">${out(en.url, '공식 사이트 열기')}${out('https://www.0404.go.kr', '외교부 안전여행')}</div><p class="note">한국 여권 기준으로 ${CHECKED}에 확인했습니다. 규정은 바뀔 수 있으니 떠나기 전에 공식 사이트에서 다시 확인하세요.</p></section>` : l && l.home ? '' : `<section class="sec"><h2>입국 조건</h2><p>이 나라의 입국 조건은 앱에 없습니다. 외교부에서 확인하세요.</p><div class="row">${out('https://www.0404.go.kr', '외교부 안전여행')}</div></section>`}
  <div class="packs">${P.filter(x => x[1].length).map(([t, a]) => `<section><h2>${t}</h2><ul>${a.map(box).join('')}</ul></section>`).join('')}<section><h2>직접 적은 것</h2><ul>${(T.extra || []).map(x => box([x, 'x-' + x])).join('')}</ul><form class="find" data-xadd><label for="xa">더 챙길 것</label><div><input id="xa" maxlength="40" autocomplete="off"><button type="submit" class="line">추가</button></div></form></section></div>
  ${ph && ph.length ? `<section class="sec"><h2>자주 쓰는 말</h2><ul class="ph-l">${ph.map((p, k) => `<li><button type="button" data-say="${k}"><span>${esc(p.ko)}</span><b lang="${l ? l.lang : 'en'}">${esc(p.lo)}</b><small>${esc(p.say)}</small></button></li>`).join('')}</ul><p class="note">누르면 화면에 크게 보여 줍니다.</p></section>` : ''}</div>`;
}
export const goPhrase = c => { const l = R.landOf(c); return GO[(l || {}).lang || 'en']; };
export const phrasesOf = c => { const l = R.landOf(c); return l ? l.phrases === 'en' ? ENGLISH : l.phrases : ENGLISH; };
export { hourOf, CITY };
