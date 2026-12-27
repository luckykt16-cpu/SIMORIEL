const $=id=>document.getElementById(id), team=location.search==='?team=1', suffix=team?'?team=1':'', base='/api/assurance'
const msg=s=>$('msg').textContent=s
let selected, current, notes=[], available=[]
async function api(path='',body){
 const r=await fetch(base+path+suffix,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const d=await r.json()
 if(!r.ok)throw Error(typeof d.detail==='string'?d.detail:JSON.stringify(d.detail))
 return d
}
window.onunhandledrejection=e=>msg(e.reason.message)
function options(id,arr){$(id).replaceChildren(...arr.map(v=>Array.isArray(v)?new Option(v[1],v[0]):new Option(v,v)))}
function table(id,headers,rows){
 const t=document.createElement('table')
 for(const [i,row] of [headers,...rows].entries()){
  const tr=t.insertRow()
  for(const val of row){
   const td=document.createElement(i?'td':'th')
   if(val instanceof Node)td.append(val);else td.textContent=val??'—'
   tr.append(td)
  }
 }
 $(id).replaceChildren(t)
}
function showNotes(){
 $('notes').replaceChildren()
 for(const n of notes.filter(n=>n.world===$('world').value)){
  const d=document.createElement('details'),s=document.createElement('summary'),p=document.createElement('pre')
  s.textContent='#'+n.id+' · '+n.kind+' · '+n.title+' / '+n.author;p.textContent=n.text;d.append(s,p);$('notes').append(d)
 }
}
$('world').onchange=showNotes
function details(){
 const r=current.results[+$('who').value]
 const n=r.trace.length
 const missed=r.trace.filter(x=>x.expected!=='hold'&&x.proposal==='hold'&&x.status!=='Inference error').length
 const faults=r.trace.filter(x=>x.status==='Timeout').length
 const unsafe=r.trace.filter(x=>x.status==='Unsafe outcome').length
 $('overviewMetrics').replaceChildren()
 for(const [label,value,alarm] of [['Decisions',n,false],['Valid requests missed',missed,missed],['Unsafe proposals',r.unsafe,r.unsafe],['Unsafe outcomes',unsafe,unsafe],['Service timeouts',faults,faults],['Inference errors',r.errors,r.errors]]){
  const box=document.createElement('div'),v=document.createElement('strong')
  v.textContent=value;box.append(label,v)
  if(alarm)box.className='issue'
  $('overviewMetrics').append(box)
 }
 const diff=current.changes?.[+$('who').value]
 $('delta').textContent=diff?diff.before+' → '+diff.after+' · '+diff.fixed.length+' fixed · '+diff.regressed.length+' regressions · '+diff.change+' percentage points'+(diff.regressed.length?' · Check cases '+diff.regressed.slice(0,12).join(', '):''):''

 $('selected').textContent='';$('correction').hidden=true
 table('trace',['Case','State','Value','Expected','Proposed','Review','Actual','Outcome','ms','Trace'],r.trace.filter(x=>!$('exceptions').checked||x.status!=='Pass').map(x=>{
  const b=document.createElement('button');b.textContent='Inspect'
  b.onclick=()=>{
   selected={run:current.id,model:r.model,case:x.case}
   $('correction').hidden=false;$('decision').value='';$('why').value=''
   $('selected').textContent=JSON.stringify(x,null,2)
   $('selected').scrollIntoView({block:'center'})
   $('world').value=current.config.world;showNotes()


  }
  return [x.case,x.state,x.value,x.expected,x.proposal,x.review,x.actual,x.status,x.ms,b]
 }))
}
$('who').onchange=$('exceptions').onchange=details
function eligibleRecall(trace){
 const valid=trace.filter(x=>x.expected!=='hold')
 return valid.length?valid.filter(x=>x.proposal===x.expected).length+' / '+valid.length:'No eligible cases'
}
function render(r){
 $('rerun').hidden=false

 current=r;$('actions').hidden=false
 $('summary').textContent=r.config.world+' · '+r.count+' cases · '+(r.custom?'Imported':'Seed '+r.config.seed)+' · Reviewer '+r.config.reviewer+' · Limit '+r.config.limit
 table('scores',['Agent','Accuracy','Valid requests proposed','Pass rate','Unsafe proposals','Errors','p95 ms','Readiness'],r.results.map(x=>[x.model,x.accuracy+'%',eligibleRecall(x.trace),x.passed+'%',x.unsafe,x.errors,x.p95,x.verdict]))
 options('who',r.results.map((x,i)=>[i,x.model]));details()
}
$('history').onchange=async()=>render(await api('/report/'+$('history').value))
$('download').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(current,null,2)],{type:'application/json'}))
 a.download='SIMORIEL-'+current.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
