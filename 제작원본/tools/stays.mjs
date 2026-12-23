// 고른 숙소가 지도 자료(오픈스트리트맵)에 있는지 확인하고 위치·영업시간·현지어 이름을 붙인다.
import fs from 'node:fs';import {CITIES} from '../src/cities.js';
const by={};let c;for(const l of fs.readFileSync('data/stays.txt','utf8').split(/\r?\n/)){if(l[0]==='#')by[c=l.slice(1)]=[];else if(l.includes('|')){const a=l.split('|'),name=a[0],re=a.slice(1,-2).join('|'),price=+a.at(-2),desc=a.at(-1);by[c].push({name,re,price,desc})}}
function split(l){const a=l.split('|');return [a[0],a.slice(1,-3).join('|'),...a.slice(-3)]}
const F='data/stays.json',O=fs.existsSync(F)?JSON.parse(fs.readFileSync(F)):{};const R=Math.PI/180,km=(a,b)=>12742*Math.asin(Math.sqrt(Math.sin((b.lat-a.lat)*R/2)**2+Math.cos(a.lat*R)*Math.cos(b.lat*R)*Math.sin((b.lon-a.lon)*R/2)**2));
const H=['https://overpass-api.de/api/interpreter'],w=ms=>new Promise(r=>setTimeout(r,ms));
const C='data/.osm-stays.json',raw=fs.existsSync(C)?JSON.parse(fs.readFileSync(C)):{};const save=()=>{fs.writeFileSync(F,JSON.stringify(O));fs.writeFileSync(C,JSON.stringify(raw))};
const only=process.argv.slice(2),q=CITIES.filter(x=>only.length?only.includes(x.id):!O[x.id]);
await Promise.all(H.map(async h=>{let x,n=0;while(x=q.shift()){const L=by[x.id],r=Math.min(x.km,14)*1000*(x.id==='jeju'?3:1),re=L.map(e=>e.re).join('|').replace(/\\/g,'\\\\').replace(/"/g,'\\"');
 const body=`[out:json][timeout:50];nwr(around:${r},${x.lat},${x.lon})[~"^(amenity|shop|tourism|craft)$"~"^(hotel|hostel|guest_house|motel|resort)$"][~"^(name|name:ko|name:en|alt_name|brand)$"~"${re}"];out center tags;`;
 try{let E=raw[x.id];if(!E){const res=await fetch(h,{method:'POST',body:new URLSearchParams({data:body}),headers:{'User-Agent':'trip-planner-dev/1.0'},signal:AbortSignal.timeout(60000)});if(!res.ok)throw new Error(res.status+' '+(await res.text()).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,260));E=raw[x.id]=(await res.json()).elements.filter(o=>o.tags.name)}
 const out=[],miss=[];for(const e of L){const g=new RegExp(e.re),m=E.filter(o=>['name','name:ko','name:en','alt_name','brand'].some(k=>g.test(o.tags[k]||''))).map(o=>({...o,lat:o.lat??o.center.lat,lon:o.lon??o.center.lon})).sort((a,b)=>km(a,x)-km(b,x));if(!m.length){miss.push(e.name);continue}
  const many=m.length>1;for(const o of m.slice(0,1)){const t=o.tags;out.push({id:'e'+o.type[0]+o.id,name:e.name,n:t.name,lat:+o.lat.toFixed(5),lon:+o.lon.toFixed(5),price:e.price,desc:e.desc,hours:t.opening_hours||null,addr:[t['addr:full'],t['addr:city'],t['addr:district'],t['addr:suburb'],t['addr:street'],t['addr:housenumber']].filter(Boolean).join(' '),many})}}
 O[x.id]=out;save();console.log(x.id,new Set(out.map(o=>o.name)).size+'/'+L.length,'없음:',miss.join(', '),'\n   ',out.map(o=>o.name+'='+o.n).join('; '))}catch(e){if(++n<14){q.push(x);await w(h.includes('mail')?3000:20000)}else console.log(h,'중단',e.message,x.id);if(n>=14)break}}}));
fs.writeFileSync(F,JSON.stringify(O));
