(()=>{
'use strict';
const S=Solrun,$=id=>document.getElementById(id),q=s=>Array.from(document.querySelectorAll(s));
const icons={map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16',drop:'M12 2c-2 4-7 8-7 13a7 7 0 0014 0c0-5-5-9-7-13zM8 15q0 3 3 3',chart:'M4 20V4m0 16h17M9 16v-5m5 5V5m5 11V8',book:'M12 6C8 3 5 4 2 4v15c4-1 7-1 10 1 4-2 7-2 10-1V4c-4-1-7 0-10 2v14',down:'M6 9l6 6 6-6',reset:'M4 10a8 8 0 111 7M4 4v6h6',layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',wave:'M1 12h5l3-8 5 16 3-8h6',diamond:'M4 9l5-5h7l4 5-8 11zM4 9h16M9 9l3 11 3-11',clock:'M21 12a9 9 0 11-18 0 9 9 0 0118 0M12 7v5l4 2',play:'M6 3l14 9-14 9z',plus:'M5 12h14M12 5v14',sliders:'M3 6h5m4 0h9M3 18h9m4 0h5M8 3v6m8 6v6M3 12h11m4 0h3m-7-3v6',cross:'M4 12a8 8 0 1016 0 8 8 0 10-16 0M12 1v6m0 10v6M1 12h6m10 0h6',x:'M5 5l14 14M19 5L5 19',stop:'M5 5h14v14H5z'};
function icon(k){return '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="'+icons[k]+'"/></svg>'}
q('[data-i]').forEach(d=>d.innerHTML=icon(d.dataset.i));
const fmt=x=>String(+x.toFixed(1)), num=x=>x.toLocaleString('en-US'), at=S.time;
let scenario,events=[],order=0,cycle=3,chosen=null,c,plan,options,active,risk=false,anim=0,run,caseId;
const mint='#8efada',red='#ff927f',orange='#ffab70',cream='#fff3d7';
const set=(id,t)=>$(id).textContent=t;
$('preset').innerHTML=S.presets.map((p,i)=>'<option value="'+i+'">'+p.name+'</option>').join('')+'<option disabled value="changed">Custom readings</option>';
const credits=()=>S.audit(events).reduce((v,e)=>v+e.credit,0);
function reset(i){
 scenario=JSON.parse(JSON.stringify(S.presets[i]));events=[];order=0;chosen=null;
 set('msg','');$('preset').value=i;cycle=S.solve(scenario).best?.cycles??0;update();
}
function update(){
 stop();c={...scenario,water:scenario.water+credits()};plan=S.solve(c);options=plan.byTime[cycle];
 const best=plan.best,pick=options.find(r=>r.ok);
 active=options.find(r=>r.id===chosen)||pick||options[0];
 const good=active.ok;
 $('depart').value=cycle;$('depart').setAttribute('aria-valuetext',at(cycle));set('time',at(cycle));
 $('status').className=good?'':'bad';
 set('status',good?(cycle===best.cycles&&active.id===best.id?'Best plan':'Feasible'):(pick?'Reroute':'Hold'));
 set('deadline',best?at(best.cycles):'Hold');
 $('recommend').innerHTML=best?'<b>'+best.name+'</b> with '+best.kg+' kg of spice':'No departure meets both limits.';
 set('cargo',cycle*12+' kg');set('left',good?active.spare+' L':'—');set('eta',good?at(active.arrival):'—');
 $('extra').disabled=cycle>=6;$('play').disabled=!good;
 $('best').disabled=(!best&&cycle===0&&!chosen)||(good&&active.cycles===best.cycles&&active.id===best.id);
 $('refill').disabled=c.water>46;
 const open=options.filter(r=>!r.closed).sort((r,s)=>r.shortage-s.shortage)[0];
 let advice;
 if(good)advice='<strong>'+active.name+' is open.</strong> Cross at '+at(active.cross)+' with a forecast of '+fmt(active.wave)+' units. Return with '+(active.spare-c.reserve?active.spare-c.reserve+' L above':'exactly')+' the '+c.reserve+' L reserve.';
 else if(pick)advice='<strong>'+active.name+' is blocked.</strong> '+(active.closed?'Tremors exceed the limit. ':'There is too little water. ')+'Try '+pick.name+' for this departure.';
 else if(!open)advice='<strong>All three gates close.</strong> '+(best?'Try leaving at '+at(best.cycles)+'.':'Change the conditions before dispatch.');
 else advice='<strong>No route at '+at(cycle)+'.</strong> '+(options[0].closed?'Echo Pass closes. ':'')+open.name+' needs '+open.shortage+' L more to keep the reserve.';
 $('why').innerHTML=advice;$('why').className=good?'':'stop';
 set('routeNote','Depart '+at(cycle));set('limits','Tank '+c.water+' L. Keep '+c.reserve+' L at base. Each gate closes when its forecast plus '+c.margin+' reaches 70.');
 set('slope',(plan.f.rate>0?'+':'')+fmt(plan.f.rate)+' / 5 min');
 $('routes').querySelector('tbody').innerHTML=options.map(p=>'<tr class="'+(p.id===active.id&&p.ok?'good':'')+'"><td><button class="plain" data-path="'+p.id+'">'+p.name+'</button></td><td>'+at(p.cross)+'</td><td class="'+(p.closed?'bad':'')+'">'+fmt(p.wave)+'</td><td class="'+(p.shortage?'bad':'')+'">'+(p.spare<0?'Empty':p.spare+' L')+'</td><td class="'+(p.ok?'good':'bad')+'">'+(p.closed?'Closed':p.shortage?p.shortage+' L short':p.id===active.id?'Selected':'Open')+'</td></tr>').join('');
 q('[data-path]').forEach(b=>b.onclick=()=>{chosen=b.dataset.path;update()});
 drawMap();graph();ledger();
}
function pick(k){chosen=null;cycle=+k;update()}
$('preset').onchange=e=>reset(+e.target.value);
$('depart').oninput=e=>pick(e.target.value);
$('extra').onclick=()=>pick(Math.min(cycle+1,6));
$('best').onclick=()=>pick(plan.best?.cycles??0);
$('reset').onclick=()=>{risk=false;$('risk').setAttribute('aria-pressed','false');reset(0)};
$('risk').onclick=()=>{risk=!risk;$('risk').setAttribute('aria-pressed',String(risk));stop();drawMap()};
function drawMap(){
 const map=$('field'),w=map.clientWidth,h=map.clientHeight;
 if(!w||!h)return;
 const narrow=w<525,font=narrow?12:14,a=narrow?36:Math.max(64,w*.105),b=w-a,y=h*.526;
 const point=(X,Y)=>[a+(b-a)*X,h*Y];
 const d={
  north:[point(0,.526),point(.105,.36),point(.29,.29),point(.54,.30),point(.75,.238),point(.9,.389),point(1,.526)],
  echo:[point(0,.526),point(.225,.482),point(.48,.526),point(.66,.482),point(.83,.564),point(1,.526)],
  salt:[point(0,.526),point(.17,.679),point(.33,.763),point(.58,.752),point(.81,.775),point(1,.526)]
 };
 const sorted=options.slice().sort((a,b)=>Number(a.id===active.id)-Number(b.id===active.id));
 function line(points,col,width,dash,id=''){return '<polyline '+(id?'id="'+id+'" ':'')+'points="'+points.map(p=>p.join(',')).join(' ')+'" stroke="'+col+'" stroke-width="'+width+'" fill="none" stroke-linejoin="round" stroke-linecap="round" '+(dash?'stroke-dasharray="6 7"':'')+'/>'}
 let s='<title>Three routes to base for '+at(cycle)+'</title><defs><radialGradient id="hazard"><stop offset="0" stop-color="#ff4410" stop-opacity=".78"/><stop offset="1" stop-color="#ff4400" stop-opacity=".05"/></radialGradient></defs>';
 for(const r of sorted){
  const [x,Y]=d[r.id][r.id==='echo'?2:3];
  if(risk){
   const rad=Math.min(120,Math.max(21,r.wave*.95));
   s+='<circle cx="'+x+'" cy="'+Y+'" r="'+rad+'" fill="url(#hazard)"/>';
   for(const k of [.6,1])s+='<circle cx="'+x+'" cy="'+Y+'" r="'+rad*k+'" stroke="#ff967a" stroke-opacity=".75" fill="none" stroke-dasharray="3 5"/>';
  }
  const sel=r.id===active.id,col=r.ok?(sel?mint:cream):red;
  s+=line(d[r.id],'#24161099',sel?7:4,false)+line(d[r.id],col,sel?3.7:2.1,!sel||!r.ok,'path-'+r.id);
 }
 for(const r of sorted){
  const [x,Y]=d[r.id][r.id==='echo'?2:3],sel=r.id===active.id;
  const col=r.ok?(sel?mint:cream):red,ty=Y-(narrow?20:24),ww=narrow?98:120;
  s+='<g role="button" tabindex="0" data-id="'+r.id+'" aria-label="Inspect '+r.name+', '+(r.ok?'open':'blocked')+'"><title>'+r.name+' / '+fmt(r.wave)+' at '+at(r.cross)+'</title>';
  s+='<rect x="'+(x-ww/2)+'" y="'+(ty-font-6)+'" width="'+ww+'" height="'+(font+13)+'" rx="6" fill="#151414e8"/>';
  s+='<text x="'+x+'" y="'+ty+'" font-size="'+font+'" fill="'+col+'" text-anchor="middle" font-weight="600">'+(risk?fmt(r.wave)+' units':r.name)+'</text>';
  if(sel)s+='<circle cx="'+x+'" cy="'+Y+'" r="15" fill="'+col+'" fill-opacity=".15" stroke="'+col+'" stroke-opacity=".65"/>';
  s+='<circle cx="'+x+'" cy="'+Y+'" r="8" fill="#1e1b16" stroke="'+col+'" stroke-width="2"/>';
  s+=!r.ok?'<path d="M'+(x-3)+' '+(Y-3)+'l6 6m0 -6l-6 6" stroke="'+red+'" stroke-width="2" stroke-linecap="round"/>':'<circle cx="'+x+'" cy="'+Y+'" r="3.5" fill="'+col+'"/>';
  s+='<rect x="'+(x-ww/2)+'" y="'+(ty-font-5)+'" width="'+ww+'" height="54" fill="transparent"/></g>';
 }
 for(const [x,word,color] of [[a,'Mine 07',orange],[b,'Base',cream]]){
  s+='<circle cx="'+x+'" cy="'+y+'" r="18" fill="#211914db" stroke="'+color+'" stroke-width="1.5"/>';
  s+=x===a?'<path d="M'+(x-9)+' '+(y+6)+'l9-15 9 15z" fill="'+orange+'"/>':'<path d="M'+(x-8)+' '+(y+7)+'v-9l8-6 8 6v9z" fill="'+cream+'"/>';
  s+='<text x="'+x+'" y="'+(y+37)+'" fill="'+cream+'" text-anchor="middle" font-size="'+font+'" font-weight="700" paint-order="stroke" stroke="#190f09" stroke-width="3">'+word+'</text>';
 }
 s+='<circle id="vehicle" r="6" stroke="#101415" stroke-width="2" fill="#fff" visibility="hidden"/><text id="clock" x="'+w/2+'" y="36" text-anchor="middle" font-weight="700" fill="#fbfffc" font-size="14" stroke="#151515" stroke-width="4" paint-order="stroke"></text>';
 map.setAttribute('viewBox','0 0 '+w+' '+h);map.innerHTML=s;
 map.querySelectorAll('[data-id]').forEach(g=>{
  g.onclick=()=>{chosen=g.dataset.id;update()};
  g.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();g.onclick();map.querySelector('[data-id="'+chosen+'"]').focus()}};
 });
}
function stop(){cancelAnimationFrame(anim);anim=0;if($('vehicle'))$('vehicle').setAttribute('visibility','hidden');if($('clock'))set('clock','');$('play').innerHTML=icon('play')+' Replay';$('terrain').classList.remove('playing')}
$('play').onclick=()=>{
 if(anim){stop();return}
 if(!active.ok)return;
 const line=$('path-'+active.id),v=$('vehicle'),start=performance.now(),length=line.getTotalLength();
 const pts=Array.from(line.points),until=active.id==='echo'?2:3;
 let gateDist=0;
 for(let i=0;i<until;i++)gateDist+=Math.hypot(pts[i+1].x-pts[i].x,pts[i+1].y-pts[i].y);
 const duration=active.travel*950;
 $('play').innerHTML=icon('stop')+' Stop';$('terrain').classList.add('playing');v.setAttribute('visibility','visible');
 function frame(now){
  const f=Math.min(1,(now-start)/duration),g=active.gate/active.travel;
  const pos=line.getPointAtLength(f<=g?gateDist*f/g:gateDist+(length-gateDist)*(f-g)/(1-g));
  v.setAttribute('cx',pos.x);v.setAttribute('cy',pos.y);
  const tick=cycle+f*active.travel;
  set('clock',f===1?'Base at '+at(active.arrival):at(tick)+' / '+fmt(c.water-2*tick)+' L');
  if(f<1)anim=requestAnimationFrame(frame);else{anim=0;$('terrain').classList.remove('playing');if($('field').clientWidth<=530)set('clock','');$('play').innerHTML=icon('play')+' Replay'}
 }
 anim=requestAnimationFrame(frame);
};
function graph(){
 const g=$('graph'),w=g.clientWidth,h=g.clientHeight;if(w<100||!plan)return;
 const samples=c.readings.map((v,i)=>[i-4,v]),future=Array.from({length:10},(_,i)=>[i,plan.f.at(i)]);
 const high=Math.ceil(Math.max(80,...c.readings,plan.f.at(9),plan.f.at(0))/20)*20;
 const x=t=>34+(t+4)*(w-58)/13,y=v=>h-24-(h-40)*v/high;
 let s='<title>Echo Pass tremor units over time. Threshold 70.</title>';
 const txt=(a,b,str,col='#b6bdc6',anc='middle')=>'<text x="'+a+'" y="'+b+'" font-size="12" fill="'+col+'" text-anchor="'+anc+'">'+str+'</text>';
 for(const n of [0,35,70])s+='<path d="M34 '+y(n)+'H'+(w-20)+'" stroke="'+(n===70?red:'#3b4146')+'" stroke-dasharray="'+(n===70?'5 5':'0')+'"/>'+txt(24,y(n)+4,n,n===70?red:'#b6bdc6','end');
 for(const [list,col,style] of [[samples,mint,''],[future,orange,'stroke-dasharray="5 5"']])s+='<polyline points="'+list.map(([t,v])=>x(t)+','+y(v)).join(' ')+'" fill="none" stroke="'+col+'" stroke-width="2.4" '+style+'/>';
 for(const [t,v] of samples)s+='<circle cx="'+x(t)+'" cy="'+y(v)+'" r="3.4" fill="'+mint+'"><title>'+at(t)+' / '+v+' units</title></circle>';
 const tt=cycle+2,vv=plan.f.at(tt);
 s+='<path d="M'+x(tt)+' 10 V'+y(0)+'" stroke="#fafaf954"/><circle cx="'+x(tt)+'" cy="'+y(vv)+'" r="4.5" fill="'+orange+'"/>'+txt(x(tt),Math.max(12,y(vv)-12),fmt(vv),orange);
 for(const t of [-4,0,4,9])s+=txt(x(t),h-4,at(t));
 g.setAttribute('viewBox','0 0 '+w+' '+h);g.innerHTML=s;
}
function ledger(){
 const list=S.audit(events),held=list.filter(e=>!e.credit).length;
 set('held',held+' flagged');$('held').className=held?'bad':'good';
 $('balance').innerHTML=[['Initial tank',scenario.water],['Credited',credits()],['Available',c.water]].map(([s,n])=>'<div><span>'+s+'</span><strong>'+n+' L</strong></div>').join('');
 set('impact',plan.best?'Last safe exit at '+at(plan.best.cycles)+' via '+plan.best.name+' with '+plan.best.kg+' kg of spice.':'No viable return with the available water.');
 $('ledger').querySelector('tbody').innerHTML=list.map(e=>'<tr><td>'+e.id+'</td><td>'+e.litres+' L</td><td>'+e.seconds+' s</td><td>'+e.score.toFixed(3)+'</td><td class="'+(e.credit?'good':'bad')+'">'+e.reason+'</td><td>+'+e.credit+' L</td></tr>').join('')||'<tr><td colspan="6" class="muted">No deliveries recorded.</td></tr>';
 set('audit','Repeated IDs never increase the tank balance. A 48-tree Isolation Forest trained on 1,500 synthetic transfers checks volume, pump time and flow rate. Scores at or above '+S.threshold.toFixed(4)+' trigger a hold.');
 $('dupe').disabled=!list.some(e=>e.credit);$('normal').disabled=c.water>46;
 $('undo').disabled=$('clear').disabled=!list.length;
}
function receipt(type){
 const id=type==='dupe'?S.audit(events).filter(e=>e.credit).at(-1).id:'W-'+String(101+order++);
 events.push({id,litres:4,seconds:type==='fast'?2:20});chosen=null;update();
 const e=S.audit(events).at(-1);set('msg',e.credit?'Receipt '+e.id+' added 4 L.':e.reason+'. Balance unchanged.');
}
for(const id of ['normal','fast','dupe','refill'])$(id).onclick=()=>receipt(id);
$('undo').onclick=()=>{events.pop();set('msg','Last receipt removed.');chosen=null;update()};
$('clear').onclick=()=>{events=[];set('msg','Receipts cleared.');chosen=null;update()};
function trials(){
 run=S.benchmark(+$('seed').value);
 const data=[['snapshot','Current reading only'],['zero','Forecast, no margin'],['forecast','SOLRUN, +2 units']];
 $('bars').innerHTML=data.map(([key,title])=>'<div class="barline"><span>'+title+'</span><div><i style="width:'+run.totals[key].returned+'%"></i></div><b>'+run.totals[key].returned+' / 100</b></div>').join('');
 $('metrics').querySelector('tbody').innerHTML=data.map(([k,title])=>{
 const z=run.totals[k];return '<tr class="'+(k==='forecast'?'good':'')+'"><td>'+title+'</td><td>'+z.returned+'</td><td>'+z.breach+'</td><td>'+z.hold+'</td><td>'+num(z.kg)+' kg</td><td>'+num(z.used)+' L</td></tr>'}).join('');
 caseId=run.seed===2026?57:null;inspect();
}
function inspect(){
 const filtered=run.rows.filter(r=>!$('misses').checked||r.forecast.status==='Breach');
 if(!filtered.some(r=>r.id===caseId))caseId=filtered[0]?.id;
 $('cases').innerHTML=filtered.map(r=>'<button data-trial="'+r.id+'" aria-pressed="'+(r.id===caseId)+'" class="'+(r.forecast.status==='Breach'?'bad':'')+'">'+String(r.id).padStart(2,'0')+'</button>').join('');
 q('[data-trial]').forEach(b=>b.onclick=()=>{caseId=+b.dataset.trial;showCase()});showCase();
}
function showCase(){
 if(!caseId){set('detail','No matching trials.');$('curvePanel').hidden=true;return}
 q('[data-trial]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.trial===caseId)));
 const r=run.rows[caseId-1],s=r.forecast,p=S.solve(r.c).best;
 $('detail').innerHTML='<h3>Mission '+r.id+' &nbsp; / &nbsp; <span class="'+(s.status==='Returned'?'good':'bad')+'">'+s.status+'</span></h3><p>Starting tank '+r.c.water+' L. Past readings were '+r.c.readings.join(', ')+'.</p>'+(p?'<p>SOLRUN chose '+s.route+' at '+s.time+'. At the '+s.gate+' checkpoint, the forecast was <b>'+p.wave.toFixed(2)+'</b> units and the simulation produced <b>'+s.actual.toFixed(2)+'</b>. The gate limit was 70.</p><p class="muted">Delivered '+s.kg+' kg. The current-reading rule delivered '+r.snapshot.kg+' kg. Both used the same future signal.</p>':'<p>No route met both constraints.</p>');
 $('curvePanel').hidden=!p;
 if(p)trialCurve();
}
// Replay only data available after scoring. The optimizer never sees the future samples.
function trialCurve(){
 const svg=$('curve'),w=svg.clientWidth,h=svg.clientHeight;
 if(!caseId||w<100||!run)return;
 const row=run.rows[caseId-1], {best,f}=S.solve(row.c);
 if(!best)return;
 set('curveTitle',best.name+' tremors');
 const pts=Array.from({length:best.cross},(_,i)=>({t:i+1,forecast:f.at(i+1)*best.factor,actual:row.truth[i+1]*best.factor}));
 const high=Math.ceil(Math.max(80,...pts.flatMap(p=>[p.forecast,p.actual]))/10)*10;
 const x=i=>33+i*(w-59)/(pts.length-1), y=v=>h-25-v*(h-45)/high;
 const label=(a,b,word,col='#b6bdc6',align='middle')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+align+'" font-size="12" fill="'+col+'">'+word+'</text>';
 let parts='<title>Simulated tremor units up to the checkpoint at '+at(best.cross)+'</title>';
 for(const k of [0,35,70,high]){
   const color=k===70?red:'#3b4146';
   parts+='<path d="M33 '+y(k)+'H'+(w-20)+'" stroke="'+color+'" stroke-dasharray="4 5"/>'+label(25,y(k)+4,k,k===70?red:'#b6bdc6','end');
 }
 for(const [key,col] of [['forecast',mint],['actual',orange]]){
   parts+='<polyline fill="none" stroke="'+col+'" stroke-width="2.6" points="'+pts.map((p,i)=>x(i)+','+y(p[key])).join(' ')+'"/>';
   parts+=pts.map((p,i)=>'<circle fill="'+col+'" cx="'+x(i)+'" cy="'+y(p[key])+'" r="3.2"/>').join('');
 }
 const every=Math.max(1,Math.ceil(46*(pts.length-1)/(w-59))), gap=(w-59)/(pts.length-1);
 for(const [i,p] of pts.entries()){
   if(i===0||((pts.length-1-i)%every===0&&i>=every)||i===pts.length-1)parts+=label(x(i),h-4,at(p.t));
   parts+='<rect role="button" tabindex="0" data-sample="'+i+'" aria-label="Read tremor values at '+at(p.t)+'" x="'+(x(i)-gap/2)+'" y="3" width="'+gap+'" height="'+(h-3)+'" fill="transparent"/>';
 }
 svg.innerHTML=parts+'<path id="guideLine" stroke="#fff9" stroke-dasharray="2 3" pointer-events="none"/>';
 function show(i){
   const p=pts[i];
   $('guideLine').setAttribute('d','M'+x(i)+' 8 V'+y(0));
   set('sample',at(p.t)+'   /   Forecast '+p.forecast.toFixed(2)+'   /   Simulation '+p.actual.toFixed(2));
 }
 for(const rect of svg.querySelectorAll('[data-sample]')){
   rect.onpointerenter=rect.onclick=rect.onfocus=()=>show(+rect.dataset.sample);
   rect.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();rect.onclick()}};
 }
 svg.onpointerleave=()=>show(pts.length-1);show(pts.length-1);
}
new ResizeObserver(trialCurve).observe($('curve'));
$('seed').onchange=trials;$('misses').onchange=inspect;
$('export').onclick=()=>{
 const url=URL.createObjectURL(new Blob([S.csv(run)],{type:'text/csv;charset=utf-8;'})),a=document.createElement('a');a.href=url;a.download='SOLRUN-trials-'+run.seed+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
};
const controls=[['water','Starting water',14,42,' L'],['reserve','Required reserve',4,18,' L'],['margin','Tremor margin',0,12,' units']];
$('edit').onclick=()=>{
 $('params').innerHTML=controls.map(([id,title,min,max,u])=>'<label><span class="row"><span>'+title+'</span><output id="out-'+id+'">'+scenario[id]+u+'</output></span><input id="in-'+id+'" type="range" value="'+scenario[id]+'" min="'+min+'" max="'+max+'"></label>').join('');
 controls.forEach(([id,title,min,max,u])=>{$('in-'+id).oninput=e=>$('out-'+id).value=e.target.value+u});
 $('history').innerHTML=scenario.readings.map((v,i)=>'<label>'+at(i-4)+'<input type="number" required min="0" max="99" step="1" value="'+v+'"></label>').join('');$('conditions').showModal();
};
$('tune').onsubmit=e=>{
 e.preventDefault();for(const [id] of controls)scenario[id]=+$('in-'+id).value;
 scenario.readings=q('#history input').map(el=>+el.value);
 $('preset').value='changed';$('conditions').close();chosen=null;
 cycle=S.solve({...scenario,water:scenario.water+credits()}).best?.cycles??0;update();
};
$('guide').onclick=()=>$('help').showModal();
q('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
function nav(){
 const current=['mission','water','trials'].includes(location.hash.slice(1))?location.hash.slice(1):'mission';
 stop();
 for(const a of q('nav a')){
   $(a.hash.slice(1)).hidden=current!==a.hash.slice(1);
   if(current===a.hash.slice(1))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
 if(current==='trials'&&!run)trials();
 if(current==='mission'){drawMap();graph()}
 window.scrollTo(0,0);
}
reset(0);nav();window.addEventListener('hashchange',nav);
new ResizeObserver(()=>{stop();drawMap();graph()}).observe($('terrain'));
})();
