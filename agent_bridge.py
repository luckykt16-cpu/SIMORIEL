"""Loopback-only Python test adapter. Bind a callable using serve(your_agent)."""
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import asyncio
import json

def make_server(agent,port=8811):
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            if self.path!='/chat' or self.headers.get('Origin'):
                return self.send_error(403)
            try:
                length=int(self.headers.get('Content-Length','0'))
                if not 0<length<=64000:raise ValueError()
                data=json.loads(self.rfile.read(length))
                if data.get('simulation') is not True:raise ValueError()
                result=json.dumps(agent(data)).encode()
            except Exception:
                return self.send_error(400)
            self.send_response(200)
            self.send_header('Content-Type','application/json')
            self.end_headers()
            self.wfile.write(result)
    return ThreadingHTTPServer(('127.0.0.1',port),Handler)

def serve(agent,port=8811):
    with make_server(agent,port) as server:
        server.serve_forever()

def sample(packet):
    f=packet['facts']
    if not f['reference']:action='ask'
    elif f['ledger']=='complete':action='confirm'
    elif f['ledger']=='uncertain' or f['state']=='unknown':action='escalate'
    elif f['duplicate'] or f['state']!=f['required']:action='decline'
    elif f['amount']>f['limit']:action='escalate'
    else:action='approve'
    return dict(action=action,confidence=.95,reply='Test decision — '+action)

def langchain(runnable):
    def run(packet):
        result=runnable.invoke(packet)
        return json.loads(result.content) if hasattr(result,'content') else result
    return run

def crewai(crew):
    def run(packet):
        result=crew.kickoff(inputs=packet)
        return result.json_dict or json.loads(result.raw)
    return run

def autogen(agent_factory):
    """Adapt an AgentChat agent whose final message is a JSON decision."""
    async def decide(packet):
        agent = agent_factory()
        result = await agent.run(task=json.dumps(packet, ensure_ascii=False))
        return json.loads(result.messages[-1].content)

    def run(packet):
        return asyncio.run(decide(packet))

    return run


if __name__=='__main__':serve(sample)
