import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import E from '../src/engine.cjs';import {autoPlan,sameName} from '../src/planner.js';import {curate,TOP} from '../src/picks.js';import {CITIES} from '../src/cities.js';import {classify} from '../src/places.js';
const D=JSON.parse(fs.readFileSync('data/places.json'));const base={dayStart:570,dayEnd:1230};
test('손으로 고른 명소가 실제 자료에 있다',()=>{const miss=[];for(const c of CITIES){const n=new Set(curate(c.id,D[c.id]).map(p=>p.name));TOP[c.id].split(' ').forEach(t=>{const x=t.replace(/_/g,' ');if(!n.has(x))miss.push(c.id+':'+x)})}assert.deepEqual(miss,[])});
test('모든 도시·속도·기간에서 일정이 온전하다',()=>{for(const c of CITIES)for(const pace of['slow','mid','full'])for(const days of[1,3,5]){
 const pool=curate(c.id,D[c.id]),r=autoPlan(pool,{...base,days,pace,start:'2026-12-28',interests:[]});assert.equal(r.days.length,days);
 const ids=r.days.flatMap(d=>d.items).filter(i=>i.kind==='place').map(i=>i.pid);assert.equal(new Set(ids).size,ids.length,c.id);
 r.days.forEach(d=>{assert.ok(d.items.some(i=>i.kind==='place')||c.id==='danang',c.id+pace+days);assert.ok(d.items.filter(i=>i.kind==='meal').length<=2)});
 r.days.flatMap(d=>d.items).filter(i=>i.kind==='place').forEach(i=>assert.ok(r.places[i.id].lat))}});
test('궁궐 휴무일을 피한다',()=>{for(let k=0;k<7;k++){const r=autoPlan(curate('seoul',D.seoul),{...base,days:3,pace:'mid',start:`2026-12-2${k+1}`,interests:['history']});assert.equal(E.review({...r,start:`2026-12-2${k+1}`,...base}).filter(i=>i.kind==='휴무').length,0)}});
test('취향이 반영되고, 다시 만들면 달라진다',()=>{const p=curate('paris',D.paris),cnt=(int,seed)=>autoPlan(p,{...base,days:3,pace:'mid',interests:int,seed});
 const m=cnt(['museum'],1),pl=m.days.flatMap(d=>d.items).filter(i=>i.kind==='place');assert.ok(pl.filter(i=>m.places[i.id].cat==='museum').length>=pl.length/2);
 const a=x=>x.days.flatMap(d=>d.items.map(i=>i.name)).join();assert.notEqual(a(cnt([],1)),a(cnt([],7)));assert.equal(a(cnt([],7)),a(cnt([],7)))});
test('꼭 갈 곳은 반드시 들어간다',()=>{const p=curate('tokyo',D.tokyo),must=p.slice(30,33);const r=autoPlan(p,{...base,days:2,pace:'slow',must});const s=new Set(r.days.flatMap(d=>d.items.map(i=>i.pid)));must.forEach(m=>assert.ok(s.has(m.id)))});
test('종류 나누기',()=>{assert.equal(classify('railway station|metro station'),null);assert.equal(classify('observation tower|lattice tower'),'view');assert.equal(classify('city|metropolis'),null)});
test('붙여넣은 글과 여유 계산',()=>{const d=E.parsePlan('1일차 10:00 센소지 → KTX 11:05 서울역\n2일차 우에노');assert.equal(d.length,2);assert.ok(d[0].items[1].depart)});
test('이름 맞추기',()=>{const p=curate('seoul',D.seoul),f=(c,q)=>sameName(curate(c,D[c]),q)?.name;assert.equal(f('seoul','서울역'),undefined);assert.equal(f('seoul','서울역사박물관'),'서울역사박물관');assert.equal(f('seoul','국립 중앙박물관'),'국립중앙박물관');assert.equal(f('jeju','만장굴'),'김녕굴·만장굴');assert.equal(f('jeju','성산일출봉'),'성산일출봉 천연보호구역');assert.equal(f('busan','부산역'),undefined)});
