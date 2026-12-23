// 남은 도시를 이름 몇 개씩 나눠 묻는다. 서버가 바쁠 때 쓰는 느린 방식. 사용: node tools/fetch.mjs eats paris london
import fs from 'node:fs';import {CITIES} from '../src/cities.js';
const [kind,...ids]=process.argv.slice(2),C=`data/.osm-${kind}.json`,w=ms=>new Promise(r=>setTimeout(r,ms));
const T={};let c;for(const l of fs.readFileSync(`data/${kind}.txt`,'utf8').split(/\r?\n/)){if(l[0]==='#')T[c=l.slice(1)]=[];else if(l.includes('|')){const a=l.split('|');T[c].push(a.slice(1,kind==='eats'?-3:-2).join('|'))}}
const sel=kind==='eats'?['[amenity~"^(restaurant|fast_food|cafe|bar|pub|ice_cream)$"]','[shop~"^(bakery|pastry|confectionery|seafood|deli)$"]']:['[tourism~"^(hotel|hostel|guest_house)$"]'];
const H=['https://maps.mail.ru/osm/tools/overpass/api/interpreter','https://overpass-api.de/api/interpreter'];
for(const id of ids){const x=CITIES.find(y=>y.id===id),R=T[id],out=[];let fail=0;const r=Math.round(Math.min(x.km,11)*1000*(id==='jeju'||id==='danang'?2:1));
 for(let i=0;i<R.length;i+=5){const re=R.slice(i,i+5).join('|').replace(/\\/g,'\\\\'),b=`[out:json][timeout:25];(${sel.map(s=>`nwr(around:${r},${x.lat},${x.lon})${s}[name~"${re}"];`).join('')});out center tags;`;let ok=0;
  for(let k=0;k<8&&!ok;k++){try{const q=await fetch(H[k%2],{method:'POST',body:new URLSearchParams({data:b}),headers:{'User-Agent':'trip-planner-dev/1.0'},signal:AbortSignal.timeout(35000)});if(!q.ok)throw new Error(q.status);out.push(...(await q.json()).elements);ok=1}catch(e){await w(2500)}}
  if(!ok)fail++;await w(700)}
 if(!fail){const O=fs.existsSync(C)?JSON.parse(fs.readFileSync(C)):{};O[id]=out;fs.writeFileSync(C,JSON.stringify(O))}console.log(kind,id,out.length,'실패',fail)}
