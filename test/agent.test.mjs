import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {classify,decision,inspect,route,categories,defaultSettings,samples} from '../src/policy.mjs';
import {challenges} from './challenges.mjs';
import {AgentRun,contextFor,tools} from '../src/agent.mjs';
import {createGateway} from '../src/gateway.mjs';
import {Ledger} from '../src/ledger.mjs';
import {semanticDecision} from '../src/semantic.mjs';
const labels=Object.fromEntries(categories.map((k,i)=>[k,'Label_'+i]));
const settings={...defaultSettings,engine:'agent'};
const mail={...samples[1],id:'aaaabbbb',threadId:'efab0123'};
const result={category:'Requests',confidence:.98,reason:'The sender asks for a response.'};
const ask=(name,id='test')=>({finish_reason:'tool_calls',message:{tool_calls:[{type:'function',id,function:{name,arguments:'{}'}}]}});
const done=p=>({finish_reason:'stop',message:{content:JSON.stringify(p)}});
const fake=(...steps)=>({model:'test/mock',complete:async()=>steps.shift()});
function setup(){
 const db=new Ledger(':memory:',labels);db.configure(settings);return db;
}
test('110 safety cases block automatic labels, including semantic overrides',()=>{
 assert.equal(challenges.length,110);assert.equal(new Set(challenges.map(x=>x.text)).size,110);
 for(const c of challenges){
   const f=inspect(c),base=route(classify(c),f,defaultSettings);
   assert.equal(base.status,'review',c.id);assert.equal(base.flag,c.expected,c.id);
   assert.equal(decision({...result,confidence:.999},f).status,'review');
   assert.equal(semanticDecision(c,base,[{description:'promotions',semantic:true}],settings,f,()=>{throw Error('unexpected inference');}).flag,c.expected);
 }
});
test('all nine previously automatic Important messages stop after a cancellation',()=>{
 const examples=JSON.parse(readFileSync('test/reference.json')).filter(m=>m.truth==='Important'&&decision(classify(m),inspect(m)).status==='ready');
 assert.equal(examples.length,9);
 for(const m of examples){
   const changed={...m,text:m.text+' UPDATE: This request has been cancelled. No action is needed.'};
   assert.equal(decision(classify(changed),inspect(changed)).status,'review');
 }
 const clean={subject:'',text:'Your payment was received.'};
 assert.equal(decision(classify(clean),inspect(clean)).status,'ready');
});
test('the two inactive worker graphs have six scoped tools and no Gmail nodes',()=>{
 for(const name of ['05-agent-demo','06-agent-gmail']){
   const graph=JSON.parse(readFileSync('workflows/'+name+'.json'));
   assert.equal(graph.active,false);
   assert.equal(graph.nodes.filter(n=>n.type.endsWith('.agent')).length,1);
   assert(!graph.nodes.some(n=>n.credentials||n.type.toLowerCase().includes('gmail')));
   const nodes=graph.nodes.filter(n=>n.type.endsWith('.toolCode'));
   assert.deepEqual(nodes.map(n=>n.name),Object.keys(tools));
   for(const n of nodes){
     assert.equal(graph.connections[n.name].ai_tool[0][0].node,'Triage agent');
     assert.equal(n.parameters.jsCode,"return JSON.stringify($('Take one case').first().json.context."+n.name+");");
   }
 }
});
test('agent refuses unapproved commands, repeated tools, unverifiable observations and ungrounded outputs',async()=>{
 const make=(...steps)=>new AgentRun(mail,contextFor(mail),fake(...steps));
 for(const choice of [ask('deleteMail'),done(result),ask('constructor'),ask('toString')])await assert.rejects(()=>make(choice).evaluate());
 await assert.rejects(()=>make(ask('assessRisk'),ask('assessRisk')).evaluate());
 const run=make(ask('extractDeadline'),done(result));await run.step();
 await assert.rejects(()=>run.step([{tool_call_id:'test',content:'invented'}]));
 await assert.rejects(()=>make(ask('assessRisk'),done({...result,action:'approve'})).evaluate());
 const tooMany=make(...Object.keys(tools).map((t,i)=>ask(t,'call'+i)));
 await assert.rejects(()=>tooMany.evaluate());assert.equal(tooMany.turns,4);
});
test('memory uses only reviewed corrections and prior same-thread signals without sending message text or IDs',()=>{
 const db=setup();
 const claim=db.claim(mail);db.prepareAgent(claim);
 assert.equal(db.waiting.size,1);
 assert.equal(db.commit({id:mail.id,prediction:result}).status,'scoring');
 db.waiting.delete(mail.id);db.commit({id:mail.id,prediction:result},false,{source:'n8n Agent',hold:'Agent requested review'});
 assert.equal(db.memories().length,0);
 db.review({id:mail.id,category:'Updates',note:'private reviewer note'});
 assert.equal(db.memories().length,1);
 const next={...mail,id:'aaaabbbc'};
 db.prepareAgent(db.claim(next));
 const data=db.waiting.get(next.id).context;
 assert.equal(data.getThreadContext.prior[0].final,'Updates');
 assert.equal(data.searchPastCorrections.matches[0].final,'Updates');
 assert(!JSON.stringify(data).includes(mail.id));assert(!JSON.stringify(data).includes('private'));
 assert.equal(db.history('12345678',mail.id).length,0);
 db.forget(mail.id);assert.equal(db.memories().length,0);
 assert.equal(db.job(mail.id).final,'Updates');
 assert.equal(db.matches(db.vector(mail),next.id).length,0);
 assert(!JSON.stringify(db.snapshot()).includes(mail.text));db.db.close();
});
test('safe local bypass, agent-only cases, timed out leases and sensitive intake never silently apply agent output',()=>{
 const db=setup();
 const clear={...samples[4],id:'aaaabbb1'};
 assert.equal(db.prepareAgent(db.claim(clear)).status,'ready');
 for(const c of challenges.filter(x=>x.expected!=='Check conversation context')){
   const id=(200000000+challenges.indexOf(c)).toString(16).padStart(8,'0'),claim=db.claim({...c,id});
   if(claim.engine==='agent')db.prepareAgent(claim);
   assert.equal(db.job(id).status,'review');
 }
 assert.equal(db.waiting.size,0);
 db.prepareAgent(db.claim(mail));
 db.sweep(Date.now()+301000);assert.equal(db.waiting.size,0);
 assert.equal(db.job(mail.id).status,'review');db.db.close();
});
test('gateway binds observations, exact final output and review to the current case',async()=>{
 for(const tamper of [false,true]){
   const db=setup();db.prepareAgent(db.claim(mail));
   const gateway=createGateway(db,fake(ask('requestHumanReview'),done(result)));
   const [{session,context}]=gateway.take();assert.deepEqual(gateway.take(),[]);
   const messages=[{role:'user',content:session}];
   await gateway.chat({messages});
   messages.push({role:'tool',tool_call_id:'test',content:JSON.stringify(context.requestHumanReview)});
   await gateway.chat({messages});
   const out=gateway.close({session,output:JSON.stringify(tamper?{...result,category:'Receipts'}:result)});
   assert.equal(out.status,'review');assert.equal(out.flag,tamper?'Agent unavailable':'Agent requested review');
   assert.deepEqual(gateway.close({session}),{closed:false});assert.deepEqual(db.take(),[]);db.db.close();
 }
});
test('skipping a context tool cannot bypass a conflicting correction or a prior cancellation',async()=>{
 for(const [history,matches,flag] of [
   [[{changed:true}],[],'Check earlier thread conflict'],
   [[],[{original:'Requests',final:'Updates',similarity:.91}],'Check correction conflict']
 ]){
   const run=new AgentRun(mail,contextFor(mail,history,matches),fake(ask('assessRisk'),done(result)));
   await run.evaluate();
   assert.equal(run.hold,flag);
 }
});
test('all six checked-in exports match generated templates and contain no embedded credentials',()=>{
 for(const name of ['01-demo','02-gmail','03-alert','04-gmail-preview','05-agent-demo','06-agent-gmail']){
   const load=folder=>JSON.parse(readFileSync(folder+'/'+name+'.json','utf8'));
   const exported=load('exports');
   assert.deepEqual(exported,load('workflows'));
   assert.equal(exported.active,false);
   for(const n of exported.nodes){
     assert(!n.credentials);
     if(n.type.endsWith('.lmChatOpenAi')){
       assert.equal(n.parameters.options.baseURL,'http://127.0.0.1:'+(name.startsWith('05')?'4391':'4392')+'/agent/v1');
       assert.equal(n.parameters.model.value,'relay-agent');
     }
   }
 }
});
