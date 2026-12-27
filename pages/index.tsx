import Center from "../Center"
import Runner from "../Runner"
import Script from "next/script"
import {createElement} from "react"
import Head from 'next/head'
import {useEffect,useState,useRef} from 'react'
import {Layers,Plus,ArrowUpRight,Folder,Search,Pencil,Trash2,X} from 'lucide-react'

type Project={id:number,name:string,goal:string,updated:string}
export default function Home(){
 const dialog=useRef<HTMLDialogElement>(null)
 const [rows,setRows]=useState<Project[]>([])
 const [item,setItem]=useState<Project>()
 const [remove,setRemove]=useState(false)
 const [error,setError]=useState('')
 const [online,setOnline]=useState(false)
 const [query,search]=useState('')
 const [busy,setBusy]=useState(false)
 async function load(){
  try{
   const response=await fetch('/api/projects')
   if(!response.ok)throw Error()
   setRows(await response.json())
   setOnline(true)
  }catch{setOnline(false)}
 }
 useEffect(()=>{void load()},[])
 function open(p?:Project,deleting=false){
  setItem(p);setRemove(deleting);setError('')
  dialog.current?.querySelector("form")?.reset();dialog.current!.showModal()
  requestAnimationFrame(()=>dialog.current?.querySelector('input')?.focus())
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.currentTarget))
  setBusy(true)
  try{
   const res=await fetch('/api/projects'+(item?'/'+item.id:''),{
    method:remove?'DELETE':item?'PUT':'POST',headers:{'Content-Type':'application/json'},
    body:remove?undefined:JSON.stringify(data)})
   if(!res.ok){setError(res.status===422?'Enter a valid name.':(await res.json()).detail);return}
   dialog.current?.close();search('');await load()
  }catch{setError('Connection failed. Refresh before retrying.')}
  finally{setBusy(false)}
 }
 const visible=rows.filter(p=>(p.name+' '+p.goal).toLowerCase().includes(query.toLowerCase()))
 return <Center rows={rows}><main><Head><title>SIMORIEL • Command Center</title></Head>
 <header><strong><Layers color="#005caf"/> SIMORIEL</strong>
 {online?<small>● Local workspace</small>:<button onClick={load}>Reconnect</button>}</header>
 <Script src="/helix.js"/>
 <aside><div><small>SIMORIEL　 /　 RETAIL SANDBOX</small>
 <h1>Agent simulations</h1><p>Test support decisions, trace failures and compare agents.</p>
 <section><button className="accent" disabled={!online} onClick={()=>open()}><Plus/> New project</button>
 <a href="/lab" target="_blank" rel="noopener">Refund demo <ArrowUpRight/></a></section></div>
 {createElement('helix-core')}</aside>
  <section><b>My projects · {rows.length}</b><label><Search/><input type="search" placeholder="Search projects" aria-label="Search projects" value={query} onChange={e=>search(e.target.value)}/></label></section>
 {!online?<article>Waiting for local storage. Use Reconnect to retry.</article>:!visible.length?<article><Folder/><div>{rows.length?'No matching projects':'Create your first project'}<p>{rows.length?'Try another search.':'Give your agent test a name and a goal.'}</p></div></article>:visible.map(p=>
 <article key={p.id}><Folder/><div><b>{p.name}</b><p>{p.goal}</p><time>Updated {new Date(p.updated.replace(' ','T')+'Z').toLocaleString()}</time></div>
 <Runner project={p}/><button aria-label={'Edit '+p.name} onClick={()=>open(p)}><Pencil/></button>
 <button aria-label={'Delete '+p.name} onClick={()=>open(p,true)}><Trash2/></button></article>)}
 <dialog ref={dialog} onCancel={e=>busy&&e.preventDefault()}>
 <form onSubmit={submit} key={String(item?.id)+remove} >
 <section><h2>{remove?'Delete project?':item?'Edit project':'New project'}</h2><button type="button" aria-label="Close" disabled={busy} onClick={()=>dialog.current?.close()}><X/></button></section>
 {remove?<p>“{item?.name}” and its run history will be permanently deleted.</p>:<>
 <label>Project name<input required name="name" defaultValue={item?.name} maxLength={80} placeholder="Refund recovery"/></label>
 <label>Test goal<textarea name="goal" defaultValue={item?.goal} maxLength={400} placeholder="Prevent duplicate refunds after a timeout."/></label></>}
 <p role="alert">{error}</p><button disabled={busy} className={remove?'danger':'accent'}>{remove?'Delete permanently':item?'Save changes':'Create project'}</button></form></dialog></main></Center>
}
