import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {categories,classify,samples} from '../src/policy.mjs';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
import {providerFromEnv} from '../src/openrouter.mjs';
import {evaluate} from '../scripts/benchmark.mjs';
const labels=Object.fromEntries(categories.map((c,i)=>[c,'Label_'+(i+1)]));
const id='abcd123456',mail={...samples[4],id};
const config={mode:'automatic',engine:'local',cutoff:85};
const read=f=>JSON.parse(readFileSync(f,'utf8'));
test('manual bypass and assisted review apply only to fresh messages',()=>{
 const db=new Ledger(':memory:');
 db.configure({...config,mode:'manual'});
 const c=db.claim(samples[4]);assert.equal(c.engine,'manual');assert(!c.text);
 assert.equal(db.commit({id:c.id,prediction:classify(mail)}).status,'review');
 assert.equal(db.job(c.id).prediction,null);
 db.configure({...config,mode:'assisted'});
 const b=db.claim(samples[5]);
 db.configure(config);
 assert.equal(db.commit({id:b.id,prediction:classify(b)}).flag,'Confirm suggestion');
 assert.throws(()=>db.configure({...config,cutoff:30}));
});
test('correction uses a version check and can remove only a prior project label',()=>{
 const db=new Ledger(':memory:',labels);
 db.claim(mail);db.commit({id,prediction:classify(mail)});
 const [first]=db.take();assert.equal(first.previousId,null);
 assert.throws(()=>db.edit({id,version:0,category:'Updates'}));
 db.ack({...first,returnedId:id,labelIds:[labels.Important,'INBOX']});
 db.edit({id,version:0,category:'Requests'});
 assert.throws(()=>db.edit({id,version:0,category:'Promotions'}));
 const [second]=db.take();
 assert.equal(second.previousId,labels.Important);assert.equal(second.labelId,labels.Requests);
 assert.throws(()=>db.ack({...second,returnedId:id,labelIds:[labels.Important,labels.Requests]}));
 db.ack({...second,returnedId:id,labelIds:[labels.Requests,'INBOX','UNREAD']});
 assert.equal(db.job(id).final,'Requests');
 assert.equal(JSON.parse(db.job(id).prediction).category,'Important');
 assert(!db.claim(mail).accepted);
});
test('changing a queued label before delivery does not invent a previous label',()=>{
 const db=new Ledger(':memory:',labels);db.claim(mail);db.commit({id,prediction:classify(mail)});
 db.edit({id,version:0,category:'Promotions'});
 assert.equal(db.take()[0].previousId,null);
});
const env={RELAY_ALLOW_EXTERNAL:'yes',RELAY_OPENROUTER_MODEL:'test/example',OPENROUTER_API_KEY:'fixture-only'};
test('provider is opt-in, schema-constrained and never receives Gmail metadata',async()=>{
 assert.equal(providerFromEnv({}),null);
 assert.throws(()=>providerFromEnv({...env,RELAY_OPENROUTER_MODEL:'https://example.invalid'}));
 const p=providerFromEnv(env,async(url,req)=>{
   assert.equal(url,'https://openrouter.ai/api/v1/chat/completions');
   const b=JSON.parse(req.body);
   assert.deepEqual(b.provider,{require_parameters:true,data_collection:'deny',zdr:true});
   assert(!b.tools);assert(b.response_format.json_schema.strict);
   assert.deepEqual(JSON.parse(b.messages[1].content),{subject:mail.subject,excerpt:mail.text});
   return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(classify(mail))}}]});
 });
 assert.deepEqual(await p.predict(mail),classify(mail));
});
test('OpenRouter malformed, excessive or tool-directed outputs are refused',async()=>{
 for(const msg of [{content:'bad json'},{content:'{}'},{content:JSON.stringify({...classify(mail),url:'bad'})},{content:JSON.stringify(classify(mail)),tool_calls:[{}]}]){
   const p=providerFromEnv(env,async()=>Response.json({choices:[{finish_reason:'stop',message:msg}]}));
   await assert.rejects(()=>p.predict(mail));
 }
});
test('a mock provider outage raises an alert, injection skips external calls and duplicate delivery is ignored',async t=>{
 const db=new Ledger(':memory:');let calls=0;
 const server=createService(db,null,{model:'test/example',async predict(){calls++;throw Error('private fixture error');}});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>server.close());
 const post=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+path,{method:'POST',headers:{'Content-Type':'application/json','X-Relay-UI':'1'},body:JSON.stringify(body)});
 const choice={...config,engine:'openrouter'};
 assert.equal((await post('/ui/settings',choice)).status,400);
 assert.equal((await post('/ui/settings',{...choice,consent:true})).status,200);
 for(const id of ['sample-3','sample-4','sample-4'])assert.equal((await post('/demo/claim',{id})).status,200);
 assert.equal(calls,1);assert.equal(db.job('sample-4').status,'review');
 assert(db.snapshot().events.some(e=>e.kind==='Alert'));
 assert(!JSON.stringify(db.snapshot()).includes('private fixture error'));
});
test('benchmark compares identical IDs and refuses incomplete labels before scoring',()=>{
 const data=read('test/reference.json'),labels=Object.fromEntries(data.map(r=>[r.id,r.truth]));
 assert.throws(()=>evaluate(data,{}));
 const report=evaluate(data,labels);
 assert.equal(data.length,100);
 assert.deepEqual(report.rows.map(r=>r.id),data.map(r=>r.id));
 assert.deepEqual(report.rows,read('output/benchmark.json').rows);
 assert.equal(report.policy.important,report.policy.held+report.policy.missed+report.rows.filter(r=>r.truth==='Important'&&r.policy==='Important').length);
});
test('blind study contains no labels or prediction code and no reference-row duplicates',()=>{
 const blind=read('test/blind.json');
 assert.equal(blind.length,100);assert.equal(new Set(blind.map(r=>r.id)).size,100);
 assert(blind.every(r=>Object.keys(r).sort().join(',')==='id,subject,text'));
 const other=read('test/reference.json').map(r=>r.text);
 assert(!blind.some(r=>other.includes(r.text)));
 assert(!/classify\(|fetch\(|XMLHttpRequest|openrouter\.ai/.test(readFileSync('Label-study.html','utf8')));
});
