// 떠날지도와 이 PC의 AI 도구(Claude Code, Codex, Antigravity)를 잇는 작은 프로그램.
// 이 PC 안(127.0.0.1)에서만 열리고, 켤 때마다 새로 만드는 확인값을 아는 떠날지도 화면만 쓸 수 있다.
// AI에게는 웹 검색만 허용한다. 파일 읽기·쓰기와 명령 실행은 막는다. API 키는 쓰지 않는다.
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import dns from 'node:dns/promises'; import net from 'node:net'; import https from 'node:https';
import { spawn, execFile } from 'node:child_process'; import { randomBytes, timingSafeEqual } from 'node:crypto'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), LINK = path.join(HERE, 'link.js'), PAGE = path.join(HERE, '..', 'index.html'), QUIET = process.argv.includes('--no-open');
// 나눠 주는 판에서는 Claude 구독을 바로 잇지 않는다. Anthropic이 다른 사람에게 주는 앱의 구독 연결을 허락하지 않는다.
const SHARE = true;
const TOKEN = randomBytes(24).toString('hex'), LIMIT = 8 * 60e3;
// 구독 로그인만 쓰도록, 요금이 따로 붙는 API 키 환경 변수는 넘기지 않는다
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|ANTHROPIC|OPENAI|CODEX_API|CODEX_SANDBOX|GEMINI|GOOGLE)/i.test(k)));
const OFF = 'shell_tool unified_exec apps plugins remote_plugin browser_use browser_use_external browser_use_full_cdp_access in_app_browser computer_use multi_agent image_generation hooks goals view_image worktrees skill_search tool_suggest collaboration_modes in_app_local_automation shell_snapshot workspace_dependencies sleep_tool'.split(' ').flatMap(x => ['--disable', x]);
const DENY = JSON.stringify({ toolPermission: 'strict', permissions: { allow: [], deny: ['command(*)', 'read_file(*)', 'write_file(*)', 'mcp(*)', 'execute_url(*)', 'unsandboxed(*)'] } });
const TOOLS = {
  claude: { name: 'Claude', exe: 'claude', list: async () => [['opus', 'Opus'], ['sonnet', 'Sonnet'], ['haiku', 'Haiku'], ['fable', 'Fable']], flag: '--model', args: () => ['-p', '--output-format', 'json', '--safe-mode', '--no-session-persistence', '--strict-mcp-config', '--tools', 'WebSearch,WebFetch', '--allowedTools', 'WebSearch,WebFetch'], read: o => { const j = JSON.parse(o); if (j.is_error) throw new Error(j.result || 'Claude가 답하지 못했습니다.'); return j.result; }, login: ['auth', 'status'], ok: o => /"loggedIn":\s*true/.test(o), how: 'claude auth login' },
  chatgpt: { name: 'ChatGPT', exe: 'codex', list: async f => JSON.parse(await out(f, ['debug', 'models'])).models.filter(m => m.visibility === 'list').map(m => [m.slug, m.display_name || m.slug]), flag: '-m', args: dir => ['exec', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules', ...OFF, '-s', 'read-only', '-c', 'web_search="live"', '-c', 'model_reasoning_effort="medium"', '--color', 'never', '-C', dir, '-o', path.join(dir, 'answer.txt'), '-'], read: (o, dir) => fs.readFileSync(path.join(dir, 'answer.txt'), 'utf8'), login: ['login', 'status'], ok: o => /logged in using chatgpt/i.test(o), how: 'codex login' },
  gemini: { name: 'Gemini', exe: 'agy', list: async f => (await out(f, ['models'])).split(/\r?\n/).map(l => l.trim().split(/\t+|\s{2,}/)).filter(x => /^gemini-/.test(x[0]) && x[1]), flag: '--model', args: (dir, q) => ['--sandbox', '--disable-slash-commands', '--settings', DENY, '--output-format', 'json', '--print-timeout', '7m', '-p', q], argv: true, read: o => { const j = JSON.parse(o); if (j.status !== 'SUCCESS') throw new Error(j.error || 'Gemini가 답하지 못했습니다.'); return j.response; }, how: 'agy login' },
};
const which = exe => { for (const d of (process.env.PATH || '').split(path.delimiter)) for (const x of process.platform === 'win32' ? ['.exe'] : ['']) { const f = path.join(d.replace(/"/g, ''), exe + x); try { if (d && fs.statSync(f).isFile()) return f; } catch { /* 다음 */ } } return null; };
const sh = (f, a) => new Promise(r => execFile(f, a, { env: ENV, cwd: os.tmpdir(), timeout: 15000, windowsHide: true }, (e, o, x) => r(String(o || '') + String(x || ''))));
const out = (f, a) => new Promise((r, n) => execFile(f, a, { env: ENV, cwd: os.tmpdir(), timeout: 15000, windowsHide: true, maxBuffer: 2e7 }, (e, o) => e ? n(e) : r(String(o)))), lists = {};
let cache = null, at = 0;
async function state() {
  if (cache && Date.now() - at < 20000) return cache;
  const l = await Promise.all(Object.entries(TOOLS).map(async ([id, t]) => { if (SHARE && id === 'claude') return [id, { name: t.name, blocked: true, found: false, login: false, models: [] }]; const f = which(t.exe); if (f && !lists[id]) lists[id] = await t.list(f).then(l => l.filter(m => GOOD.test(m[0])).slice(0, 40), () => null); return [id, { models: lists[id] || [], name: t.name, found: !!f, login: !f ? false : t.login ? t.ok(await sh(f, t.login)) : null, how: t.how }]; }));
  at = Date.now(); return (cache = Object.fromEntries(l));
}
let job = null;
const kill = p => { if (!p || p.exitCode != null) return; if (process.platform === 'win32') execFile('taskkill', ['/PID', String(p.pid), '/T', '/F'], { windowsHide: true }, () => {}); else p.kill('SIGKILL'); };
const GOOD = /^[a-z0-9][\w.:\/-]{0,80}$/i;
function ask(who, q, model) {
  const t = TOOLS[who], f = which(t.exe); if (!f) throw new Error(`${t.name} 도구가 설치되어 있지 않습니다.`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tteonal-')), j = (job = { id: randomBytes(6).toString('hex'), who, start: Date.now(), state: 'run', text: '', error: '' });
  const p = (j.p = spawn(f, [...(who === 'chatgpt' ? ['exec'] : []), ...(model ? [t.flag, model] : []), ...t.args(dir, q).slice(who === 'chatgpt' ? 1 : 0)], { cwd: dir, env: ENV, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] })); let o = '', e = '';
  p.stdin.on('error', () => {}); p.stdin.end(t.argv ? '' : q); p.stdout.setEncoding('utf8').on('data', d => { if (o.length < 4e6) o += d; }); p.stderr.setEncoding('utf8').on('data', d => { e = (e + d).slice(-4000); });
  const end = (err, text) => { if (j.state !== 'run') return; clearTimeout(j.t); j.state = err ? 'fail' : 'done'; j.error = err || ''; j.text = text || ''; j.p = null; fs.rm(dir, { recursive: true, force: true, maxRetries: 5 }, () => {}); console.log(`${new Date().toLocaleTimeString('ko-KR')}  ${t.name} ${err ? '실패: ' + err : '답을 받았습니다'} (${Math.round((Date.now() - j.start) / 1000)}초)`); };
  j.end = end; j.t = setTimeout(() => { kill(p); end('8분이 지나도 답이 없어 멈췄습니다.'); }, LIMIT);
  p.on('error', x => end(x.message)); p.on('close', code => { try { const text = t.read(o, dir); if (!String(text || '').trim()) throw new Error('빈 답'); end('', String(text)); } catch { const m = o + e; end(/limit|quota|429|exceeded/i.test(m) ? `${t.name} 사용량을 다 쓴 것 같습니다. 나중에 다시 하거나 다른 AI를 골라 주세요.` : /log ?in|auth|sign in|401/i.test(m) ? `${t.name} 로그인이 풀린 것 같습니다. 터미널에서 ${t.how} 를 실행해 주세요.` : `${t.name}에서 답을 받지 못했습니다(코드 ${code}).`); } });
  console.log(`${new Date().toLocaleTimeString('ko-KR')}  ${t.name}에 물었습니다`); return j;
}
/* 근거 링크가 살아 있고 그 쪽에 이름이 나오는지 본다. 공개된 https 주소만 연다. */
const local = ip => { const v = ip.replace(/^::ffff:/i, ''); if (net.isIPv4(v)) { const [a, b] = v.split('.').map(Number); return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && (b === 168 || b === 0)) || (a === 198 && (b === 18 || b === 19)); } return !/^[23]/.test(v); };
function get(u, hop = 0) {
  return new Promise(async (ok, no) => {
    try {
      const x = new URL(u); if (x.protocol !== 'https:' || (x.port && x.port !== '443') || x.username) throw new Error('주소'); const host = x.hostname.replace(/^\[|\]$/g, '');
      const a = net.isIP(host) ? [{ address: host, family: net.isIP(host) }] : await dns.lookup(host, { all: true }); if (!a.length || a.some(y => local(y.address))) throw new Error('주소');
      const r = https.get(x, { lookup: (h, o, cb) => o.all ? cb(null, a) : cb(null, a[0].address, a[0].family), headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) trip-planner', Accept: 'text/html', 'Accept-Encoding': 'identity', 'Accept-Language': 'ko,en;q=0.8' }, timeout: 8000 }, s => {
        if (s.statusCode >= 300 && s.statusCode < 400 && s.headers.location) { s.resume(); if (hop > 4) return no(new Error('이동')); return get(new URL(s.headers.location, x).href, hop + 1).then(ok, no); }
        const b = []; let n = 0; const fin = () => ok({ status: s.statusCode, url: x.href, body: Buffer.concat(b), type: s.headers['content-type'] || '' });
        s.on('data', d => { b.push(d); n += d.length; if (n > 2e6) { fin(); s.destroy(); } }); s.on('end', fin); s.on('error', no);
      }); r.on('timeout', () => r.destroy(new Error('시간'))); r.on('error', no); setTimeout(() => r.destroy(new Error('시간')), 14000).unref();
    } catch (e) { no(e); }
  });
}
const flat = s => s.normalize('NFKC').toLowerCase().replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|’/g, "'").replace(/[\s·・\-–,.()'"「」]/g, '');
async function link({ url, names }) {
  try {
    const r = await get(url), cs = (/charset=["']?([\w-]+)/i.exec(r.type) || /charset=["']?([\w-]+)/i.exec(r.body.subarray(0, 3000).toString('latin1')) || [])[1] || 'utf-8'; let t; try { t = new TextDecoder(cs).decode(r.body); } catch { t = r.body.toString('utf8'); }
    if (r.status === 404 || r.status === 410) return { state: 'dead', url: r.url }; if (r.status >= 400) return { state: 'shut', url: r.url };
    const f = flat(t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ') + (/<title[^>]*>([^<]*)/i.exec(t) || ['', ''])[1]);
    return { state: names.some(n => flat(n).length > 1 && f.includes(flat(n))) ? 'named' : 'open', url: r.url };
  } catch (e) { return { state: e.code === 'ENOTFOUND' ? 'dead' : 'shut', url }; }
}
const same = t => { const a = Buffer.from(String(t || '')), b = Buffer.from(TOKEN); return a.length === b.length && timingSafeEqual(a, b); };
let PORT = 0; process.title = '떠날지도 AI 연결';
const srv = http.createServer(async (q, s) => {
  const send = (c, o) => { s.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': 'null', 'Access-Control-Allow-Headers': 'x-token,content-type', 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Private-Network': 'true' }); s.end(JSON.stringify(o)); };
  if (q.headers.host !== `127.0.0.1:${PORT}` || q.headers.origin !== 'null') return send(403, { error: '떠날지도 화면에서만 쓸 수 있습니다.' });
  if (q.method === 'OPTIONS') return send(200, {}); if (!same(q.headers['x-token'])) return send(403, { error: '확인값이 다릅니다.' });
  try {
    let b = {}; if (q.method === 'POST') { let t = ''; q.setEncoding('utf8'); for await (const d of q) { t += d; if (t.length > 60000) return send(413, { error: '내용이 너무 깁니다.' }); } b = JSON.parse(t || '{}'); }
    if (q.url === '/state') return send(200, await state());
    if (q.url === '/ask' && q.method === 'POST') { if (!Object.hasOwn(TOOLS, b.who) || typeof b.prompt !== 'string' || b.prompt.length < 20 || b.prompt.length > 24000) return send(400, { error: '잘못된 요청입니다.' }); if (SHARE && b.who === 'claude') return send(403, { error: '나눠 받은 앱에서는 Claude 구독을 바로 연결할 수 없습니다.' }); if (b.model && !(lists[b.who] || []).some(m => m[0] === b.model)) return send(400, { error: '고른 모델을 쓸 수 없습니다. 다른 모델을 골라 주세요.' }); if (job && job.state === 'run') return send(409, { error: '앞서 물은 것에 아직 답하는 중입니다.' }); return send(200, { id: ask(b.who, b.prompt, b.model).id }); }
    if (q.url.startsWith('/job?id=')) { if (!job || job.id !== q.url.slice(8)) return send(404, { error: '물어본 기록이 없습니다.' }); return send(200, { state: job.state, text: job.text, error: job.error, sec: Math.round((Date.now() - job.start) / 1000) }); }
    if (q.url === '/stop' && q.method === 'POST') { if (job && job.state === 'run') { const p = job.p; job.end('그만두었습니다.'); kill(p); } return send(200, {}); }
    if (q.url === '/links' && q.method === 'POST') { const l = (Array.isArray(b.list) ? b.list : []).slice(0, 40).filter(x => x && typeof x.url === 'string' && Array.isArray(x.names)), out = new Array(l.length); let i = 0; await Promise.all(Array.from({ length: 6 }, async () => { while (i < l.length) { const k = i++; out[k] = await link({ url: l[k].url, names: l[k].names.map(String) }); } })); return send(200, out); }
    send(404, { error: '없는 기능입니다.' });
  } catch (e) { send(500, { error: e.message }); }
});
const show = () => { if (!QUIET) spawn('explorer.exe', [PAGE], { detached: true, stdio: 'ignore' }).unref(); };
const old = (() => { try { return JSON.parse(/=(\{.*\})/.exec(fs.readFileSync(LINK, 'utf8'))[1]); } catch { return null; } })();
if (old && await fetch(`http://127.0.0.1:${old.port}/state`, { headers: { origin: 'null', 'x-token': old.token }, signal: AbortSignal.timeout(16000) }).then(r => r.ok, () => false)) { console.log('이미 연결되어 있습니다. 떠날지도를 엽니다.'); show(); process.exit(0); }
const clean = () => { try { if (fs.readFileSync(LINK, 'utf8').includes(TOKEN)) fs.rmSync(LINK); } catch { /* 이미 없음 */ } kill(job && job.p); };
process.on('exit', clean); ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'].forEach(x => { try { process.on(x, () => { clean(); setTimeout(() => process.exit(0), 300); }); } catch { /* 없는 신호 */ } });
srv.listen(0, '127.0.0.1', async () => {
  PORT = srv.address().port; fs.writeFileSync(LINK, `window.LINK={"port":${PORT},"token":"${TOKEN}"};\n`);
  console.log('\n  떠날지도와 AI를 잇고 있습니다.\n  쓰는 동안 이 창을 그대로 두세요. 닫으면 연결이 끝납니다.\n'); show();
  for (const t of Object.values(await state())) console.log(`  ${t.name.padEnd(8)} ${t.blocked ? '복사해서 물어보기로 쓸 수 있음' : !t.found ? '설치되어 있지 않음' : t.login === false ? `로그인 필요: 터미널에서 ${t.how}` : t.login ? '연결됨' : '설치됨'}`); console.log('');
});
