// 무료 공개 자료: 위치 찾기(Nominatim), 날씨(Open-Meteo)
let gate = Promise.resolve();
const slow = f => { const p = gate.then(f); gate = p.catch(() => {}).then(() => new Promise(r => setTimeout(r, 1100))); return p; }; // 1초에 한 번만 묻는다
const near = (c, k) => `&viewbox=${c.lon - k},${c.lat + k},${c.lon + k},${c.lat - k}`;
export const search = (q, around, limit = 5) => slow(async () => {
  const get = async extra => { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&extratags=1&namedetails=1&addressdetails=1&accept-language=ko&limit=${Math.max(limit, 5)}&q=${encodeURIComponent(q)}${extra}`); if (!r.ok) throw new Error('위치 자료 응답 ' + r.status); return r.json(); };
  const rows = await get(around ? near(around, 0.6) + '&bounded=1' : '');
  const st = /역$/.test(q), rail = r => r.category === 'railway' && r.type === 'station' ? 0 : r.category === 'railway' ? 1 : 2;
  if (st) rows.sort((a, b) => rail(a) - rail(b) || (b.importance || 0) - (a.importance || 0));
  return rows.slice(0, limit).map(r => ({ name: st && r.name + '역' === q ? q : r.name || q, names: Object.entries(r.namedetails || {}).filter(([k]) => /^((alt_|official_|short_)?name)(:(ko|en|ja|zh|th|vi))?$/.test(k)).flatMap(([, v]) => v.split(';')), lat: +r.lat, lon: +r.lon, type: r.type, kind: r.category, hours: r.extratags && r.extratags.opening_hours || null, addr: r.display_name, no: r.address && r.address.house_number || '', country: r.address && r.address.country || '' }));
});
// 도시만 찾는다. 「나고야」처럼 역 이름에 가려지면 「나고야시」로 한 번 더 찾는다.
export async function findCity(q) {
  const get = x => slow(async () => { const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&accept-language=ko&featureType=settlement&limit=5&q=${encodeURIComponent(x)}`); if (!r.ok) throw new Error('위치 자료 응답 ' + r.status); return (await r.json()).filter(v => !/islet|locality|farm|isolated_dwelling/.test(v.type)); });
  const a = await get(q), good = a.some(v => (v.importance || 0) > 0.4), b = good || /[시군]$/.test(q) ? [] : await get(q + '시');
  const l = [...b, ...a].filter((v, i, l) => l.findIndex(y => y.name === v.name && y.address?.country === v.address?.country) === i).sort((x, y) => (y.importance || 0) - (x.importance || 0)).map(v => ({ name: v.name.replace(/(..)시$/, '$1') || q, lat: +v.lat, lon: +v.lon, addr: v.display_name, country: v.address?.country || '' })), same = l.filter(v => v.name === q);
  return same.length === 1 ? same : l; // 이름이 똑같은 도시가 하나뿐이면 그곳으로 정한다
}
const WX = c => c === 0 ? '맑음' : c <= 2 ? '구름 조금' : c === 3 ? '흐림' : c <= 48 ? '안개' : c <= 57 ? '이슬비' : c <= 67 ? '비' : c <= 77 ? '눈' : c <= 82 ? '소나기' : c <= 86 ? '눈' : '뇌우';
export async function weather(city, start, n) {
  const [y, m, d] = start.split('-').map(Number), iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const a = new Date(y, m - 1, d), today = new Date(); today.setHours(0, 0, 0, 0);
  const off = Math.round((a - today) / 864e5), out = {};
  const get = async u => { const r = await fetch(u); if (!r.ok) throw new Error('날씨 응답 ' + r.status); return (await r.json()).daily; };
  const at = `latitude=${city.lat}&longitude=${city.lon}&timezone=auto`;
  if (off <= 15 && off + n > 0 && off >= -90) { // 여행 중이면 지난날도 함께 받는다
    const w = await get(`https://api.open-meteo.com/v1/forecast?${at}&forecast_days=16${off < 0 ? `&past_days=${-off}` : ''}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max`);
    for (let i = 0; i < n; i++) { const k = w.time.indexOf(iso(new Date(y, m - 1, d + i))); if (k >= 0 && w.temperature_2m_max[k] != null) out[i] = { type: 'forecast', text: WX(w.weather_code[k]), max: Math.round(w.temperature_2m_max[k]), min: Math.round(w.temperature_2m_min[k]), rain: w.precipitation_probability_max[k] || 0 }; }
  } else if (off > 15) {
    let back = 1; while (new Date(y - back, m - 1, d + n - 1) > new Date(today - 7 * 864e5)) back++;
    const w = await get(`https://archive-api.open-meteo.com/v1/archive?${at}&start_date=${iso(new Date(y - back, m - 1, d))}&end_date=${iso(new Date(y - back, m - 1, d + n - 1))}&daily=weather_code,temperature_2m_max,temperature_2m_min`);
    w.time.forEach((_, i) => { if (w.temperature_2m_max[i] != null) out[i] = { type: 'past', year: y - back, text: WX(w.weather_code[i]), max: Math.round(w.temperature_2m_max[i]), min: Math.round(w.temperature_2m_min[i]) }; });
  }
  return out;
}
/* ---------- 목록에 없는 도시를 위한 자료 ---------- */
export async function zone(c) { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&timezone=auto&forecast_days=1&daily=weather_code`, { signal: AbortSignal.timeout(9000) }); return (await r.json()).timezone; }
export async function airports(c) {
  const q = `SELECT ?i ?l ?code ?c ?s WHERE{SERVICE wikibase:around{?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${c.lon} ${c.lat})"^^geo:wktLiteral;wikibase:radius "70".} ?i wdt:P238 ?code; wikibase:sitelinks ?s. FILTER(?s>8) OPTIONAL{?i rdfs:label ?k FILTER(LANG(?k)="ko")} OPTIONAL{?i rdfs:label ?en FILTER(LANG(?en)="en")} BIND(COALESCE(?k,?en) AS ?l) FILTER NOT EXISTS{?i wdt:P3999 ?x} FILTER NOT EXISTS{?i wdt:P576 ?y}} ORDER BY DESC(?s) LIMIT 3`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { signal: AbortSignal.timeout(15000) }), o = {};
  for (const b of (await r.json()).results.bindings) { const m = b.c.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/); if (m && b.l && !o[b.code.value]) o[b.code.value] = { name: b.l.value.replace(/ ?국제공항$/, '공항'), lat: +m[2], lon: +m[1] }; }
  return o;
}
const LANG = { 대한민국: 'ko', 일본: 'ja', 대만: 'zh-tw', 중국: 'zh-cn', 태국: 'th', 베트남: 'vi', 프랑스: 'fr', 이탈리아: 'it', 스페인: 'es', 튀르키예: 'tr', 독일: 'de', 포르투갈: 'pt', 체코: 'cs', 오스트리아: 'de', 네덜란드: 'nl', 그리스: 'el', 인도네시아: 'id' };
export async function intros(list, country) {
  const L = LANG[country] || 'en', get = async (h, p) => { const r = await fetch(`https://${h}/w/api.php?` + new URLSearchParams({ ...p, format: 'json', formatversion: 2, origin: '*' }), { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('소개 자료 응답 ' + r.status); return r.json(); }, by = {}, out = {};
  const ids = list.slice(0, 50).map(p => p.id).filter(i => /^Q\d+$/.test(i)); if (!ids.length) return out;
  const e = (await get('www.wikidata.org', { action: 'wbgetentities', ids: ids.join('|'), props: 'labels|sitelinks', languages: `${L}|zh|en`, sitefilter: 'kowiki' })).entities;
  for (const id in e) { const l = e[id].labels || {}; out[id] = { n: (l[L] || l.en || {}).value || '' }; if (e[id].sitelinks && e[id].sitelinks.kowiki) by[e[id].sitelinks.kowiki.title] = id; }
  const t = Object.keys(by), jobs = []; for (let i = 0; i < t.length; i += 20) jobs.push(get('ko.wikipedia.org', { action: 'query', prop: 'extracts', exintro: 1, explaintext: 1, exsentences: 3, exlimit: 20, titles: t.slice(i, i + 20).join('|') }));
  for (const r of await Promise.all(jobs)) for (const p of r.query.pages) if (by[p.title]) out[by[p.title]].t = p.extract || '';
  return out;
}
const CUI = { korean: '한식', japanese: '일식', chinese: '중식', italian: '이탈리아 요리', pizza: '피자', regional: '향토 요리', local: '향토 요리', seafood: '해산물', noodle: '국수', ramen: '라멘', sushi: '초밥', indian: '인도 요리', thai: '태국 요리', vietnamese: '베트남 요리', french: '프랑스 요리', spanish: '스페인 요리', german: '독일 요리', czech: '체코 요리', greek: '그리스 요리', portuguese: '포르투갈 요리', turkish: '튀르키예 요리', barbecue: '구이', steak_house: '스테이크', tapas: '타파스', mexican: '멕시코 요리', american: '미국 요리', soba: '소바', udon: '우동', izakaya: '이자카야', burger: '햄버거' };
/* 목록에 없는 도시의 식당. 지도에 등록된 사실만 알 수 있고 맛은 모른다. */
export async function foodsNear(pts) {
  const at = pts.slice(0, 8).map(p => `nwr(around:450,${p.lat},${p.lon})[amenity=restaurant][name][opening_hours];`).join('');
  const q = `[out:json][timeout:14];(${at});out center tags 260;`;
  const ask = async h => {
    const r = await fetch(h, { method: 'POST', body: new URLSearchParams({ data: q }), signal: AbortSignal.timeout(16000) }); if (!r.ok) throw new Error('식당 자료 응답 ' + r.status);
    const rank = t => (/regional|local/.test(t.cuisine || '') ? 3 : 0) + (t.wikidata ? 2 : 0) + (t.website ? 1 : 0) - (t.brand ? 4 : 0);
    return (await r.json()).elements.filter(o => !/mcdonald|burger king|kfc|subway|starbucks/i.test(o.tags.name)).sort((a, b) => rank(b.tags) - rank(a.tags)).slice(0, 120).map(o => { const t = o.tags, k = (t.cuisine || '').split(/[;,]/)[0].trim(); return { id: 'e' + o.type[0] + o.id, name: t['name:ko'] || t.name, n: t.name, lat: o.lat ?? o.center.lat, lon: o.lon ?? o.center.lon, menu: CUI[k] || '식당', price: 0, desc: '지도에 등록된 식당입니다. 맛집인지는 확인하지 못했습니다.', hours: t.opening_hours, addr: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' '), live: true }; });
  };
  // 한쪽이 자주 바빠서 두 곳에 함께 묻고 먼저 온 답을 쓴다
  try { return await Promise.any(['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter'].map(ask)); } catch { return []; }
}
export async function rates() { const r = await fetch('https://open.er-api.com/v6/latest/KRW', { signal: AbortSignal.timeout(9000) }); const j = await r.json(); if (!j.rates) throw new Error('환율 응답 없음'); return { rates: j.rates, date: (d => isNaN(d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일`)(new Date(j.time_last_update_utc)) }; }

// 웹 검색을 못 하는 AI에게 함께 보낼 자료. 위키백과 한국어판과 위키보이지에서 가져온다.
// 일본 주소의 위치(jpAddr). 일본 국토지리원의 주소 검색으로, 번지까지 맞은 것만 쓴다.
export async function refs(names, city) {
  const get = async (h, p) => { const r = await fetch(`https://${h}/w/api.php?` + new URLSearchParams({ action: 'query', format: 'json', formatversion: 2, redirects: 1, origin: '*', ...p }), { signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error('자료 응답 ' + r.status); return (await r.json()).query || {}; }, out = [], link = (h, t) => `https://${h}/wiki/${encodeURIComponent(t.replace(/ /g, '_'))}`;
  const t = [...new Set([city, ...names])].slice(0, 40), K = 'ko.wikipedia.org', jobs = []; for (let i = 0; i < t.length; i += 20) jobs.push(get(K, { prop: 'extracts', exintro: 1, explaintext: 1, exlimit: 20, titles: t.slice(i, i + 20).join('|') }));
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'fulfilled') for (const p of r.value.pages || []) if ((p.extract || '').length > 40) out.push({ url: link(K, p.title), title: p.title, text: p.extract.replace(/\s+/g, ' ').slice(0, 500) });
  try { const l = await get(K, { prop: 'langlinks', lllang: 'en', titles: `${city}시|${city}` }), en = (l.pages || []).sort((a, b) => /시$/.test(b.title) - /시$/.test(a.title)).map(p => p.langlinks?.[0]?.title).find(x => x && !/disambig/.test(x)); if (en) { const H = 'en.wikivoyage.org', p = (await get(H, { prop: 'extracts', explaintext: 1, titles: en.split(',')[0] })).pages[0], x = p.extract || ''; for (const k of ['Get around', 'See', 'Eat', 'Stay safe']) { const m = new RegExp(`\\n== ${k} ==\\n([\\s\\S]*?)(?=\\n== [^=]|$)`).exec(x); if (m) out.push({ url: link(H, p.title), title: `${p.title}, ${k}`, text: m[1].replace(/\s+/g, ' ').trim().slice(0, k === 'Eat' ? 5000 : 1800) }); } } } catch { /* 위키보이지에 없는 도시 */ }
  return out;
}
export async function jpAddr(a) { const r = await fetch('https://msearch.gsi.go.jp/address-search/AddressSearch?q=' + encodeURIComponent(a), { signal: AbortSignal.timeout(9000) }), l = r.ok ? await r.json() : [], x = l[0]; if (!x || !/[\d０-９]+(番|号)/.test(x.properties.title)) return null; const [lon, lat] = x.geometry.coordinates; return { lat, lon }; }
