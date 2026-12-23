// 키를 넣어 쓰는 AI 서비스. 화면에서 그 회사로 바로 보내며 중간에 거치는 서버가 없다.
// 키는 쓰는 사람의 브라우저에만 두고, 일정 저장이나 나눠 주는 묶음에는 넣지 않는다.
const OPEN = (base, o = {}) => ({ kind: 'open', base, ...o });
export const SVC = {
  deepseek: OPEN('https://api.deepseek.com', { name: 'DeepSeek', model: 'deepseek-flash', get: 'https://platform.deepseek.com/api_keys', cost: '쓴 만큼 요금이 나갑니다. 웹 검색을 합니다.', web: m => /flash/.test(m), more: m => /flash/.test(m) ? { thinking: { type: 'enabled' }, tools: [{ type: 'deepseek_web_search' }, { type: 'deepseek_read_url' }] } : {} }),
  gemini: { kind: 'gemini', base: 'https://generativelanguage.googleapis.com/v1beta', name: 'Gemini', label: 'Gemini 무료 키', model: 'gemini-flash-latest', get: 'https://aistudio.google.com/apikey', cost: '무료 한도가 있습니다. 웹 검색은 계정에 따라 됩니다.', web: () => true },
  openrouter: OPEN('https://openrouter.ai/api/v1', { name: 'OpenRouter', model: 'z-ai/glm-5.3:free', get: 'https://openrouter.ai/settings/keys', cost: '무료 모델을 고를 수 있습니다. 하루 횟수 제한이 있습니다.', web: m => /:online$/.test(m), open: true }),
  ollama: OPEN('http://127.0.0.1:11434/v1', { name: 'Ollama', model: '', nokey: true, open: true, get: 'https://ollama.com/download', cost: '이 PC에 설치한 AI를 씁니다. 무료이고 키가 필요 없습니다.', web: () => false }),
  custom: OPEN('', { name: '직접 입력', model: '', free: true, cost: 'OpenAI 방식 주소를 쓰는 서비스를 연결합니다. 예: Groq, Mistral, Cerebras', web: () => false }),
};
/* 바깥은 https만, 이 PC 안은 http도 된다 */
export function goodBase(v) { try { const u = new URL(String(v || '').trim()); if (u.username || u.search || u.hash) return ''; const here = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname); return u.protocol === 'https:' || (u.protocol === 'http:' && here) ? u.href.replace(/\/+$/, '').replace(/\/chat\/completions$/, '') : ''; } catch { return ''; } }
export const cleanKey = k => String(k || '').trim().replace(/^Bearer\s+/i, '');
const badKey = k => /[^\x21-\x7e]/.test(k);
export class ApiError extends Error {}
const head = (s, key) => s.kind === 'gemini' ? { 'x-goog-api-key': key } : key ? { Authorization: 'Bearer ' + key } : {};
const why = (st, name) => new ApiError(st === 401 || st === 403 ? `${name} 키가 맞지 않습니다. 키를 다시 확인해 주세요.` : st === 402 ? `${name} 잔액이 부족합니다. 충전하거나 다른 AI를 골라 주세요.` : st === 404 ? '고른 모델을 찾을 수 없습니다. 다른 모델을 골라 주세요.' : st === 413 ? '이 모델에는 내용이 너무 깁니다. 물을 것을 줄이거나 다른 모델을 골라 주세요.' : st === 429 ? `${name} 사용 한도에 걸렸습니다. 잠시 뒤에 다시 하거나 다른 모델을 골라 주세요.` : st >= 500 ? `${name} 쪽에 문제가 있습니다. 잠시 뒤에 다시 해 주세요.` : `${name}에서 요청을 받지 않았습니다(${st}). 모델을 바꿔 보세요.`);
const lost = s => new ApiError(s.base.startsWith('http://') ? '이 PC의 AI에 연결하지 못했습니다. 프로그램이 켜져 있는지, 웹 화면의 접속을 허용했는지 확인해 주세요.' : `${s.name}에 연결하지 못했습니다. 인터넷 연결과 주소를 확인해 주세요.`);
/* 고를 수 있는 모델. 무료 모델을 앞에 둔다. */
export async function models(s, key, get = fetch) {
  if (badKey(key)) throw new ApiError('키에 쓸 수 없는 글자가 있습니다.');
  let r; try { r = await get(s.base + '/models' + (s.kind === 'gemini' ? '?pageSize=200' : ''), { headers: head(s, key), signal: AbortSignal.timeout(15000), referrerPolicy: 'no-referrer' }); } catch { throw lost(s); }
  if (!r.ok) throw why(r.status === 400 ? 401 : r.status, s.name); const j = await r.json();
  if (s.kind === 'gemini') return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/.test(m.name) && !/image|tts|live|embed|robot|computer|audio/.test(m.name)).map(m => ({ id: m.name.replace(/^models\//, ''), name: m.displayName || m.name, free: false }));
  const l = (j.data || j.models || []).filter(m => m && typeof (m.id || m.name) === 'string').map(m => ({ id: m.id || m.name, name: m.name || m.id, free: /:free$/.test(m.id || '') })).filter(m => !/embed|whisper|tts|guard|orpheus|moderation|image|:batch$/i.test(m.id));
  return l.sort((a, b) => b.free - a.free || a.id.localeCompare(b.id)).slice(0, 600);
}
/* 조금씩 오는 답을 이어 붙인다. {text, seen, cut}. seen은 AI가 열어 본 쪽의 주소와 내용 */
export function gather() {
  const o = { text: '', seen: {}, cut: false, error: '' }, src = l => (l || []).forEach(x => { if (x && x.url) o.seen[x.url] = [o.seen[x.url], x.title, x.snippet].filter(Boolean).join(' '); });
  o.eat = j => {
    if (j.error) { o.error = +j.error.code || 500; return; }
    for (const c of j.candidates || []) { for (const p of (c.content && c.content.parts) || []) if (p.text && !p.thought) o.text += p.text; if (c.finishReason === 'MAX_TOKENS') o.cut = true; }
    for (const c of j.choices || []) { const d = c.delta || c.message || {}; if (typeof d.content === 'string') o.text += d.content; if (c.finish_reason === 'length') o.cut = true; const ev = c.server_tool_event; if (ev && ev.call) src(ev.call.sources); for (const s of d.server_tool_calls || []) for (const k of s.calls || []) src(k.sources); }
  };
  let buf = ''; o.push = t => { buf += t; const l = buf.split(/\r?\n/); buf = l.pop(); for (const x of l) if (x.startsWith('data:')) { const v = x.slice(5).trim(); if (v && v !== '[DONE]') try { o.eat(JSON.parse(v)); } catch { /* 읽지 못하는 조각 */ } } };
  o.end = () => o.push('\n'); return o;
}
export async function ask(s, { key, model, text, web, signal, tell = () => {} }, get = fetch) {
  if (badKey(key)) throw new ApiError('키에 쓸 수 없는 글자가 있습니다.');
  const g = s.kind === 'gemini', url = g ? `${s.base}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse` : s.base + '/chat/completions';
  const body = g ? { contents: [{ role: 'user', parts: [{ text }] }], ...(web ? { tools: [{ google_search: {} }] } : {}) } : { model, messages: [{ role: 'user', content: text }], stream: true, ...(web && s.more ? s.more(model) : {}) };
  let r; try { r = await get(url, { method: 'POST', headers: { 'content-type': 'application/json', ...head(s, key) }, body: JSON.stringify(body), signal, referrerPolicy: 'no-referrer' }); } catch (e) { if (signal && signal.aborted) throw e; throw lost(s); }
  if (!r.ok) { const t = await r.text().catch(() => ''), st = /API_KEY_INVALID|API key not valid/i.test(t) ? 401 : r.status, e = why(st, s.name); e.status = st; throw e; }
  const o = gather(); if (/json/.test(r.headers.get('content-type') || '')) { const j = await r.json(); (Array.isArray(j) ? j : [j]).forEach(o.eat); }
  else { const d = new TextDecoder(), rd = r.body.getReader(); try { for (;;) { const { done, value } = await rd.read(); if (done) break; o.push(d.decode(value, { stream: true })); tell(o.text.length); } } catch (e) { if (signal && signal.aborted) throw e; throw lost(s); } o.end(); }
  if (o.error) throw why(o.error, s.name); if (o.cut) throw new ApiError('답이 길어 중간에 끊겼습니다. 물을 것을 줄이거나 다른 모델을 골라 주세요.');
  return o;
}
