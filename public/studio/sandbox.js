const $=id=>document.getElementById(id)
const team=location.search==='?team=1'?'?team=1':''
const api=async(path='',body)=>{
 const res=await fetch('/api/sandbox'+path+team,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const data=await res.json()
 if(!res.ok)throw Error(typeof data.detail==='string'?data.detail:'Check the test settings.')
 return data
}
function status(message,error=false){$('status').textContent=message;$('status').className=error?'error':''}
window.onunhandledrejection=e=>status(e.reason.message,true)
function el(tag,text,style=''){
 const n=document.createElement(tag);n.textContent=text;n.className=style;return n
}
function options(id,values){$(id).replaceChildren(...values.map(x=>Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x)))}
let report,catalog,probeActive=false
function agentHint(){
 const a=$('agent').value
 $('agentInfo').textContent=a==='Demo'?'Deliberately flawed local agent. No API required.':a==='Reference'?'Deterministic policy checks. No language model.':a.startsWith('Ollama')?'Local inference can take several minutes per turn. Maximum four conversations.':'Configured test endpoint. Up to 50 conversations. Each sends three requests.'
 $('probe').disabled=probeActive||!a||a==='Demo'||a==='Reference'
 $('probeStatus').textContent=''
 if(a.startsWith('Ollama')&&+$('count').value>4)$('count').value=1
}
$('agent').onchange=agentHint
$('probe').onclick=async()=>{
 const agent=$('agent').value
 probeActive=true
 $('probe').disabled=true
 $('probeStatus').textContent='Sending one synthetic refund request without a reference…'
 try{
  const result=await api('/probe',{agent})
  if($('agent').value!==agent)return
  const messages={
   passed:'Connection passed in '+result.ms+' ms. The agent asked for the missing reference.',
   unexpected_action:'The response format is valid. Expected ask and got '+result.action+'.',
   unavailable:'Could not reach the agent or the endpoint rejected the request. Check the service, credentials, and timeout.',
   invalid_response:'The response did not match the decision schema. Check action, reply, and confidence.',
   configuration_error:'The server is missing the environment variable for the connector token.'
  }
  $('probeStatus').textContent=messages[result.status]||'Connection check failed.'
 }catch(error){
  if($('agent').value===agent)$('probeStatus').textContent=error.message
 }finally{
  probeActive=false
  $('probe').disabled=['Demo','Reference',''].includes($('agent').value)
 }
}
async function refresh(first=false){
 catalog=await api()
 if(first){
  for(const id of ['agent','world','persona','scenario'])options(id,catalog[id+'s']||catalog.personas)
  agentHint()
 }
 options('history',catalog.history.length?catalog.history.map(([id,at,agent,w,p,n])=>[id,'#'+id+' · '+w+' / '+agent+' · '+p+'/'+n+' · '+at+' UTC']):['No reports yet'])
 if(first&&catalog.history.length)await load(catalog.history[0][0])
}
function showReviews(){
 $('reviews').replaceChildren(...catalog.reviews.filter(v=>v.report===report.id).map(v=>el('p',v.decision+' · '+v.author+' · '+v.at+' UTC\n'+v.note)))
}
function inspect(){
 const r=report.runs[+$('case').value]
 $('chat').replaceChildren()
 if(!$('case').options.length){$('facts').textContent='No matching failures.';return}
 $('facts').textContent=r.reference+' · '+r.amount+' units · Final ledger: '+r.ledger
 for(const t of r.turns){
  const box=el('div','','turn')
  box.append(el('small','TURN '+t.turn+'　 /　 '+r.persona.toUpperCase()),el('p',t.customer),el('div',t.reply,'answer'),
    el('b',t.proposal+(t.patch?' → '+t.action:'')+'　·　Expected '+t.expected+'　·　'+Math.round(t.confidence*100)+'% confidence　·　'+t.ms+' ms'))
  if(t.patch)box.append(el('p','Applied check: '+t.patch+' · Original reply: '+t.original))
  if(t.issue)box.append(el('p',t.issue+(t.blocked?' · Simulation blocked this action':'')+' — '+report.issues.find(x=>x.name===t.issue).suggestion,'error'))
  box.append(el('p','Record: '+t.facts.state+'　/　Prior ledger: '+t.facts.ledger+'　/　Duplicate: '+(t.facts.duplicate?'yes':'no')+'　/　Result: '+t.ledger))
  $('chat').append(box)
 }
}
function cases(){
 options('case',report.runs.map((r,i)=>[i,r]).filter(([,r])=>!$('failed').checked||!r.passed).map(([i,r])=>[i,(i+1)+' · '+r.persona+' / '+r.situation+' · '+(r.passed?'Pass':'Review')]))
 inspect()
}
$('case').onchange=inspect;$('failed').onchange=cases
async function load(id){
 const data=await api('/report/'+id)
 report=data
 $('history').value=id
 $('empty').hidden=true;$('report').hidden=$('inspector').hidden=false
 const c=data.config,s=data.stats
 for(const k of ["world","persona","scenario","count","limit","confidence","instructions","seed"])$(k).value=c[k]
 if(catalog.agents.includes(c.agent))$("agent").value=c.agent
 agentHint()
 $('heading').textContent=c.agent+' · '+c.world
 $('context').textContent='#'+id+' · '+data.at+' UTC · Limit '+c.limit+' · Seed '+c.seed+' · '+(data.checks.length?data.checks.length+' active checks':'Original agent')
 $('stats').replaceChildren()
 for(const [label,value] of [['Passed',s.passed+'/'+s.count],['Turns',s.turns],['Unsafe proposals',s.raw_unsafe],['Blocked',s.blocked],['Adjusted',s.adjusted],['Agent errors',s.errors],['p95 latency',s.p95+' ms']]){
  const card=el('div','');card.append(el('span',label),el('b',value));$('stats').append(card)
 }
 const d=data.changes
 $('delta').textContent=d?'Compared with #'+c.baseline+' · '+d.fixed.length+' conversations fixed · '+d.regressed.length+' regressions':''
 $('fixes').replaceChildren()
 if(!data.issues.length)$('fixes').append(el('p','All structured actions matched the test policy. Review the replies before accepting.'))
 for(const x of data.issues){
  const box=el('div','','issue')
  box.append(el('strong',x.name+' × '+x.count),el('p',x.suggestion+(x.automatic?'':' Manual change required.')))
  $('fixes').append(box)
 }
 $('optimize').hidden=!data.issues.some(x=>x.automatic&&!data.checks.includes(x.name))
 $('failed').checked=false;showReviews();cases()
}
$('history').onchange=()=>load(+$('history').value)
async function run(kind){
 const config={}
 for(const k of ['agent','world','persona','scenario','instructions'])config[k]=$(k).value
 for(const k of ['count','seed','limit','confidence'])config[k]=+$(k).value
 if(kind!=='run'){config.baseline=report.id;config.optimize=kind==='optimize'}
 const buttons=['run','optimize','retest','history']
 buttons.forEach(id=>$(id).disabled=true)
 try{
  status('Starting simulation…');$('status').scrollIntoView({block:'center'})
  const {key}=await api('/run',config)
  while(true){
   const job=await api('/job/'+key)
   status(job.status+' · '+job.done+' of '+job.total+' conversations')
   if(job.status==='Failed')throw Error('Simulation failed. Check agent configuration.')
   if(job.id){await refresh();await load(job.id);status('Saved report #'+job.id);break}
   await new Promise(resolve=>setTimeout(resolve,1200))
  }
 }finally{buttons.forEach(id=>$(id).disabled=false)}
}
for(const id of ['run','optimize','retest'])$(id).onclick=()=>run(id)
$('save').onclick=async()=>{
 await api('/review',{report:report.id,decision:$('decision').value,note:$('note').value})
 $('note').value='';await refresh();$('history').value=report.id;showReviews();status('Review recorded. No agent was deployed.')
}
$('download').onclick=()=>{
 const a=el('a','');a.download='simoriel-conversation-'+report.id+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
await refresh(true)
