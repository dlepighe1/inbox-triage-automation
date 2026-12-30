import {AgentRun} from './agent.mjs';
import {ProviderError} from './openrouter.mjs';

export function createGateway(db,provider){
  const active=new Map();
  function finish(run,ok,reason){
    active.delete(run.session);
    const trace=run.trace;
    const evidence=Object.fromEntries(trace.map(name=>[name,run.context[name]]));
    return db.commit({id:run.id,prediction:ok?run.answer:null},false,{
      source:'n8n Agent · '+provider.model,trace,evidence,usage:run.usage,
      hold:ok?run.hold:'Agent unavailable',failure:!ok,reason
    });
  }
  function sweep(){
    for(const run of active.values()){
      if(db.job(run.id)?.status!=='scoring')active.delete(run.session);
      else if(Date.now()-run.started>150000)finish(run,false);
    }
  }
  return {
    sweep,
    take(){
      sweep();db.sweep();
      const first=db.waiting.entries().next().value;
      if(!first)return [];
      const [id,{mail,context}]=first;
      db.waiting.delete(id);
      const run=new AgentRun(mail,context,provider);
      run.id=id;
      active.set(run.session,run);
      return [{session:run.session,context}];
    },
    async chat(body){
      sweep();
      const messages=body.messages;
      if(!Array.isArray(messages))throw Error('Missing messages');
      const handle=messages.find(m=>m.role==='user')?.content;
      const run=active.get(handle);
      if(!run||run.busy)throw Error('Unknown or busy case');
      try{
        const observations=messages.filter(m=>m.role==='tool').slice(run.trace.length);
        const message=await run.step(observations);
        return {id:'relay-'+run.turns,object:'chat.completion',created:Math.floor(Date.now()/1000),
          model:'relay-agent',choices:[{index:0,message,finish_reason:message.tool_calls?'tool_calls':'stop'}]};
      }catch(e){
        if(active.has(handle))finish(run,false,e instanceof ProviderError?e.message:undefined);
        throw Error('Agent unavailable');
      }
    },
    close({session,output}){
      sweep();
      const run=active.get(session);
      if(!run) return {closed:false};
      const ok=!!run.answer&&JSON.stringify(run.answer)===output;
      return finish(run,ok);
    }
  };
}

// ChatOpenAI sometimes streams even for a non-chat workflow. Buffer one validated turn.
export function streamTurn(res,completion){
  const {message,finish_reason}=completion.choices[0];
  const delta={...message};
  if(message.tool_calls)delta.tool_calls=message.tool_calls.map((call,index)=>({...call,index}));
  const event=(value,finish)=>'data: '+JSON.stringify({...completion,object:'chat.completion.chunk',choices:[{index:0,delta:value,finish_reason:finish}]})+'\n\n';
  res.writeHead(200,{'Content-Type':'text/event-stream'});
  res.end(event(delta,null)+event({},finish_reason)+'data: [DONE]\n\n');
}
