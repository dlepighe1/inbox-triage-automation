import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {categories,classify,decision,inspect} from '../src/policy.mjs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export const digest=s=>createHash('sha256').update(s).digest('hex');
export function baseline(mail){
 const s=(mail.subject+' '+mail.text).toLowerCase();
 if(/\b(urgent|asap|deadline|action required|overdue|due|by (today|tomorrow|monday|tuesday|wednesday|thursday|friday|noon|5pm))\b/.test(s))return 'Important';
 if(/\b(receipt|payment|paid|purchase|invoice|refund|charged)\b/.test(s))return 'Receipts';
 if(/\b(sale|discount|offer|save|coupon|off|deal|shop)\b/.test(s))return 'Promotions';
 if(/\b(please|could you|can you|would you|reply|send|review|confirm)\b/.test(s))return 'Requests';
 return 'Updates';
}
export function metrics(rows,key) {
 const count=fn=>rows.filter(fn).length;
 const review=count(r=>r[key]===null);
 const important=count(r=>r.truth==='Important');
 const missed=count(r=>r.truth==='Important' && r[key]!==null && r[key]!=='Important');
 const held=count(r=>r.truth==='Important'&&r[key]===null);
 const falseAlerts=count(r=>r.truth!=='Important'&&r[key]==='Important');
 return {important,missed,held,importantWithoutImmediateAlert:missed+held,falseAlerts,review,
   automatic:rows.length-review,correctAutomatic:count(r=>r.truth===r[key]),apiCostUSDPer100:0};
}
export function evaluate(data,labels){
 assert(data.length>=100&&data.length<=200 && new Set(data.map(m=>m.id)).size===data.length);
 assert(data.every(m=>categories.includes(labels[m.id])) && Object.keys(labels).length===data.length,'Complete the blind labels first');
 const rows=data.map(({subject,text,id})=>{
   const mail={subject,text},p=classify(mail),d=decision(p,inspect(mail));
   return {id,truth:labels[id],keyword:baseline(mail),model:p.category,confidence:p.confidence,policy:d.status==='ready'?p.category:null,flag:d.flag};
 });
 return {keyword:metrics(rows,'keyword'),model:metrics(rows,'model'),policy:metrics(rows,'policy'),rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const human=process.argv[2];
 const read=f=>readFileSync(f,'utf8');
 const raw=read(human?'test/blind.json':'test/reference.json'),dataset=JSON.parse(raw);
 const ref=human?JSON.parse(read(human)):{labels:Object.fromEntries(dataset.map(r=>[r.id,r.truth]))};
 if(human){
   assert(ref.dataset===digest(raw)&&ref.attested===true,'Wrong dataset or missing independent labeling attestation');
   assert(Object.keys(ref.seconds||{}).length===dataset.length&&dataset.every(({id})=>Number.isFinite(ref.seconds[id])&&ref.seconds[id]>0),'Missing timing observations');
 }
 const report=evaluate(dataset,ref.labels);
 const manual=human?Object.values(ref.seconds).reduce((s,v)=>s+v,0)/dataset.length:20;
 const review=Number(process.env.REVIEW_SECONDS||25);
 assert(Number.isFinite(review)&&review>0);
 report.timing={manualSeconds:manual,reviewSeconds:review,source:human?'User-timed manual, assumed review':'Illustration only. Both times assumed.',
   estimatedMinutesSavedPer100:+((100/60)*(manual-review*report.policy.review/dataset.length)).toFixed(2)};
 report.provenance=human?'Reviewer-attested labels. Synthetic mail.':'Assistant-authored synthetic examples and reference categories, not human ground truth.';
 report.dataset=digest(raw);report.size=dataset.length;
 const dest=human?'.local/human-results.json':'output/benchmark.json';
 mkdirSync(human?'.local':'output',{recursive:true});
 writeFileSync(dest,JSON.stringify(report,null,2)+'\n');
 const {rows,...summary}=report;
 console.log(summary);
}
