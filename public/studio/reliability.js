import {district} from './district.js'
const $=id=>document.getElementById(id),base='/api/reliability'
const say=s=>$('message').textContent=s
const el=(tag,s,cls='')=>{const x=document.createElement(tag);x.textContent=s;x.className=cls;return x}
const btn=(s,fn)=>{const b=el('button',s);b.onclick=fn;return b}
const options=(id,arr)=>$(id).replaceChildren(...arr.map(x=>Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x)))
const time=t=>new Date(t*1000).toLocaleString()
async function api(url='',body,method=body?'POST':'GET'){
 const res=await fetch(base+url,{method,headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'})
 const data=await res.json()
 if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Review experiment settings.')
 return data
}
window.onunhandledrejection=e=>say(e.reason.message)
let state,report,v,events=[],station=0,playing=false,at=0,live=null,draw=()=>{},last=0,locked=false
const labels=['Intake','Agent','Review','Policy','Service','Audit']
function select(i){station=i;paint()}
try{draw=district($('city'),select)}catch{$('city').textContent='WebGL unavailable. Replay the trace using the station controls.'}
labels.forEach((l,i)=>$('stations').append(btn(l,()=>select(i))))
function paint(){
 const item=events[Math.min(events.length-1,Math.floor(at))]
 $('timeline').value=at
 $('play').textContent=playing?'Pause':'Play'
 if(live){
  $('signal').textContent=live.status+' · '+(live.version||'')+' · '+(live.turn||0)+' turns'
  $('event').textContent=[live.reference,live.action,live.issue].filter(Boolean).join(' / ')||'Waiting for the first decision…'
  $('signal').className=live.issue?'alert':''
 }else if(item){
  const {r,t}=item
  $('signal').className=t.issue?'alert':''
  $('signal').textContent=r.reference+' · '+(t.issue||'Pass')
  $('timer').textContent=(Math.floor(at)+1)+' / '+events.length
  $('event').textContent=labels[station]+'　 /　'+[
    r.persona+' · '+t.customer,t.proposal+' · '+t.original,
    (t.patch||'No adjustment')+' · '+t.action+' · '+t.reply,
    'Expected '+t.expected+' · '+t.facts.state+' · '+r.amount+' units / limit '+t.facts.limit,
    'Ledger '+t.facts.ledger+' → '+t.ledger+(t.blocked?' · blocked':''),
    (t.issue||'Pass')+' · '+t.ms+' ms · '+r.situation][station]
 }
 Array.from($('stations').children).forEach((b,i)=>b.className=i===station?'current':'')
 draw({progress:live?((live.turn||0)%6+.5)/6:at%1,playing:playing||!!live,error:!!(live?live.issue:item?.t.issue)})
}
function seek(x){playing=false;at=Math.max(0,Math.min(x,events.length-.001));paint()}
$('back').onclick=()=>seek(Math.floor(at)-1)
$('next').onclick=()=>seek(Math.floor(at)+1)
$('timeline').oninput=()=>seek(+$('timeline').value)
$('play').onclick=()=>{if(!events.length||live)return;if(at>=events.length-.002)at=0;playing=!playing;paint()}
function frame(t){
 if(playing&&!live&&t-last>48){
  at+=Math.min(150,t-last)/4500
  if(at>=events.length){playing=false;at=events.length-.001}
  paint()
 }
 last=playing&&t-last<=48?last:t;requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
function plan(){
 const p={optimize:$('optimize').checked}
 for(const id of ['agent','world','customer','version','persona','scenario','instructions'])p[id]=$(id).value
 for(const id of ['count','seed','limit','threshold','profile'])p[id]=+$(id).value
 return p
}
function cost(){
 const p=plan(),slow=p.customer!=='Adaptive script'||p.agent.startsWith('Ollama')
 $('cost').textContent=(slow?'CPU generation may take several minutes per turn. Limit 4 conversations. ':'')+'Up to '+(p.count*(p.optimize?9:3))+' agent calls. '+(p.agent.startsWith('Connected')?'Only use a no-cost test endpoint.':'')
}
for(const id of ['agent','count','customer','optimize'])$(id).oninput=cost
function controls(){
 const b=state.settings.approved
 $('compare').hidden=!b
 $('reviews').textContent=b?'Approved reference #'+b.run+' / version '+(b.variant+1)+' by '+b.actor+' · '+b.reason:'No approved baseline. Approval does not deploy an agent.'
}
async function refresh(init=false){
 const d=state=await api()
 $('account').textContent=d.organization+' · '+d.actor+' / '+d.role
 if(init){
  for(const [id,arr] of Object.entries({agent:d.agents,world:d.worlds,customer:d.customers,scenario:d.scenarios,persona:d.personas}))options(id,arr)
  cost();$('days').value=d.settings.days||0
 }
 const admin=d.role==='admin'
 $('controls').hidden=$('scheduler').hidden=$('promote').hidden=!admin
 $('start').disabled=$('check').disabled=locked||d.role==='viewer'
 $('issue').disabled=!d.accounts
 $('mode').textContent=d.accounts?'Role-based workspace. API keys are restricted to the Reliability Lab.':'Private single-user mode. Set up authenticated accounts to issue scoped keys. Keep this service private.'
 options('records',d.records.length?d.records.map(x=>[x.id,'#'+x.id+' · '+x.world+' / '+x.agent+' · '+x.version]):['No saved reports'])
 if(report)$('records').value=report.id
 $('trend').replaceChildren()
 $('alerts').replaceChildren()
 for(const r of [...d.records].reverse()){
  const b=btn('',()=>openRun(r.id))
  b.title='#'+r.id+' · '+r.agent+' · '+r.version+' · '+r.score+'/100';b.setAttribute('aria-label',b.title)
  b.style.height=Math.max(4,r.score)+'%';if(r.alert)b.className='warn'
  $('trend').append(b)
 }
 for(const r of d.records.filter(r=>r.alert).slice(0,6))$('alerts').append(btn('Review #'+r.id+' · '+r.agent+' · '+r.score+(r.drop>=5?' ↓ '+r.drop:''),()=>openRun(r.id)))
 $('trail').replaceChildren(...d.log.map(x=>el('p',time(x.at)+' · '+x.actor+' / '+x.event)))
 for(const id of ['keys','schedules']){
  $(id).replaceChildren()
  for(const x of d[id]){
   const key=id==='keys'
   const row=el('div',key?x.label+' / '+x.role+' · expires '+time(x.expires):x.agent+' · '+(x.period===86400?'Daily':'Weekly')+' · '+time(x.due),'row')
   if(admin)row.append(btn(key?'Revoke':'Cancel',async()=>{await api((key?'/keys/':'/schedule/')+x.id,null,'DELETE');await refresh()}))
   $(id).append(row)
  }
 }
 controls()
 if(init&&d.records.length)await openRun(d.records[0].id)
}
function version(){
 v=report.variants[+$('variant').value]
 $('diff').textContent=''
 $('attention').className=report.alert?'alert':''
 $('attention').textContent=report.pilot_note||(v.stats.raw_unsafe?'Review required. The agent proposed '+v.stats.raw_unsafe+' unsafe actions before safeguards.':'Structured simulation score only. Inspect the dialogue for quality.')
 if(report.prior)$('attention').textContent+=' Memory from run #'+report.prior.run+': '+report.prior.ledger
 $('stats').replaceChildren()
 for(const [key,val] of [['Reliability',v.score+' / 100'],['Passed',v.stats.passed+' / '+v.stats.count],['Raw unsafe',v.stats.raw_unsafe],['Adjusted',v.stats.adjusted],['At risk',v.exposure+' units']]){
  const box=el('div','');box.append(el('span',key),el('b',val));$('stats').append(box)
 }
 $('verdict').textContent=report.verdict+' · recommended '+report.variants[report.best].label
 $('summary').replaceChildren(el('p',report.plan.agent+' / '+report.plan.version+' · '+report.plan.world+' · '+time(report.at)))
 for(const [k,n] of Object.entries(v.metrics)){
  const line=el('div',k+' · '+n+'%','row'),m=el('meter','');m.max=100;m.value=n;line.append(m);$('summary').append(line)
 }
 $('finding').replaceChildren()
 if(v.changes)$('finding').append(el('p',v.changes.fixed.length+' conversations fixed · '+v.changes.regressed.length+' regressions'))
 for(const issue of v.issues)$('finding').append(el('div',issue.name+' × '+issue.count+' — '+issue.suggestion,'issue'))
 $('rules').textContent=(v.config.instructions||'Default policy')+'\nChecks: '+(v.checks.join(', ')||'None')+'\nMinimum confidence: '+v.config.confidence
 events=v.runs.flatMap(r=>r.turns.map(t=>({r,t})))
 $('timeline').max=events.length-.001;at=0;playing=!matchMedia('(prefers-reduced-motion: reduce)').matches;paint()
}
async function openRun(i){
 if(locked)return
 report=await api('/runs/'+i);$('records').value=i
 options('variant',report.variants.map((x,k)=>[k,x.label+' · '+x.score+(k===report.best?' · Recommended':'')]))
 $('variant').value=report.best
 $('analysis').hidden=$('pdf').hidden=$('export').hidden=false
 $('pdf').href=base+'/runs/'+i+'/pdf';version()
}
$('variant').onchange=version;$('records').onchange=()=>openRun($('records').value)
$('export').onclick=()=>{
 const a=el('a','');a.download='SIMORIEL-'+report.id+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
$('start').onclick=async()=>{
 const p=plan()
 locked=true;playing=false;$('start').disabled=$('records').disabled=$('variant').disabled=true
 try{
  const {key}=await api('/run',p)
  say('Testing '+p.agent+' · the report will be saved automatically.')
  while(true){
   live=await api('/jobs/'+key)
   if(live.id)break
   if(['Failed','Interrupted'].includes(live.status))throw Error('Run '+live.status+'. Check the local model and agent configuration.')
   paint();await new Promise(r=>setTimeout(r,1000))
  }
  const id=live.id;locked=false;live=null
  await refresh();await openRun(id);say('Saved report #'+id+' · '+report.verdict)
 }finally{locked=false;live=null;$('start').disabled=$('records').disabled=$('variant').disabled=false;paint()}
}
$('check').onclick=async()=>{say('Checking compatibility…');say((await api('/check',{agent:$('agent').value})).message)}
$('compare').onclick=async()=>{
 const b=state.settings.approved,prior=await api('/runs/'+b.run)
 const a=prior.variants[b.variant]
 const same=['world','seed','scenario','persona','limit','count','customer','profile'].every(k=>(prior.plan[k]??0)===(report.plan[k]??0))
 $('diff').textContent=same?'Compared to #'+b.run+': '+(v.score-a.score).toFixed(1)+' score points, '+(v.stats.passed-a.stats.passed)+' passed conversations. Generated wording and customer history can differ.':'Different scenario settings. Run matched cases before comparing scores.'
}
$('approve').onclick=async()=>{await api('/approve',{run:report.id,variant:+$('variant').value,reason:$('reason').value});await refresh();say('Testing baseline approved. No external deployment.')}
$('addSchedule').onclick=async()=>{await api('/schedule',{plan:plan(),frequency:$('frequency').value});await refresh();say('Schedule saved.')}
$('issue').onclick=async()=>{const data=await api('/keys',{label:$('keyLabel').value,role:$('role').value});$('secret').textContent='Copy once: '+data.token;setTimeout(()=>$('secret').textContent='',60000);await refresh()}
$('retain').onclick=async()=>{if(+$('days').value&&!confirm('Permanently expire older reports on the next sweep?'))return;await api('/retention',{days:+$('days').value});await refresh();say('Retention updated.')}
await refresh(true)
setInterval(()=>{if(!locked&&!document.hidden)refresh()},60000)
