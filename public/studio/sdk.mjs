export function studio(base=''){
 async function api(path='',payload){
  const r=await fetch(base+'/api/studio'+path,payload?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)}:{})
  const data=await r.json()
  if(!r.ok)throw Error(typeof data.detail==='string'?data.detail:'Check your workflow fields and limits.')
  return data
 }
 return {list:()=>api(),models:()=>api('/models'),agent:a=>api('/agent',a),pending:t=>api('/pending',t),run:t=>api('/trial',t)}
}
