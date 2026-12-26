// Recompute the totals and the separate departure check directly from the
// unmodified SOLRUN trial exports. Requires only Node.js 18 or later.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const seeds = [2026, 2027, 2028, 42];
const names = {snapshot:'Latest reading + 2',zero:'Forecast alone',forecast:'SOLRUN forecast + 2'};
const totals = Object.fromEntries(Object.keys(names).map(k=>[k,{returns:0,breaches:0,water:0,kg:0}]));
const exposures = {'Echo Pass':1,'Salt Flats':0.90,'North Ridge':0.46};
const tick = hhmm => {
  const [h,m] = hhmm.split(':').map(Number);
  return ((h-14)*60+m)/5;
};
const caught=[], preventedGood=[];
let improved=0,worsened=0,missionCount=0;
console.log('SOLRUN | Four synthetic trials of 100 missions each');
console.log('Seed   Latest + 2    Forecast alone    SOLRUN + 2');
for (const seed of seeds) {
  const file=path.join(__dirname,'trials-'+seed+'.csv');
  // These specific exports never quote fields or include commas inside cells.
  const lines=fs.readFileSync(file,'utf8').trim().split(/\r?\n/);
  const header=lines.shift().split(',');
  assert.equal(lines.length,300);
  const cases=new Map();
  const byRule={snapshot:0,zero:0,forecast:0};
  for(const line of lines){
    const cells=line.split(',');
    assert.equal(cells.length,header.length);
    const r=Object.fromEntries(header.map((key,i)=>[key,cells[i]]));
    assert.equal(Number(r.seed),seed);
    if(!cases.has(r.mission))cases.set(r.mission,{});
    const row=cases.get(r.mission);
    assert.ok(!row[r.policy] && names[r.policy]);
    row[r.policy]=r;
    assert.ok(Object.hasOwn(exposures,r.route));
    const atGate = r.future_t_1_to_9.split('|').map(Number)[tick(r.gate_time)-1]*exposures[r.route];
    assert.ok(Math.abs(atGate-Number(r.gate_actual))<1e-8);
    assert.equal(+r.water_L - +r.planned_water_L, +r.planned_reserve_L);
    const ok = atGate < 70 && +r.planned_reserve_L >= 10;
    assert.equal(r.status,ok?'Returned':'Breach');
    assert.equal(+r.delivered_kg,ok?12*tick(r.leave):0);
    byRule[r.policy]+=Number(ok);
    const tot=totals[r.policy];
    tot.returns+=Number(ok);
    tot.breaches+=Number(!ok);
    tot.water+=Number(r.planned_water_L);
    tot.kg+=Number(r.delivered_kg);
  }
  assert.equal(cases.size,100);
  console.log(String(seed).padEnd(7)+String(byRule.snapshot).padEnd(14)+String(byRule.zero).padEnd(18)+byRule.forecast);
  for(const [mission,{snapshot,zero,forecast:r}] of cases){
    missionCount++;
    for(const key of ['readings_t_minus_4_to_0','water_L','future_t_1_to_9']){
      assert.equal(snapshot[key],r[key]);
      assert.equal(zero[key],r[key]);
    }
    const good = r.status==='Returned';
    if(good && zero.status==='Breach')improved++;
    if(!good && zero.status==='Returned')worsened++;
    // This extra hold rule is evaluated after planning and before dispatch.
    // An immediate departure uses the last observed reading. Later departures
    // use only the sample for their own departure time, never a later one.
    const t=tick(r.leave);
    const reading=t===0 ? Number(r.readings_t_minus_4_to_0.split('|').at(-1))
                        : Number(r.future_t_1_to_9.split('|')[t-1]);
    if (reading * exposures[r.route] + 2 >= 70){
        (good ? preventedGood : caught).push(seed+'/'+mission);
    }
  }
}
console.log('\nTotals across '+missionCount+' missions');
for (const [key,obj] of Object.entries(totals))
  console.log(names[key]+'    '+obj.returns+' returns, '+obj.breaches+' breaches, '+obj.kg+' kg delivered, '+obj.water+' L planned');
console.log('\nWith a two-unit margin, '+improved+' missions improved and '+worsened+' became worse.');
console.log('Separate departure check, applied only to the SOLRUN route');
console.log('Breaches flagged for a hold ('+caught.length+')    '+caught.join(', '));
console.log('Successful trips flagged    '+preventedGood.length);
console.log('Breaches still missed    '+(totals.forecast.breaches-caught.length));
console.log('Returns after holds    '+(totals.forecast.returns-preventedGood.length));
assert.deepEqual([missionCount,improved,worsened,caught.length,preventedGood.length],[400,15,1,11,0]);
assert.deepEqual(totals.forecast,{returns:355,breaches:45,water:7162,kg:18252});
assert.equal(totals.forecast.kg-totals.snapshot.kg,6612);
assert.equal(totals.forecast.water-totals.snapshot.water,120);
assert.equal(totals.forecast.kg-totals.zero.kg,432);
console.log('\nAll consistency checks passed. These are simulated results.');
