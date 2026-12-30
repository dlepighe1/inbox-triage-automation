import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {providerFromEnv,ProviderError,limits,newUsage} from '../src/openrouter.mjs';
import {classify,inspect,route,defaultSettings,samples} from '../src/policy.mjs';
import {needsAgent} from '../src/agent.mjs';
import {stress} from '../scripts/stress.mjs';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
const env={RELAY_ALLOW_EXTERNAL:'yes',RELAY_OPENROUTER_MODEL:'fixture/example',OPENROUTER_API_KEY:'fixture-only'};
const mail=samples[4];
const good=()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(classify(mail))}}]});
test('replies leave room for reasoning and fit inside the 30 second n8n request',async()=>{
 const bodies=[];
 const send=async(_,r)=>{bodies.push(JSON.parse(r.body));return good();};
 await providerFromEnv(env,send).predict(mail);
 await providerFromEnv({...env,RELAY_REASONING:'low'},send).predict(mail);
 assert.equal(bodies[0].max_tokens,limits.tokens);assert(limits.tokens>=2000&&limits.ms<30000);
 assert(!('reasoning' in bodies[0]));
 assert.deepEqual(bodies[1].reasoning,{effort:'low',exclude:true});
 assert.throws(()=>providerFromEnv({...env,RELAY_REASONING:'maximum'}));
});
test('provider failures explain the cause without repeating provider text',async()=>{
 const fails=async(res,pattern)=>assert.rejects(()=>providerFromEnv(env,async()=>res()).predict(mail,newUsage()),
   e=>e instanceof ProviderError&&pattern.test(e.message)&&!e.message.includes('private'));
 const status=code=>()=>new Response('private detail',{status:code});
 await Promise.all([fails(status(401),/key/),fails(status(402),/credit/),fails(status(404),/privacy/),fails(status(429),/Rate limit/),
   fails(()=>Response.json({choices:[{finish_reason:'length',message:{content:null}}]}),/reply tokens/),
   fails(()=>{throw Error('private socket');},/Could not reach/)]);
});
test('the console shows why a connection test or an intake failed',async t=>{
 const db=new Ledger(':memory:');
 const server=createService(db,null,providerFromEnv(env,async()=>new Response('private detail',{status:401})));
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.close();db.db.close();});
 const post=(path,body)=>fetch('http://127.0.0.1:'+server.address().port+path,{method:'POST',headers:{'Content-Type':'application/json','X-Relay-UI':'1'},body:JSON.stringify(body)});
 const probe=await post('/ui/probe',{consent:true});
 assert.equal(probe.status,502);assert.match((await probe.json()).error,/rejected the key/);
 await post('/ui/settings',{...defaultSettings,engine:'openrouter',consent:true});
 await post('/demo/claim',{id:'sample-4'});
 const saved=JSON.stringify(db.snapshot());
 assert.match(saved,/OpenRouter failed\. OpenRouter rejected the key/);assert(!saved.includes('private detail'));
});
test('known scam wording is held and never sent to a model',()=>{
 const tuned=stress('tuned');
 assert.equal(tuned.scamsHeld,tuned.scams);
 const scam={subject:'Unusual sign in',text:'Please review the unusual login and confirm your account by tomorrow.'};
 assert.equal(route(classify(scam),inspect(scam),defaultSettings).flag,'Possible phishing');
 assert.equal(needsAgent(scam,defaultSettings),false);
});
test('phishing rules leave everyday mail alone',()=>{
 const fresh=stress('fresh');
 assert.equal(fresh.normalWrong,0);assert(fresh.normalLabeled>=14);
 for(const text of ['Please confirm your interview time by Monday.','Could you update the project report?','Shop now at our store.'])
   assert.equal(inspect({subject:'',text}).suspicious,false,text);
});
