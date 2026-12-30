// Comparative harness, not a live n8n run. Only the bundled synthetic reference corpus is accepted.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {classify,inspect,route,defaultSettings} from '../src/policy.mjs';
import {AgentRun,contextFor,needsAgent} from '../src/agent.mjs';
import {providerFromEnv,newUsage} from '../src/openrouter.mjs';
import {metrics,digest} from './benchmark.mjs';

export async function compare(data,provider,progress=()=>{}){
 const rows=[];
 for(const {id,subject,text,truth} of data){
   const mail={subject,text},flags=inspect(mail);
   const row={id,truth,details:{}};
   for(const method of ['local','llm','hybrid']){
     const start=performance.now(),usage=newUsage();
     let prediction=null,hold='',run,source='local';
     try{
       if(method==='llm'&&!flags.risk&&!flags.empty){
         source='provider';prediction=await provider.predict(mail,usage);
       }else if(method==='hybrid'&&needsAgent(mail,defaultSettings)){
         source='agent';run=new AgentRun(mail,contextFor(mail),provider);
         prediction=await run.evaluate();hold=run.hold;
       }else if(method==='llm'){source='safety';hold=flags.risk||'Empty';}
       else prediction=classify(mail);
     }catch{hold='Inference failure';}
     const decision=route(prediction,flags,defaultSettings);
     row[method]=!hold&&decision.status==='ready'?prediction.category:null;
     row.details[method]={source,ms:Math.round(performance.now()-start),usage:run?.usage||usage,
       flag:hold||decision.flag,trace:run?.trace||[]};
   }
   rows.push(row);progress(rows);
   if(rows.length>=3&&rows.slice(-3).every(r=>r.details.llm.flag==='Inference failure'))throw Error('Three consecutive provider failures. Inspect the partial report and configuration.');
 }
 const summary={};
 for(const method of ['local','llm','hybrid']){
   const times=rows.map(r=>r.details[method]);
   const incomplete=times.some(r=>r.usage.incomplete);
   const total=times.reduce((sum,r)=>sum+r.usage.usd,0);
   summary[method]={...metrics(rows,method),failures:times.filter(r=>r.flag==='Inference failure').length,
     modelAttempts:times.reduce((sum,r)=>sum+r.usage.requests,0),
     meanMs:times.reduce((sum,r)=>sum+r.ms,0)/rows.length,
     reportedUSD:total,apiCostUSDPer100:incomplete?null:total*100/rows.length};
 }
 return {summary,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(!process.argv.includes('--allow-charges'))throw Error('Paid traffic disabled. Explicit --allow-charges and provider configuration required.');
 const provider=providerFromEnv(process.env);
 if(!provider)throw Error('Enable the dedicated provider and set a hard spending limit first.');
 const raw=readFileSync('test/reference.json','utf8'),data=JSON.parse(raw);
 const size=Number(process.argv.find(a=>a.startsWith('--limit='))?.slice(8)||data.length);
 if(!Number.isInteger(size)||size<1||size>data.length)throw Error('Invalid limit');
 mkdirSync('.local',{recursive:true});
 const base={dataset:digest(raw),size,model:provider.model,started:new Date().toISOString(),source:'AI-authored reference data. Isolated tool simulation without history. Excludes n8n latency.'};
 const save=report=>writeFileSync('.local/comparison.json',JSON.stringify({...base,...report},null,2)+'\n');
 const result=await compare(data.slice(0,size),provider,rows=>save({partial:true,rows}));
 save({...result,partial:false});console.table(result.summary);
}
