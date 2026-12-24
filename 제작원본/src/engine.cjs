/* 일정 계산 규칙. 화면과 인터넷 없이 혼자 동작하므로 따로 시험할 수 있다. */
(function (root) {
  'use strict';
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  // 매주 쉬는 날이 널리 공지된 곳만 넣었다. 공휴일과 겹치면 달라질 수 있다.
  const KNOWN_CLOSED = { 경복궁: [2], 종묘: [2], 창덕궁: [1], 창경궁: [1], 덕수궁: [1],
    리움미술관: [1], 전쟁기념관: [1], 남산골한옥마을: [1], 도쿄국립박물관: [1], 국립서양미술관: [1], 신주쿠교엔: [1], 일본과학미래관: [2], 교토국립박물관: [1], 후쿠오카시미술관: [1], 국립고궁박물원: [1],
    홍콩고궁문화박물관: [2], 홍콩예술관: [4], 루브르박물관: [2], 오르세미술관: [1], 오랑주리미술관: [2], 로댕미술관: [1], 바티칸미술관: [0], 보르게세미술관: [1], 피카소미술관: [1], 미로미술관: [1], 카탈루냐미술관: [1],
    톱카프궁전: [2], 돌마바흐체궁전: [1], 그랜드바자르: [0], 메트로폴리탄미술관: [3], 휘트니미술관: [2] };
  const RIDE = /(KTX|SRT|ITX|기차|열차|비행기|항공편?|고속버스|시외버스|페리|배편)/i;
  const TRIM = /\s*(점심|저녁|아침|브런치|식사|체크인|체크아웃|출발|도착|구경|산책|관람|투어|탑승)\s*$/;

  // 「10:00~12:00」, 「10시부터 12시까지」처럼 시작과 끝을 함께 적은 것. 끝에서 시작을 빼 머무는 시간으로 쓴다.
  const CLOCK = '(?:(오전|오후)\\s*)?(\\d{1,2})(?::(\\d{2})|시(?:\\s*(\\d{1,2})분|\\s*(반))?)', TO = '\\s*(?:[~〜∼～\\-–—]|부터)\\s*';
  const RANGE = new RegExp(CLOCK + TO + CLOCK + '(?:\\s*까지)?'), SHORT = new RegExp('(?:(오전|오후)\\s*)?(\\d{1,2})' + TO + '(?:(오전|오후)\\s*)?(\\d{1,2})시(?:\\s*까지)?');
  function parseRange(s) {
    let m = s.match(RANGE), a, b;
    if (m) { a = [m[1], +m[2], m[5] ? 30 : +(m[3] || m[4] || 0)]; b = [m[6], +m[7], m[10] ? 30 : +(m[8] || m[9] || 0)]; }
    else { m = s.match(SHORT); if (!m) return null; a = [m[1], +m[2], 0]; b = [m[3], +m[4], 0]; }
    if (a[1] > 23 || b[1] > 24 || a[2] > 59 || b[2] > 59) return null;
    const at = ([ap, h, n]) => (ap === '오후' && h < 12 ? h + 12 : ap === '오전' && h === 12 ? 0 : h) * 60 + n;
    const from = at(a); let to = at(b);
    if (to <= from && !b[0] && b[1] < 12 && to + 720 > from) to += 720; // 11시~1시
    if (to <= from) to += 1440; // 22:00~02:00
    return { min: from, stay: to - from <= 720 ? to - from : null, raw: m[0] };
  }
  // 날짜 머리글. 「1. 63빌딩」의 번호나 「3.1운동」을 날짜로 보지 않는다.
  const MO = '(?:0?[1-9]|1[0-2])', DD = '(?:3[01]|[12]\\d|0?[1-9])', DAYW = '(?=\\s*(?:[(\\[]\\s*[일월화수목금토]|$))';
  const HEAD = new RegExp('^[\\[(<]?\\s*(?:day\\s*\\d+|\\d+\\s*일\\s*차|\\d{1,2}\\s*일\\s*째(?:\\s*날)?|(?:첫|둘|셋|넷|다섯|여섯|일곱)째\\s*날|' + MO + '월\\s*' + DD + '일|' + MO + '\\s*/\\s*' + DD + '(?![\\d/])|' + MO + '\\.' + DD + '(?![\\d.가-힣])\\.?|' + MO + '\\.\\s*' + DD + '\\.?' + DAYW + ')\\s*[\\])>]?', 'i');

  function parseTime(s) {
    let m = s.match(/(오전|오후)?\s*(\d{1,2}):(\d{2})/);
    let half = false;
    if (!m) {
      m = s.match(/(오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분|\s*(반))?/);
      half = !!(m && m[4]);
    }
    if (!m) return null;
    let h = +m[2];
    const min = half ? 30 : +(m[3] || 0);
    if (m[1] === '오후' && h < 12) h += 12;
    if (m[1] === '오전' && h === 12) h = 0;
    if (h > 23 || min > 59) return null;
    return { min: h * 60 + min, raw: m[0] };
  }

  function parsePlan(text) {
    const days = [];
    let cur = null, id = 0;
    const open = () => { cur = { items: [] }; days.push(cur); };
    for (let line of String(text || '').split(/\r?\n/)) {
      line = line.trim();
      if (!line) continue;
      const head = line.match(HEAD);
      if (head) {
        open();
        line = line.slice(head[0].length).replace(/^\s*\(?[일월화수목금토](?:요일)?\)\s*/, '').replace(/^[\s:.\-–]+/, '');
        if (!line) continue;
      }
      if (!cur) {
        // 「부산 여행 · 2박 3일」 같은 제목 줄은 장소가 아니다.
        if (/\d+\s*박|여행\s*(계획|일정)?\s*$/.test(line)) continue;
        open();
      }
      for (const part of line.split(/\s*(?:→|⟶|➡️?|-+>|=>|>|·|,|、|\||;)\s*/)) {
        const t = parseRange(part) || parseTime(part);
        let name = (t ? part.replace(t.raw, ' ') : part)
          .replace(/^[\s\-*•–—~〜∼～]+/, '').replace(/^\d+[.)]\s*(?=\D|\d{2,}[가-힣])/, '').replace(/^[\s\-–—~〜∼～:]+|[\s~〜∼～:]+$/g, '').replace(/\(\s*\)|\[\s*\]/g, ' ').replace(/\s+/g, ' ').trim();
        const ride = RIDE.test(name);
        const depart = ride && !/도착/.test(name) && !!t;
        let query = name.replace(RIDE, ' ').replace(TRIM, '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        cur.items.push({ id: 'p' + (++id), name, query, time: t ? t.min : null, depart, ride: ride ? name.match(RIDE)[1] : null, ...(t && t.stay && !ride ? { stay: t.stay } : {}) });
      }
    }
    return days.filter(d => d.items.length);
  }

  function km(a, b) {
    const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  // 직선거리로 어림한 이동시간(분). 실제 길찾기 결과가 아니다.
  function travelMin(a, b) {
    const d = km(a, b) * 1.35;
    if (d < 0.05) return 0;
    if (d <= 1.3) return Math.max(1, Math.round(d / 4.5 * 60));
    if (d <= 30) return Math.round(10 + d / 20 * 60);
    return Math.round(30 + d / 70 * 60);
  }
  const spot = (i, places) => places[i.id] && places[i.id].lat != null ? places[i.id] : null;
  function dayTravel(items, places) {
    let min = 0, dist = 0, prev = null;
    for (const i of items) {
      const p = spot(i, places);
      if (!p) continue;
      if (prev) { min += travelMin(prev, p); dist += km(prev, p) * 1.35; }
      prev = p;
    }
    return { min, km: dist };
  }
  const totalTravel = (days, places) => days.reduce((s, d) => {
    const t = dayTravel(d.items, places); return { min: s.min + t.min, km: s.km + t.km };
  }, { min: 0, km: 0 });

  /* 자료에 적힌 영업시간 읽기. 못 읽는 표기는 null(모름)로 둔다. */
  const OD = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const OM = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function inSel(sel, names, v) {
    return sel.split(',').some(r => {
      const [a, b] = r.split('-').map(x => names.indexOf(x));
      if (b === undefined) return a === v;
      return a <= b ? v >= a && v <= b : v >= a || v <= b;
    });
  }
  function hoursOn(oh, date) {
    if (!oh) return null;
    if (oh.trim() === '24/7') return { open: true, spans: [[0, 1440]] };
    const M = `(?:${OM.join('|')})`, D = `(?:${OD.join('|')})`;
    const re = new RegExp(`^(?:(${M}(?:-${M})?(?:,${M}(?:-${M})?)*):?\\s+)?(?:(${D}(?:-${D})?(?:,${D}(?:-${D})?)*)\\s*)?(off|closed|\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}(?:,\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2})*)$`);
    let res = { open: false, spans: [] }, seen = false;
    for (let rule of oh.split(';')) {
      rule = rule.trim().replace(/,\s+/g, ',').replace(/\s*-\s*/g, '-');
      if (!rule || /^(PH|SH)\b/.test(rule)) continue;
      rule = rule.replace(/,(PH|SH)\b/g, '');
      const m = rule.match(re);
      if (!m) return null;
      seen = true;
      if (m[1] && !inSel(m[1], OM, date.getMonth())) continue;
      if (m[2] && !inSel(m[2], OD, date.getDay())) continue;
      if (/off|closed/.test(m[3])) { res = { open: false, spans: [] }; continue; }
      res = { open: true, spans: m[3].split(',').map(s => {
        const [a, b] = s.split('-').map(x => { const [h, n] = x.split(':'); return +h * 60 + +n; });
        return [a, b <= a ? b + 1440 : b];
      }) };
    }
    return seen ? res : null;
  }

  // 우선순위: 직접 입력 > 내장 휴무표 > 지도 자료
  function status(item, place, date) {
    if (!date) return { known: false };
    const h = place ? hoursOn(place.hours, date) : null;
    const spans = h && h.open ? h.spans : null;
    if (place && place.closedDays) return { known: true, closed: place.closedDays.includes(date.getDay()), source: '직접 입력', spans };
    const key = item.query.replace(/\s/g, '');
    if (KNOWN_CLOSED[key]) return { known: true, closed: KNOWN_CLOSED[key].includes(date.getDay()), source: '내장 휴무표', spans };
    if (h) return { known: true, closed: !h.open, source: '지도 자료', spans };
    return { known: false };
  }

  const stayOf = i => i.stay != null ? i.stay : i.depart || i.ride || /역$|공항$|터미널$/.test(i.query) ? 0 : /박물관|미술관|궁$/.test(i.query) ? 90 : 60;
  const bufferOf = i => /비행기|항공/.test(i.ride || '') ? 120 : 15;

  // base: 그날 나서는 곳(숙소). 있으면 첫 장소까지 가는 시간도 넣는다.
  function simulate(items, places, begin = 600, base = null) {
    let clock = null, prev = base && base.lat != null ? base : null, assumed = false;
    return items.map(i => {
      const p = spot(i, places);
      const go = prev && p ? travelMin(prev, p) : 0;
      let arrive;
      if (clock === null) { arrive = i.time != null ? i.time : begin + Math.ceil(go * 1.15); if (i.time == null) assumed = true; }
      else arrive = clock + Math.ceil(go * 1.15);
      const row = { id: i.id, stay: stayOf(i), arrive, go, late: 0, margin: null, assumed };
      if (i.depart && prev && clock !== null) row.margin = i.time - arrive - bufferOf(i);
      else if (i.time != null && arrive > i.time + 5) row.late = arrive - i.time;
      const start = i.time != null ? Math.max(i.time, arrive) : arrive;
      row.start = start;
      clock = start + stayOf(i);
      if (i.stay == null) assumed = true;
      if (p) prev = p;
      return row;
    });
  }

  // 옮길 곳이 많은 날은 모든 경우를 볼 수 없어, 가까운 곳부터 잇고 두 곳씩 뒤집거나 옮겨 보며 줄인다
  function nearOrder(items, places, free, base) {
    const lay = l => { const o = items.slice(); free.forEach((n, k) => { o[n] = l[k]; }); return o; }, cost = l => dayTravel(lay(l), places).min;
    const now = free.map(n => items[n]), near = [], rest = now.slice(); let at = items.slice(0, free[0]).reverse().map(i => spot(i, places)).find(Boolean);
    while (rest.length) { if (at) rest.sort((a, b) => km(at, spot(a, places)) - km(at, spot(b, places))); near.push(rest.shift()); at = spot(near[near.length - 1], places); }
    let best = now, min = base;
    for (const first of [now, near]) {
      let l = first, c = cost(l);
      for (let pass = 0, up = true; up && pass < 12; pass++) {
        up = false;
        for (let a = 0; a < l.length; a++) for (let b = 0; b < l.length; b++) {
          if (a === b) continue; const move = l.slice(); move.splice(b, 0, move.splice(a, 1)[0]);
          for (const t of a < b ? [move, [...l.slice(0, a), ...l.slice(a, b + 1).reverse(), ...l.slice(b + 1)]] : [move]) { const v = cost(t); if (v < c) { l = t; c = v; up = true; } }
        }
      }
      if (c < min) { min = c; best = l; }
    }
    return { items: lay(best), saved: base - min };
  }
  function bestOrder(items, places) {
    const free = items.map((x, n) => n).filter(n => n > 0 && !(n === items.length - 1 && /역$|공항$|터미널$|호텔|숙소|게스트하우스|리조트/.test(items[n].query)) && items[n].kind !== 'meal' && items[n].time == null && !items[n].depart && spot(items[n], places));
    const base = dayTravel(items, places).min;
    if (free.length < 2) return { items, saved: 0 };
    if (free.length > 7) return nearOrder(items, places, free, base);
    let best = items, min = base;
    const pool = free.map(n => items[n]), used = pool.map(() => false), out = items.slice();
    (function go(k) {
      if (k === free.length) {
        const t = dayTravel(out, places).min;
        if (t < min) { min = t; best = out.slice(); }
        return;
      }
      for (let n = 0; n < pool.length; n++) if (!used[n]) {
        used[n] = true; out[free[k]] = pool[n]; go(k + 1); used[n] = false;
      }
    })(0);
    return { items: best, saved: base - min };
  }

  const dateOf = (start, n) => {
    if (!start) return null;
    const [y, m, d] = start.split('-').map(Number);
    return new Date(y, m - 1, d + n);
  };

  function findMove(days, places, start, from, item, begin, shut = () => false) {
    const at0 = n => typeof begin === 'function' ? begin(n) : begin;
    let best = null;
    days.forEach((d, n) => {
      if (n === from || shut(n)) return;
      const st = status(item, places[item.id], dateOf(start, n));
      if (st.closed) return;
      const base = dayTravel(d.items, places).min;
      for (let at = 1; at <= d.items.length; at++) {
        if (d.items[at - 1].depart) break;
        const next = d.items.slice(); next.splice(at, 0, item);
        // 옮긴 탓에 예약이나 탑승에 늦어지면 안 된다.
        const bad = rows => rows.filter(r => r.late > 0 || (r.margin != null && r.margin < 0)).length;
        if (bad(simulate(next, places, at0(n))) > bad(simulate(d.items, places, at0(n)))) continue;
        const add = dayTravel(next, places).min - base;
        if (!best || add < best.add) best = { day: n, at, add };
      }
    });
    return best;
  }

  const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const dur = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h}시간${m % 60 ? ` ${m % 60}분` : ''}` : `${m}분`; };
  const OUTDOOR = /공원|해변|해수욕장|숲|산$|봉$|전망|마을|시장|호수|폭포|섬$|광장|거리/;
  const isOutdoor = (i, p) => OUTDOOR.test(i.query) || !!(p && /^(beach|park|garden|viewpoint|peak|nature_reserve)$/.test(p.type || ''));

  function review(plan) {
    const { days, places, start, weather = {}, spans, base = null } = plan, issues = [];
    // spans: 날마다 다른 시작·마침(도착하는 날, 돌아가는 날)
    const sp = n => (spans && spans[n]) || { from: plan.dayStart ?? 600, to: plan.dayEnd ?? 1260 };
    days.forEach((d, n) => {
      const date = dateOf(start, n), { from: dayStart, to: dayEnd } = sp(n), rows = simulate(d.items, places, dayStart, base), dn = `${n + 1}일차`;
      d.items.forEach((i, k) => {
        const p = places[i.id], r = rows[k];
        if (!spot(i, places) && i.kind !== 'meal') {
          issues.push({ id: `unknown-${i.id}`, kind: '확인 필요', level: 'ask', day: n, item: i.id,
            title: i.query ? `「${i.name}」의 위치를 찾지 못했습니다` : `「${i.name}」이 어디서 출발하는지 적혀 있지 않습니다`,
            body: '이동시간과 휴무일을 계산하지 못했습니다. 이름을 더 정확히 적으면 다시 찾습니다.' });
        }
        const st = status(i, p, date);
        if (st.known && st.closed && !i.depart) {
          const mv = i.time == null ? findMove(days, places, start, n, i, k => sp(k).from, k => !!sp(k).gone || !!sp(k).fly) : null;
          issues.push({ id: `closed-${i.id}`, kind: '휴무', level: 'bad', day: n, item: i.id,
            title: `${i.name}, ${WD[date.getDay()]}요일은 쉽니다`,
            body: `${st.source} 기준입니다. ` + (mv ? `${mv.day + 1}일차로 옮기면 들를 수 있습니다.` : i.time != null ? '시각이 정해져 있어 자동으로 옮기지 않았습니다.' : '여행 중에 옮길 만한 날이 없습니다.'),
            fix: mv ? { type: 'move', from: n, to: mv.day, at: mv.at, item: i.id, label: `${mv.day + 1}일차로 옮기기` } : null });
        } else if (st.spans && i.time != null && !i.depart && !st.spans.some(([a, b]) => i.time >= a && i.time < b)) {
          issues.push({ id: `hours-${i.id}`, kind: '영업시간', level: 'bad', day: n, item: i.id,
            title: `${i.name}, ${hm(i.time)}에는 문을 열지 않습니다`,
            body: `${st.source}에는 ${st.spans.map(s => hm(s[0]) + '~' + hm(s[1])).join(', ')}로 적혀 있습니다.` });
        }
        else if (st.spans && i.time == null && !i.depart && !st.spans.some(([a, b]) => r.start >= a - 5 && r.start < b - 20)) {
          issues.push({ id: `when-${i.id}`, kind: '영업시간', level: 'warn', day: n, item: i.id,
            title: `${i.name}에 ${hm(r.start)}쯤 도착합니다`,
            body: `${st.source}에는 ${st.spans.map(s => hm(s[0]) + '~' + hm(s[1])).join(', ')}로 적혀 있습니다. 순서나 시작 시각을 바꿔 보세요.` });
        }
        if (r.margin != null && r.margin < 30) {
          issues.push({ id: `ride-${i.id}`, kind: '탑승', level: r.margin < 0 ? 'bad' : 'warn', day: n, item: i.id,
            title: r.margin < 0 ? `${i.name}, ${dur(-r.margin)} 늦을 수 있습니다` : `${i.name}, 여유가 ${dur(r.margin)}뿐입니다`,
            body: `${hm(r.arrive)}쯤 도착하고 탑승 준비에 ${dur(bufferOf(i))}이 든다고 보았습니다.` });
        }
        if (r.late > 0) {
          issues.push({ id: `late-${i.id}`, kind: '시간', level: 'warn', day: n, item: i.id,
            title: `${i.name}, ${hm(i.time)}까지 가기 빠듯합니다`,
            body: `앞 일정을 마치고 가면 ${hm(r.arrive)}쯤 도착합니다.` });
        }
      });
      if (sp(n).gone && d.items.length) issues.push({ id: `gone-${n}`, kind: '돌아가는 날', level: 'bad', day: n, title: `${dn}에는 들를 시간이 없습니다`, body: `${sp(n).gone} 이날 넣은 ${d.items.length}곳을 다른 날로 옮기거나 빼 주세요.` });
      const o = bestOrder(d.items, places);
      if (o.saved >= 10 && !issues.some(i => i.day === n && i.kind === '휴무' && i.fix)) issues.push({ id: `order-${n}`, kind: '순서', level: 'warn', day: n,
        title: `${dn} 순서를 바꾸면 ${dur(o.saved)} 덜 걸립니다`,
        body: o.items.map(i => i.name).join(' → '),
        fix: { type: 'order', day: n, order: o.items.map(i => i.id), label: '이 순서로 바꾸기' } });
      const w = date && weather[n];
      if (w && w.type === 'forecast' && w.rain >= 60) {
        const out = d.items.filter(i => isOutdoor(i, places[i.id])).map(i => i.name);
        if (out.length) issues.push({ id: `rain-${n}`, kind: '날씨', level: 'warn', day: n,
          title: `${dn}, 비 올 확률이 ${w.rain}%입니다`, body: `바깥 일정: ${out.join(', ')}. 우산이나 실내 대안을 준비해 두세요.` });
      }
      const last = rows[rows.length - 1];
      if (last && !sp(n).gone && last.start + last.stay > dayEnd + (sp(n).hard ? 10 : 45)) issues.push({ id: `end-${n}`, kind: '마침', level: 'warn', day: n,
        title: `${dn}은 ${hm(last.start + last.stay)}에 끝납니다`, body: sp(n).hard ? `${sp(n).hard} 늦어도 ${hm(dayEnd)}에는 움직여야 합니다. 한 곳을 빼 주세요.` : `하루를 마치려던 ${hm(dayEnd)}보다 늦습니다. 한 곳을 빼거나 머무는 시간을 줄여 보세요.` });
      if (d.items.filter(i => i.kind !== 'meal').length > 7) issues.push({ id: `many-${n}`, kind: '일정 수', level: 'warn', day: n,
        title: `${dn}에 ${d.items.length}곳은 많습니다`, body: '하루 7곳이 넘으면 이동과 대기로 밀리기 쉽습니다.' });
    });
    const rank = { bad: 0, warn: 1, ask: 2 };
    return issues.sort((a, b) => rank[a.level] - rank[b.level] || a.day - b.day);
  }

  function applyFix(days, fix) {
    const next = days.map(d => ({ items: d.items.slice() }));
    if (fix.type === 'order') {
      const by = Object.fromEntries(next[fix.day].items.map(i => [i.id, i]));
      next[fix.day].items = fix.order.map(id => by[id]);
    } else {
      const src = next[fix.from].items, k = src.findIndex(i => i.id === fix.item);
      const [it] = src.splice(k, 1);
      next[fix.to].items.splice(fix.at, 0, it);
    }
    return next;
  }
  function fixAll(plan) {
    let days = plan.days, count = 0;
    while (count < 20) {
      const hit = review({ ...plan, days }).find(i => i.fix);
      if (!hit) break;
      days = applyFix(days, hit.fix); count++;
    }
    return { days, count };
  }
  const toText = (days, start) => days.map((d, n) => {
    const dt = dateOf(start, n);
    return `${n + 1}일차${dt ? ` ${dt.getMonth() + 1}/${dt.getDate()}(${WD[dt.getDay()]})` : ''}\n` +
      d.items.map(i => `- ${i.time != null ? hm(i.time) + ' ' : ''}${i.name}`).join('\n');
  }).join('\n\n');

  const api = { WD, KNOWN_CLOSED, isStop: i => /역$|공항$|터미널$/.test(i.query), parsePlan, km, travelMin, dayTravel, totalTravel, hoursOn, status, simulate, bestOrder, stayOf, spotOf: spot, review, applyFix, fixAll, dateOf, hm, dur, toText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
