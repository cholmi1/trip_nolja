// 일정을 그림 한 장으로 저장한다.
import E from './engine.cjs';
import { DAY } from './colors.js';
export async function picture(trip, rowsOf, lines = []) {
  // 웹사이트에서는 글꼴을 필요한 글자만 받으므로, 그리기 전에 쓸 글자를 먼저 받아 둔다
  const all = [trip.title, ...lines, ...trip.days.flatMap(d => d.items.map(i => i.name + ((trip.places[i.id] || {}).menu || ''))), '0123456789:. ~, 일차월요도착하는날돌아오비어있수목금토'].join('');
  await Promise.race([document.fonts.load('600 30px "Pretendard Variable"', all).catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
  const W = 1080, P = 72, c = document.createElement('canvas'), x = c.getContext('2d'), F = 'Pretendard Variable, Malgun Gothic, sans-serif';
  const wrap = (t, w) => { const o = []; let l = ''; for (const ch of t) { if (x.measureText(l + ch).width > w && l) { o.push(l); l = ch; } else l += ch; } o.push(l); return o.slice(0, 2); };
  const top = 270 + lines.length * 42; let h = top + 60; trip.days.forEach(d => { h += 118 + Math.max(1, d.items.length) * 66; });
  c.width = W; c.height = h + 40;
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, c.height); x.fillStyle = '#081026'; x.fillRect(0, 0, W, top);
  x.fillStyle = '#fff'; x.font = `800 68px ${F}`; x.fillText(wrap(trip.title, W - P * 2)[0], P, 140);
  const a = E.dateOf(trip.start, 0), b = E.dateOf(trip.start, trip.days.length - 1), f = d => `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}`;
  x.fillStyle = '#ff9a5c'; x.font = `600 32px ${F}`; x.fillText(a ? `${f(a)} ~ ${f(b)}` : `${trip.days.length}일`, P, 200);
  x.fillStyle = '#c9d6f2'; x.font = `500 27px ${F}`; lines.forEach((t, k) => x.fillText(wrap(t, W - P * 2)[0], P, 250 + k * 42));
  let y = top + 70;
  trip.days.forEach((d, n) => {
    const dt = E.dateOf(trip.start, n), col = DAY[n % DAY.length], rows = rowsOf(n);
    x.fillStyle = col; x.font = `800 38px ${F}`; x.fillText(`${n + 1}일차`, P, y);
    if (dt) { const w = x.measureText(`${n + 1}일차`).width; x.fillStyle = '#4a5570'; x.font = `500 28px ${F}`; x.fillText(`${dt.getMonth() + 1}월 ${dt.getDate()}일 ${E.WD[dt.getDay()]}요일`, P + w + 20, y); }
    y += 58;
    if (!d.items.length) { x.fillStyle = '#4a5570'; x.font = `500 28px ${F}`; x.fillText((trip.fly && !n ? '도착하는 날' : trip.fly && n === trip.days.length - 1 ? '돌아오는 날' : '비어 있는 날'), P, y); y += 66; }
    d.items.forEach((i, k) => {
      if (k < d.items.length - 1) { x.fillStyle = col; x.globalAlpha = 0.3; x.fillRect(P + 118, y - 4, 3, 62); x.globalAlpha = 1; }
      x.fillStyle = col; x.beginPath(); x.arc(P + 119, y - 10, i.kind === 'meal' ? 6 : 10, 0, 7); x.fill();
      x.fillStyle = '#4a5570'; x.font = `600 27px ${F}`; x.fillText(E.hm(rows[k].start), P, y);
      x.fillStyle = '#0d1730'; x.font = `${i.kind === 'meal' ? 500 : 700} 31px ${F}`; x.fillText(wrap(i.name + ((trip.places[i.id] || {}).menu ? `, ${trip.places[i.id].menu}` : ''), W - P * 2 - 160)[0], P + 154, y); y += 66;
    });
    y += 60;
  });
  return new Promise(r => c.toBlob(r, 'image/png'));
}
