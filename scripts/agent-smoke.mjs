import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
import {providerFromEnv} from '../src/openrouter.mjs';

const dir=mkdtempSync(join(tmpdir(),'relay-agent-smoke-'));
const cli=process.env.N8N_BIN||join(process.env.APPDATA||'','npm','node_modules','n8n','bin','n8n');
const env={...process.env,N8N_USER_FOLDER:dir,N8N_DIAGNOSTICS_ENABLED:'false',N8N_VERSION_NOTIFICATIONS_ENABLED:'false',
 N8N_TEMPLATES_ENABLED:'false',N8N_PERSONALIZATION_ENABLED:'false',N8N_RUNNERS_BROKER_PORT:'58979',N8N_PORT:'58978',
 N8N_COMMUNITY_PACKAGES_ENABLED:'false',DB_TYPE:'sqlite',DB_SQLITE_DATABASE:join(dir,'test.sqlite'),N8N_LOG_LEVEL:'warn'};
for(const k of Object.keys(env))if(/^(OPENROUTER_|RELAY_|N8N_ENCRYPTION_KEY)/.test(k))delete env[k];
async function run(...args){
  try{
    const r=await promisify(execFile)(process.execPath,[cli,...args],{env,windowsHide:true,timeout:200000});
    console.log(args[0],r.stdout.slice(-900));
  }catch(e){console.error(e.stdout?.slice(-1600),e.stderr?.slice(-700));throw Error('n8n command failed');}
}
const token=randomUUID(),url='http://127.0.0.1:4391';
const graph=JSON.parse(readFileSync('workflows/05-agent-demo.json'));
const credentials=[{id:'RelayTestHeader1',name:'Temporary header',type:'httpHeaderAuth',data:{name:'X-Relay-Key',value:token}},
 {id:'RelayTestModel01',name:'Temporary loopback',type:'openAiApi',data:{apiKey:token,url:url+'/agent/v1'}}];
for(const node of graph.nodes){
  if(node.type.endsWith('lmChatOpenAi'))assert.equal(node.parameters.options.baseURL,url+'/agent/v1');
  if(node.type.endsWith('httpRequest'))assert(node.parameters.url.startsWith(url+'/agent/'));
  const c=node.type.endsWith('lmChatOpenAi')?credentials[1]:node.type.endsWith('httpRequest')?credentials[0]:null;
  if(c)node.credentials={[c.type]:{id:c.id,name:c.name}};
}
const workflow=join(dir,'agent.json'),creds=join(dir,'credentials.json');
writeFileSync(workflow,JSON.stringify(graph));writeFileSync(creds,JSON.stringify(credentials));
const calls=[];
const provider=providerFromEnv({RELAY_ALLOW_EXTERNAL:'yes',RELAY_OPENROUTER_MODEL:'fixture/agent',OPENROUTER_API_KEY:'unused'},async(_,req)=>{
  const body=JSON.parse(req.body);
  assert(!req.body.includes(token));
  calls.push(body);
  if(calls.length===1)return Response.json({choices:[{finish_reason:'tool_calls',message:{tool_calls:['extractDeadline','requestHumanReview'].map((name,i)=>({type:'function',id:'call_'+i,function:{name,arguments:'{}'}}))}}]});
  return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({category:'Requests',confidence:.97,reason:'A response is requested.'})}}]});
});
const db=new Ledger(':memory:');
const service=createService(db,token,provider);
service.listen(4391,'127.0.0.1');await once(service,'listening');
try{
  await run('import:credentials','--input='+creds);
  await run('import:workflow','--input='+workflow);
  db.configure({mode:'automatic',engine:'agent',cutoff:85});
  const id='sample-2';
  const claim=await fetch(url+'/demo/claim',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})});
  assert.equal(claim.status,200);assert.equal(db.waiting.size,1);
  await run('execute','--id='+graph.id);
  const job=db.snapshot().jobs[0];
  console.log({rounds:calls.length,trace:job.trace,status:job.status,flag:job.flag});
  assert.equal(calls.length,2);
  assert.deepEqual(calls[1].messages.filter(m=>m.role==='tool').map(m=>JSON.parse(m.content)),[
    {time:null,requested:false,explicit:false,possible:false},{reviewRequired:true}
  ]);
  assert.deepEqual(job.trace,['extractDeadline','requestHumanReview']);
  assert.equal(job.status,'review');assert.equal(job.flag,'Agent requested review');
  assert.equal(job.prediction.category,'Requests');
  const proof={source:'Native n8n execution with synthetic email and mocked OpenRouter transport',workflow:graph.id,
    rounds:calls.length,trace:job.trace,evidence:job.evidence,prediction:job.prediction,flag:job.flag,status:job.status};
  writeFileSync('output/agent-proof.json',JSON.stringify(proof,null,2)+'\n');
  console.log('Real n8n AI Agent and two Code Tools passed. Synthetic input and mocked provider transport.');
  // Keep the finished desk open for scripts/n8n_flow.py to record it.
  await new Promise(r=>setTimeout(r,1000*(process.env.SMOKE_HOLD||0)));
}finally{service.close();db.db.close();}
