"""Record and check every guest flow as its own captioned video. Fictional mail only.
Usage: python scripts/flows.py [flow ...]   Videos go to output/flows/."""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import subprocess,sys,tempfile
base=Path(__file__).resolve().parent.parent
out=base/'output'/'flows'
size={'width':1280,'height':860}

class Desk:
    def __init__(self,page):self.p=page
    def say(self,text,ms=1500):
        self.p.evaluate("""t=>{let c=document.querySelector('#flowCaption');
          if(!c){c=document.createElement('div');c.id='flowCaption';c.popover='manual';
          c.style.cssText='position:fixed;inset:auto 0 18px 0;margin:auto;width:max-content;max-width:86vw;padding:12px 20px;border:0;border-radius:10px;background:#101418;color:#fff;font:600 17px/1.4 system-ui;pointer-events:none';
          document.body.append(c);}
          c.textContent=t;if(c.matches(':popover-open'))c.hidePopover();c.showPopover();}""",text)
        self.p.wait_for_timeout(ms)
    def tap(self,sel,ms=900):
        self.p.locator(sel).first.click();self.p.wait_for_timeout(ms)
    def text(self,sel):return self.p.locator(sel).first.inner_text()
    def rows(self):return self.p.locator('.row').count()
    def message(self,subject,body):
        self.tap('#try',500);self.p.fill('#subject',subject);self.p.fill('#excerpt',body)
        self.p.wait_for_timeout(900);self.tap('#sample .primary',1300)
    def switch(self):
        self.p.once('dialog',lambda d:d.accept())
        with self.p.expect_navigation():self.p.click('#switch')
        self.p.wait_for_selector('.row')

def review(d):
    d.say('Nine emails arrive. Uncertain ones wait for a person.')
    d.tap('[data-filter=review]');assert d.rows()==4
    d.tap('[data-id=sample-2]');d.say('The model guessed Updates with low confidence. Correct it.')
    d.p.select_option('#category','Requests');d.tap('#decision summary',300)
    d.p.locator('#note').press_sequentially('A question with no deadline',delay=35)
    d.tap('#decision .primary');assert d.rows()==3
    d.tap('nav [data-page=activity]');d.say('Activity keeps who changed what, and why.',2200)
    assert 'Updates → Requests' in d.text('.log')
def safety(d):
    d.say('An email tries to give the classifier instructions.')
    d.tap('#sim');d.tap('[data-scenario=unsafe]',2600)
    assert 'prompt injection' in d.text('.warning')
    d.say('It is held, whatever the model score says.');d.tap('.inspector summary')
    d.p.locator('.inspector').scroll_into_view_if_needed();d.say('The inspector shows which check stopped it.',2200)
def scams(d):
    d.say('Two emails that read like real tasks or receipts.')
    d.message('Unusual sign in','Please review the unusual login and confirm your account by tomorrow.')
    assert 'hold' in d.p.locator('.flag').first.get_attribute('class'),'account scam was auto-labeled'
    d.say('Account-verification scam: held for a person.',2000)
    d.message('Your payment','Your payment was not received.')
    assert 'Unconfirmed' in d.text('.flag');d.say('"Not received" is not treated as a receipt.',2000)
def meaning(d):
    d.say('Create a label by describing it in plain words.')
    d.tap('#labels');d.tap('#labelExample',1800);d.tap('#labelForm .primary',1500)
    d.message('Next steps','Are you available to meet our recruiter to discuss the role?')
    assert 'Job applications' in d.text('.saved')
    d.say('Matched by meaning. The email never says "job application".');d.tap('.meaningWhy summary',2200)
def find(d):
    d.say('Click a label to see every email that has it.')
    d.tap('.row [data-label=Important]');assert d.rows()==1
    d.tap('.labelFilter button');d.p.locator('#search').press_sequentially('budget',delay=60)
    assert d.rows()==1;d.say('Search covers senders, subjects and labels.')
    d.p.fill('#search','');d.tap('#sort');d.say('Sort puts the least certain decisions first.',2000)
