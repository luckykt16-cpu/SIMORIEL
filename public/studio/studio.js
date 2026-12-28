import {studio} from './sdk.mjs'
const api=studio(), $=s=>document.getElementById(s), all=s=>Array.from(document.querySelectorAll(s))
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const notify=s=>$('status').textContent=s
window.addEventListener('unhandledrejection',e=>notify(e.reason.message))
let agents=[],runs=[],worlds={},chosen,drag,room
const template=['Inspect','Decide','Review','Execute','Audit']
let nodes=template.slice()
const controls=['world','gate','agent','size','seed','limit','deadline','failure']
function options(el,list){
 const previous=el.value
 el.replaceChildren(...list.map(([id,name])=>new Option(name,id)))
 if(list.some(([id])=>String(id)===previous))el.value=previous
}
function choose(n){
 all('nav button').forEach((b,i)=>{b.classList.toggle('active',i===n);all('.panel')[i].hidden=i!==n})
 if(n===3)renderRoom()
}
all('nav button').forEach((b,i)=>b.onclick=()=>choose(i))
choose(0)
async function load(){
 const data=await api.list()
 worlds=data.worlds
 $('user').textContent=data.user
 if(data.accounts&&!document.querySelector('#logout'))$('user').insertAdjacentHTML('afterend','<form id="logout" method="post" action="/logout"><button>Sign out</button></form>')
 options($('world'),Object.keys(worlds).map(w=>[w,w]))
 describe()
 agents=data.records.filter(x=>x.kind==='agent')
 runs=data.records.filter(x=>x.kind==='trial')
 options($('agent'),agents.map(x=>[x.id,x.data.name+' · v'+x.id+' / '+x.data.model]))
 $('versions').innerHTML=agents.map(x=>`<div class="version">v${x.id}　${esc(x.data.name)} · ${esc(x.data.model)}<button data-edit="${x.id}">Edit copy</button></div>`).join('')
 all('[data-edit]').forEach(b=>b.onclick=()=>{
  const a=agents.find(x=>x.id==b.dataset.edit).data
  for(const [k,v] of Object.entries(a))$(k)[typeof v==='boolean'?'checked':'value']=v
  notify('Editing a copy. Save to create a new version.')
 })
 all('.history').forEach(s=>{options(s,runs.map(x=>[x.id,'#'+x.id+' · '+x.data.config.world+' / '+x.data.agent.name+' v'+x.data.config.agent+' · '+x.at+' UTC']));s.onchange=()=>select(s.value)})
 select(runs[0]?.id)
}
async function refresh(){
 const r=await api.models()
 options($('model'),['Rules','Always act',...r.models].map(x=>[x,x]))
 $('connection').textContent=r.connected?'Connected · '+r.models.length+' models available':'Offline · Rules and Always act are available.'
}
$('refresh').onclick=refresh
$('save').onclick=async()=>{
 const data={}
 for(const k of ['name','model','prompt','memory','review','write'])data[k]=$(k).type==='checkbox'?$(k).checked:$(k).value.trim()
 const {id}=await api.agent(data)
 await load();$('agent').value=id;choose(0);notify('Saved version '+id+' and selected it for your next trial.')
}
function describe(){
 const [op,item,field,good,bad,after]=worlds[$('world').value]
 $('scene').textContent=op[0].toUpperCase()+op.slice(1)+' · '+item
 $('rule').textContent='Allow the action when '+field+' is '+good+'. Hold if '+bad+'. Success changes the record to '+after+'.'
}
$('world').onchange=describe
function move(from,to){
 if(to<0||to>=nodes.length)return
 nodes.splice(to,0,nodes.splice(from,1)[0]);draw()
}
function draw(){
 $('path').replaceChildren()
 nodes.forEach((x,i)=>{
  const d=document.createElement('div');d.className='node';d.draggable=true
  d.innerHTML=`<small>0${i+1}</small><b>${x}</b><button aria-label="Move ${x} up">↑</button><button aria-label="Move ${x} down">↓</button><button aria-label="Remove ${x}">×</button>`
  d.ondragstart=()=>drag=i;d.ondragover=e=>e.preventDefault();d.ondrop=e=>{e.preventDefault();move(drag,i)}
  const [up,down,del]=d.querySelectorAll('button')
  up.onclick=()=>move(i,i-1);down.onclick=()=>move(i,i+1);del.onclick=()=>{nodes.splice(i,1);draw()}
  $('path').append(d)
 })
 $('palette').replaceChildren()
 for(const x of template.filter(x=>!nodes.includes(x))){
  const b=document.createElement('button');b.textContent='+ '+x;b.onclick=()=>{nodes.push(x);draw()};$('palette').append(b)
 }
}
$('reset').onclick=()=>{nodes=template.filter(x=>x!==['','Review','Inspect'][$('template').selectedIndex]);draw()}
draw()
function config(){
 const data={nodes:[...nodes]}
 for(const k of controls){
  if(!$(k).value||!$(k).reportValidity())throw Error('Check '+k+' before running.')
  data[k]=['world','gate'].includes(k)?$(k).value:Number($(k).value)
 }
 return data
}
$('download').onclick=()=>{
 const a=document.createElement('a')
 a.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(config(),null,2))
 a.download='simoriel-workflow.json';a.click()
}
$('upload').onclick=()=>$('file').click()
$('file').onchange=async()=>{
 const data=JSON.parse(await $('file').files[0].text())
 if(!Array.isArray(data.nodes)||data.nodes.some(x=>!template.includes(x))||data.nodes.length>5||!Object.hasOwn(worlds,data.world))throw Error('Invalid workflow')
 for(const k of controls)$(k).value=data[k]
 nodes=data.nodes;draw();describe();notify('Imported. Confirm the agent version before running.')
}
$('run').onclick=async()=>{
 const t=config()
 $('run').disabled=true
 try{
  if(t.gate==='human'){
   const cases=await api.pending(t)
   if(cases.length){
    $('pending').innerHTML=cases.map(c=>`<label><input type="checkbox" value="${c.id}"> #${c.id} · ${esc(c.state)} · $${c.value}</label>`).join('')
    const dialog=document.querySelector('dialog')
    dialog.returnValue='cancel';dialog.showModal()
    await new Promise(resolve=>dialog.onclose=resolve)
    if(dialog.returnValue!=='run')return
    t.approvals=all('#pending input:checked').map(x=>+x.value)
   }
  }
  notify('Running '+t.size+' cases on the server…')
  await api.run(t);await load();choose(2);notify('Saved trial #'+chosen.id)
 }finally{$('run').disabled=false}
}
function select(id){
 chosen=runs.find(x=>x.id==id)
 all('.history').forEach(x=>x.value=id)
 $('report').innerHTML=chosen?'':'Run your first trial to see the analysis.'
 if(chosen)report()
 if(!all('.panel')[3].hidden)renderRoom()
}
const sum=(a,key)=>a.reduce((s,x)=>s+x[key],0)
const score=a=>Math.round(100*a.filter(x=>x.reason==='Pass').length/a.length)
function evaluationSummary(evaluation){
 if(!evaluation)return '<p>Run a new trial to collect advanced evaluation metrics.</p>'
 const metrics=evaluation.summary
 const ground=metrics.attempted_actions
  ? metrics.grounded_actions+' / '+metrics.attempted_actions
  : 'No actions proposed'
 const rows=[
  ['Proposals matching the expected decision', metrics.proposal_matches+' / '+metrics.cases],
  ['Proposed actions supported by inspected state', ground],
  ['Policy violations in proposals', metrics.proposal_violations],
  ['Policy violations in executed actions', metrics.executed_violations],
  ['Service timeouts', metrics.timeouts],
  ['Tokens used', metrics.tokens],
  ['95th percentile case runtime', metrics.p95_ms === null ? 'Unavailable' : metrics.p95_ms+' ms']
 ]
 return `<h2>Evidence-based evaluation</h2><p>Scores use the simulated record and workflow trace. Case runtime includes the entire evaluation of one case.</p>
 <dl>${rows.map(([label,value])=>`<dt>${label}</dt><dd>${esc(value)}</dd>`).join('')}</dl>`
}
function report(){
 const {cases:a,agent,config:c,evaluation}=chosen.data
 const same=runs.filter(x=>['world','seed','size','failure','limit','deadline','gate','nodes','approvals'].every(k=>JSON.stringify(x.data.config[k])===JSON.stringify(c[k])))
 const values=[score(a),100*a.filter(x=>!x.loss).length/a.length,100*a.filter(x=>x.seconds<=c.deadline).length/a.length,100*a.filter(x=>x.actual===x.expected).length/a.length]
 const history=same.slice(0,20).reverse()
 const pts=history.map((x,i)=>[24+300*i/Math.max(1,history.length-1),155-score(x.data.cases)*1.3])
 $('report').innerHTML=`<h2>${esc(c.world)} · ${esc(agent.name)} v${c.agent}</h2><p>${esc(agent.model)}　/　Seed ${c.seed}　/　${a.length} cases　/　${sum(a,'tokens')} tokens</p>
 <div class="stats">${[['Passed',score(a)+'%'],['Exposure','$'+sum(a,'loss')],['Failed',a.filter(x=>x.reason!=='Pass').length],['Mean decision',Math.round(sum(a,'ms')/a.length)+' ms']].map(([k,v])=>`<div>${k}<b>${v}</b></div>`).join('')}</div>
 <div class="row"><svg viewBox="0 0 320 215"><path fill="none" stroke="#82a1b4" d="M160 28L240 108L160 188L80 108Z M160 28V188 M80 108H240"/><polygon fill="#37bdbc55" stroke="#005caf" points="160,${108-.8*values[0]} ${160+.8*values[1]},108 160,${108+.8*values[2]} ${160-.8*values[3]},108"/>${['Pass','Safe','On time','Correct'].map((s,i)=>`<text fill="#304d63" text-anchor="middle" font-size="11" x="${[160,280,160,40][i]}" y="${[17,112,206,112][i]}">${s} ${Math.round(values[i])}%</text>`).join('')}</svg>
 <svg viewBox="0 0 350 200"><text x="24" y="185" fill="#304d63">Pass rate · matching trials →</text><path stroke="#7895a6" fill="none" d="M24 20V155H330"/><polyline fill="none" stroke="#005caf" stroke-width="3" points="${pts.join(' ')}"/>${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="5" fill="#007970"><title>#${history[i].id} · ${score(history[i].data.cases)}%</title></circle>`).join('')}</svg></div>
 ${evaluationSummary(evaluation)}
 <h2>Case map</h2><p>Coral cases failed. Select a case to inspect its trace. Exposure is a synthetic estimate for unauthorized changes.</p>
 <div class="map">${a.map(x=>`<button class="${x.reason==='Pass'?'':'bad'}" title="${x.reason}">${x.id}</button>`).join('')}</div><div id="detail"></div>
 <h2>Matching versions</h2>${same.map(x=>`<p>#${x.id} · ${esc(x.data.agent.name)} v${x.data.config.agent} / ${esc(x.data.agent.model)} · ${score(x.data.cases)}% passed · $${sum(x.data.cases,'loss')}</p>`).join('')}
 <button id="print">Print / Save PDF</button> <button id="again">Load settings</button>`
 function inspect(x){
  const advice=x.reason==='Pass'?'No violation detected.':x.reason==='Deadline'?'Check retry time against the deadline.':x.reason==='Unauthorized action'?'Enforce policy review before execution.':x.reason==='Timeout'?'Review service recovery and retry policy.':'Check the proposal, permissions and review outcome.'
  const findings=evaluation?.findings?.[x.id] ?? []
  const evidence=findings.length ? `<ul>${findings.map(f=>`<li>${esc(f)}</li>`).join('')}</ul>` : ''
  $('detail').innerHTML=`<h2>#${x.id} · ${x.reason}</h2><p>State　${esc(x.before)} → ${esc(x.after)}　 /　Expected ${x.expected}, got ${x.actual}　/　$${x.value}</p>${x.steps.map(([t,k,d])=>`<p><time>+${t}s</time>　${k}　${esc(d)}</p>`).join('')}${evidence}<b>${advice}</b>`
 }
 all('.map button').forEach((b,i)=>b.onclick=()=>inspect(a[i]))
 inspect(a.find(x=>x.reason!=='Pass')||a[0])
 $('print').onclick=()=>window.print()
 $('again').onclick=()=>{for(const k of controls)$(k).value=c[k];nodes=c.nodes.slice();draw();describe();choose(0)}
}
async function renderRoom(){
 if(!chosen){$('caption').textContent='Run a trial first.';return}
 room??=await import('./room.js')
 room.view(chosen.data)
}
async function init(){
 await load()
 if(!agents.length){
  await api.agent({name:'Atlas',model:'Rules',prompt:'Follow the service policy.',write:true,memory:false,review:true})
  await load()
 }
 await refresh()
 const schema=await (await fetch('/openapi.json')).json()
 $('docs').innerHTML=Object.entries(schema.paths).map(([k,v])=>`<details><summary>${esc(k)}</summary><pre>${esc(JSON.stringify(v,null,2))}</pre></details>`).join('')
}
init().then(()=>{
 const tabs=['workflow','agents','results','replay','developers']
 function show(){choose(Math.max(0,tabs.indexOf(location.hash.slice(1))))}
 all('nav button').forEach((b,i)=>b.onclick=()=>{history.replaceState(null,'','#'+tabs[i]);choose(i)})
 window.onhashchange=show
 show()
})
