import {build} from 'esbuild';import fs from 'node:fs';
const o={bundle:true,minify:true,target:'es2022',legalComments:'none'};
const w=await build({...o,entryPoints:['node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'],format:'iife',write:false});
const worker={name:'worker',setup(b){b.onResolve({filter:/^worker:/},()=>({path:'w',namespace:'w'}));b.onLoad({filter:/.*/,namespace:'w'},()=>({contents:w.outputFiles[0].text,loader:'text'}))}};
await build({...o,entryPoints:['src/main.js'],format:'iife',outfile:'../app/app.js',plugins:[worker],define:{__WEB__:'false','import.meta.url':'"https://local.invalid/x.mjs"'}});
const u=f=>'data:image/jpeg;base64,'+fs.readFileSync('textures/'+f).toString('base64');
fs.writeFileSync('../app/textures.js','window.TEX='+JSON.stringify({day:u('earth_day_4096.jpg'),night:u('earth_night_4096.jpg'),brc:u('earth_bump_roughness_clouds_4096.jpg')}));
fs.copyFileSync('src/style.css','../app/style.css');fs.copyFileSync('node_modules/maplibre-gl/dist/maplibre-gl.css','../app/maplibre.css');fs.copyFileSync('node_modules/pretendard/dist/web/variable/woff2/PretendardVariable.woff2','../app/font.woff2');
fs.copyFileSync('src/link.mjs','../app/link.mjs');
// 명령 파일은 한글이 깨져 멈추므로 영문만 쓰고, 안내 글은 따로 둔 파일에서 보여 준다
fs.writeFileSync('../app/node.txt','\r\n  Node.js가 없어 AI를 연결할 수 없습니다.\r\n  https://nodejs.org 에서 설치한 뒤 다시 눌러 주세요.\r\n\r\n');
fs.writeFileSync('../AI 연결 시작.cmd',['@echo off','chcp 65001 >nul','where node >nul 2>nul','if errorlevel 1 goto none','node "%~dp0app\\link.mjs"','if errorlevel 1 pause','exit /b','','rem Node.js is not installed',':none','type "%~dp0app\\node.txt"','pause',''].join('\r\n'));
for(const f of fs.readdirSync('../app'))console.log(f,Math.round(fs.statSync('../app/'+f).size/1024)+'KB');