def recovery(d):
    d.say('Simulate a delivery that fails three times.')
    d.tap('#sim');d.tap('[data-scenario=outage]',2600);d.tap('.alertItem summary')
    d.say('The message is parked and an alert explains it.');d.tap('#recover',2600)
    assert d.rows()==10;d.say('Restored once. Nothing lost or duplicated.',2000)
def duplicates(d):
    d.say('Email systems can deliver the same message twice.')
    d.tap('#replay',1500);assert d.rows()==9
    d.tap('nav [data-page=activity]');assert d.p.locator('.entry',has_text='Skipped').count()==11
    d.say('All ten replays skipped. Decisions unchanged.',2200)
def modes(d):
    d.say('Three levels of control. Assisted asks you every time.')
    d.tap('#mode');d.tap('[value=assisted]');d.tap('#configure .primary')
    d.message('Sign-off','Please approve the final budget by Friday.')
    assert 'Confirm suggestion' in d.text('.flag');d.say('A confident suggestion still waits for approval.')
    d.tap('#mode');d.tap('[value=manual]');d.tap('#configure .primary')
    d.message('Sign-off','Please approve the final budget by Friday.')
    assert 'Manual' in d.text('.flag');d.say('Manual mode skips the model.',2000)
def imports(d):
    d.say('Load your own anonymized emails from CSV or JSON.')
    d.tap('#mailbox')
    d.p.set_input_files('#upload',dict(name='bad.csv',mimeType='text/csv',buffer=b'subject,text\nok,hello\nbad,'))
    d.p.wait_for_timeout(700);assert d.p.is_disabled('#switch')
    d.say('A broken row is reported before anything loads.')
    d.p.set_input_files('#upload',dict(name='mail.csv',mimeType='text/csv',buffer=b'subject,text\nSlides,Could you share feedback on the design?\nReceipt,Payment received. Order total charged $44.'))
    d.p.wait_for_timeout(900);d.switch();assert d.rows()==2;d.say('Two messages loaded and classified in this tab.',2000)
def insights(d):
    d.tap('nav [data-page=insights]');d.say('Counts, agreement and cost for this inbox.',2200)
    d.tap('.traceExample summary');d.p.locator('.traceExample').scroll_into_view_if_needed()
    assert 'model rounds' in d.text('.traceExample');d.say('A recorded n8n agent run. Its model replies were simulated.',2600)
    d.tap('nav [data-page=guide]');assert d.p.locator('.flow').count()==1;d.say('The guide explains the whole pipeline.',2000)
flows=dict(review=review,safety=safety,scams=scams,meaning=meaning,find=find,recovery=recovery,duplicates=duplicates,modes=modes,imports=imports,insights=insights)

def encode(webm,name):
    out.mkdir(parents=True,exist_ok=True)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-threads','2','-i',str(webm),'-an','-pix_fmt','yuv420p','-c:v','libx264','-preset','veryfast','-crf','25','-movflags','+faststart',str(out/(name+'.mp4'))],check=True)
def record(item):
    from playwright.sync_api import sync_playwright
    i,name=item
    with tempfile.TemporaryDirectory() as tmp,sync_playwright() as pw:
        browser=pw.chromium.launch()
        ctx=browser.new_context(viewport=size,record_video_dir=tmp,record_video_size=size)
        page=ctx.new_page();page.set_default_timeout(6000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        result='ok'
        try:
            page.goto((base/'Relay.html').as_uri());page.wait_for_selector('.row')
            flows[name](Desk(page))
        except Exception as e:result=type(e).__name__+' '+str(e).split('\n')[0]
        if errors:result='page error '+errors[0]
        video=page.video.path();ctx.close();browser.close()
        encode(video,'%02d-%s'%(i,name))
    return name,result
if __name__=='__main__':
    order=[(i,n) for i,n in enumerate(flows,1) if len(sys.argv)<2 or n in sys.argv[1:]]
    with ProcessPoolExecutor(6) as pool:results=list(pool.map(record,order))
    for name,result in results:print(f'{name:11}{result}')
    sys.exit(any(r!='ok' for _,r in results))