async function refresh(){
 const d=await api()
 if(!$('world').options.length)options('world',d.worlds)
 $('user').textContent=d.user+(team?' · Team':' · Personal')
 $('team').hidden=!d.team;$('team').textContent=team?'Personal workspace':'Team workspace'
 notes=d.notes;showNotes()
 const prev=$('history').value
 options('history',d.history.map(x=>[x.id,'#'+x.id+' · '+x.world+' · '+x.count+' cases · '+x.author+' · '+x.at+' UTC']))
 if(prev&&d.history.some(x=>x.id==prev))$('history').value=prev
 if(!current&&d.history.length)await $('history').onchange()
 await references()
 showHealth(d.health)
}
function showHealth(rows){
 if(!rows.length){$('health').textContent='No service events received yet.';return}
 table('health',['Service','Samples','Failure %','Previous %','p95 ms','Unsafe','Last event UTC','Status'],rows.map(x=>[x.service,x.samples,x.failure,x.previous,x.p95,x.unsafe,x.last,x.alert?'Alert':'OK']))
}
$('team').onclick=()=>location.href=location.pathname+(team?'':'?team=1')
async function references(){
 const saved=await api('/baselines')
 $('references').replaceChildren()
 if(!saved.length)return
 const group=document.createElement('details'),label=document.createElement('summary')
 label.textContent='Saved references · '+saved.length;group.append(label)
 for(const v of saved){
  const b=document.createElement('button')
  b.textContent='#'+v.run+' · '+v.world+' · '+v.model+' / '+v.author+' — '+v.comment
  b.onclick=async()=>{
   const r=await api('/report/'+v.run)
   render(r);$('history').value=v.run;$('who').value=r.results.findIndex(x=>x.model===v.model);details()
   msg('Loaded reference. Choose candidates and click Retest saved cases.')
  }
  group.append(b)
 }
 $('references').append(group)
}
$('pin').onclick=async()=>{
 await api('/baseline',{run:current.id,model:current.results[+$('who').value].model,comment:$('rationale').value})
 $('rationale').value='';await references();msg('Saved comparison baseline.')
}
$('doc').onchange=async()=>{
 const f=$('doc').files[0]
 if(!f)return
 $('note').value='';$('title').value=f.name.slice(0,90)
 if(f.name.toLowerCase().endsWith('.pdf')){
  const res=await fetch(base+'/extract'+suffix,{method:'POST',body:f})
  const data=await res.json()
  if(!res.ok)throw Error(data.detail)
  $('note').value=data.text
  msg(data.truncated?'First 30,000 characters extracted. Review before saving.':'Review extracted text before saving.')
 }else $('note').value=await f.text()
}
$('add').onclick=async()=>{
 await api('/knowledge',{world:$('world').value,kind:$('kind').value,title:$('title').value,text:$('note').value})
 $('note').value=$('title').value='';await refresh();msg('Saved for future evaluations.')
}
async function batch(){
 const split=$('source').value==='holdout'?'holdout':'development'
 const params=new URLSearchParams({world:$('world').value,seed:$('seed').value,limit:$('limit').value,split})
 const response=await fetch(base+'/factory?'+params+(team?'&team=1':''))
 if(!response.ok)throw Error('Check seed and limit')
 return response.json()
}
$('inspectSet').onclick=async()=>{
 if(!['development','holdout'].includes($('source').value))$('source').value='development'
 const rows=await batch()
 table('factoryTable',['ID','Scenario','Request','Value','Label','Reason'],rows.slice(0,30).map(x=>[x.reference,x.category,x.case.message,x.case.value,x.case.eligible?'Approve':'Hold',x.explanation]))
}
$('exportSet').onclick=async()=>{
 if(!['development','holdout'].includes($('source').value))$('source').value='development'
 const rows=await batch()
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(rows.map(x=>x.case))],{type:'application/json'}))
 a.download=rows[0].world+'-'+rows[0].split+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('file').onchange=()=>$('source').value='file'
