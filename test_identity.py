import tempfile,unittest,secrets
from pathlib import Path
from fastapi import FastAPI
from fastapi.testclient import TestClient
from identity import install,active

class Accounts(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder=Path(tmp.name)
        self.app=FastAPI()
        install(self.app,str(self.folder/'original.sqlite'),Path.touch)
        @self.app.get('/api/test')
        def test():
            return Path(active.get()).name
        self.c=TestClient(self.app)
        self.addCleanup(self.c.close)
        password=secrets.token_hex(16)
        self.data=dict(email='User@example.com',password=password,confirm=password)

    def register(self,**changes):
        return self.c.post('/login?register=true',json={**self.data,**changes})

    def test_validation(self):
        for changes in [dict(email='user'),dict(password='short',confirm='short'),dict(confirm='wrong')]:
            self.assertEqual(self.register(**changes).status_code,422)

    def test_sessions(self):
        self.assertEqual(self.c.get('/api/test').status_code,401)
        response=self.register()
        self.assertIn('HttpOnly',response.headers['set-cookie'])
        token=self.c.cookies['sid']
        personal=self.c.get('/api/test').json()
        self.assertNotEqual(personal,'original.sqlite')
        self.c.post('/logout')
        self.assertEqual(self.c.get('/api/test',headers={'cookie':'sid='+token}).status_code,401)
        self.assertEqual(self.c.post('/login',json={**self.data,'password':'wrong'}).status_code,403)
        self.c.post('/login',json={**self.data,'email':'user@example.com'})
        self.assertEqual(self.c.get('/api/test').json(),personal)

    def test_owner(self):
        code=(self.folder/'owner-code.txt').read_text()
        self.assertEqual(self.register(owner_code='wrong').status_code,403)
        self.assertEqual(self.register(owner_code=code).status_code,200)
        self.assertEqual(self.c.get('/api/test').json(),'original.sqlite')
        self.assertEqual(self.register(email='another@example.com',owner_code=code).status_code,403)

    def test_throttle(self):
        for i in range(8):
            self.assertEqual(self.c.post('/login',json=self.data).status_code,403)
        self.assertEqual(self.c.post('/login',json=self.data).status_code,429)
