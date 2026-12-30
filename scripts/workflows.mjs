import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {tools,maxTurns} from '../src/agent.mjs';
import {existsSync} from 'node:fs';
const policy=readFileSync('src/policy.mjs','utf8').split('export const samples')[0].replaceAll('export ','');
const code=policy+'\nreturn $input.all().map(({json}, i) => ({json:json.engine==="local"?{id:json.id,prediction:classify(json)}:{id:json.id},pairedItem:{item:i}}));';
const save=(file,id,name,nodes,edges)=>{
  const connections={};
  for(const [source,target,port=0] of edges) {
    if(typeof port==='string'){
      connections[source]={[port]:[[{node:target,type:port,index:0}]]};
      continue;
    }
    const main=(connections[source]??={main:[]}).main;
    while(main.length<=port) main.push([]);
    main[port].push({node:target,type:'main',index:0});
  }
  const settings={executionOrder:'v1',saveDataErrorExecution:'none',saveDataSuccessExecution:'none',saveManualExecutions:false,saveExecutionProgress:false};
  if(['RelayGmail01','RelayAgentLive'].includes(id)) settings.errorWorkflow='RelayFailure01';
  const path='workflows/'+file+'.json';
  if(existsSync(path)){
    const old=JSON.parse(readFileSync(path,'utf8'));
    for(const n of nodes){
      const prior=old.nodes.find(o=>o.name===n.name&&o.type===n.type);
      if(!prior)continue;
      n.id=prior.id;
      if(n.type==='n8n-nodes-base.if')n.parameters.conditions.conditions[0].id=prior.parameters.conditions.conditions[0].id;
    }
  }
  const wf={id,name,active:false,nodes,connections,settings,pinData:{},tags:[]};
  writeFileSync('workflows/'+file+'.json',JSON.stringify(wf,null,2)+'\n');
};
function node(name,type,typeVersion,x,y,parameters={},extra={}) {
  return {name,type:'n8n-nodes-base.'+type,typeVersion,id:randomUUID(),position:[x,y],parameters,...extra};
}
function http(name,path,x,y,live,body){
  const params={method:body?'POST':'GET',url:'http://127.0.0.1:'+(path.startsWith('/preview/')?4393:live?4392:4391)+path,options:{timeout:30000,redirect:{redirect:{followRedirects:false}}}};
  if(live) Object.assign(params,{authentication:'genericCredentialType',genericAuthType:'httpHeaderAuth'});
  if(body) Object.assign(params,{sendBody:true,specifyBody:'json',jsonBody:body});
  return node(name,'httpRequest',4.2,x,y,params,{retryOnFail:true,maxTries:3,waitBetweenTries:1500});
}
function branch(name,x,y,leftValue,rightValue) {
  return node(name,'if',2.2,x,y,{conditions:{options:{caseSensitive:true,leftValue:'',typeValidation:'strict',version:2},
    conditions:[{id:randomUUID(),leftValue,rightValue,operator:{type:'string',operation:'equals'}}],combinator:'and'},options:{}});
}
const note=(x,y,width,content)=>node('Guide '+x+' '+y,'stickyNote',1,x,y,{width,height:140,content,color:5});
mkdirSync('workflows',{recursive:true});
for (const live of [false,true]) {
  const prefix=live?'/gmail':'/demo';
  const first= live ? [
    node('New inbox mail','gmailTrigger',1.3,-250,0,{pollTimes:{item:[{mode:'everyMinute'}]},simple:true,filters:{labelIds:['INBOX'],readStatus:'both'},options:{}}),
    node('Limit untrusted data','code',2,0,0,{jsCode:"return $input.all().map(({json:m},i)=>({json:{id:m.id,threadId:m.threadId,subject:String(m.Subject || m.subject || '').slice(0,250),text:String(m.snippet || '').slice(0,1600)},pairedItem:{item:i}}));"})
  ]:[
    node('Start demo','manualTrigger',1,-250,0),
    http('9 samples + 1 replay','/demo/batch',0,0,false)
  ];
  const nodes=[...first,
    http('Claim once',prefix+'/claim',250,0,live,'={{ $json }}'),
    branch('First delivery?',500,0,'={{ String($json.accepted) }}','true'),
    node('Skip duplicate','noOp',1,750,180),
    node('Score locally','code',2,750,-100,{jsCode:code}),
    http('Validate and record',prefix+'/commit',1000,-100,live,'={{ $json }}'),
    branch('Needs review?',1250,-100,'={{ $json.status }}','review'),
    node('Review queue','noOp',1,1500,-220),
    node(live?'Label queued':'Demo label recorded','noOp',1,1500,40),
    note(-250,-300,650,live?'## 01   |   Gmail intake\nSet the Gmail credential and Relay header auth. Only subject and snippet reach the classifier.':'## 01   |   Synthetic inbox\nStart the local service with npm start. Execute twice to see duplicate suppression. Open http://127.0.0.1:4391 for review.'),
    note(670,-405,640,'## 02   |   Triage\nLocal ML scores here. OpenRouter and agent mode route during Claim once. Use the matching agent worker for pending cases.')
  ];
  const edges=[[first[0].name,first[1].name],[first[1].name,'Claim once'],['Claim once','First delivery?'],['First delivery?','Score locally'],['First delivery?','Skip duplicate',1],['Score locally','Validate and record'],['Validate and record','Needs review?'],['Needs review?','Review queue'],['Needs review?',nodes[9].name,1]];
  if(live) {
    nodes.push(node('Every minute','scheduleTrigger',1.2,-250,600,{rule:{interval:[{field:'minutes',minutesInterval:1}]}}),
      http('Lease one label','/gmail/take',0,600,true,'{}'),
      node('Add approved label','gmail',2.2,250,600,{resource:'message',operation:'addLabels',messageId:'={{ $json.id }}',labelIds:'={{ [$json.labelId] }}'},{retryOnFail:true,maxTries:3,waitBetweenTries:2500}),
      branch('Replace prior Relay label?',500,600,"={{ String($json.id === $('Lease one label').first().json.id && !!$('Lease one label').first().json.previousId && $json.labelIds.includes($('Lease one label').first().json.labelId) && $json.labelIds.includes($('Lease one label').first().json.previousId)) }}",'true'),
      node('Remove prior Relay label','gmail',2.2,750,460,{resource:'message',operation:'removeLabels',messageId:"={{ $('Lease one label').first().json.id }}",labelIds:"={{ [$('Lease one label').first().json.previousId] }}"},{retryOnFail:true,maxTries:3,waitBetweenTries:2500}),
      http('Verify and close','/gmail/ack',1010,600,true,"={{ { id: $('Lease one label').first().json.id, lease: $('Lease one label').first().json.lease, returnedId: $json.id, labelIds: $json.labelIds } }}"),
      note(-250,370,875,'## 03   |   Deliver one approved label per tick\nQueue includes human decisions. Verify the same Gmail account on both nodes. Link the error workflow in Settings before publishing.'));
    edges.push(['Every minute','Lease one label'],['Lease one label','Add approved label'],['Add approved label','Replace prior Relay label?'],['Replace prior Relay label?','Remove prior Relay label'],['Replace prior Relay label?','Verify and close',1],['Remove prior Relay label','Verify and close']);
  }
  save(live?'02-gmail':'01-demo',live?'RelayGmail01':'RelayDemo01',live?'Relay | Gmail triage and label delivery':'Relay | Synthetic inbox',nodes,edges);
}
save('03-alert','RelayFailure01','Relay | Failed run alert',[
  node('Failed execution','errorTrigger',1,0,0),
  http('Alert local operator','/failure',280,0,true,"={{ { run: String($json.execution?.id || $execution.id) } }}"),
  note(0,-220,550,'## Relay   |   Failure alert\nUse Relay header auth. Select this workflow in the Gmail workflow settings. Only a run ID goes to the local console.')
],[['Failed execution','Alert local operator']]);
const previewNodes=[
  node('Start preview','manualTrigger',1,-260,0),
  node('Read ten inbox messages','gmail',2.2,0,0,{resource:'message',operation:'getAll',returnAll:false,limit:10,simple:true,filters:{labelIds:['INBOX'],readStatus:'both'},options:{}},{retryOnFail:true,maxTries:3,waitBetweenTries:2000}),
  node('Keep short excerpts','code',2,250,0,{jsCode:"return $input.all().map(({json:m},i)=>({json:{id:m.id,subject:String(m.Subject || m.subject || '').slice(0,250),text:String(m.snippet || '').slice(0,1600)},pairedItem:{item:i}}));"}),
  http('Reserve preview ID','/preview/claim',500,0,true,'={{ $json }}'),
  branch('New preview message?',750,0,'={{ String($json.accepted) }}','true'),
  node('Score or bypass','code',2,1000,-100,{jsCode:code}),
  http('Record simulated label','/preview/commit',1250,-100,true,'={{ $json }}'),
  node('Skip repeated ID','noOp',1,1000,150),
  note(-260,-270,750,'## Gmail rehearsal · no mailbox changes\nRun npm run gmail:preview on the same machine. Assign a test Gmail credential to the read step. Set Relay header auth on both HTTP steps. Open http://127.0.0.1:4393.')
];
save('04-gmail-preview','RelayPreview01','Relay | Private Gmail preview',previewNodes,
  [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[4,7,1]].map(([a,b,p=0])=>[previewNodes[a].name,previewNodes[b].name,p]));

