// 다른 사람에게 나눠 줄 묶음을 만든다. 먼저 build.mjs로 빌드한 뒤 실행한다.
// 연결 확인값(link.js)과 제작 원본은 넣지 않고, 키 모양 글자가 섞였으면 만들지 않는다.
import fs from 'node:fs';import path from 'node:path';import {build} from 'esbuild';import {execFileSync} from 'node:child_process';
const OUT='../나눠 줄 것',D=OUT+'/떠날지도';fs.rmSync(D,{recursive:true,force:true});fs.mkdirSync(D+'/app',{recursive:true});
for(const f of ['app.js','font.woff2','maplibre.css','node.txt','style.css','textures.js'])fs.copyFileSync('../app/'+f,D+'/app/'+f);
fs.copyFileSync('../index.html',D+'/index.html');fs.copyFileSync('../AI 연결 시작.cmd',D+'/AI 연결 시작.cmd');
const l=fs.readFileSync('src/link.mjs','utf8'),n=l.replace('const SHARE = false;','const SHARE = true;');if(!n.includes('const SHARE = true;'))throw new Error('SHARE 표시를 찾지 못했습니다');fs.writeFileSync(D+'/app/link.mjs',n);
// 함께 넣은 공개 프로그램의 이용 허락 글
const m=await build({entryPoints:['src/main.js'],bundle:true,write:false,metafile:true,format:'iife',define:{__WEB__:'false'},external:['worker:*'],logLevel:'silent'}),P=new Set(['pretendard']);
for(const f of Object.keys(m.metafile.inputs)){const x=/^node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f);if(x)P.add(x[1])}
const lic=[...P].sort().map(p=>{const d='node_modules/'+p,j=JSON.parse(fs.readFileSync(d+'/package.json')),f=fs.readdirSync(d).filter(x=>/^(licen[sc]e|copying|notice)/i.test(x)).map(x=>fs.readFileSync(d+'/'+x,'utf8')).join('\n');const own='licenses/'+p+'.txt',ff=f||(fs.existsSync(own)?fs.readFileSync(own,'utf8'):'');if(!ff)throw new Error('허락 글이 없습니다: '+p);return `${'='.repeat(60)}\n${p} ${j.version} (${j.license||'허락 글 참고'})\n\n${ff}`});
fs.writeFileSync(D+'/app/licenses.txt','\ufeff'+`떠날지도에 들어 있는 공개 자료와 프로그램\n\n지도와 장소: (c) OpenStreetMap contributors, ODbL. https://www.openstreetmap.org/copyright\n장소 소개: 위키백과, 위키보이지, 위키데이터. CC BY-SA 4.0 (위키데이터는 CC0)\n지구 그림: Solar System Scope, CC BY 4.0. three.js 예제에 담긴 것을 썼습니다. https://www.solarsystemscope.com/textures/\n\n${lic.join('\n\n')}\n`.replace(/\r?\n/g,'\r\n'));
fs.writeFileSync(D+'/처음 읽어 주세요.txt','\ufeff'+`떠날지도

1. 여는 법
   압축을 모두 푼 뒤 index.html을 두 번 누르세요. 설치할 것은 없습니다.

2. AI로 내용 보강하기 (안 해도 일정은 만들 수 있습니다)
   일정을 만든 뒤 위쪽의 「AI 보강」을 누르고 하나를 고르세요.

   복사해서 묻기: 모든 AI에서 됩니다. 무료 AI도 됩니다.
   ChatGPT, Gemini 구독으로 바로 묻기: 아래 3번을 먼저 하세요.
   Claude: 회사 약관에 따라 복사해서 묻기로만 쓸 수 있습니다.
   다른 AI: DeepSeek, Gemini 키, OpenRouter, Ollama 등을 고르고
            자기 API 키를 넣습니다. 요금과 한도는 각 서비스를 따릅니다.

3. 구독으로 바로 묻기 (윈도우 PC)
   가. https://nodejs.org 에서 Node.js를 설치합니다.
   나. ChatGPT는 Codex, Gemini는 Antigravity CLI를 회사 공식 사이트에서
       받아 설치하고 자기 계정으로 로그인합니다.
   다. 「AI 연결 시작」을 두 번 누르고, 쓰는 동안 검은 창을 켜 둡니다.

4. 캡처나 SNS 글로 일정 만들기, 구글 지도로 보내기
   첫 화면의 「캡처나 글로 만들기」를 누르고 안내대로 하세요.
   사진은 자기 AI에 직접 올립니다. 이름과 예약번호는 가리고 올리세요.
   일정 화면의 「저장·보내기」, 「구글 지도로」를 누르면 구글
   마이맵스에 올릴 파일을 받습니다. 올리기는 PC에서 하세요.

5. 개인정보
   AI에는 도시, 날짜, 장소 이름, 직접 적은 부탁만 보냅니다.
   예약번호, 메모, 숙소, 비용은 보내지 않습니다.
   일정과 API 키는 자기 브라우저에만 있고 만든 사람에게 가지 않습니다.
   이 폴더를 다른 사람에게 줘도 일정과 키는 함께 가지 않습니다.
   다 쓴 키는 「지우기」로 지우세요.

6. 꼭 확인하세요
   AI와 지도의 내용은 틀릴 수 있습니다. 영업시간, 휴무, 예약은
   가기 전에 공식 사이트에서 다시 확인하세요.
`.replace(/\r?\n/g,'\r\n'));
const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]),F=walk(D);
for(const f of F){if(/link\.js$/.test(f))throw new Error('연결 확인값이 들어 있습니다');if(/\.(js|mjs|html|css|txt|cmd)$/.test(f)&&!/textures/.test(f)){const t=fs.readFileSync(f,'utf8').replaceAll('https://cholmi1.github.io','');/* 예전 웹사이트 주소는 공개된 것이라 뺀다 */if(/\b(sk-[A-Za-z0-9_-]{20,}|AIza[\w-]{30,}|gsk_\w{20,})|cholm|C:\\\\?Users/i.test(t))throw new Error('개인 정보나 키로 보이는 글자: '+f)}}
const Z=path.resolve(OUT,'떠날지도.zip');fs.rmSync(Z,{force:true});
// 방금 복사한 파일은 보안 검사에 잠깐 잡힐 수 있어 몇 번 다시 해 본다
for(let k=0;;k++)try{execFileSync('powershell.exe',['-NoProfile','-Command',`$ErrorActionPreference='Stop';Compress-Archive -LiteralPath '${path.resolve(D)}' -DestinationPath '${Z}' -Force`],{stdio:'pipe'});break}catch(e){if(k>5)throw new Error('압축하지 못했습니다. 잠시 뒤 다시 해 주세요.');await new Promise(r=>setTimeout(r,3000))}
console.log(F.map(f=>path.relative(D,f)).join('\n'),'\nzip',Math.round(fs.statSync(Z).size/1048576*10)/10+'MB');
