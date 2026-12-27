from pathlib import Path
from playwright.sync_api import sync_playwright
import json
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page = browser.new_page()
    page.goto('http://127.0.0.1:8192/')
    for width in [390, 1280]:
        page.set_viewport_size(dict(width=width,height=844))
        for amount in [80,150,500]:
            page.select_option('#amount',str(amount))
            for i, multipliers in enumerate([(2,1),(1,1),(2,1),(1,0),(1,1)]):
                page.select_option('#scenario',index=i)
                assert page.locator('strong').all_text_contents()==[f'${amount*m}' for m in multipliers]
                assert page.locator('.fail').count()==int(multipliers[0]!=multipliers[1])
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    with page.expect_download() as download:
        page.click('#save')
    assert json.loads(download.value.path().read_text())['results'][1]['paid']==500
    browser.close()
