import {useState,useEffect} from 'react'
export type Config={customers:number,timeout:number,seed:number,policy:string,mode?:string}
type Order={id:number,name:string,age:number,amount:number,product:string,paid:number,expected:string,action:string,original:string,state:string,message:string,reply:string,errors:string[],transfers:number[],latency:number}
export type Run={id:number,config:Config,created:string,result:{events:[number,number,string,number,string?][],failed:number,seconds:number,excess:number,timeouts:number,orders?:Order[],stock?:Record<string,number>,latency?:number,violations?:Record<string,number>}}
export function Report({run,runs}:{run:Run,runs:Run[]}){
 const [tab,show]=useState("Replay")
 const [focus,choose]=useState(0)
 const [playing,play]=useState(false)
 const r=run.result, c=run.config
 const [step,seek]=useState(r.events.length-1)
 const orders=r.orders||[]
 const events=r.events.filter(e=>!focus||e[1]===focus)
 const current=events[step]
 useEffect(()=>{
  if(!playing)return
  if(step>=events.length-1){play(false);return}
  const timer=setTimeout(()=>seek(step+1),350)
  return ()=>clearTimeout(timer)
 },[step,playing,events.length])
 function select(id:number){
  choose(id);play(false);seek(id?0:r.events.length-1);show("Replay")
 }
 const comparison=runs.filter(x=>x.result.orders&&x.config.seed===c.seed&&x.config.customers===c.customers&&x.config.timeout===c.timeout&&x.config.mode===c.mode)
 const actor:Record<string,string>={Request:"Support",Review:"Reviewer",Payment:"Gateway",Retry:"Gateway",Timeout:"Gateway",Verify:"Ledger",Reply:"Mailbox",Resolve:"Support"}
 const order=orders[current?.[1]-1]
 const money=(n:number)=>'$'+n.toLocaleString('en-US')
 return <>
 <div className="fields">{[['Correct',c.customers-r.failed],['Timeouts',r.timeouts],['Failed',r.failed],['Overpaid',money(r.excess)]].map(([name,value])=><div key={name}><time>{name}</time><h2>{value}</h2></div>)}</div>
 <div className="meter"><div style={{width:(100-100*r.failed/c.customers)+'%'}}/></div>
 <section><time>{r.events.length} events · {r.seconds}s virtual time {orders.length?'· '+r.latency+'s mean resolution':'· Legacy run'}</time>
 <a download={'simoriel-'+run.id+'.json'} href={'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(run))}>Export JSON ↓</a></section>
 {orders.length>0&&<nav>{['Replay','Failures','Orders','Inventory','Payments','Inbox','Compare'].map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{play(false);show(t)}}>{t}</button>)}</nav>}
 {tab==='Replay'&&<>
 <section><select aria-label="Customer" value={focus} onChange={e=>select(+e.target.value)}><option value={0}>All customers</option>{orders.map(o=><option key={o.id} value={o.id}>{o.name} {o.errors.length?'· Failed':''}</option>)}</select>
 <button onClick={()=>{if(step===events.length-1)seek(0);play(!playing)}}>{playing?'Pause':'Play'}</button></section>
 <input aria-label="Event" type="range" min="0" max={events.length-1} value={step} onChange={e=>{play(false);seek(+e.target.value)}}/>
 <p>{current[0]}s · #{current[1]} · {actor[current[2]]} → {current[2]} {current[4]&&' · '+current[4]} · {money(current[3])} paid</p>
 {order&&<p>“{order.message}” · {order.original} · Day {order.age} · Expected {order.expected}</p>}
 <div className="trace"><table><thead><tr><th>Clock</th><th>Customer</th><th>Event</th><th>Total paid</th></tr></thead><tbody>
 {events.slice(0,step+1).map(([t,id,a,v],i)=><tr ref={node=>{if(node&&playing&&i===step){const box=node.closest(".trace");if(box)box.scrollTop=box.scrollHeight}}} key={i} className={a==='Retry'?'warn':''}><td>{t}s</td><td>#{id}</td><td>{a}</td><td>{money(v)}</td></tr>)}</tbody></table></div></>}
 {tab==='Compare'&&<><p>Matching scenario, customer count, seed and timeout rate. Run another policy to compare.</p>{comparison.map(x=><section key={x.id}><b>#{x.id} · {x.config.policy}</b><time>{x.result.failed} failed · {money(x.result.excess)} overpaid</time><div className="meter"><div style={{width:(100-100*x.result.failed/c.customers)+'%'}}/></div></section>)}</>}
 {tab==='Inventory'&&Object.entries(r.stock||{}).map(([name,n])=><section key={name}><b>{name}</b>{n} of {c.customers} units in stock</section>)}
 {tab==='Failures'&&<><p>{Object.entries(r.violations||{}).map(([k,n])=>k+' × '+n).join(' · ')||'All checks passed'}</p>
 <div className="grid">{orders.map(o=><button key={o.id} title={o.name} aria-label={'Inspect '+o.name} className={o.errors.length?'bad':''} onClick={()=>select(o.id)}/>)}</div></>}
 {['Failures','Orders','Payments','Inbox'].includes(tab)&&<div className="records">{orders.filter(o=>tab!=='Failures'||o.errors.length).map(o=>
 <div key={o.id}><button onClick={()=>select(o.id)}>#{o.id} · {o.name} ↗</button>
 {tab==='Inbox'?<p>{o.message}<br/>↳ {o.reply}</p>:tab==='Payments'?<p>Charge {money(o.amount)} · {o.transfers.map(t=>t+'s refund '+money(o.amount)).join(' · ')||'No refund'}</p>:<p>{o.product} · {o.original} → {o.state} · Day {o.age}<br/>Expected {o.expected} · Chose {o.action} · {o.latency}s<br/><span className="warn">{o.errors.join(' · ')}</span></p>}</div>)}</div>}
 </>
}
