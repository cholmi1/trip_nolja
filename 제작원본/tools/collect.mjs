import fs from 'node:fs';import {CITIES} from '../src/cities.js';import {fetchPlaces} from '../src/places.js';
const f='data/places.json',all=fs.existsSync(f)?JSON.parse(fs.readFileSync(f)):{};const q=CITIES.filter(c=>process.argv.includes('--all')||!all[c.id]?.length);
await Promise.all([0,1,2].map(async()=>{let c;while(c=q.shift()){try{all[c.id]=await fetchPlaces(c,{'User-Agent':'trip-planner-dev/1.0'},AbortSignal.timeout(45000));console.log(c.name,all[c.id].length,all[c.id].slice(0,22).map(p=>p.name+':'+p.cat[0]+(p.img?'':'x')).join(', '))}catch(e){console.log(c.name,'FAIL',e.message)}}}));
fs.writeFileSync(f,JSON.stringify(all));
