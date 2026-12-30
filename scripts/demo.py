"""Record a silent walkthrough from a clean browser using fictional mail."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess
base=Path(__file__).resolve().parent.parent
tmp=base/'tmp'/'video'
tmp.mkdir(parents=True,exist_ok=True)
out=base/'output'/'demo.mp4'
size={'width':1360,'height':900}
with sync_playwright() as pw:
    browser=pw.chromium.launch()
    ctx=browser.new_context(viewport=size,record_video_dir=tmp,record_video_size=size)
    page=ctx.new_page()
    page.set_default_timeout(6000)
    page.goto((base/'Relay.html').as_uri())
    page.wait_for_selector('.row')
    def step(selector,ms):
        page.click(selector)
        page.wait_for_timeout(ms)
    page.wait_for_timeout(1700)
    step('[data-filter="review"]',1000)
    step('[data-id="sample-2"]',1200)
    step('#json',2100)
    step('#json',500)
    page.select_option('#category','Requests')
    step('#decision summary',300)
    page.locator('#note').press_sequentially('A question with no deadline.',delay=55)
    page.wait_for_timeout(900)
    step('#decision .primary',1600)
    step('[data-id="sample-3"]',2400)
    step('.inspector summary',2200)
    step('nav [data-page="insights"]',1200)
    step('.traceExample summary',4400)
    step('[data-page="activity"]',2000)
    step('#replay',1900)
    step('[data-page="inbox"]',800)
    step('#mode',2300)
    step('#close',900)
    step('#settings',1700)
    step('[data-tab="sim"]',1400)
    step('[data-scenario="outage"]',2100)
    step('.alertItem summary',2300)
    step('#recover',3300)
    assert page.locator('.row').count()==10
    step('[data-page="guide"]',1800)
    path=page.video.path()
    ctx.close()
    browser.close()
subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','21','-movflags','+faststart',str(out)],check=True)
print('Saved',out.name,out.stat().st_size)
