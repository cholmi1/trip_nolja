// 화면에 쓸 장소 소개·식당·숙소 자료를 한 파일로 줄인다.
import fs from 'node:fs';import {CITIES} from '../src/cities.js';import {curate} from '../src/picks.js';import {brief} from '../src/words.js';
const J=f=>JSON.parse(fs.readFileSync(f)),D=J('data/places.json'),I=J('data/intro.json'),W={};let c;
for(const l of fs.readFileSync('data/words.txt','utf8').split(/\r?\n/)){if(l[0]==='#')W[c=l.slice(1)]={};else if(l.includes('|')){const [n,t]=l.split('|');W[c][n]=t}}
const out={},miss=[];for(const x of CITIES){const pool=curate(x.id,D[x.id]),names=new Set(pool.map(p=>p.name));for(const n in W[x.id])if(!names.has(n))miss.push(x.id+':'+n);
 for(const p of pool){const i=I[p.id]||{},t=W[x.id][p.name]||brief(i.t||'',p.name);if(p.top&&!W[x.id][p.name])miss.push('소개 없음 '+p.name);out[p.id]={...(i.n&&i.n!==p.name?{n:i.n}:{}),...(i.e&&i.e!==i.n?{e:i.e}:{}),...(t?{t}:{})}}}
const S=J('data/stays.json'),E=J('data/eats.json'),M=J('data/eats-more.json'),slim=(o,k)=>Object.fromEntries(Object.entries(o).map(([c,l])=>[c,l.filter(x=>x.n).map(x=>{const y={};k.forEach(q=>{if(x[q])y[q]=x[q]});if(y.addr&&y.addr.includes(', ')&&/tokyo|osaka|kyoto|fukuoka|taipei|seoul|busan|jeju|gyeongju/.test(c))delete y.addr;return y})]));
for(const k in M)E[k]=[...M[k],...(E[k]||[])]; // 지도에 없어 주소로 위치를 찾은 곳
fs.writeFileSync('data/info.json',JSON.stringify(out));fs.writeFileSync('data/food.json',JSON.stringify(slim(E,['id','name','n','lat','lon','menu','price','desc','hours','addr'])));fs.writeFileSync('data/stay.json',JSON.stringify(slim(S,['id','name','n','lat','lon','price','desc','addr'])));
console.log('소개',Object.values(out).filter(x=>x.t).length+'/'+Object.keys(out).length,'빠짐',miss.join(', ')||'없음');
if(process.argv[2])for(const p of D[process.argv[2]].slice(0,60))console.log(p.name,'|',out[p.id]?.t);
