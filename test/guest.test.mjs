import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {once} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {collections,inboxData,parseInbox,templates,describeAlert} from '../src/inboxes.mjs';
import {classify,samples,inspect,valid,defaultSettings} from '../src/policy.mjs';
import {Ledger} from '../src/ledger.mjs';
import {createService} from '../src/server.mjs';
import {createApp} from '../hosting/worker.mjs';

test('three nine-message mailboxes include a safety challenge each',()=>{
 const boxes=Object.keys(collections).map(k=>inboxData(k,samples));
 assert.equal(boxes.length,3);
 assert.equal(new Set(boxes.flat().map(m=>m.id)).size,27);
 for(const rows of boxes){
   assert.equal(rows.length,9);
   assert.ok(rows.some(m=>inspect(m).unsafe));
   assert.ok(rows.every(m=>valid(classify(m))));
 }
});
test('CSV quoted newlines, escaped quotes, BOM and JSON aliases',()=>{
 const [m]=parseInbox('inbox.CSV','\ufeffFrom,Subject,Body\r\n"Mia, Lu","His ""quote""","a\nb"\r\n');
 assert.deepEqual(m,{id:'upload-1',sender:'Mia, Lu',subject:'His "quote"',text:'a\nb'});
 assert.deepEqual(parseInbox('x.csv',templates.csv),parseInbox('x.json','{"messages":'+templates.json+'}'));
});
test('imports reject the entire set on invalid records, headers, sizes and duplicated IDs',()=>{
 for(const s of ['subject,text\nA,B\nC,','subject,body,text\nA,B,C','subject,text\nA,"B','subject,text\nA,B,C','subject,subject,text\nA,B,C','id,subject,text\n1,a,b\n1,c,d','subject,text,secret\nA,B,C','subject,text\nok,\u0000','a'.repeat(1048577)]){
  assert.throws(()=>parseInbox('x.csv',s));
 }
 for(const s of ['null','[1]','[]','[{"subject":"A","text":7}]','{"messages":false}','[{"subject":"A","text":"B","__proto__":"test"}]',JSON.stringify(Array(201).fill({subject:'a',text:'b'}))])assert.throws(()=>parseInbox('x.json',s));
 assert.throws(()=>parseInbox('x.txt',templates.csv));
 assert.equal(parseInbox('x.json',JSON.stringify(Array(200).fill({subject:'a',text:'b'}))).length,200);
});
test('alerts distinguish important messages, service failures and label pauses',()=>{
 const meanings=['Important message','Label delivery paused.','Label not acknowledged.','OpenRouter failed.','Classification interrupted.','Simulation failed','n8n execution failed.'];
 assert.equal(new Set(meanings.map(detail=>describeAlert({detail})[0])).size,7);
});
test('private preview export reads up to ten Gmail items with no writes or cloud nodes',()=>{
 const wf=JSON.parse(readFileSync('exports/04-gmail-preview.json'));
 assert.equal(wf.active,false);
 assert.deepEqual(wf.pinData,{});
 const gmail=wf.nodes.filter(n=>n.type.endsWith('.gmail'));
 assert.equal(gmail.length,1);
 assert.equal(gmail[0].parameters.operation,'getAll');
 assert.equal(gmail[0].parameters.limit,10);
 for(const n of wf.nodes){
   assert.ok(['gmail','manualTrigger','code','httpRequest','if','noOp','stickyNote'].includes(n.type.split('.').pop()));
   assert.ok(!n.credentials);
   if(n.type.endsWith('.httpRequest')){
      assert.match(n.parameters.url,/^http:\/\/127\.0\.0\.1:4393\/preview\/(claim|commit)$/);
      assert.equal(n.parameters.genericAuthType,'httpHeaderAuth');
      assert.equal(n.maxTries,3);
   }
 }
});
test('preview only accepts local scoring, never uses a disk ledger or connects to delivery',async t=>{
 assert.throws(()=>new Ledger('invalid.db',null,true));
 const ledger=new Ledger(':memory:',null,true),secret='x'.repeat(36);
 assert.throws(()=>createService(ledger,''));
 assert.throws(()=>ledger.configure({...defaultSettings,engine:'openrouter'}));
 const srv=createService(ledger,secret,{model:'forbidden'});
 srv.listen(0,'127.0.0.1');await once(srv,'listening');
 t.after(()=>{srv.close();ledger.db.close();});
 const url='http://127.0.0.1:'+srv.address().port;
 const post=(path,body,key=secret)=>fetch(url+path,{method:'POST',headers:{'X-Relay-Key':key,'Content-Type':'application/json'},body:JSON.stringify(body)});
 const msg={id:'abcdef012345',subject:'Hello',text:'Please approve the final budget by Friday.'};
 assert.equal((await post('/preview/claim',msg,'')).status,403);
 assert.equal((await post('/gmail/take',{})).status,404);
 assert.equal((await post('/gmail/ack',{})).status,404);
 assert.ok((await (await post('/preview/claim',msg)).json()).accepted);
 assert.equal((await post('/preview/commit',{id:msg.id,prediction:classify(msg)})).status,200);
 assert.ok(!(await (await post('/preview/claim',msg)).json()).accepted);
 const data=await (await fetch(url+'/ui/state',{headers:{'X-Relay-UI':'1'}})).json();
 assert.equal(data.mode,'preview');
 assert.equal(data.model,null);
 assert.equal(data.jobs[0].text,msg.text);assert.equal(data.jobs.length,1);
 assert.equal(data.jobs[0].status,'labeled');
 ledger.edit({id:msg.id,category:'Requests',version:0});
 assert.equal(ledger.job(msg.id).status,'labeled');
 assert.equal(new Ledger(':memory:',null,true).snapshot().jobs.length,0);
});
test('guest worker serves only the public pages and a write-only aggregate counter',async()=>{
 const db=new DatabaseSync(':memory:');
 db.exec(readFileSync('hosting/0000_visits.sql','utf8'));
 const env={DB:{prepare:sql=>({bind:(...args)=>({run:()=>db.prepare(sql).run(...args)})})}};
 const app=createApp('<head></head>','guide');
 const origin='https://test.invalid';
 const get=(path,options)=>app.fetch(new Request(origin+path,options),env);
 assert.match(await (await get('/')).text(),/relay-hosted/);
 assert.equal(await (await get('/guide')).text(),'guide');
 for(const path of ['/visit','/stats','/ui/state','/preview/claim','/gmail/take'])assert.equal((await get(path)).status,404);
 const post=(flag,from=origin,body)=>get('/visit',{method:'POST',headers:{'X-Relay-First':flag,Origin:from,'Content-Length':String(body?.length||0)},body});
 for(const flag of ['1','0','1'])assert.equal((await post(flag)).status,204);
 assert.equal((await post('1','https://elsewhere.invalid')).status,400);
 assert.equal((await post('no')).status,400);
 assert.equal((await post('1',origin,'content')).status,400);
 const rows=db.prepare('SELECT * FROM daily_visits').all();
 assert.equal(rows.length,1);
 assert.deepEqual({...rows[0]},{day:new Date().toISOString().slice(0,10),opens:3,browsers:2});
 db.close();
});
