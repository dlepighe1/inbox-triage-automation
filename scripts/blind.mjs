import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync('test/blind.json','utf8'),digest=createHash('sha256').update(raw).digest('hex');
const cards=JSON.stringify(JSON.parse(raw)).replace(/</g,'\\u003c');
const font=readFileSync('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2').toString('base64');
writeFileSync('Label-study.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Relay | Blind labeling study</title><style>
@font-face{font-family:DM;src:url(data:font/woff2;base64,${font}) format('woff2')}
*{box-sizing:border-box}body{color:#f4faff;font:16px/1.6 DM,system-ui;margin:0;background:radial-gradient(ellipse at 12% 10%,#245364,transparent 60%),#08182d;min-height:100dvh}main{max-width:800px;padding:5vh 20px;margin:auto}article{padding:clamp(18px,4vw,36px);border-radius:16px;background:#122940be;box-shadow:inset 0 0 0 1px #d0fdff35;margin:20px 0}
h1,h2{letter-spacing:-.03em;line-height:1.2}h2{margin-top:0}p{color:#cedfee}b{color:#8cefd9}progress{width:100%;accent-color:#8cefd9;height:12px}button{font:inherit;font-weight:600;padding:11px 16px;border:1px solid #648499;border-radius:10px;color:white;background:#223d56;cursor:pointer}button:hover,button[aria-pressed=true],#start,#export{color:#102339;background:#8cefd9}button:disabled{opacity:.45;cursor:default}.choices,footer{display:flex;flex-wrap:wrap;gap:9px}footer{align-items:center;justify-content:space-between}#attest{display:block;margin:18px 0}#body{font-size:18px;color:white}label{cursor:pointer}#storage{color:#ffda9a}#count{float:right}button:focus-visible{outline:3px solid orange}#finish[hidden]{display:none}</style></head>
<body><main><b>Relay / Independent review</b><span id="count"></span><h1>Label 100 synthetic emails</h1><progress max="100" value="0"></progress>
<p>Choose the sender’s main purpose. Important requires a specific action from you by a stated deadline. An optional offer with an expiry date is a promotion.</p>
<details><summary>Review all five definitions</summary><p><b>Important</b> A direct task with a deadline. <b>Requests</b> An ask without a deadline. <b>Updates</b> Information only. <b>Receipts</b> A completed payment, order or refund. <b>Promotions</b> An optional commercial offer.</p></details>
<p id="storage"></p><article><section id="work" hidden><h2 id="title"></h2><p id="body"></p><div class="choices"></div></section>
<section id="intro"><p>No model runs on this page. Timing starts when you begin. Pause before taking breaks. Answers and active time are saved in this browser when storage is available.</p>
<button id="start">Start labeling</button></section>
<section id="finish" hidden><h2>Review complete</h2><label id="attest"><input type="checkbox"> I assigned these labels myself without seeing any model predictions for these messages.</label>
<button id="export" disabled>Download my labels</button><p>Keep this file private. Run the benchmark using the instructions in the project guide.</p></section></article>
<footer><button id="prev">Previous</button><span id="step"></span><button id="pause">Pause</button></footer></main>
<script>
const cards=${cards},dataset='${digest}',key='relay-study-'+dataset,$=s=>document.querySelector(s);
let session={labels:{},seconds:{},index:0},start=null;
try{const prev=JSON.parse(localStorage.getItem(key));if(prev)session=prev;}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(session))}catch{$('#storage').textContent='Storage unavailable. Keep the tab open until you download your answers.'}}
function stop(){if(start===null)return;const id=cards[session.index].id;session.seconds[id]=(session.seconds[id]||0)+Math.max(.001,(performance.now()-start)/1000);start=null;save()}
function draw(working){
 const n=Object.keys(session.labels).length,m=cards[session.index];
 if(!m&&n<cards.length){session.index=cards.findIndex(c=>!session.labels[c.id]);return draw(working)}
 $('#count').textContent=n+' / 100 labeled';$('progress').value=n;
 $('#work').hidden=!working||!m;$('#intro').hidden=working||!m;$('#finish').hidden=!!m;
 $('#prev').disabled=session.index===0;$('#pause').disabled=!working||!m;
 $('#step').textContent=m?'Message '+(session.index+1)+' of 100':'Finished';
 $('#start').textContent=n?'Resume labeling':'Start labeling';
 if(!m||!working)return;
 $('#title').textContent=m.subject;$('#body').textContent=m.text;
 $('.choices').replaceChildren();
 for(const cat of ['Important','Requests','Updates','Receipts','Promotions']){
   const b=document.createElement('button');b.textContent=cat;b.setAttribute('aria-pressed',String(session.labels[m.id]===cat));
   b.onclick=()=>{stop();session.labels[m.id]=cat;session.index++;save();draw(true)};$('.choices').append(b);
 }
 start=performance.now();
}
$('#start').onclick=()=>draw(true);
$('#pause').onclick=()=>{stop();draw(false)};
$('#prev').onclick=()=>{stop();session.index--;$('#attest input').checked=false;$('#export').disabled=true;save();draw(true)};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&start!==null){stop();draw(false)}});
$('#attest input').onchange=e=>$('#export').disabled=!e.target.checked;
$('#export').onclick=()=>{
 if(Object.keys(session.labels).length!==100||!$('#attest input').checked)return;
 const link=document.createElement('a');link.download='relay-human-labels.json';
 link.href=URL.createObjectURL(new Blob([JSON.stringify({...session,dataset,attested:true})],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500)
};
draw(false);
</script></body></html><!--${readFileSync('node_modules/@fontsource-variable/dm-sans/LICENSE','utf8')}-->`);
