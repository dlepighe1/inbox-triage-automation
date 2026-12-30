const smokeTrace=/*TRACE*/null;
const toolTitles={
  assessRisk:'Risk assessment',extractDeadline:'Deadline check',checkTransactionStatus:'Transaction check',
  getThreadContext:'Earlier conversation',searchPastCorrections:'Similar corrections',requestHumanReview:'Human review requested'
};
function toolDetail(name,data){
  if(!data)return '';
  switch(name){
    case 'searchPastCorrections':return data.matches.map(m=>m.original+' → '+m.final+' · '+m.similarity+' similarity').join(', ')||'No matching corrections';
    case 'getThreadContext':return data.prior.map(p=>[p.final||'Undecided',p.risk].filter(Boolean).join(' · ')).join(', ')||'No earlier messages in Relay';
    case 'extractDeadline':return data.time||'No explicit deadline found';
    case 'assessRisk':return data.hold||'No rule triggered';
    case 'checkTransactionStatus':return data.status;
    case 'requestHumanReview':return 'Automatic labeling blocked';
    default:return '';
  }
}
function inspectPanel(j){
  const f=j.signals||inspect(j),tools=j.trace||[];
  const line=(k,v)=>`<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`;
  const checks=[
    line('Decision source',j.source),
    line('Safety check',f.risk||'No rule triggered'),
    line('Action language',f.request?'Detected':'No explicit request found'),
    line('Deadline',f.due||(f.possibleDeadline?'Possible deadline':'No explicit deadline found')),
    f.transaction!=='Unknown'&&f.transaction?line('Transaction',f.transaction):'',
    line('Outcome',j.final?'Label · '+j.final:j.flag||'Processing'),
    j.elapsed!=null?line('Decision time',j.elapsed+' ms'):''
  ].join('');
  return `<details class="inspector"><summary>${icon('adjustments-horizontal')}Decision inspector <small>${tools.length?tools.length+' tool calls':j.source||'Local ML'}</small></summary>
    <dl>${checks}</dl>${tools.length?`<h3>Agent activity</h3><ol>${tools.map(t=>`<li><strong>${h(toolTitles[t])}</strong>${h(toolDetail(t,j.evidence?.[t]))}</li>`).join('')}</ol>`:''}
    ${j.usage?`<p>${j.usage.requests} provider attempts · ${j.usage.incomplete?'Cost incomplete':'$'+j.usage.usd.toFixed(6)}</p>`:''}
    <p>Checks use the available excerpt. A model score measures preference, not verified accuracy.</p></details>`;
}
function exampleTrace(){
  const proof=smokeTrace;
  return `<details class="traceExample"><summary>${icon('cpu')}View a recorded n8n agent run</summary>
  <p>Separate synthetic test · real n8n tools and simulated model responses. This example is excluded from your inbox counts.</p>
  <ol>${proof.trace.map(t=>`<li><strong>${h(toolTitles[t])}</strong> · ${h(toolDetail(t,proof.evidence[t]))}</li>`).join('')}</ol>
  <p>${proof.rounds} model rounds · ${h(proof.prediction.category)} at ${pct(proof.prediction.confidence)}. ${h(proof.flag)}. No label was applied.</p></details>`;
}
function insights(){
  const jobs=state.jobs,memories=state.memories||[],n=jobs.length;
  const held=jobs.filter(review),auto=jobs.filter(j=>j.final&&!j.reviewed);
  const verified=jobs.filter(j=>j.reviewed&&j.prediction&&j.final);
  const changed=verified.filter(j=>j.prediction.category!==j.final);
  const usage=jobs.flatMap(j=>j.usage?[j.usage]:[]);
  const sum=(items,f)=>items.reduce((a,j)=>a+f(j),0);
  const duration=jobs.filter(j=>Number.isFinite(j.elapsed));
  const money=usage.some(u=>u.incomplete)?'Incomplete':'$'+sum(usage,u=>u.usd).toFixed(5);
  const metric=(name,value,hint)=>`<div><dt>${h(name)}</dt><dd>${h(value)}</dd><small>${h(hint)}</small></div>`;
  const bar=(name,count,total,tone='')=>`<div class="bar ${tone}"><span>${h(name)}</span><div><i style="width:${total?100*count/total:0}%"></i></div><b>${count}</b></div>`;
  const matches=jobs.filter(j=>j.evidence?.searchPastCorrections?.matches?.length);
  const matchedReviews=matches.filter(j=>j.reviewed&&j.final&&j.prediction);
  const toolCalls=jobs.flatMap(j=>j.trace||[]);
  const atRisk=held.filter(j=>j.prediction?.category==='Important'||j.signals?.possibleDeadline);
  return `<section class="glass insights">
   <div class="statline"><h2>Decision outcomes</h2><span>${h(environment())} · ${n} messages</span></div>
   <dl class="metrics">
   ${metric('Automatic labels',auto.length,n?pct(auto.length/n)+' of this inbox':'No decisions yet')}
   ${metric('Waiting for review',held.length,atRisk.length+(atRisk.length===1?' possible priority':' possible priorities'))}
   ${metric('Corrections',changed.length,verified.length+(verified.length===1?' suggestion reviewed':' suggestions reviewed'))}
   ${metric('Reviewer agreement',verified.length?pct(1-changed.length/verified.length):'—','Reviewed suggestions only')}
   </dl>
   <div class="breakdown"><div><h3>Current labels</h3>
   ${[...new Set([...categories,...jobs.map(j=>j.final).filter(Boolean)])].map(c=>bar(c,jobs.filter(j=>j.final===c).length,n)).join('')}
   ${bar('Needs review',held.length,n,'amber')}
   </div><div><h3>Agent activity</h3>
   ${toolCalls.length?Object.entries(toolTitles).map(([t,name])=>bar(name,toolCalls.filter(v=>v===t).length,toolCalls.length)).join(''):`<p>${offline?'The guest inbox runs local models. Connect the n8n agent in a private setup to record tool calls.':'No verified tool calls in this inbox yet.'}</p>`}
   ${offline?exampleTrace():''}
   <p>${sum(usage,u=>u.requests)} inference attempts · ${money} reported cost</p>
   <p>${duration.length?Math.round(sum(duration,j=>j.elapsed)/duration.length)+' ms average intake to decision, including queue time.':'No decision timing recorded.'}</p>
   </div></div>
   <div class="memory"><h3>Correction memory</h3>
    <p>${matches.length?'Decisions with similar examples · '+matches.length:'No decisions have used similar examples.'} ${matchedReviews.length?matchedReviews.filter(j=>j.prediction.category!==j.final).length+' of '+matchedReviews.length+' reviewed suggestions with matches needed another correction.':''}</p>
    ${memories.length?memories.map(m=>`<div class="learned"><span>${h(m.id)} · ${h(m.original)} → ${h(m.final)}</span><button data-forget="${h(m.id)}">Forget</button></div>`).join(''):'<p>No saved examples. In agent mode, eligible corrections become available for future decisions.</p>'}
   </div><p class="scope">Reviewer agreement excludes unreviewed mail. Use a separate labeled study to measure accuracy. Costs cover recorded decisions only, excluding probes.</p></section>`;
}
