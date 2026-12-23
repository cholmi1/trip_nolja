// 백과사전 첫머리에서 짧은 소개 한두 문장을 만든다.
const tail = s => s.replace(/하나다\.?$/, '하나입니다.').replace(/([가-힣])다\.$/, (m, a) => {
  const c = a.charCodeAt(0) - 0xac00, f = c % 28, open = String.fromCharCode(0xac00 + c - f);
  if (m === '니다.') return m;
  if (a === '이') return '입니다.';
  if (a === '는' ) return '습니다.';
  if (f === 4) return String.fromCharCode(0xac00 + c - f + 17) + '니다.'; // 한다 → 합니다
  if (f === 0) return open === '하' || open === '크' || open === '르' ? String.fromCharCode(0xac00 + c + 17) + '니다.' : a + '다.';
  return a + '습니다.';
});
export function brief(t, name = '') {
  let s = String(t || '').replace(/북위.*?동경[^가-힣]*(?:[\d.;\/ -]+)/, '');
  for (let k = 0; k < 4; k++) s = s.replace(/\s*[(\[（][^()\[\]（）]*[)\]）]/g, '');
  s = s.replace(/[*→™]/g, '').replace(/\s+/g, ' ').trim();
  const parts = s.match(/[^.]*?(?:\d\.\d[^.]*?)*다\./g);
  if (!parts) return '';
  // 이름을 되풀이하는 앞머리와 주소를 걷어 낸다
  const clean = p => p.trim().replace(/^.{1,40}?(?:은|는)\s+/, m => m.replace(/\s/g, '').includes(name.replace(/\s/g, '').slice(0, 2)) ? '' : m).replace(/^(대한민국|일본|중화민국|중화인민공화국|프랑스|영국|이탈리아|스페인|튀르키예|터키|미국|태국|베트남|오스트레일리아|싱가포르)(의)?\s+/, '');
  let o = tail(clean(parts[0]));
  if (o.length > 120) o = o.slice(0, 118).replace(/\s\S*$/, '') + '…';
  if (parts[1] && !/^(이곳|또한|또)/.test(parts[1].trim()) && o.length + parts[1].length < 105) o += ' ' + tail(parts[1].trim());
  return /[가-힣]/.test(o) && o.length > 9 ? o : '';
}
