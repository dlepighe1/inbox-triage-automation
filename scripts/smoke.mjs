// Run with an isolated n8n home and an in-memory demo ledger. Never start the Gmail workflow.
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {samples} from '../src/policy.mjs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
// Run both halves, or one: node scripts/smoke.mjs demo | preview
const only=process.argv[2];
if(only&&!['demo','preview'].includes(only))throw Error('Choose demo or preview');
const dir=mkdtempSync(join(tmpdir(),'relay-n8n-'));
const cli=process.env.N8N_BIN || join(process.env.APPDATA||'','npm','node_modules','n8n','bin','n8n');
const env={...process.env,N8N_USER_FOLDER:dir,N8N_DIAGNOSTICS_ENABLED:'false',N8N_VERSION_NOTIFICATIONS_ENABLED:'false',
  N8N_TEMPLATES_ENABLED:'false',N8N_PERSONALIZATION_ENABLED:'false',N8N_RUNNERS_BROKER_PORT:only==='preview'?'58977':'58979',N8N_PORT:only==='preview'?'58976':'58978',
  N8N_COMMUNITY_PACKAGES_ENABLED:'false',DB_TYPE:'sqlite',DB_SQLITE_DATABASE:join(dir,'test.sqlite'),N8N_LOG_LEVEL:'warn'};
function run(...args) {
  return new Promise((ok,fail)=>{
    const proc=spawn(process.execPath,[cli,...args],{env,windowsHide:true,timeout:240000});
    let out='';
    proc.stdout.on('data',d=>out+=d);
    proc.stderr.on('data',d=>out+=d);
    proc.on('error',fail);
    proc.on('close',code=>{
      console.log(args[0],code,out.slice(-1400));
      if(code!==0) fail(Error('n8n command failed'));
      else ok();
    });
  });
}
if(only!=='preview'){
const db=new Ledger(':memory:');
const service=createService(db);
// Inject one temporary error before the first batch. n8n must recover on its own.
const handler=service.listeners('request')[0];
let batchRequests=0;
service.removeListener('request',handler);
service.on('request',(req,res)=>{
  if(req.url==='/demo/batch' && ++batchRequests===1){
    res.writeHead(503,{'Content-Type':'application/json'});
    return res.end('{"error":"simulated temporary outage"}');
  }
  return handler(req,res);
});
service.listen(4391,'127.0.0.1');
await once(service,'listening');
try {
  await run('import:workflow','--separate','--input='+resolve('workflows'));
  for(const repeat of [false,true]) {
    await run('execute','--id=RelayDemo01');
    const {jobs,events}=db.snapshot();
    const counts={total:jobs.length,review:jobs.filter(j=>j.status==='review').length,labeled:jobs.filter(j=>j.status==='labeled').length,duplicates:events.filter(e=>e.kind==='Skipped').length};
    console.log(counts);
    assert.deepEqual(counts,{total:9,review:4,labeled:5,duplicates:repeat?11:1});
    assert.equal(batchRequests,repeat?3:2);
    assert.equal(jobs.find(j=>j.id==='sample-3').flag,'Possible prompt injection');
  }
  console.log('Verified recovery from one HTTP 503, then a full replay.');
  // Keep the finished desk open for scripts/n8n_flow.py to record it.
  await new Promise(r=>setTimeout(r,1000*(process.env.SMOKE_HOLD||0)));
} finally {service.close(); db.db.close();}
}

// Exercise the preview's real graph with a fictional Gmail read and temporary transport credential.
// The run uses a copy with a separate ID and never executes an actual Gmail node.
if(only!=='demo'){
const fixture=JSON.parse(readFileSync('exports/04-gmail-preview.json','utf8'));
fixture.id='RelayPreviewTest';
fixture.name='Relay preview test with fictional messages';
const source=fixture.nodes.find(n=>n.type==='n8n-nodes-base.gmail');
const batch=[...samples,samples[0]].map((m,i)=>({json:{id:'abcde000'+(i%9),Subject:m.subject,snippet:m.text}}));
batch.push({json:{id:'abcdfffa',Subject:'Next steps',snippet:'Are you available to meet our recruiter to discuss the role?'}});
Object.assign(source,{type:'n8n-nodes-base.code',typeVersion:2,parameters:{jsCode:'return '+JSON.stringify(batch)+';'}});
assert.ok(fixture.nodes.every(n=>!n.type.toLowerCase().includes('gmail')));
const token=randomUUID();
for(const n of fixture.nodes.filter(n=>n.type==='n8n-nodes-base.httpRequest')){
  assert.match(n.parameters.url,/^http:\/\/127\.0\.0\.1:4393\/preview\/(claim|commit)$/);
  delete n.parameters.authentication;
  delete n.parameters.genericAuthType;
  Object.assign(n.parameters,{sendHeaders:true,headerParameters:{parameters:[{name:'X-Relay-Key',value:token}]}});
}
const testPath=join(dir,'preview-simulation.json');
writeFileSync(testPath,JSON.stringify(fixture));
const preview=new Ledger(':memory:',null,true,[{name:'Job applications',description:'Interviews, recruiting and hiring conversations',semantic:true}]);
const previewService=createService(preview,token);
previewService.listen(4393,'127.0.0.1');
await once(previewService,'listening');
try {
  await run('import:workflow','--input='+testPath);
  await run('execute','--id='+fixture.id);
  const {jobs,events}=preview.snapshot();
  assert.equal(jobs.length,10);
  assert.equal(jobs.filter(j=>j.status==='review').length,4);
  assert.equal(jobs.filter(j=>j.status==='labeled').length,6);
  assert.equal(jobs.find(j=>j.id==='abcdfffa').final,'Job applications');
  assert.equal(jobs.find(j=>j.id==='abcdfffa').source,'Meaning AI');
  assert.equal(events.filter(e=>e.kind==='Skipped').length,1);
  assert.equal(jobs.find(j=>j.id==='abcde0002').flag,'Possible prompt injection');
  assert.equal(jobs.find(j=>j.id==='abcde0001').text,samples[1].text);
  console.log('Preview simulation passed with ten fictional messages, one semantic assignment and one replay. No Google connection.');
} finally {previewService.close();preview.db.close();}
}
