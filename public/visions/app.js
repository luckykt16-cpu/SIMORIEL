import {engine} from './scenes.js'
const $=k=>document.getElementById(k)
const names=['Nova Weave','Circuit City','Ignition','Tidal']
const title=['Agent overview','Operations grid','Mission control','Performance atlas']
const scenes=['Particle field','Service routes','Execution core','Service routes']
const colors=['Violet filaments pulse with event volume.','A moving amber rooftop marks the current customer ID modulo 64.','The core brightens as event volume rises.','The orange roof marks the current customer ID modulo 64.']
let vis,idx=0,run,bins=[],elapsed=0,seconds=0,last=0,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,dirty=true,frameIndex=-1,seq=0
const nav=$('nav')
if(location.hash && location.pathname.includes("/visions/")) names.forEach((name,i)=>{
 const button=document.createElement('button')
 button.textContent='ABCD'[i]+'　'+name
 button.onclick=()=>location.hash='ABCD'[i]
 nav.append(button)
})
function theme(){
 idx=nav.children.length?Math.max(0,['A','B','C','D'].indexOf(location.hash.slice(1))):3
 document.body.className='ABCD'[idx]
 Array.from(nav.children).forEach((b,i)=>b.setAttribute('aria-pressed',i===idx))
 $('eyebrow').textContent=nav.children.length?'0'+(idx+1)+'   /   '+names[idx]:'Tidal   /   Circuit City'
 $('name').textContent=title[idx];$('scene').textContent=scenes[idx]+'   ·   REPLAY'
 $('description').textContent=colors[idx]+' Drag the scene to rotate.'
 if(run)rebuild()
}
window.onhashchange=theme;theme()
function rebuild(){
 vis?.select(idx,bins.map(x=>x/Math.max(...bins,1)))
 dirty=true;frameIndex=-1
}
function play(v){
 playing=v;$('play').textContent=v?'Ⅱ':'▶';$('play').ariaLabel=v?'Pause':'Play';dirty=true
}
play(playing)
function seek(v){seconds=v;dirty=true;play(false)}
$('play').onclick=()=>play(!playing)
$('seek').oninput=e=>seek(+e.target.value)
$('reset').onclick=()=>{vis?.reset();dirty=true}
$('zoom').onclick=()=>{vis?.zoom(.8);dirty=true}
$('out').onclick=()=>{vis?.zoom(1.25);dirty=true}
$('expand').onclick=()=>{
 const big=$('world').classList.toggle('big')
 $('expand').textContent=big?'×':'⛶';$('expand').ariaLabel=big?'Exit expanded scene':'Expand scene'
}
window.onkeydown=e=>{if(e.key==='Escape'&&$('world').classList.contains('big'))$('expand').click()}
function refresh(){
 const {events,seconds:duration}=run.result
 const j=Math.floor(seconds)
 if(frameIndex===j)return
 frameIndex=j
 const done=events.filter(e=>e[0]<=j)
 $('signal').textContent=done.length+' / '+events.length
 $('feed').replaceChildren(...done.slice(-10).reverse().map(([t,c,a,v])=>{
  const row=document.createElement('div');row.className='event'+(['Timeout','Retry'].includes(a)?' fail':'')
  row.innerHTML=`<time>${t}s</time><span></span><time>#${c}　$${v}</time>`
  row.querySelector('span').textContent=a;return row
 }))
 if(!done.length)$('feed').textContent='Waiting for first request…'
 const counts=[['Requests','Request'],['Reviews','Review'],['Payments','Payment'],['Timeouts','Timeout']].map(([l,k])=>[l,done.filter(e=>e[2]===k).length])
 $('counts').innerHTML=counts.map(([name,v])=>`<div class="stage">${name}<i style="width:${100*v/run.config.customers}%"></i><time>${v}</time></div>`).join('')
 $('timestamp').textContent=j+'s / '+duration+'s'
 Array.from($('bars').children).forEach((b,i)=>b.classList.toggle('lit',i<=j))
 $('legend').textContent=done.length?'#'+done.at(-1)[1]+'　/　'+done.at(-1)[2]:'Start of run'
}
function tick(now){
 requestAnimationFrame(tick)
 if(!run||now-last<32)return
 const dt=Math.min(.12,(now-last)/1000);last=now
 if(playing){
  elapsed+=dt;seconds=(seconds+dt*parseFloat($('speed').value))%(run.result.seconds+1)
 }
 $('seek').value=seconds;refresh()
 if(playing||dirty||rotating>0){
  vis?.frame(elapsed+1,bins[Math.floor(seconds)]/Math.max(...bins,1),run.result.events.findLast(e=>e[0]<=seconds)?.[1]||0)
  dirty=false;rotating--
 }
}
let rotating=0
$('stage').onpointermove=()=>rotating=24
new ResizeObserver(()=>dirty=true).observe($('stage'))
async function load(){
 const [project,id]=$('runs').value.split(':')
 const ticket=++seq
 const response=await fetch('/api/projects/'+project+'/runs?include='+id)
 const records=await response.json()
 if(ticket!==seq)return
 run=records.find(r=>r.id===+id)
 const r=run.result,n=run.config.customers
 seconds=r.seconds*.47;elapsed=0
 $('seek').max=r.seconds;$('end').textContent=r.seconds+'s'
 $('stats').innerHTML=[['Pass rate',(100-100*r.failed/n).toFixed(1)+'%'],['Customers',n],['Failures',r.failed],['Overpaid','$'+r.excess.toLocaleString('en-US')]].map(([l,v])=>`<div><time>${l}</time><strong>${v}</strong></div>`).join('')
 bins=Array(r.seconds+1).fill(0)
 r.events.forEach(e=>bins[e[0]]++)
 $('total').textContent=r.events.length+' events'
 $('bars').replaceChildren(...bins.map((v,i)=>{
  const b=document.createElement('button')
  b.style.height=3+v*97/Math.max(...bins,1)+'%'
  b.title=b.ariaLabel=i+'s · '+v+' events'
  b.onfocus=b.onpointerenter=()=>$('hover').textContent=b.title
  b.onclick=()=>seek(i)
  return b
 }))
 rebuild();refresh()
}
async function init(){
 try{vis=engine($('stage'))}catch{$('stage').innerHTML='<p style="padding:75px 30px">Enable WebGL 2 to display the 3D preview.</p>'}
 const saved=await (await fetch('/api/summary')).json()
 if(!saved.length){$('name').textContent='Save a Command Center run first';return}
 saved.forEach(r=>$('runs').add(new Option('#'+r.id+' · '+r.name+' / '+r.policy,r.project+':'+r.id)))
 $('runs').onchange=load
 await load();requestAnimationFrame(tick)
}
init().catch(e=>{$('name').textContent='Could not load this run';console.error(e)})
