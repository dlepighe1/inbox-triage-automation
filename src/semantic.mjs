import {cosine} from './embeddings.mjs';
import {applyLabelRules,labelMatches} from './labels.mjs';

// Compare to ordinary mail too. A single user label cannot win by default.
const standardTopics=[
 ['Important','Important Urgent action needed by a deadline'],
 ['Requests','Request Please reply to this question or send me the document'],
 ['Updates','Updates Weekly news, status report, changes to the project'],
 ['Updates','Logistics Meeting schedule or location has changed to another room at the same building'],
 ['Receipts','Receipt Payment received, order confirmed or refunded'],
 ['Promotions','Promotions Special sale discount, shop the deal now']
];
export function createRanker(encode){
 const standard=standardTopics.map(([name,text])=>({name,vector:encode(text)}));
 let cacheKey='',custom=[];
 return (mail,labels)=>{
   const enabled=labels.filter(l=>l.semantic&&l.description);
   if(!enabled.length)return null;
   const key=JSON.stringify(enabled.map(l=>[l.name,l.description]));
   if(key!==cacheKey){
     custom=enabled.map(l=>({name:l.name,vector:encode(l.name+' '+l.description)}));
     cacheKey=key;
   }
   const vector=encode(mail.subject+'. '+mail.text);
   const scored=items=>items.map(({name,vector:v})=>({name,score:cosine(v,vector)})).sort((a,b)=>b.score-a.score);
   const ranked=scored(custom),ordinary=scored(standard),best=ranked[0];
   const other=[...ranked.slice(1),...ordinary].sort((a,b)=>b.score-a.score)[0];
   // A null candidate avoids spurious high certainty on out-of-domain messages.
   // Relative confidence is a ranking heuristic, not an accuracy estimate.
   const alternatives=[...ranked.slice(1),...ordinary,{score:.38}];
   const mass=alternatives.reduce((sum,t)=>sum+Math.exp((t.score-best.score)/.05),0);
   return {name:best.name,score:best.score,ordinary:ordinary[0],other,
     confidence:Math.min(.999,Math.floor(1000/(1+mass))/1000),
     close:ranked.filter(l=>best.score-l.score<.08).map(l=>l.name)};
 };
}

export function semanticDecision(mail,base,labels,settings,flags,getRanker){
 const fallback=applyLabelRules(mail,base,labels,settings.mode,flags);
 if(settings.mode==='manual'||flags.unsafe||flags.risk||flags.empty||!base.prediction||
   !labels.some(l=>l.semantic&&l.description))return fallback;
 // Do not displace priority decisions or release a possible deadline from review.
 if(base.prediction.category==='Important'||flags.possibleDeadline||base.flag==='Check requested action')return fallback;
 let result;
 try{result=getRanker()(mail,labels);}catch{
   return {...base,status:'review',flag:'Meaning model unavailable',modelError:true};
 }
 if(!result||result.score<.35||result.ordinary.score>result.score)return fallback;
 const {name,score,other,confidence,close}=result;
 const phrases=labelMatches(mail,labels);
 const conflict=phrases.some(l=>l!==name);
 const ambiguous=close.length>1||score-other.score<.08;
 const flag=conflict?'Conflicting label rules':ambiguous?'Close meaning match':
   confidence<settings.cutoff/100?'Low confidence':settings.mode==='assisted'?'Confirm suggestion':'';
 const reason='Meaning matches '+name+' more closely than '+other.name+'.';
 const prediction={category:name,confidence,reason:ambiguous?'Several labels have similar meanings. Check the message.':reason};
 return {status:flag?'review':'ready',prediction,flag,
   meaning:{score,runnerUp:other.name,next:other.score,original:base.prediction,conflict,
     description:labels.find(l=>l.name===name).description},
   ...(conflict||close.length>1?{suggestions:[...new Set([...close,...phrases])]}:{})};
}

// Revisit existing guest decisions in place. Never replay delivery or touch the mailbox.
export function recheckInbox(state,drafts,decide,record){
 if(state.mode!=='offline'||state.settings.mode==='manual')return 0;
 // Earlier tabs recorded human choices in Activity before jobs had a reviewed flag.
 const reviewed=new Set(state.events.filter(e=>['Edited','Confirmed','Corrected'].includes(e.kind)).map(e=>e.id));
 const outcome=j=>j.final||'Review · '+(j.suggestions?.join(', ')||j.prediction?.category||j.flag);
 let changed=0;
 for(const job of state.jobs){
   if(job.reviewed||reviewed.has(job.id)||job.version>0||job.source==='Manual'||drafts.has(job.id))continue;
   const settings=job.rules||state.settings;
   if(settings.mode==='manual')continue;
   const d=decide(job,state.labels,settings);
   const before=outcome(job),prior=job.final;
   const final=d.status==='ready'?d.prediction.category:null;
   if(d.modelError&&!job.modelError)record('Alert',job.id,'Meaning model unavailable. Review manually.');
   Object.assign(job,{meaning:undefined,suggestions:undefined,modelError:undefined},d,{
     final,status:final?'labeled':'review',source:d.meaning?'Meaning AI':'Local ML'
   });
   const after=outcome(job);
   if(before===after)continue;
   changed++;
   record('Reclassified',job.id,before+' → '+after);
   if(final==='Important'&&prior!==final&&!state.events.some(e=>e.id===job.id&&e.kind==='Alert'&&e.detail==='Important message'))
     record('Alert',job.id,'Important message');
 }
 return changed;
}
