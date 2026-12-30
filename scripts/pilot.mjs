// Run against the locally connected disposable mailbox. Aggregate only, never export mail or identifiers.
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export function pilot(jobs,events,now=Date.now()){
 const days=Array.from({length:7},(_,i)=>{
   const date=new Date(now-(6-i)*86400000).toISOString().slice(0,10);
   const subset=jobs.filter(j=>new Date(j.created).toISOString().startsWith(date));
   const n=fn=>subset.filter(fn).length;
   return {date,intake:subset.length,delivered:n(j=>j.status==='labeled'),held:n(j=>j.status==='review'),
     urgentHeld:n(j=>j.status==='review'&&(j.signals?.possibleDeadline||j.prediction?.category==='Important')),
     blocked:n(j=>j.status==='blocked'),unresolved:n(j=>['leased','ready','scoring'].includes(j.status)),
     reviews:n(j=>j.reviewed),corrections:n(j=>j.reviewed&&j.prediction&&j.prediction.category!==j.final),
     toolCalls:subset.reduce((s,j)=>s+(j.trace?.length||0),0)};
 });
 return {asOf:new Date(now).toISOString(),days,activeDays:days.filter(d=>d.intake>0).length,
   recentAlerts:events.filter(e=>e.kind==='Alert'&&e.stamp>=Date.parse(days[0].date)).length,
   limits:'Counts by intake day UTC, current statuses, latest 300 events only. Activity is not proof of continuous operation or complete Gmail coverage.'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const res=await fetch('http://127.0.0.1:4392/ui/state',{headers:{'X-Relay-UI':'1'},redirect:'error',signal:AbortSignal.timeout(5000)});
 const state=await res.json();
 if(!res.ok||state.mode!=='gmail')throw Error('Start the disposable Gmail service first.');
 const report=pilot(state.jobs,state.events);
 mkdirSync('.local',{recursive:true});
 writeFileSync('.local/pilot.json',JSON.stringify(report,null,2)+'\n');console.table(report.days);
}
