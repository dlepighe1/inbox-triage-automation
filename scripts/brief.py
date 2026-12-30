"""Build the shareable landscape project brief after screens.py on Windows."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor as color
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
import json
base=Path(__file__).resolve().parent.parent
out=base/'output'/'pdf'
out.mkdir(parents=True,exist_ok=True)
for name,file in [('R','segoeui'),('B','segoeuib'),('S','seguisb'),('M','consola')]:
    fm.registerFont(TTFont(name,'C:/Windows/Fonts/'+file+'.ttf'))
W,H=1040,700
c=canvas.Canvas(str(out/'Automation.pdf'),pagesize=(W,H))
c.setTitle('Relay | Email triage in n8n')
c.setAuthor('Relay project')
ink='#102239'; grey='#4C6075'; line='#D6DFE9'; muted='#ECF1F6'; paper='#F7F9FB'; white='#FFFFFF'; coral='#FC805F'; rust='#B43E21'; green='#136856'
def txt(x,y,s,size=14,font='R',fill=ink,align='l'):
    c.setFillColor(color(fill));c.setFont(font,size)
    w=fm.stringWidth(s,font,size)
    if align=='r':x-=w
    if align=='c':x-=w/2
    assert -1<x and x+w<W+1,(s,x,w)
    c.drawString(x,H-y,s)
def para(x,y,s,width,size=14,lead=20,fill=grey,font='R'):
    buf=''
    for word in s.split():
        if fm.stringWidth(buf+' '+word,font,size)>width and buf:
            txt(x,y,buf,size,font,fill)
            y+=lead
            buf=''
        buf+=(' ' if buf else '')+word
    if buf:txt(x,y,buf,size,font,fill)
    return y
def rect(x,y,w,h,fill,r=0,border=None):
    c.setFillColor(color(fill));c.setStrokeColor(color(border or fill));c.setLineWidth(1)
    c.roundRect(x,H-y-h,w,h,r,stroke=int(bool(border)),fill=1)
def rule(x,y,x2,y2,fill=line,weight=1):
    c.setStrokeColor(color(fill));c.setLineWidth(weight);c.line(x,H-y,x2,H-y2)
def arrow(x,y,x2,y2):
    rule(x,y,x2,y2,grey,1.2)
    if x==x2:
        for dx in [-4,4]:rule(x2+dx,y2-5,x2,y2,grey,1.2)
    else:
        for dy in [-4,4]:rule(x2-5,y2+dy,x2,y2,grey,1.2)
def image(file,x,y,w):
    img=ImageReader(str(base/'UI-UX'/'screens'/(file+'.png')))
    a,b=img.getSize()
    h=b*w/a
    c.drawImage(img,x,H-y-h,width=w,height=h)
    return h
def head(p,topic,title,subtitle):
    rect(0,0,W,H,paper)
    rect(44,30,10,10,coral,2)
    txt(62,40,'RELAY    /    '+topic.upper(),11,'B')
    txt(W-44,40,'n8n    +    JavaScript    +    SQLite' if not design else 'Interface design    /    Desktop and mobile',11,'S',grey,'r')
    txt(44,93,title,33,'B')
    txt(44,122,subtitle,15,'R',grey)
    rule(44,651,996,651)
    txt(44,677,'LOCAL PROTOTYPE     /     SYNTHETIC EMAIL',10,'B',grey)
    txt(996,678,'0'+str(p)+'    /    04',11,'S',grey,'r')
def link(x,y,label,url):
    txt(x,y,label,12,'S',rust)
    w=fm.stringWidth(label,'S',12)
    rule(x,y+3,x+w,y+3,rust,.55)
    c.linkURL(url,(x,H-y-5,x+w,H-y+13),relative=0,thickness=0)
def stage(x,y,w,n,title,body,bg=white):
    rect(x,y,w,90,bg,9,line)
    txt(x+14,y+24,n,11,'B',rust)
    txt(x+14,y+47,title,16,'B')
    para(x+14,y+68,body,w-23,12,15)
def caption(x,y,title,body,w):
    txt(x,y,title,15,'B')
    para(x,y+24,body,w,13,18)
design=False
head(1,'Blueprint','Relay  /  Human-supervised email triage','A native n8n AI Agent selects tools. The local service checks each proposal before Gmail can receive it.')
for i,(label,body) in enumerate([
    ('Receive','Read ID, subject and snippet.'),
    ('Claim once','Skip IDs already in SQLite.'),
    ('Classify','Local ML, agent or reviewer.'),
    ('Validate','Check schema, score and flags.')]):
    x=44+i*243
    stage(x,158,221,'0'+str(i+1),label,body)
    if i<3:arrow(x+221,203,x+241,203)
rule(886,248,886,273,grey,1.2);rule(273,273,886,273,grey,1.2)
for x in [273,760]:arrow(x,273,x,296)
for x,col,title,body in [(44,'#E2F2ED','Automatic label','Automatic mode only. Score meets cutoff and all checks pass.'),(530,'#FFEDE5','Review queue','Manual, assisted, uncertain, invalid or flagged mail.')]:
    rect(x,297,466,81,col,9)
    txt(x+18,328,title,17,'B',green if x==44 else rust)
    para(x+18,353,body,438,13,17)
rule(273,378,273,399,grey,1.2);rule(760,378,760,399,grey,1.2);rule(273,399,760,399,grey,1.2)
arrow(520,399,520,418)
rect(44,419,952,79,ink,10)
txt(64,449,'Scheduled delivery',17,'B',white)
txt(64,475,'Add the approved label. For edits, remove only the prior Relay label. Verify the message and label IDs.',14,'R','#DCE8F2')
caption(44,542,'A failed run','n8n retries failed requests. Its error workflow reports the run ID to the local Alerts view.',287)
caption(366,542,'A lost response','A stuck classification moves to review after five minutes. An unconfirmed label retries separately.',291)
caption(689,542,'A replay','The original message ID stays in SQLite. Gmail may see the same label request again after a timeout.',293)
c.showPage()


head(2,'Comparison','How many Important emails get through?','The same 100 synthetic messages were scored by a keyword rule, the local classifier and the review policy.')
report=json.loads((base/'output'/'benchmark.json').read_text())
rect(44,161,952,52,ink,9)
for x,t in [(62,'Approach'),(302,'Correct / auto'),(470,'Missed'),(575,'Held priority'),(737,'False alerts'),(887,'Reviews')]:
    txt(x,193,t,14,'S',white)
for i,(key,name) in enumerate([('keyword','Keyword rule'),('model','Local Naive Bayes'),('policy','Model + review gate')]):
    a=report[key]
    y=251+i*58
    if i==2:rect(44,y-34,952,53,'#DDF5ED',7)
    vals=[name,str(a['correctAutomatic'])+' / '+str(a['automatic']),a['missed'],a['held'],a['falseAlerts'],a['review']]
    for x,val in zip([62,302,470,575,737,887],vals):txt(x,y,str(val),16,'S',green if i==2 else ink)
    if i<2:rule(44,y+20,996,y+20)
para(44,423,'Of 20 Important messages, nine triggered immediate alerts. Eleven waited for review. None were automatically assigned the wrong label in this sample. A delayed alert can still miss a deadline.',906,17,24,ink,'S')
caption(44,523,'Cost per 100','Both local approaches incur $0 in model API fees. Compute, labor, hosting and optional OpenRouter charges are excluded.',280)
caption(370,523,'Review effort','55 of 100 examples require review. The separate timed study compares human decisions with and without suggestions.',278)
caption(694,523,'Evidence boundary','An AI assistant wrote and labeled these examples. The separate 100-item human study is pending. No real inbox was used.',288)
c.showPage()
head(3,'Implementation','What can be verified today','A local n8n demo supports replay, corrections and configurable routing. Connected providers need live validation.')
for i,(a,b,l,url) in enumerate([
 ('Model contract','Return category, confidence and a short reason. The local classifier uses words from 50 training examples. Optional OpenRouter uses strict JSON output.','OpenRouter schema','https://openrouter.ai/docs/guides/features/structured-outputs'),
 ('Untrusted content','The model has no mail tools. The policy checks action and deadline cues, suspicious language and output shape. Invalid proposals go to a person.','OWASP guidance','https://genai.owasp.org/llmrisk/llm01-prompt-injection/'),
 ('Replay and recovery','In two local n8n runs, 20 deliveries produced nine decisions and 11 skips. The workflow recovered from one injected HTTP 503.','Gmail message IDs','https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages'),
 ('Mailbox limits','The inactive template adds a user label and can remove a previously assigned Relay label on correction. Gmail OAuth permissions can be broader.','Google scopes','https://developers.google.com/workspace/gmail/api/auth/scopes'),
 ('Failed execution','The linked error workflow posts a run ID to local Alerts. A manual run cannot verify that trigger. The receiver was tested separately.','n8n Error Trigger','https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.errortrigger/')]):
    y=153+i*96
    rule(44,y,996,y);txt(44,y+32,a,16,'B')
    para(44,y+55,b,704,13,17);link(795,y+42,l,url)
c.showPage()
head(4,'Agent walkthrough','When a high score still needs review','A real n8n AI Agent executed this synthetic example with a simulated model response. No Gmail account was connected.')
proof=json.loads((base/'output'/'agent-proof.json').read_text())
assert proof['trace']==['extractDeadline','requestHumanReview'] and proof['status']=='review'
rect(44,155,952,92,ink,9)
txt(65,183,'ALEX RIVERA    /    THOUGHTS ON THE NEW MOCKUPS?',11,'B','#9BE9D6')
txt(65,220,'“I left two options in the folder. Which one feels easier to use?”',21,'S',white)
for i,(label,body) in enumerate([
    ('Local triage','Uncertain. Queue one case.'),
    ('Deadline tool','No explicit deadline found.'),
    ('Review tool','Require a person to decide.'),
    ('Policy check','Hold the 97% suggestion.')]):
    x=44+i*243
    stage(x,287,221,'0'+str(i+1),label,body,'#FFEDE5' if i==3 else white)
    if i<3:arrow(x+221,332,x+241,332)
caption(44,430,'Six scoped tools','The agent can check deadlines, payment status, risk, earlier thread decisions and similar corrections. Its sixth tool can require review.',291)
caption(370,430,'Correction memory','Relay compares local embeddings. It supplies similar corrected labels as hints and lets the reviewer remove an example from future searches.',282)
caption(694,430,'Safety evaluation','All 110 targeted examples went to review. They cover sensitive requests, failed payments, cancellations, quoted mail and prompt injection.',282)
rule(44,561,996,561)
txt(44,594,'Run the workflow check',15,'B')
txt(44,621,'npm run smoke:agent',15,'M',green)
txt(370,594,'Open the n8n worker',15,'B')
txt(370,621,'exports/05-agent-demo.json',14,'M',green)
txt(694,594,'Inspect the trace',15,'B')
txt(694,621,'output/agent-proof.json',14,'M',green)
c.showPage()
c.save()
design=True
c=canvas.Canvas(str(base/'UI-UX'/'Review-desk.pdf'),pagesize=(W,H))
c.setTitle('Relay | Review desk design')
c.setAuthor('Relay project')
head(1,'Product design','A shared inbox for people and automation','Start with all mail. One filter isolates uncertain messages. A reviewer can also change a completed decision.')
image('inbox',44,158,698)
caption(771,196,'The design question','How can one reviewer spot uncertainty without losing sight of mail already classified?',210)
caption(771,342,'A deliberate hierarchy','Read the message first, compare the suggestion and then choose a label. The original prediction remains visible after an edit.',213)
caption(771,508,'Visual system','Translucent navy panes, mint actions and warm warning marks give each state a distinct role.',211)
c.showPage()
head(2,'Low fidelity','The reviewer’s path','Desktop keeps the queue visible. On mobile, the reviewer opens one decision at a time.')
def wire(x,y,w,h):
    rect(x,y,w,h,white,6,'#969FA9')
def bars(x,y,w):
    for i,r in enumerate([.6,.98,.82]):
        rect(x,y+i*12,w*r,5,'#97A2AD' if i==0 else '#D6DADF')
def review(x,y,w):
    txt(x,y,'02   Message',14,'S',grey)
    bars(x,y+20,w)
    rect(x,y+76,w,73,'#F0F1F3',4,'#B1BBC5')
    txt(x+10,y+99,'03   Prediction + score',13,'S',grey)
    txt(x+10,y+124,'Reason and safety flag',12,'R',grey)
    txt(x,y+180,'04   Decision',14,'S',grey)
    wire(x,y+194,w*.58,34);txt(x+10,y+216,'Category',12,'S',grey)
    rect(x+w*.62,y+194,w*.38,34,'#586574',5)
    txt(x+w*.81,y+216,'Save',12,'S',white,'c')
txt(44,160,'DESKTOP',11,'B',grey);txt(767,160,'MOBILE DETAIL',11,'B',grey)
wire(44,175,669,318)
rect(45,176,114,316,'#E8EBF0',5)
for i,s in enumerate(['Inbox','All mail','Review','Labeled','Activity']):
    txt(63,207+i*43,s,13,'B' if not i else 'R',grey)
txt(180,207,'01   All mail',14,'S',grey)
for i in range(3):
    bars(180,232+79*i,164)
    rule(180,284+79*i,343,284+79*i)
rule(364,176,364,492)
review(388,213,300)
wire(767,175,229,318)
txt(784,202,'<   Back to queue',12,'S',grey)
review(784,234,195)
for x,t,b in [(44,'01  Pick','Look at the flag and score before opening a message.'),(285,'02  Read','Check what the sender wants and when it is due.'),(527,'03  Inspect','Expand JSON to see the model’s three output fields.'),(768,'04  Save','Confirm or change the label. Find both values in Activity.')]:
    caption(x,544,t,b,209)
c.showPage()


head(3,'High fidelity','Choose how much to automate','The setup panel explains what each mode does before the user changes how new messages are handled.')
image('setup',44,161,692)
caption(763,197,'Automatic','Apply eligible labels directly and hold low scores or safety flags. The default threshold is 85%.',223)
caption(763,336,'Assisted','Read the model’s suggestion, then approve or correct it. Every item waits for a decision.',220)
caption(763,477,'Manual','Skip classification completely. A blank selector gives the reviewer the first choice.',219)
c.showPage()
head(4,'Responsive behavior','Keep the decision in context','On phones, the list gives way to the message. Back restores focus to the original row.')
image('mobile-inbox',52,151,155)
image('mobile-review',268,151,173)
caption(506,196,'Inspection before action','A suspicious message starts without a preselected label. Checking the JSON reveals exactly what the model returned.',446)
caption(506,328,'Edits stay understandable','A manual correction replaces the old score in the list with a Manual indicator. The detail pane keeps the original prediction for comparison.',446)
caption(506,464,'Interaction checks','Browser tests covered keyboard focus, draft preservation, edits and narrow viewports. Motion responds to reduced-motion preferences. These are emulated devices, not a user study.',450)
c.showPage()
c.save()
