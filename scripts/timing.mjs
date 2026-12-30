import {readFileSync,writeFileSync} from 'node:fs';
import {classify,decision,inspect} from '../src/policy.mjs';
const data=JSON.parse(readFileSync('test/reference.json'));
const counts={};
const cards=data.map(m=>{
 const rank=counts[m.truth]=(counts[m.truth]||0)+1;
 const p=classify(m),d=decision(p,inspect(m));
 return {id:m.id,subject:m.subject,text:m.text,arm:rank%2?'manual':'assisted',prediction:p.category,flag:d.flag};
});
const answers=Object.fromEntries(data.map(x=>[x.id,x.truth]));
writeFileSync('Timing-study.html',`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Relay · Timed comparison</title>
<style>
*{box-sizing:border-box}body{background:#08182d;color:#f4faff;font:16px/1.55 system-ui;margin:0}main{max-width:770px;margin:7vh auto;padding:20px}article{padding:26px;border-radius:18px;border:1px solid #345569;background:#112b42}
h1,h2{letter-spacing:-.025em;line-height:1.2}button{margin:6px 5px 6px 0;background:#88f4dc;color:#08182d;border:0;border-radius:9px;padding:13px;font:inherit;font-weight:600;cursor:pointer}
#pause{background:#23475f;color:white}#progress,#hint{color:#88f4dc}pre{white-space:pre-wrap;line-height:1.7}
</style></head><body><main><b>Relay / Timed comparison</b><h1 id="heading">Manual and assisted review</h1>
<p id="progress"></p>
<article><h2 id="subject">One hundred synthetic messages</h2>
<p id="body">Two groups of 50 messages each include ten examples per category. Label manual messages unaided. For assisted messages, verify each proposed label and correct any errors. Use Pause during interruptions. Time starts when each message appears. This study is separate from the blind study. Use a fresh reviewer who has not practiced on the reference messages.</p>
<p id="hint"></p><div id="actions"><button id="start">Start timed comparison</button></div>
<pre id="result"></pre></article><p>Important requires a specific action by a stated deadline. Requests lack a deadline. Updates provide information. Receipts document completed transactions. Promotions offer optional purchases.</p>
<button id="pause" hidden>Pause</button><p id="storage">Timing and choices stay in this browser until you export or clear them.</p></main>
<script>
const cards=${JSON.stringify(cards).replaceAll('<','\\u003c')},answers=${JSON.stringify(answers)},$=id=>document.getElementById(id);
const key='relay-timed-v1',total=cards.length;
let rows=[],start=null,elapsed=0;
try{({rows,elapsed}=JSON.parse(localStorage.getItem(key))||{rows:[],elapsed:0})}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify({rows,elapsed}))}catch{$('storage').textContent='Cannot save progress. Keep this tab open.'}}
function stop(){if(start!==null){elapsed+=performance.now()-start;start=null;save()}}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('actions').append(b)}
function draw(){
 if(rows.length===total)return finish();
 const card=cards[rows.length];
 $('heading').textContent=card.arm==='manual'?'Manual decision':'Assisted review';
 $('progress').textContent='Message '+(rows.length+1)+' of '+total;
 $('subject').textContent=card.subject;$('body').textContent=card.text;
 $('hint').textContent=card.arm==='manual'?'Choose a category.':'Suggested label · '+card.prediction+'   /   '+(card.flag||'Policy passed');
 $('actions').replaceChildren();$('pause').hidden=false;
 for(const category of ['Important','Requests','Updates','Receipts','Promotions'])button(category,()=>{
   stop();rows.push({id:card.id,arm:card.arm,category,ms:Math.round(elapsed)});elapsed=0;save();draw();
 });
 start=performance.now();
}
function pause(){
 if(start===null)return;stop();$('pause').hidden=true;$('subject').textContent='Paused';
 $('body').textContent='';$('hint').textContent='';$('actions').replaceChildren();button('Resume',draw);
}
function finish(){
 $('heading').textContent='Observed review times';$('progress').textContent='All 100 decisions recorded';
 $('subject').textContent='Active time per message';$('pause').hidden=true;
 $('body').textContent='Different messages in each group. This measures review effort, excluding automation, queue delays and later rework. Accuracy uses AI-written reference labels.';
 const group=arm=>{const a=rows.filter(r=>r.arm===arm);return {meanSeconds:a.reduce((s,r)=>s+r.ms,0)/a.length/1000,correct:a.filter(r=>r.category===answers[r.id]).length}};
 const m=group('manual'),a=group('assisted');
 $('hint').textContent='Manual minus assisted · '+(m.meanSeconds-a.meanSeconds).toFixed(2)+' seconds per message';
 $('result').textContent='Manual    '+m.meanSeconds.toFixed(2)+' s   '+m.correct+'/50 correct\\nAssisted  '+a.meanSeconds.toFixed(2)+' s   '+a.correct+'/50 correct';
 $('actions').replaceChildren();button('Export observations',()=>{const link=document.createElement('a');link.download='relay-timing.json';link.href=URL.createObjectURL(new Blob([JSON.stringify({rows,manual:m,assisted:a})],{type:'application/json'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)});
 button('Clear this session',()=>{if(confirm('Erase the timed study in this browser?')){rows=[];elapsed=0;save();location.reload()}});
}
$('start').onclick=draw;$('pause').onclick=pause;
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
if(rows.length===total)finish();else if(rows.length)$('start').textContent='Resume at '+(rows.length+1);
</script></body></html>`);
