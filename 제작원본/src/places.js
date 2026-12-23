// 위키데이터에서 도시 주변 명소를 찾아 종류를 나눈다. 앱과 사전 수집 도구가 함께 쓴다.
export const CATS = { history: '역사·문화', museum: '박물관·미술관', nature: '자연·공원', view: '전망·거리', market: '시장·쇼핑', fun: '체험·놀이' };
const NO = /\b(city|ward|district|province|prefecture|commune|municipality|county|dong|neighbou?rhood of|company|enterprise|organi[sz]ation|universit|college|school|railway|metro|station|stop|transit|airport|battle|siege|war|event|festival|attack|disaster|accident|fire|massacre|shooting|incident|protest|former|destroyed|demolished|proposed|hospital|hotel|embassy|party|newspaper|club|team|language|empire|state|government|agency|ministry|court|prison|residential|apartment|condominium|office|headquarters|broadcaster|stadium|sports venue|arena|bank|human|genocide|treaty|season|tournament|edition|competition|exposition|world's fair|painting|sculpture|artwork|statue|artifact|archaeological artefact|manuscript|library|research|port|harbor|seaport|power|highway|expressway|road tunnel|line|cemetery|crematorium|observatory code|kingdom|historical country|political|house of|legislature|building complex|seat|administrative)\b/i;
const RULES = [
  ['fun', /theme park|amusement|aquarium|zoo\b|zoological|opera|theat|concert hall|cable car|ferris/i],
  ['museum', /museum|gallery|art center|cultural cent/i],
  ['market', /market|shopping|department store|arcade|shōtengai|bazaar/i],
  ['history', /palace|castle|temple|shrine|fortress|fortification|city gate|gate\b|cathedral|church|basilica|mosque|pagoda|monument|memorial|tomb|mausole|ruins|archaeolog|triumphal|abbey|monastery|chapel|wat\b|citadel|synagogue|historic|jinja|royal|amphitheat|forum|world heritage/i],
  ['nature', /beach|park\b|garden|mountain|hill\b|volcan|island|lake|waterfall|forest|bay\b|cave|cliff|pond|crater|lava|arboretum|valley/i],
  ['view', /tower|skyscraper|bridge|square|street|avenue|boulevard|promenade|observation|landmark|quarter|plaza|entertainment district|prosperous area|fountain|tourist attraction|village|geisha|waterfront/i]
];
export function classify(types) {
  const ts = types.split('|').filter(Boolean), good = ts.filter(t => !NO.test(t));
  if (!good.length || /destroyed|demolished|former building|proposed/i.test(types)) return null;
  for (const [c, re] of RULES) if (good.some(t => re.test(t))) return c;
  return null;
}
export function stayFor(cat, name = '') {
  if (/테마파크|유니버설|디즈니|에버랜드|롯데월드/.test(name)) return 300;
  return { museum: 100, history: 80, nature: 75, view: 50, market: 70, fun: 100 }[cat] || 60;
}
export async function fetchPlaces({ lat, lon, km = 12, min = 3 }, headers = {}, signal) {
  const q = `SELECT ?i ?l ?s ?c ?d (SAMPLE(?im) AS ?img) (GROUP_CONCAT(DISTINCT ?tl;separator="|") AS ?ts) WHERE{SERVICE wikibase:around{?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${lon} ${lat})"^^geo:wktLiteral;wikibase:radius "${km}".} ?i wikibase:sitelinks ?s. FILTER(?s>=${min}) ?i wdt:P31 ?t. ?i rdfs:label ?l FILTER(LANG(?l)="ko") ?t rdfs:label ?tl FILTER(LANG(?tl)="en") FILTER NOT EXISTS{?i wdt:P576 ?x} OPTIONAL{?i wdt:P18 ?im} OPTIONAL{?i schema:description ?d FILTER(LANG(?d)="ko")}} GROUP BY ?i ?l ?s ?c ?d ORDER BY DESC(?s) LIMIT 600`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(q), { headers, signal });
  if (!r.ok) throw new Error('명소 자료 응답 ' + r.status);
  const seen = new Set(), out = [];
  for (const b of (await r.json()).results.bindings) {
    const name = b.l.value, cat = classify(b.ts.value), m = b.c.value.match(/Point\(([-\d.]+) ([-\d.]+)\)/);
    if (!cat || !m || seen.has(name)) continue;
    seen.add(name);
    out.push({ id: b.i.value.split('/').pop(), name, lat: +(+m[2]).toFixed(5), lon: +(+m[1]).toFixed(5), cat, fame: +b.s.value, img: b.img ? decodeURIComponent(b.img.value.split('/').pop()) : null, desc: b.d ? b.d.value : '' });
  }
  return out.slice(0, 120);
}
export const photo = (f, w = 480) => f ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}` : '';
export const photoPage = f => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f)}`;
