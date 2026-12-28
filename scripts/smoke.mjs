// Run with an isolated n8n home and an in-memory demo ledger. Never start the Gmail workflow.
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
const dir=mkdtempSync(join(tmpdir(),'relay-n8n-'));
const cli=process.env.N8N_BIN || join(process.env.APPDATA||'','npm','node_modules','n8n','bin','n8n');
const env={...process.env,N8N_USER_FOLDER:dir,N8N_DIAGNOSTICS_ENABLED:'false',N8N_VERSION_NOTIFICATIONS_ENABLED:'false',
  N8N_TEMPLATES_ENABLED:'false',N8N_PERSONALIZATION_ENABLED:'false',N8N_RUNNERS_BROKER_PORT:'58979',N8N_PORT:'58978',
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
} finally {service.close(); db.db.close();}
