// CLI round-trip in a new, private n8n home. No access to a user's active instance.
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'relay-export-'));
const out=process.argv[2]||'exports';
const cli=process.env.N8N_BIN || join(process.env.APPDATA||'','npm','node_modules','n8n','bin','n8n');
const env={...process.env,N8N_USER_FOLDER:dir,N8N_DIAGNOSTICS_ENABLED:'false',N8N_VERSION_NOTIFICATIONS_ENABLED:'false',
 N8N_TEMPLATES_ENABLED:'false',N8N_PERSONALIZATION_ENABLED:'false',N8N_COMMUNITY_PACKAGES_ENABLED:'false',DB_TYPE:'sqlite',
 DB_SQLITE_DATABASE:join(dir,'export.sqlite'),N8N_LOG_LEVEL:'warn'};
const run=(...args)=>execFileSync(process.execPath,[cli,...args],{env,windowsHide:true,timeout:300000,stdio:'inherit'});
const read=f=>JSON.parse(readFileSync(f,'utf8'));
const inputs=readdirSync('workflows').filter(f=>f.endsWith('.json')).map(f=>[f,read(join('workflows',f))]);
run('import:workflow','--separate','--input='+resolve('workflows'));
const raw=join(dir,'raw.json');
run('export:workflow','--all','--pretty','--output='+raw);
const rows=read(raw);
assert.equal(rows.length,inputs.length);
mkdirSync(out,{recursive:true});
for(const [file,expected] of inputs){
 const row=rows.find(r=>r.id===expected.id);
 assert(row && !row.active && !row.staticData && !Object.keys(row.pinData||{}).length);
 const {id,name,nodes,connections,settings}=row;
 assert.deepEqual(nodes,expected.nodes);
 assert.deepEqual(connections,expected.connections);
 assert.deepEqual(settings,expected.settings);
 const clean={id,name,nodes,connections,settings,active:false,pinData:{},tags:[]};
 const payload=JSON.stringify(clean,null,2)+'\n';
 assert(!/"(?:credentials|password|secret|api[_-]?key|authorization|access[_-]?token|refresh[_-]?token|client[_-]?secret|headers|headerParameters)"\s*:|sk-(?:or-)?[a-z0-9_-]{12,}|gh[pousr]_[a-z0-9]{15,}|ya29\.|AIza[A-Za-z0-9_-]{30}|-----BEGIN .*PRIVATE KEY|Bearer\s+\S+|[a-z0-9_.+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(payload),'Possible secret or personal data');
 for(const n of nodes){
   if(n.type.endsWith('.httpRequest')) assert(/^http:\/\/127\.0\.0\.1:439[123]\/[a-z/]+$/.test(n.parameters.url));
   if(n.type.endsWith('.gmail')) assert((id==='RelayPreview01'?['getAll']:['addLabels','removeLabels']).includes(n.parameters.operation));
 }
 writeFileSync(join(out,file),payload);
 console.log(file, nodes.length,'nodes checked. No inline credentials, pins, auth headers, key patterns or email addresses detected.');
}
