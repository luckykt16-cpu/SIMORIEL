import {useRef,useState} from 'react'
import {X,Play} from 'lucide-react'
import {Config,Run,Report} from './Report'
export default function Runner({project}:{project:{id:number,name:string}}){
 const ref=useRef<HTMLDialogElement>(null)
 const [runs,setRuns]=useState<Run[]>([])
 const [selected,select]=useState(0)
 const [busy,setBusy]=useState(false)
 const [error,message]=useState('')
 const [config,set]=useState<Config>({customers:100,timeout:15,seed:42,policy:'retry'})
 const url='/api/projects/'+project.id+'/runs'
 async function refresh(start=false){
  setBusy(true);message('')
  try{
   if(start){
    const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)})
    if(!response.ok)throw Error()
    window.dispatchEvent(new Event("saved"))
   }
   const history=await fetch(url)
   if(!history.ok)throw Error()
   const data:Run[]=await history.json()
   setRuns(data);select(0);if(start)requestAnimationFrame(()=>ref.current?.querySelector(".meter")?.scrollIntoView({block:"center"}))
   if(!start&&data.length)set(data[0].config)
  }catch{message('Could not sync runs. Close and reopen to refresh.')}
  finally{setBusy(false)}
 }
 const run=runs[selected], result=run?.result
 return <><button className="accent" onClick={()=>{ref.current?.showModal();refresh()}}><Play/>Run</button>
 <dialog className="runner" ref={ref}>
 <section><small>RETAIL SIMULATOR</small><button aria-label="Close simulator" onClick={()=>ref.current?.close()}><X/></button></section>
 <h2>{project.name}</h2><p>Choose a store scenario and agent. Keep the seed fixed to compare results.</p>
 <form onSubmit={e=>{e.preventDefault();refresh(true)}}>
 <div className="fields">
 {(['customers','timeout','seed'] as const).map((key,i)=><label key={key}>{['Customers','Timeout %','Seed'][i]}
 <input type="number" required min={i===0?1:0} max={[500,100,999999][i]} value={Number.isNaN(config[key])?'':config[key]} onChange={e=>set({...config,[key]:e.target.valueAsNumber})}/></label>)}
 <label>Agent<select value={config.policy} onChange={e=>set({...config,policy:e.target.value})}><option value="retry">Retry payment</option><option value="verify">Check ledger</option><option value="local">Local ML</option><option value="team">ML + reviewer</option></select></label></div>
 <label>Scenario<select value={config.mode||'refund'} onChange={e=>set({...config,mode:e.target.value})}><option value="refund">Refunds · confirmation lost after transfer</option><option value="outage">Gateway outage · transfer fails before timeout</option><option value="mixed">Mixed inbox · returns, cancellations and tracking</option></select></label>
 <p>{['retry','verify'].includes(config.policy)?'This baseline treats every message as a refund request.':'Local text classification with ledger checks.'}</p>
 <button className="accent" disabled={busy}>{busy?'Working…':'Run simulation'}</button></form>
 <p role="alert">{error}</p>
 {run&&<><label>History<select value={selected} onChange={e=>{const n=Number(e.target.value);select(n);set(runs[n].config)}}>
 {runs.map(({id,config:c,created},i)=><option value={i} key={id}>#{id} · {c.mode||'refund'} · {c.policy} · {c.customers} customers · {c.timeout}% · seed {c.seed} · {created} UTC</option>)}</select></label>
 <Report key={run.id} run={run} runs={runs}/></>}
 </dialog></>
}
