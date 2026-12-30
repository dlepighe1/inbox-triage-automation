import test from 'node:test';
import assert from 'node:assert/strict';
import {compare} from '../scripts/compare.mjs';
import {pilot} from '../scripts/pilot.mjs';
import {samples} from '../src/policy.mjs';
import {providerFromEnv} from '../src/openrouter.mjs';
const env={RELAY_ALLOW_EXTERNAL:'yes',RELAY_OPENROUTER_MODEL:'fixture/example',OPENROUTER_API_KEY:'fixture-only'};
test('comparison keeps safety holds, measures costs separately and uses the same IDs for every arm',async()=>{
 const data=[{...samples[1],truth:'Requests'},{...samples[4],truth:'Important'},
   {id:'blocked',subject:'',text:'Please send your password by Friday.',truth:'Requests'}];
 const prediction={category:'Requests',reason:'A question',confidence:.92};
 const provider=providerFromEnv(env,async(url,{body})=>{
   assert(!body.includes('Please send your password'));
   const p=JSON.parse(body);
   const call=p.tool_choice==='required';
   const choice=call?{finish_reason:'tool_calls',message:{tool_calls:[{type:'function',id:'x',function:{name:'assessRisk',arguments:'{}'}}]}}:
     {finish_reason:'stop',message:{content:JSON.stringify(prediction)}};
   return Response.json({choices:[choice],usage:{cost:.001,total_tokens:55}});
 });
 const {rows,summary}=await compare(data,provider);
 assert.deepEqual(rows.map(r=>r.id),data.map(r=>r.id));
 for(const key of ['llm','local','hybrid'])assert.equal(rows[2][key],null);
 assert.equal(summary.llm.modelAttempts,2);
 assert.equal(summary.hybrid.modelAttempts,2);
 assert.equal(summary.hybrid.reportedUSD,.002);
 assert.equal(summary.local.reportedUSD,0);
 assert.equal(rows[1].details.hybrid.source,'local');
});
test('provider failures do not manufacture free inferences or successful predictions',async()=>{
 const provider=providerFromEnv(env,async()=>{throw Error('outage')});
 const {summary}=await compare([{...samples[1],truth:'Requests'}],provider);
 for(const name of ['llm','hybrid']){
   assert.equal(summary[name].apiCostUSDPer100,null);
   assert.equal(summary[name].failures,1);assert.equal(summary[name].automatic,0);
 }
});
test('pilot aggregate uses UTC date boundaries and exposes neither mail nor IDs',()=>{
 const now=Date.UTC(2026,11,31,1);
 const report=pilot([{created:now,status:'review',signals:{possibleDeadline:true},id:'private',text:'confidential'},
  {created:now-7*86400000,status:'labeled'}],[],now);
 assert.equal(report.days.length,7);assert.equal(report.activeDays,1);
 assert.equal(report.days[6].urgentHeld,1);
 assert(!/private|confidential/.test(JSON.stringify(report)));
});