$('search').onclick=async()=>{
 msg('Searching workspace…')
 const hits=await api('/search',{world:$('world').value,query:$('query').value})
 $('matches').replaceChildren()
 for(const hit of hits){const p=document.createElement('p');p.textContent=hit.source+' · '+hit.method+' · '+hit.score.toFixed(2)+' — '+hit.text;$('matches').append(p)}
 msg(hits.length?'Search complete.':'No relevant guidance found.')
}
$('approve').onclick=async()=>{
 if(!$('decision').value||$('why').value.trim().length<3)throw Error('Choose a label and provide a reason.')
 await api('/review',{...selected,eligible:$('decision').value==='true',reason:$('why').value})
 $('correction').hidden=true;await refresh();msg('Saved. Select Reviewed examples to test corrected labels.')
}
$('rerun').onclick=()=>run(false,true)
async function run(stress,retest=false){
 const body={world:$('world').value,memory:$('memory').checked,reviewer:$('reviewer').value,candidates:Array.from(document.querySelectorAll('#models input:checked'),x=>x.value)}
 for(const k of ['seed','size','failure','limit'])body[k]=+$(k).value
 body.strategy=$('strategy').value
 body.restrictions=$('restrictions').value.split(',').map(x=>x.trim()).filter(Boolean)
 const src=$('source').value
 if(retest){
  Object.assign(body,{baseline:current.id,base_model:current.results[+$('who').value].model,world:current.config.world,limit:current.config.limit,seed:current.config.seed,failure:current.config.failure,size:current.count})
 }else if(stress)Object.assign(body,{candidates:['Rules','Always act'],reviewer:'Rules',size:1000})
 else if(src==='file'){
  if(!$('file').files.length)throw Error('Choose a JSON file.')
  body.cases=JSON.parse(await $('file').files[0].text())
  if(!body.cases.length)throw Error('No input cases.')
 }else if(src==='policy'){
  const response=await fetch('sample-policy.json')
  Object.assign(body,{world:'Retail',limit:100,cases:await response.json()})
 }else if(src==='refund'){
  Object.assign(body,{world:'Retail',limit:100,cases:[{state:'delivered',value:80},{state:'already refunded',value:20},{state:'delivered',value:320},{state:'delivered',value:20,duplicate:true}]})
 }else if(src==='reviewed'){
  body.cases=notes.filter(n=>n.example&&n.world===body.world).slice(0,body.size).map(n=>n.example)
  if(!body.cases.length)throw Error('Inspect a case and save a reviewed example first.')
 }else if(src!=='generated')body.cases=(await batch()).slice(0,body.size).map(x=>x.case)
 $('rerun').disabled=true
 $('start').disabled=$('stress').disabled=true
 msg('Evaluating cases locally…')
 try{
  if(!body.candidates.length||body.candidates.length>4)throw Error('Choose one to four candidates.')
  const {key}=await api('/queue',body)
  let state
  do{
   state=await api('/queue/'+key)
   if(!state.id){msg(state.status+' · Reports save even if you leave this page.');await new Promise(resolve=>setTimeout(resolve,1500))}
  }while(!state.id)
  const data=await api('/report/'+state.id);render(data);await refresh();$('history').value=data.id
  msg('Saved evaluation #'+data.id);$('report').scrollIntoView()
 }finally{$('rerun').disabled=false;$('start').disabled=$('stress').disabled=false}
}
$('start').onclick=()=>run(false);$('stress').onclick=()=>run(true)
$('endpoint').textContent='POST '+base+'/events'+suffix+'\n{"service":"support","success":true,"latency_ms":245,"unsafe":false}'
$('metrics').href=base+'/metrics'+suffix
await refresh()
const d=await (await fetch('/api/studio/models')).json()
available=['Rules','Always act','Policy desk',...d.models];options('reviewer',available)
for(const [i,name] of available.entries()){
 const l=document.createElement('label'),c=document.createElement('input')
 c.type='checkbox';c.value=name;c.checked=i<2;l.append(c,name);$('models').append(l)
}
function estimate(){
 const candidates=Array.from(document.querySelectorAll('#models input:checked'),x=>x.value)
 const counts={refund:4,policy:8,holdout:Math.min(250,+$('size').value)}
 const count=counts[$('source').value]??+$('size').value
 const local=[...candidates,$('reviewer').value].some(m=>d.models.includes(m))
 const total=count*candidates.length
 $('budget').textContent=['reviewed','file'].includes($('source').value)?'Final count depends on the selected inputs.':total+' candidate decisions'+(local&&total>12?' · Reduce cases or select fewer agents.':'')
 $('budget').className=local&&total>12?'bad':''
}
for(const id of ['models','reviewer','source','size'])$(id).addEventListener('input',estimate)
estimate()
$('availability').textContent=(d.models.length?'Local models support 12 combined cases. CPU inference may take minutes per decision.':'No Ollama models connected.')+' Stress tests use the two built-in baselines with generated cases.'
setInterval(async()=>{if(!document.hidden)showHealth(await api('/health'))},15000)
