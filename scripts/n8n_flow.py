"""Record Relay's console while a smoke test drives it from real n8n.
Usage: python scripts/n8n_flow.py intake|agent   Runs the matching smoke test itself."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,sys,tempfile
from flows import Desk,base,out,size
kind=sys.argv[1]
command={'intake':['node','scripts/smoke.mjs','demo'],'agent':['node','scripts/agent-smoke.mjs']}[kind]
name={'intake':'11-n8n-intake','agent':'12-n8n-agent'}[kind]
url='http://127.0.0.1:4391/'
smoke=subprocess.Popen(command,cwd=base,env={**os.environ,'SMOKE_HOLD':'25'})
clips=[]
with tempfile.TemporaryDirectory() as tmp:
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        def clip(act):
            ctx=browser.new_context(viewport=size,record_video_dir=tmp,record_video_size=size)
            page=ctx.new_page();page.set_default_timeout(6000);page.goto(url);page.wait_for_selector('.desk')
            act(Desk(page));clips.append(page.video.path());ctx.close()
        api=browser.new_context(extra_http_headers={'X-Relay-UI':'1'}).request
        def until(check,seconds=280):
            for _ in range(seconds*2):
                if smoke.poll() is not None:raise SystemExit('Smoke test stopped early')
                try:
                    if check(api.get(url+'ui/state').json()):return
                except Exception as e:
                    if 'ECONNREFUSED' not in str(e):raise
                smoke_wait()
            raise SystemExit('Timed out')
        def smoke_wait():
            try:smoke.wait(.5)
            except subprocess.TimeoutExpired:pass
        until(lambda s:True)
        def empty(d):d.say('The live console, before n8n runs.' if kind=='intake' else 'Agent mode is on. n8n has not run yet.',2500)
        clip(empty)
        if kind=='intake':
            until(lambda s:sum(e['kind']=='Skipped' for e in s['events'])==11)
            def done(d):
                assert d.rows()==9;d.say('n8n ran the workflow twice: 9 emails, 5 labeled, 4 held for review.',2600)
                d.tap('.row [data-id=sample-3]');d.say('The injection attempt was held.',2000)
                d.tap('nav [data-page=activity]');d.say('The second run was skipped as duplicates. A temporary HTTP 503 was retried.',3000)
        else:
            until(lambda s:s['jobs'] and s['jobs'][0]['status']=='review')
            def done(d):
                d.say('n8n’s AI Agent called two tools. Model replies are simulated here.',2600)
                d.tap('.inspector summary');d.p.locator('.inspector').scroll_into_view_if_needed()
                assert 'Human review requested' in d.text('.inspector')
                d.say('It scored 97%, but asked for a person, so nothing was labeled.',3200)
        clip(done);browser.close()
    listing=Path(tmp)/'clips.txt';listing.write_text(''.join(f"file '{Path(c).as_posix()}'\n" for c in clips))
    out.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','concat','-safe','0','-i',str(listing),'-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','25','-movflags','+faststart',str(out/(name+'.mp4'))],check=True)
print(name,'recorded');sys.exit(smoke.wait())
