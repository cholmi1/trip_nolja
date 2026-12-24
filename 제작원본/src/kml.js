// 구글 마이맵스에 올릴 KML 파일. 날짜마다 색을 나누고 핀과 이동 순서 선을 넣는다.
// 남과 나눠 볼 수 있는 지도라서 메모·예약번호·숙소·비용은 넣지 않는다.
import E from './engine.cjs';
import { DAY } from './colors.js';
import { sayHours } from './ask.js';
const x = s => String(s ?? '').replace(/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const at = p => `${(+p.lon).toFixed(6)},${(+p.lat).toFixed(6)},0`, bgr = h => 'ff' + h.slice(5, 7) + h.slice(3, 5) + h.slice(1, 3); // KML은 색을 파랑·초록·빨강 순서로 적는다
export const has = p => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
/* 지도에 넣을 수 있는 곳과 위치를 몰라 빠지는 곳의 이름. 식당을 고르지 않은 끼니는 세지 않는다. */
export function counts(T) { const all = T.days.flatMap(d => d.items), miss = all.filter(i => !has(T.places[i.id]) && i.kind !== 'meal').map(i => i.name); return { pins: all.filter(i => has(T.places[i.id])).length, miss }; }
export function kml(T, sim, tell = () => '') {
  const style = T.days.map((d, n) => { const c = bgr(DAY[n % DAY.length]); return `<Style id="d${n + 1}"><IconStyle><color>${c}</color><scale>1</scale><Icon><href>https://www.gstatic.com/mapspro/images/stock/503-wht-blank_maps.png</href></Icon></IconStyle></Style><Style id="l${n + 1}"><LineStyle><color>${c}</color><width>4</width></LineStyle></Style>`; }).join('\n');
  const days = T.days.map((d, n) => {
    const r = sim(n), dt = E.dateOf(T.start, n), name = `${n + 1}일차${dt ? ` ${dt.getMonth() + 1}/${dt.getDate()}(${E.WD[dt.getDay()]})` : ''}`; let k = 0; const line = [];
    const pins = d.items.map((i, j) => { const p = T.places[i.id]; if (!has(p)) return ''; line.push(at(p)); const why = [`${name} ${E.hm(r[j].start)}쯤`, p.menu, tell(p), p.hours && `영업시간 ${sayHours(p.hours)} (가기 전에 확인하세요)`].filter(Boolean).map(x).join('<br>'); return `<Placemark><name>${x(`${n + 1}-${++k} ${i.name}`)}</name><description><![CDATA[${why}]]></description><styleUrl>#d${n + 1}</styleUrl><Point><coordinates>${at(p)}</coordinates></Point></Placemark>`; }).filter(Boolean);
    if (!pins.length) return ''; if (line.length > 1) pins.push(`<Placemark><name>${x(`${n + 1}일차 순서`)}</name><description>장소를 잇는 직선입니다. 실제 길이 아닙니다.</description><styleUrl>#l${n + 1}</styleUrl><LineString><tessellate>1</tessellate><coordinates>${line.join(' ')}</coordinates></LineString></Placemark>`);
    return `<Folder><name>${x(name)}</name>\n${pins.join('\n')}\n</Folder>`;
  }).filter(Boolean);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${x(T.title)}</name>\n${style}\n${days.join('\n')}\n</Document></kml>\n`;
}
/* 파일 이름에 쓸 수 없는 글자를 뺀다 */
export const fileName = t => (String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '').slice(0, 60) || '여행 일정') + '.kml';
