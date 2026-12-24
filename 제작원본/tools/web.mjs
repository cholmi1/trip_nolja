// 웹사이트 판(Vercel)을 만든다. 결과는 ../web. 내려받아 쓰는 판은 build.mjs가 만든다.
// 첫 화면에 필요한 것만 먼저 받고, 지구본·지도·로그인은 쓸 때 받도록 나눈다.
import { build } from 'esbuild'; import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const OUT = '../web', NM = 'node_modules/'; fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/a', { recursive: true });
const o = { bundle: true, minify: true, target: 'es2022', legalComments: 'none' };
const w = await build({ ...o, entryPoints: [NM + 'maplibre-gl/dist/maplibre-gl-worker.mjs'], format: 'iife', write: false });
const worker = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker:/ }, () => ({ path: 'w', namespace: 'w' })); b.onLoad({ filter: /.*/, namespace: 'w' }, () => ({ contents: w.outputFiles[0].text, loader: 'text' })); } };
const r = await build({ ...o, entryPoints: { main: 'src/main.js' }, format: 'esm', splitting: true, outdir: OUT + '/a', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', plugins: [worker], metafile: true, define: { __WEB__: 'true', 'import.meta.url': '"https://local.invalid/x.mjs"' } });
const outs = Object.entries(r.metafile.outputs), rel = f => path.relative(path.resolve(OUT), path.resolve(f)).replace(/\\/g, '/'), [mainKey, main] = outs.find(([, x]) => x.entryPoint === 'src/main.js');
const first = [mainKey, ...main.imports.filter(i => i.kind === 'import-statement').map(i => i.path)].map(rel);
const sum = b => createHash('sha256').update(b).digest('hex').slice(0, 10), put = (name, ext, b) => { const f = `a/${name}-${sum(b)}.${ext}`; fs.writeFileSync(`${OUT}/${f}`, b); return f; };
// 글꼴은 화면에 나온 글자가 든 조각만 받는다
const FD = NM + 'pretendard/dist/web/variable/'; fs.mkdirSync(OUT + '/f'); for (const f of fs.readdirSync(FD + 'woff2-dynamic-subset')) fs.copyFileSync(FD + 'woff2-dynamic-subset/' + f, `${OUT}/f/${f}`);
const font = fs.readFileSync(FD + 'pretendardvariable-dynamic-subset.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/url\((['"]?)\.\/woff2-dynamic-subset\//g, 'url($1../f/');
if (!font.includes('../f/')) throw new Error('글꼴 조각 주소를 바꾸지 못했습니다');
const css = await build({ stdin: { contents: font + fs.readFileSync('src/style.css', 'utf8').replace(/^@font-face\{[^}]*\}\s*/, ''), loader: 'css' }, minify: true, write: false }), style = put('style', 'css', css.outputFiles[0].contents);
const mapcss = put('map', 'css', (await build({ entryPoints: [NM + 'maplibre-gl/dist/maplibre-gl.css'], minify: true, write: false, loader: { '.css': 'css' } })).outputFiles[0].contents);
fs.cpSync('web', OUT, { recursive: true }); // img, 아이콘, manifest
fs.writeFileSync(OUT + '/licenses.txt', fs.readFileSync('../app/licenses.txt', 'utf8').trimEnd() + '\n\n==== Firebase JavaScript SDK (Copyright Google LLC, Apache License 2.0) ====\n\n' + fs.readFileSync('web/apache-2.0.txt', 'utf8'));
const html = fs.readFileSync('web/index.html', 'utf8').replace('%STYLE%', style).replace('%MAPCSS%', mapcss).replace('%PRELOAD%', first.slice(1).map(f => `<link rel="modulepreload" href="${f}">`).join('')).replace('%MAIN%', first[0]); if (/%[A-Z]+%/.test(html)) throw new Error('첫 화면에 채우지 못한 칸이 있습니다');
fs.writeFileSync(OUT + '/index.html', html);
// 인터넷 없이 열 때 필요한 것. 큰 지구본 그림과 글꼴 조각은 한 번 본 뒤에 보관한다.
const core = ['./', style, mapcss, 'manifest.webmanifest', 'icon-192.png', ...outs.map(([f]) => rel(f)).filter(f => f.endsWith('.js'))];
const sw = fs.readFileSync('src/sw.js', 'utf8').replace('%VERSION%', sum(html + core.join())).replace('"%CORE%"', JSON.stringify(core)); fs.writeFileSync(OUT + '/sw.js', sw);
const kb = f => Math.round(fs.statSync(`${OUT}/${f}`).size / 1024) + 'KB'; console.log('첫 화면:', first.concat(style, mapcss).map(f => `${f} ${kb(f)}`).join(', ')); console.log('나중에:', outs.map(([f]) => rel(f)).filter(f => !first.includes(f)).map(f => `${f} ${kb(f)}`).join(', '));
