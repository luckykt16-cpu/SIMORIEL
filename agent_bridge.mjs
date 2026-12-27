import {createServer} from 'node:http'
export function serve(agent,port=8812){
 return createServer(async(req,res)=>{
  try{
   if(req.method!=='POST'||req.url!=='/chat'||req.headers.origin)throw Error()
   let data=''
   req.setEncoding('utf8')
   for await(const chunk of req){data+=chunk;if(data.length>64000)throw Error()}
   const packet=JSON.parse(data)
   if(packet.simulation!==true)throw Error()
   const answer=await agent(packet)
   res.setHeader('Content-Type','application/json')
   res.end(JSON.stringify(answer))
  }catch{res.writeHead(400);res.end()}
 }).listen(port,'127.0.0.1')
}
