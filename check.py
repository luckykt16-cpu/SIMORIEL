import os, sys, subprocess, time, tempfile
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8231"
@contextmanager
def serve():
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app",
                             "--port","8231","--log-level","warning"],
                            env=dict(os.environ,SIMORIEL_DB=tmp+"/test.sqlite"))
    try:
        for _ in range(100):
            if proc.poll() is not None:
                raise RuntimeError("Server stopped")
            try:
                if page.request.get(url+"/api/projects").ok:
                    break
            except Exception:
                time.sleep(.1)
        page.goto(url)
        page.get_by_text("● Local workspace").wait_for(state="attached")
        yield
    finally:
        proc.terminate()
        proc.wait()

with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox"])
    page = browser.new_page()
    page.set_default_timeout(15000)
    def click(name):
        page.get_by_role('button', name=name, exact=True).click()
    with serve():
        assert page.request.get(url+"/lab").ok
        assert page.request.post(url+"/api/projects",data=dict(name=' ',goal='')).status==422
        click('New project')
        page.fill('[name=name]','Returns')
        page.fill('textarea','Check refunds')
        click('Create project')
        page.get_by_text('Check refunds').wait_for()
        click('New project')
        page.fill('[name=name]','returns')
        click('Create project')
        page.get_by_text('Choose a different project name').wait_for()
        click('Close')
        click('Edit Returns')
        page.fill('[name=name]','Billing')
        click('Save changes')
        page.locator('article b',has_text='Billing').wait_for()
        click("Run")
        page.get_by_label("Timeout %").fill("100")
        click("Run simulation")
        page.locator("tbody tr").first.wait_for()
        assert page.locator(".warn").count()==100
        page.locator("dialog.runner").get_by_label("Agent").select_option("verify")
        click("Run simulation")
        page.locator(".warn").first.wait_for(state="detached")
        page.screenshot(path="../simulation.png")
    with serve():
        page.set_viewport_size(dict(width=375,height=812))
        page.locator('article b',has_text='Billing').wait_for()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        click("Run")
        page.locator("dialog.runner").get_by_label("History").select_option("1")
        page.locator(".warn").first.wait_for()
        assert page.locator(".runner").evaluate("e=>e.scrollWidth<=e.clientWidth")
        page.get_by_label("Scenario").select_option("mixed")
        page.locator("dialog.runner").get_by_label("Agent").select_option("team")
        click("Run simulation")
        page.locator("option",has_text="mixed · team").first.wait_for(state="attached")
        for tab in ["Orders","Inbox","Payments","Inventory","Compare","Failures"]:
            click(tab)
            assert page.locator(".runner").evaluate("e=>e.scrollWidth<=e.clientWidth"),tab
        page.locator('.bad').first.click()
        click("Play")
        page.wait_for_timeout(600)
        assert int(page.get_by_label("Event",exact=True).input_value())>0
        with page.expect_download() as download:
            click_export=page.get_by_text("Export JSON",exact=False).click()
        import json
        assert json.loads(download.value.path().read_text())["config"]["policy"]=="team"
        click("Close simulator")
        page.fill('[aria-label="Search projects"]','other')
        page.get_by_text('No matching projects').wait_for()
        page.fill('[aria-label="Search projects"]','refunds')
        click('Delete Billing')
        click('Delete permanently')
        page.get_by_text('Create your first project').wait_for()
    with serve():
        click("New project")
        page.fill('[name=name]','Live test')
        click("Create project")
        page.locator('article b').first.wait_for()
        click("Live monitor")
        page.set_default_timeout(15000)
        click("Start live run")
        page.locator(".entry").first.wait_for()
        click("Pause")
        page.get_by_text("● Paused",exact=False).wait_for()
        page.wait_for_timeout(400)
        before=page.locator(".entry").first.inner_text()
        page.wait_for_timeout(550)
        assert before==page.locator(".entry").first.inner_text()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.set_viewport_size(dict(width=1440,height=1050))
        page.screenshot(path="../command.png",full_page=True)
        click("Toggle full screen")
        page.keyboard.press("Escape")
        page.get_by_label("Speed").select_option("8")
        click("Resume")
        page.get_by_text("● Completed",exact=False).wait_for()
        assert page.request.get(url+"/api/summary").json()[0]['failed']==7
        click("Start live run")
        page.locator(".entry").first.wait_for()
        click("Stop")
        page.get_by_text("● Stopped",exact=False).wait_for()
        assert len(page.request.get(url+"/api/summary").json())==1
        click("History")
        click("Inspect")
        click("Compare")
        click("Overview")
        page.screenshot(path="../overview.png",full_page=True)
    browser.close()
print("Dashboard checks passed")
