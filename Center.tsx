import {useEffect,useState,useRef,createElement} from 'react'
import {LayoutDashboard,Folder,Activity,Bot,History,Settings,PanelLeft,Expand,Minimize,Hexagon} from 'lucide-react'
import {Run,Report} from './Report'
type Project={id:number,name:string}
type Summary={id:number,name:string,project:number,policy:string,customers:number,failed:number,excess:number,created:string}
type Event=[number,number,string,number,string,number,number]
const agents=['retry','verify','local','team']
const names=['Automatic retry','Ledger check','Local ML','ML + reviewer']
const titles=['Overview','Projects','Live monitor','Agents','History','Settings']
const icons=[LayoutDashboard,Folder,Activity,Bot,History,Settings]
const labels=['Customers','Support','Reviewer','Gateway','Ledger','Inbox']
const node:Record<string,number>={Request:0,Resolve:1,Review:2,Payment:3,Timeout:3,Retry:3,Verify:4,Reply:5}
function Graph({events,active}:{events:Event[],active:boolean}){
 const [inspect,pick]=useState(-1)
 const latest=events.slice(-5).map(e=>node[e[2]])
 return <div className="network">
 <svg viewBox="0 0 600 340" preserveAspectRatio="none">{labels.map((l,i)=>{
 const x=[100,300,500,500,300,100][i],y=[80,48,80,260,292,260][i]
 return <g key={l}><path d={`M300 170 L${x} ${y}`} stroke={latest.includes(i)?'#005caf':'#84b4c9'} strokeDasharray="5 4"/>
 {active&&latest.includes(i)&&<circle r="4" fill="#007877"><animateMotion dur=".8s" repeatCount="indefinite" path={`M300 170 L${x} ${y}`}/></circle>}</g>})}</svg>
 {createElement("helix-core")}
 {labels.map((name,i)=><button key={name} className={latest.includes(i)?'hot':''} onClick={()=>pick(i===inspect?-1:i)} style={{left:[16,50,84,84,50,16][i]+'%',top:[23,13,23,77,87,77][i]+'%'}}>{name}<strong>{events.filter(e=>node[e[2]]===i).length}</strong></button>)}
 {inspect>=0&&<button className="inspect" onClick={()=>pick(-1)}>{labels[inspect]} · {events.filter(e=>node[e[2]]===inspect).slice(-3).map(e=>'#'+e[1]+' '+e[2]).join(' / ')||'Waiting for events'} ×</button>}
 </div>
}
export default function Center({rows,children}:{rows:Project[],children:React.ReactNode}){
 const [page,go]=useState(0),[mini,fold]=useState(false),[wide,expand]=useState(false)
 const [stats,update]=useState<Summary[]>([]),[query,search]=useState('')
 const [id,choose]=useState(0),[policy,agent]=useState('team'),[mode,scenario]=useState('mixed')
 const [n,count]=useState(100),[seed,randomize]=useState(42),[rate,timeout]=useState(15)
 const [events,add]=useState<Event[]>([]),[status,setStatus]=useState('Ready'),[token,key]=useState(''),[speed,pace]=useState(1)
 const [run,select]=useState<Run>(),[runs,store]=useState<Run[]>([]),[error,warn]=useState('')
 const [saved,mark]=useState(0)
 const active=['Connecting','Running','Paused'].includes(status)
 const project=rows.some(p=>p.id===id)?id:rows[0]?.id
 useEffect(()=>{if(!active){add([]);mark(0);setStatus("Ready")}},[project,policy,mode])
 const searchBox=useRef<HTMLInputElement>(null)
 async function load(){
  try{const res=await fetch('/api/summary');if(!res.ok)throw Error();update(await res.json())}catch{warn('Could not load workspace statistics.')}
 }
 useEffect(()=>{void load();window.addEventListener('saved',load);return()=>window.removeEventListener('saved',load)},[rows])
 useEffect(()=>{
  fold(localStorage.compact==='true')
  if(agents.includes(localStorage.agent))agent(localStorage.agent)
  function keys(e:KeyboardEvent){
   if(e.key==='Escape')expand(false)
   if((e.ctrlKey||e.metaKey)&&e.key==='k'){e.preventDefault();searchBox.current?.focus()}
  }
  window.addEventListener('keydown',keys);return()=>window.removeEventListener('keydown',keys)
 },[])
 function navigate(i:number){go(i);expand(false);select(undefined);search('');warn('');window.scrollTo(0,0)}
 async function openRun(pid:number,rid:number){
  try{
   const res=await fetch('/api/projects/'+pid+'/runs?include='+rid)
   const data:Run[]=await res.json()
   if(!data.some(x=>x.id===rid))throw Error()
   navigate(4);store(data);select(data.find(x=>x.id===rid))
  }catch{warn('Run unavailable. Refresh history.')}
 }
 async function start(){
  setStatus('Connecting');add([]);mark(0);pace(1);key('');warn('')
  try{
   const response=await fetch('/api/projects/'+project+'/live',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({customers:n,timeout:rate,seed,policy,mode})})
   if(!response.ok||!response.body)throw Error()
   const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
   let pending=''
   while(true){
    const {done,value}=await reader.read()
    if(done){setStatus('Stopped');return}
    pending+=value
    const lines=pending.split('\n');pending=lines.pop()!
    for(const line of lines){
     const frame=JSON.parse(line)
     if(frame.token){key(frame.token);setStatus('Running')}
     if(frame.events)add(prev=>prev.concat(frame.events))
     if(frame.id){mark(frame.id);setStatus('Completed');void load();return}
    }
   }
  }catch{setStatus('Interrupted');warn('Stream interrupted. Check history before retrying.')}
 }
 async function control(cmd:string){
  try{
   const res=await fetch('/api/live/'+token+'/'+cmd,{method:'POST'})
   if(!res.ok)return
   const data=await res.json()
   setStatus(s=>['Running','Paused'].includes(s)?data.mode==='pause'?'Paused':'Running':s)
   pace(data.speed)
  }catch{warn('Control unavailable. Check connection.')}
 }
 const replies=events.filter(e=>e[2]==='Reply'),failed=replies.reduce((a,e)=>a+e[5],0)
 const total=stats.reduce((a,x)=>a+x.customers,0),loss=stats.reduce((a,x)=>a+x.excess,0)
 const metrics=page===2?[['Resolved',replies.length+'/'+n],['Failed',failed],['Timeouts',events.filter(e=>e[2]==='Timeout').length],['Overpaid','$'+replies.reduce((a,e)=>a+e[6],0)]]:[['Simulations',stats.length],['Customers',total],['Success rate',total?((1-stats.reduce((a,x)=>a+x.failed,0)/total)*100).toFixed(1)+'%':'—'],['Overpaid','$'+loss.toLocaleString()]]
 const matching=stats.filter(x=>(x.name+' #'+x.id+' '+x.policy).toLowerCase().includes(query.toLowerCase()))
 return <div className={'shell '+(mini?'mini ':'')+(wide?'wide':'')}>
 <nav className="rail"><strong><Hexagon/> <span>SIMORIEL</span></strong>
 <a href="/studio/index.html" className="studioLink">✧ <span>Studio ↗</span></a>{titles.map((title,i)=>{const Icon=icons[i];return <button key={title} title={title} aria-label={title} aria-current={page===i} onClick={()=>navigate(i)}><Icon/><span>{title}</span>{i===2&&active?'●':''}</button>})}
 <button title="Toggle sidebar" onClick={()=>{fold(!mini);localStorage.compact=String(!mini)}}><PanelLeft/><span>Collapse</span></button></nav>
 <div className="desk">
 <header><strong>{titles[page]}</strong><input type="search" ref={searchBox} value={query} placeholder="Search workspace   ⌘ K" aria-label="Search workspace" onChange={e=>search(e.target.value)}/></header>
 {error&&<p role="alert">{error}</p>}
 {query&&<div className="box">{rows.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).map(p=><button key={p.id} onClick={()=>{if(!active)choose(p.id);navigate(active?1:2)}}>{p.name}</button>)}{matching.slice(0,5).map(x=><button key={x.id} onClick={()=>openRun(x.project,x.id)}>#{x.id} · {x.name} · {x.policy}</button>)}<button onClick={()=>search('')}>Close search</button></div>}
 {(page===0||page===2)&&<div className="metrics">{metrics.map(([k,v])=><div key={k}><time>{k}</time><strong>{v}</strong></div>)}</div>}
 <div hidden={page>1} className={page===1?'projects':''}>{children}</div>
 {page===2&&<><form className="setup" onSubmit={e=>{e.preventDefault();start()}}>
 <fieldset disabled={active}><label>Project<select value={project||''} onChange={e=>choose(+e.target.value)}>{rows.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
 <label>Policy<select value={policy} onChange={e=>agent(e.target.value)}>{agents.map((x,i)=><option value={x} key={x}>{names[i]}</option>)}</select></label>
 <label>Scenario<select value={mode} onChange={e=>scenario(e.target.value)}><option value="mixed">Mixed inbox</option><option value="refund">Lost confirmation</option><option value="outage">Outage</option></select></label>
 {['Customers','Seed','Timeout %'].map((k,i)=><label key={k}>{k}<input required type="number" min={i?0:1} max={[500,999999,100][i]} value={Number.isNaN([n,seed,rate][i])?'':[n,seed,rate][i]} onChange={e=>{[count,randomize,timeout][i](e.target.valueAsNumber);add([]);mark(0);setStatus('Ready')}}/></label>)}</fieldset>
 <section><small>● {status}　{events.at(-1)?.[0]||0}s</small>
 {active?<><button type="button" disabled={!token} onClick={()=>control(status==='Paused'?'resume':'pause')}>{status==='Paused'?'Resume':'Pause'}</button><select aria-label="Speed" value={speed} onChange={e=>control(e.target.value)}>{[1,2,4,8].map(v=><option key={v} value={v}>{v}×</option>)}</select><button type="button" disabled={!token} onClick={()=>control('stop')}>Stop</button></>:<button className="accent" disabled={!project}>{project?'Start live run':'Create a project first'}</button>}
 {saved>0&&<button type="button" onClick={()=>openRun(project,saved)}>Report #{saved}</button>}
 <button type="button" aria-label="Toggle full screen" onClick={()=>expand(!wide)}>{wide?<Minimize/>:<Expand/>}</button></section></form>
 <progress value={replies.length} max={n||1}/>
 <div className="monitor"><Graph events={events} active={status==='Running'}/><div className="box"><small>EVENT STREAM　 /　 {events.length}</small>{!events.length&&<p>Start a run to follow customer requests.</p>}{events.slice(-9).reverse().map(([t,c,a,v],i)=><div className={'entry '+(a==='Timeout'?'warn':'')} key={i}><time>{t}s　#{c}</time>{a}<time>${v}</time></div>)}</div></div>
 <div className="box"><small>RESOLVED PER VIRTUAL SECOND</small><div className="bars">{Array.from({length:72},(_,i)=>replies.filter(e=>e[0]===i).length).map((v,i,all)=><button key={i} title={i+'s · '+v+' resolved'} style={{height:3+v*65/Math.max(1,...all)}}/>)}</div></div></>}
 {page===3&&agents.map((a,i)=><article key={a}><Bot/><div><b>{names[i]}</b><p>{['Retries refunds after timeouts','Checks the ledger before retrying','Classifies customer requests locally','Adds policy review before payment'][i]}</p><time>{stats.filter(x=>x.policy===a).length} runs</time></div><button disabled={active} onClick={()=>{agent(a);add([]);mark(0);setStatus('Ready');navigate(2)}}>Test agent</button></article>)}
 {page===4&&(run?<div className="runner box"><button onClick={()=>select(undefined)}>← All runs</button><h2>Run #{run.id} · {run.config.policy}</h2><Report run={run} runs={runs}/></div>:stats.length?stats.map(x=><article key={x.id}><div><b>#{x.id} · {x.name}</b><p>{x.policy} · {x.customers} customers · {x.failed} failed</p><time>{x.created} UTC</time></div><button onClick={()=>openRun(x.project,x.id)}>Inspect</button></article>):<p>No completed simulations yet.</p>)}
 {page===5&&<div className="box"><h2>Workspace preferences</h2><p>Choose the default agent for live sessions on this browser.</p><select aria-label="Default agent" defaultValue={typeof window!=='undefined'?localStorage.agent||'team':'team'} onChange={e=>{localStorage.agent=e.target.value;if(!active)agent(e.target.value)}}>{agents.map((a,i)=><option key={a} value={a}>{names[i]}</option>)}</select></div>}
 </div></div>
}
