// 장소마다 현지어 이름과 짧은 소개(한국어 위키백과 첫머리)를 모은다.
import fs from 'node:fs';import {CITIES} from '../src/cities.js';
const D=JSON.parse(fs.readFileSync('data/places.json')),F='data/intro.json',O=fs.existsSync(F)?JSON.parse(fs.readFileSync(F)):{};
const LANG={'대한민국':'ko','일본':'ja','대만':'zh-tw','중국':'zh-hk','태국':'th','베트남':'vi','싱가포르':'en','프랑스':'fr','영국':'en','이탈리아':'it','스페인':'es','튀르키예':'tr','미국':'en','호주':'en'};
const w=ms=>new Promise(r=>setTimeout(r,ms));
async function api(h,p){for(let k=0;k<6;k++){const r=await fetch(`https://${h}/w/api.php?`+new URLSearchParams({...p,format:'json',formatversion:2}),{headers:{'User-Agent':'trip-planner-dev/1.0'}});if(r.ok)return r.json();await w((+r.headers.get('retry-after')||4)*1000)}throw new Error(h+' 응답 없음')}
const T={};
for(const c of CITIES){const L=LANG[c.country],ids=D[c.id].map(p=>p.id).filter(i=>!O[i]);
 for(let i=0;i<ids.length;i+=50){const r=await api('www.wikidata.org',{action:'wbgetentities',ids:ids.slice(i,i+50).join('|'),props:'labels|sitelinks',languages:[L,'zh','ja','en','ca'].join('|'),sitefilter:'kowiki'});
  for(const [id,e] of Object.entries(r.entities)){const l=e.labels||{};O[id]={n:(l[L]||(L.startsWith('zh')&&l.zh)||l.en||{}).value||'',e:(l.en||{}).value||''};if(e.sitelinks?.kowiki)T[e.sitelinks.kowiki.title]=id}await w(250)}}
fs.writeFileSync(F,JSON.stringify(O));console.log('이름',Object.keys(O).length,'글',Object.keys(T).length);
const ts=Object.keys(T);for(let i=0;i<ts.length;i+=20){const r=await api('ko.wikipedia.org',{action:'query',prop:'extracts',exintro:1,explaintext:1,exsentences:3,exlimit:20,titles:ts.slice(i,i+20).join('|')});
 for(const p of r.query.pages)if(p.extract&&T[p.title])O[T[p.title]].t=p.extract.replace(/\s+/g,' ').trim();await w(350)}
fs.writeFileSync(F,JSON.stringify(O));console.log('소개',Object.values(O).filter(x=>x.t).length);
