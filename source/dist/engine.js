/* SOLRUN. A tick lasts five minutes from 14:00. All inputs are simulated. */
const Solrun = ((model)=>{
 'use strict';
 const paths=[
   {id:'echo',name:'Echo Pass',gate:2,travel:4,factor:1},
   {id:'salt',name:'Salt Flats',gate:3,travel:5,factor:.90},
   {id:'north',name:'North Ridge',gate:3,travel:6,factor:.46}
 ];
 const presets=[
   {name:'Rising tremors',readings:[12,18,24,30,36],water:26,reserve:10,margin:2},
   {name:'Calm sands',readings:[24,22,25,26,28],water:32,reserve:10,margin:2},
   {name:'Aftershock',readings:[14,21,86,35,42],water:28,reserve:10,margin:2},
   {name:'Water shortage',readings:[10,14,18,22,26],water:21,reserve:10,margin:2},
   {name:'Emergency hold',readings:[32,42,52,62,72],water:20,reserve:10,margin:2}
 ];
 function time(t){
   const minutes=840+Math.round(5*t);
   return Math.floor(minutes/60)+':'+String(minutes%60).padStart(2,'0');
 }
 const median=v=>{const a=[...v].sort((a,b)=>a-b);return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2;};
 // Theil-Sen fit, joint intercept. Samples have indices -4 to zero.
 function forecast(readings){
   const slopes=[];
   readings.forEach((v,i)=>{for(let j=0;j<i;j++)slopes.push((v-readings[j])/(i-j))});
   const rate=median(slopes),level=median(readings.map((y,i)=>y-rate*(i+1-readings.length)));
   return {rate,level,at:(t)=>Math.max(0,level+rate*t)};
 }
 function assess(c,cycles,p,predict,buffer){
   const cross=cycles+p.gate,arrival=cycles+p.travel,wave=predict(cross)*p.factor;
   const spare=c.water-2*arrival,shortage=Math.max(0,c.reserve-spare),closed=wave+buffer>=70;
   return {...p,cycles,kg:cycles*12,cross,arrival,spare,shortage,closed,wave,buffer,ok:!closed&&!shortage};
 }
 // Exhaust all 21 options. Maximize payload, then prefer less water/time.
 function solve(c,policy='forecast'){
   const f=forecast(c.readings),estimate=policy==='snapshot'?()=>c.readings.at(-1):f.at;
   const byTime=Array.from({length:7},(_,i)=>paths.map(p=>assess(c,i,p,estimate,policy==='zero'?0:c.margin)));
   const best=byTime.slice().reverse().flat().find(r=>r.ok)||null;
   return {best,byTime,f};
 }
 function anomaly(litres,seconds){
   if(!Number.isFinite(litres)||!Number.isFinite(seconds)||litres<=0||seconds<=0)throw Error('Use positive transfer values.');
   const x=[litres,seconds,litres/seconds].map(Math.fround);
   let n=0;
   for(let tree of model.trees){
     while(Array.isArray(tree))tree=x[tree[0]]<=tree[1]?tree[2]:tree[3];
     n+=tree;
   }
   return 2**(-n/model.trees.length/model.normalizer);
 }
 function audit(events){
   const seen=new Set();
   return events.map(e=>{
     const score=anomaly(e.litres,e.seconds);
     const reason=seen.has(e.id)?'Duplicate ID':score>=model.threshold?'Unusual flow':'Accepted';
     if(reason==='Accepted')seen.add(e.id);
     return {...e,reason,score,credit:reason==='Accepted'?e.litres:0};
   });
 }
 function rng(seed){
   let v=seed>>>0;
   return ()=>{v=(Math.imul(v,1664525)+1013904223)>>>0;return v/4294967296};
 }
 function scenario(random){
   const level=24+random()*28,rate=1+random()*6;
   const readings=Array.from({length:5},(_,i)=>Math.round(Math.max(0,level+(i-4)*rate+random()*4-2)));
   if(random()<.12)readings[Math.floor(random()*5)]+=18;
   const water=22+Math.floor(random()*15);
   // Future values remain invisible to solve(). Noise, drift and occasional jumps.
   const drift=(random()-.5)*2,shock=random()<.14?9+random()*18:0,start=1+Math.floor(random()*8);
   const truth=Array.from({length:10},(_,t)=>Math.max(0,level+(rate+drift)*t+random()*6-3+(t>=start?shock:0)));
   return {c:{water,readings,reserve:10,margin:2},truth};
 }
 function score(c,truth,policy){
   const {best}=solve(c,policy);
   if(!best)return {route:'Hold',time:'Hold',kg:0,used:0,gate:'',actual:'',status:'Hold',remaining:c.water};
   const actual=truth[best.cross]*best.factor,ok=actual<70&&best.spare>=c.reserve;
   return {route:best.name,time:time(best.cycles),kg:ok?best.kg:0,used:best.arrival*2,gate:time(best.cross),actual,remaining:best.spare,status:ok?'Returned':'Breach'};
 }
 const policies=['snapshot','zero','forecast'];
 function benchmark(seed=2026,count=100){
   const ran=rng(seed);
   const rows=Array.from({length:count},(_,i)=>{
     const {c,truth}=scenario(ran),row={id:i+1,c,truth};
     for(const p of policies)row[p]=score(c,truth,p);
     return row;
   });
   const totals={};
   for(const p of policies){
     const sum=fn=>rows.reduce((n,row)=>n+fn(row[p]),0);
     const returned=sum(d=>+(d.status==='Returned')),hold=sum(d=>+(d.status==='Hold'));
     totals[p]={returned,hold,breach:count-returned-hold,kg:sum(d=>d.kg),used:sum(d=>d.used)};
   }
   return {seed,count,rows,totals};
 }
 function csv(run){
   let lines=['seed,mission,water_L,readings_t_minus_4_to_0,future_t_1_to_9,policy,route,leave,gate_time,gate_actual,planned_water_L,planned_reserve_L,status,delivered_kg'];
   for(const r of run.rows)for(const policy of policies){
     const s=r[policy];
     lines.push([run.seed,r.id,r.c.water,r.c.readings.join('|'),r.truth.slice(1).join('|'),policy,s.route,s.time,s.gate,s.actual,s.used,s.remaining,s.status,s.kg].join(','));
   }
   return lines.join('\r\n')+'\r\n';
 }
 return {presets,paths,policies,threshold:model.threshold,time,forecast,solve,anomaly,audit,benchmark,csv};
})(typeof module!=='undefined'&&module.exports?require('./forest.js'):WATER_MODEL);
if(typeof module!=='undefined'&&module.exports)module.exports=Solrun;
