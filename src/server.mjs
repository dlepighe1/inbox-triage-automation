import http from 'node:http';
import {homedir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {mkdirSync,readFileSync} from 'node:fs';
import {Ledger} from './ledger.mjs';
import {samples} from './policy.mjs';
import {providerFromEnv,newUsage,ProviderError} from './openrouter.mjs';
import {createGateway,streamTurn} from './gateway.mjs';

export function createService(db, token, provider=null) {
  const live=!!db.labels;
  const preview=!!db.preview;
  if(preview)provider=null;
  const agent=provider?.complete&&token?.length>=32?createGateway(db,provider):null;
  if ((live||preview) && (!token || token.length<32)) throw Error('Set RELAY_TOKEN to a random secret of at least 32 characters');
  const server=http.createServer(async (req,res)=>{
    const origin='http://127.0.0.1:'+req.socket.localPort;
    const path=req.url;
    const reply=(code,obj)=>{
      res.writeHead(code,{'Content-Type':'application/json'});
      res.end(JSON.stringify(obj));
    };
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'none'; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'");
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    if(req.headers.host!==origin.slice(7) || (req.headers.origin && req.headers.origin!==origin)) return reply(403,{error:'Local requests only'});
    try {
      if(req.method==='GET' && path==='/') {
        const page=readFileSync(new URL('../Relay.html',import.meta.url));
        res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
        return res.end(page);
      }
      const ui=path.startsWith('/ui/');
      if(ui && req.headers['x-relay-ui']!=='1') return reply(403,{error:'Review in the local console'});
      if(path.startsWith('/agent/')){
        if(!agent||(path.startsWith('/agent/v1/')?req.headers.authorization!=='Bearer '+token:req.headers['x-relay-key']!==token))
          return reply(403,{error:'Agent disabled or credential missing'});
        if(req.method==='GET'&&path==='/agent/v1/models')return reply(200,{object:'list',data:[{id:'relay-agent',object:'model'}]});
      }else if(!ui && (live||preview) && req.headers['x-relay-key']!==token) return reply(403,{error:'Credential required'});
      if(req.method==='GET' && path==='/ui/state') return reply(200,{...db.snapshot(),model:provider?.model||null,agent:!!agent});
      if(req.method==='GET' && path==='/demo/batch' && !live&&!preview) return reply(200,[...samples,samples[0]].map(({id})=>({id})));
      if(req.method!=='POST'|| !/^application\/json\b/i.test(req.headers['content-type']||'')) return reply(400,{error:'Expected POST with JSON'});
      let data='';
      req.setEncoding('utf8');
      for await (const part of req) {data+=part; if(data.length>16000) return reply(413,{error:'Body too long'});}
      const body=JSON.parse(data);
      if(path==='/agent/take')return reply(200,agent.take());
      if(path==='/agent/close')return reply(200,agent.close(body));
      if(path==='/agent/v1/chat/completions'){
        const result=await agent.chat(body);
        return body.stream?streamTurn(res,result):reply(200,result);
      }
      if(path==='/ui/forget')return reply(200,db.forget(body.id));
      if(path==='/ui/settings'){
        if(body.engine==='agent'&&(!agent||body.consent!==true))return reply(400,{error:'Agent not enabled'});
        if(body.engine==='openrouter'&&(!provider||body.consent!==true))return reply(400,{error:'Provider not enabled'});
        return reply(200,db.configure(body));
      }
      if(path==='/ui/probe'&&provider&&body.consent===true){
        try{return reply(200,await provider.predict(samples[4]));}
        catch(e){return reply(502,{error:e instanceof ProviderError?e.message:'The model answered, but not in the required format. Choose another model.'});}
      }
      if(path==='/ui/edit')return reply(200,db.edit(body));
      if(path==='/ui/review') return reply(200,db.review(body));
      if(path==='/ui/resume') return reply(200,db.resume(body.id));
      if(path==='/failure'){
        const id=String(body.run||'').replace(/[^0-9a-z_-]/gi,'').slice(0,40)||'unknown';
        db.event('Alert','run-'+id,'n8n execution failed. Inspect the workflow.');
        console.error('Relay alert · failed n8n execution',id);
        return reply(200,{ok:true});
      }
      const prefix=preview?'/preview':live?'/gmail':'/demo';
      if(path===prefix+'/claim'){
        const claim=db.claim(body,provider?.model);
        if(claim.engine==='agent'){
          try{
            if(!agent)throw Error('Agent unavailable');
            db.prepareAgent(claim);
          }catch{db.commit({id:claim.id,prediction:null},false,{source:'n8n Agent',hold:'Agent unavailable',failure:true});}
          return reply(200,{id:claim.id,accepted:true,engine:'agent'});
        }
        if(claim.engine==='openrouter'){
          const usage=newUsage();
          let prediction=null,reason;
          try{prediction=await provider.predict(claim,usage);}
          catch(e){usage.incomplete=true;if(e instanceof ProviderError)reason=e.message;}
          db.commit({id:claim.id,prediction},true,{usage,reason});
          return reply(200,{id:claim.id,accepted:true,engine:'openrouter'});
        }
        return reply(200,claim);
      }
      if(path===prefix+'/commit') return reply(200,db.commit({id:body.id,prediction:body.prediction}));
      if(live && path==='/gmail/take') return reply(200,db.take());
      if(live && path==='/gmail/ack') return reply(200,db.ack(body));
      reply(404,{error:'Route disabled'});
    } catch {
      reply(409,{error:'Request rejected. Refresh and check the current state.'});
    }
  });
  if(agent){
    const timer=setInterval(agent.sweep,15000).unref();
    server.once('close',()=>clearInterval(timer));
  }
  return server;
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const env=process.env;
  const preview=process.argv.includes('--preview');
  const live=!preview&&env.RELAY_MODE==='gmail';
  const dir=live?join(homedir(),'.relay-triage'):resolve('.local');
  mkdirSync(dir,{recursive:true});
  if (live && !/^[a-z0-9_-]{1,40}$/.test(env.RELAY_MAILBOX||'')) throw Error('Set a unique RELAY_MAILBOX alias');
  if(live&&env.RELAY_CUSTOM_LABELS_FILE)throw Error('Unset RELAY_CUSTOM_LABELS_FILE before starting live Gmail');
  const custom=env.RELAY_CUSTOM_LABELS_FILE?JSON.parse(readFileSync(env.RELAY_CUSTOM_LABELS_FILE,'utf8')):[];
  const db=new Ledger(preview?':memory:':join(dir,(live?env.RELAY_MAILBOX:'demo')+'.sqlite'),live?JSON.parse(env.RELAY_LABELS||'{}'):null,preview,custom);
  if (live && !db.labels) throw Error('Missing labels');
  const port=preview?4393:live?4392:4391;
  createService(db,env.RELAY_TOKEN,preview?null:providerFromEnv(env)).listen(port,'127.0.0.1',()=>console.log('Relay · '+(preview?'Gmail preview · No mailbox changes':live?'Gmail':'synthetic only')+' · http://127.0.0.1:'+port));
  setInterval(()=>db.sweep(),30000).unref();
}
