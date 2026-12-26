// Run with Node.js 18 or later. No third-party packages are needed for these tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../dist/engine.js');
const check = require('./model_check.json');

const starter = S.presets[0];
const plan = S.solve(starter);
const b = plan.best;
assert.deepEqual([b.id, S.time(b.cycles), b.kg, S.time(b.arrival), b.spare, b.wave],
                 ['echo', '14:15', 36, '14:35', 12, 66]);
assert.equal(plan.byTime[4].some(d => d.ok), false);
assert.deepEqual(plan.byTime[4].map(d => [d.closed, d.shortage]), [[true,0],[true,2],[false,4]]);
const rescue = S.solve({...starter,water:30}).best;
assert.deepEqual([rescue.id, S.time(rescue.cycles), rescue.kg, S.time(rescue.arrival), rescue.spare],
                 ['north', '14:20', 48, '14:50', 10]);
assert.equal(S.solve(S.presets[4]).best, null);
assert.equal(S.solve({...starter, readings:[68,68,68,68,68]}).byTime[0][0].closed, true);
assert.equal(S.forecast([10,20,99,40,50]).rate, 10);
assert.equal(S.forecast([10,20,99,40,50]).level, 50);
const ideal = {id:'W-1', litres:4, seconds:20};
const events = S.audit([ideal, {...ideal}, {...ideal,id:'W-2',seconds:2}]);
assert.deepEqual(events.map(e=>e.reason),['Accepted','Duplicate ID','Unusual flow']);
assert.deepEqual(events.map(e=>e.credit),[4,0,0]);
assert.throws(()=>S.anomaly(2,0));
const errors=check.input.map(([v,t],i)=>Math.abs(S.anomaly(v,t)-check.scores[i]));
assert.ok(Math.max(...errors) < 1e-7);
console.log('Mission, boundaries, receipt checks and seven Python/JS scores passed. Maximum score difference', Math.max(...errors));

// Independent oracle for the winner across departures, route order, reserve and hazard thresholds.
let n = 0;
for(const preset of S.presets) for(let water=14;water<=42;water++) for(let reserve=4;reserve<=18;reserve+=2) for(const margin of [0,2,5,12]){
  const c = {...preset,water,reserve,margin};
  const {best,byTime,f} = S.solve(c);
  assert.equal(byTime.flat().length,21);
  const allowed=[];
  for(const road of S.paths)for(let k=0;k<=6;k++){
    const balance=water-2*(k+road.travel);
    if(balance>=reserve && f.at(k+road.gate)*road.factor+margin<70)
      allowed.push({id:road.id, k, travel:road.travel});
  }
  allowed.sort((x,y)=>y.k-x.k || x.travel-y.travel);
  assert.deepEqual([best?.id,best?.cycles],[allowed[0]?.id,allowed[0]?.k]);
  n++;
}
console.log(n,'planner configurations checked against a sorted candidate list.');
const run=S.benchmark(2026,100);
assert.deepEqual(run.totals, {
  snapshot:{returned:59,hold:0,breach:41,kg:2892,used:1712},
  zero:{returned:86,hold:0,breach:14,kg:4308,used:1732},
  forecast:{returned:90,hold:0,breach:10,kg:4440,used:1726}
});
const missed = run.rows[56];
assert.equal(S.solve(missed.c).best.wave,64.25);
assert.equal(missed.forecast.actual.toFixed(2),'94.47');
assert.equal(missed.forecast.status,'Breach');
assert.equal(missed.forecast.kg,0);
for(const seed of [2026,2027,2028,42]){
  const trial=S.benchmark(seed);
  assert.deepEqual(trial,S.benchmark(seed));
  for(const policy of S.policies){
    for(const entry of trial.rows){
      const d=entry[policy];
      const ok=d.route!=='Hold'&&d.actual<70&&d.remaining>=entry.c.reserve;
      assert.equal(d.status==='Returned',ok);
      if(!ok)assert.equal(d.kg,0);
    }
  }
  console.log('Seed',seed,'returns out of 100',S.policies.map(p=>[p,trial.totals[p].returned]));
}
const csv=S.csv(run);
assert.equal(csv.trim().split(/\r?\n/).length,301);
const filename=path.join(__dirname,'trials-2026.csv');
if(process.argv.includes('--export'))fs.writeFileSync(filename,csv);
assert.equal(fs.readFileSync(filename,'utf8').replaceAll('\r\n','\n'),csv.replaceAll('\r\n','\n'));
console.log('All checks passed, including the packaged trial data.');