// One case per execution keeps sub-node inputs isolated, including during concurrent runs.
for(const live of [false,true]){
  const port=live?4392:4391;
  const ai=(name,type,version,x,y,parameters,extra={})=>({
    name,type:'@n8n/n8n-nodes-langchain.'+type,typeVersion:version,id:randomUUID(),position:[x,y],parameters,...extra
  });
  const post=(name,path,x,body)=>{
    const n=http(name,path,x,0,true,body);
    n.parameters.url='http://127.0.0.1:'+port+path;
    if(path==='/agent/take')delete n.retryOnFail;
    return n;
  };
  const nodes=[
    node('Run one case','manualTrigger',1,-520,-80),
    node('Poll pending cases','scheduleTrigger',1.2,-520,100,{rule:{interval:[{field:'seconds',secondsInterval:10}]}}),
    post('Take one case','/agent/take',-260,'{}'),
    ai('Triage agent','agent',2.2,80,0,{promptType:'define',text:'={{ $json.session }}',options:{
      systemMessage:'Relay provides this case through its scoped model service. Use the connected tools and return JSON.',maxIterations:maxTurns,enableStreaming:false
    }},{onError:'continueRegularOutput'}),
    post('Validate recommendation','/agent/close',540,"={{ {session: $('Take one case').first().json.session, output: $json.output || ''} }}"),
    ai('Relay via OpenRouter','lmChatOpenAi',1.2,-390,320,{model:{__rl:true,mode:'id',value:'relay-agent'},options:{
      baseURL:'http://127.0.0.1:'+port+'/agent/v1',maxRetries:0,timeout:32000
    }}),
    ...Object.entries(tools).map(([name,description],i)=>ai(name,'toolCode',1.3,-140+i*220,320,{
      description,language:'javaScript',jsCode:"return JSON.stringify($('Take one case').first().json.context."+name+");"
    })),
    note(-530,-340,700,'## Relay agent · '+(live?'test Gmail':'synthetic demo')+'\nUse a Relay header credential on the HTTP nodes. Use a separate local OpenAI-compatible credential with Relay token and loopback URL on the model. Never use a cloud key here.'),
    note(200,-340,735,'## One bounded case\nThe model selects context tools. Relay validates observations and applies safety checks. No tool can write to Gmail. Run after the intake workflow in agent mode.')
  ];
  const edges=[[0,2],[1,2],[2,3],[3,4],[5,3,'ai_languageModel'],...Object.keys(tools).map((_,i)=>[6+i,3,'ai_tool'])];
  save(live?'06-agent-gmail':'05-agent-demo',live?'RelayAgentLive':'RelayAgentDemo','Relay | AI Agent · '+(live?'test Gmail':'synthetic demo'),nodes,
    edges.map(([a,b,p])=>[nodes[a].name,nodes[b].name,p]));
}
