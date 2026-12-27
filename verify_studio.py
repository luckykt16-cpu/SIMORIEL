"""For a temporary server on 8787 in account mode."""
import secrets
from playwright.sync_api import sync_playwright
url="http://127.0.0.1:8787"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={"width":1340,"height":960})
    p.on('pageerror',lambda err:print(err,flush=True))
    p.on('console',lambda m:print(m.text[:150],flush=True) if m.type=='error' else None)
    p.set_default_timeout(45000)
    def click(name):
        p.get_by_role('button',name=name,exact=True).click()
    assert p.request.get(url+'/api/summary').status==401
    p.goto(url+'/welcome.html')
    click('Create account')
    p.locator('input').nth(0).fill('test'+secrets.token_hex(5)+'@example.com')
    pw=secrets.token_hex(16)
    p.fill('#pass',pw);p.fill('#confirm',pw)
    click('Create account')
    p.locator('#agent option').first.wait_for(state='attached')
    print("Signed in",flush=True)
    p.select_option("#world","Travel")
    p.fill("#failure","35")
    p.select_option("#gate","human")
    p.fill("#limit","50")
    click("▷　Run trial")
    p.locator('#pending input').first.check()
    click('Apply decisions')
    p.locator('.stats').wait_for()
    p.screenshot(path='../studio-results.png',full_page=True)
    p.pdf(path='../studio-sample.pdf',format="A4")
    click("3D replay")
    p.locator('canvas').wait_for()
    click("Play")
    p.wait_for_function("document.getElementById('time').value > 0")
    assert int(p.locator('#time').input_value())>0
    p.screenshot(path='../studio-room.png',full_page=True)
    click('Agents')
    p.fill('#name','Pilot')
    click('Save version')
    p.locator('#status',has_text="Saved version").wait_for()
    p.set_viewport_size({'width':390,'height':844})
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert len(p.request.get(url+'/api/studio').json()['records'])==3
    q=b.new_page()
    r=q.request.post(url+'/login?register=true',data=dict(user='test'+secrets.token_hex(5)+'@example.com',password=secrets.token_hex(12)))
    assert r.ok and not q.request.get(url+'/api/studio').json()['records']
    print('Studio smoke checks passed',flush=True)
    b.close()
