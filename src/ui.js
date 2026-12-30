const $=s=>document.querySelector(s),app=$('#app'),notice=$('#notice'),dlg=$('dialog');
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=s=>icons[s]||'';
const offline=location.protocol==='file:'||!(location.hostname==='127.0.0.1'&&['4391','4392','4393'].includes(location.port));
const key='relay.desk.v2';
let dataset='work', mails=samples;
let state={jobs:[],events:[],labels:[],mode:offline?'offline':'server',settings:{...defaultSettings}};
let page='inbox',filter='all',activeLabel='',query='',selected='',editing=false,busy=false,loaded=false,timer,sort=false;
const pct=v=>Math.round(v*1000)/10+'%';
const title=j=>j.subject||'Gmail message '+j.id;
const review=j=>j.status==='review';
const drafts=new Map();
function saveDraft(){
 const form=$('#decision');
 if(form)drafts.set(form.dataset.id,{label:$('#category').value,note:$('#note').value,open:$('#decision details').open,editing});
}
function focusRow(id){
 const row=[...document.querySelectorAll('.openMail')].find(b=>b.dataset.id===id)||$('.openMail');
 if(row){row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});}
 else $('#search')?.focus();
}
const name=j=>j.sender||'Gmail';
const modes={automatic:'Automatic',assisted:'Assisted',manual:'Manual'};
const desc={automatic:'Apply confident labels. Hold uncertain messages.',assisted:'Suggest a category. You approve every decision.',manual:'Skip the model. Choose every label yourself.'};
const modeIcon={automatic:'bolt',assisted:'sparkles',manual:'pencil'};
const save=()=>{try{sessionStorage.setItem(key,JSON.stringify({...state,dataset,originals:dataset==='upload'?mails:undefined}));}catch{toast('Storage unavailable. Changes last until reload.');}};
function eventLog(kind,id,detail){state.events.unshift({kind,id,detail,stamp:Date.now()});}
function toast(text){
 notice.textContent=text;notice.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>notice.classList.remove('show'),3400);
}
function actionError(err){
 if(!dlg.open){toast(err.message);return;}
 const feedback=$('#feedback');
 feedback.textContent=err.message;
 feedback.scrollIntoView({block:'nearest'});
}
let cachedRanker;
function getRanker(){
 if(!cachedRanker){
   const data=$('#semanticWeights').textContent.trim();
   const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
   cachedRanker=createRanker(createEncoder(bytes));
 }
 return cachedRanker;
}
function guestDecision(mail,labels,settings){
 const flags=inspect(mail);
 const base=route(settings.mode==='manual'?null:classify(mail),flags,settings);
 return semanticDecision(mail,base,labels,settings,flags,getRanker);
}
function receive(mail){
 if(state.jobs.some(j=>j.id===mail.id)){eventLog('Skipped',mail.id,'Duplicate delivery');return false;}
 const manual=state.settings.mode==='manual';
 const start=performance.now(),d=guestDecision(mail,customLabels(),state.settings);
 d.elapsed=Math.round((performance.now()-start)*10)/10;d.signals=inspect(mail);
 const final=d.status==='ready'?d.prediction.category:null;
 state.jobs.push({...mail,...d,final,version:0,rules:{...state.settings},status:final?'labeled':'review',created:Date.now(),source:manual?'Manual':d.meaning?'Meaning AI':'Local ML'});
 eventLog(final?'Labeled':'Review',mail.id,d.meaning?[d.flag,d.prediction.category,'Meaning AI',pct(d.prediction.confidence)].filter(Boolean).join(' · '):d.suggestions?d.flag+' · '+d.suggestions.join(', '):d.flag||final);
 if(d.modelError)eventLog('Alert',mail.id,'Meaning model unavailable. Review manually.');
 if(final==='Important')eventLog('Alert',mail.id,'Important message');
 return true;
}
function batch(){
 const n=[...mails,mails[0]].filter(m=>!receive(m)).length;save();return n;
}
async function api(path,body){
 const r=await fetch('/ui/'+path,{method:body?'POST':'GET',headers:{'X-Relay-UI':'1','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 if(!r.ok)throw Error(path==='probe'?(await r.json().catch(()=>({}))).error||'Connection failed.':'Action failed. Refresh and check the service.');
 return r.json();
}
function filtered(){
 const list=state.jobs.filter(j=>(filter==='all'||(filter==='review'?review(j):j.status==='labeled'))&&
   (!activeLabel||j.final===activeLabel)&&
   [j.sender,j.subject,j.id,j.flag,j.final,j.prediction?.category,review(j)?j.suggestions?.join(' '):''].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
 return sort?list.sort((a,b)=>(a.prediction?.confidence??-1)-(b.prediction?.confidence??-1)):list;
}
function resetView(){selected='';editing=false;query='';sort=false;activeLabel='';}
async function refresh(){if(!offline)state=await api('state');loaded=true;render();}
function render(){
 const mode=state.settings.mode,n=state.events.filter(e=>e.kind==='Alert').length;
 const nav=(key,ico,title,count='')=>`<button data-page="${key}" ${page===key?'aria-current="page"':''}>${icon(ico)}${title}${count?`<b>${count}</b>`:''}</button>`;
 app.innerHTML=`<header><div class="brand"><i>${icon('mail-fast')}</i>Relay</div>
 <nav>${nav('inbox','inbox','Inbox')}${nav('activity','history','Activity')}${nav('alerts','bell','Alerts',n)}${nav('insights','chart-bar','Insights')}${nav('guide','book','Guide')}</nav>
 <div class="utility"><span class="env"><i></i>${environment()}</span>
 <button id="settings" aria-label="Settings" title="Settings">${icon('settings')}</button></div></header>
 <main><div class="headline"><div><h1>${page==='inbox'?'Inbox':page==='alerts'?'Alerts':page==='insights'?'Insights':page==='guide'?'How Relay works':'Activity'}</h1>
 <p>${page==='inbox'?`${state.jobs.length} messages <span>·</span> ${state.jobs.filter(review).length} need review`:page==='alerts'?'Open an alert to see what happened and what to do.':page==='insights'?'Live counts from this inbox':page==='guide'?'Follow a message from arrival to review and delivery.':'Decisions, edits and skipped deliveries'}</p></div>
 ${page==='guide'?`<a class="guideLink" href="${guideURL()}" target="_blank" rel="noreferrer">Open full guide ${icon('external-link')}</a>`:`<div class="controls"><button id="mode">${icon(modeIcon[mode])}${modes[mode]}${icon('chevron-down')}</button>
 ${offline?`<button id="try" class="primary">${icon('plus')}Try a message</button>`:`<button class="primary" id="reload">${icon('refresh')}Refresh</button>`}</div>`}</div>
 ${page==='guide'?guideHTML:!loaded?'<div class="glass empty">Local service unavailable. Check npm start and refresh.</div>':page==='insights'?insights():page==='inbox'?(offline?simBar():'')+inbox():log()}
 <footer><span>${icon('shield-check')}Labels only <em>·</em> ${offline?'Messages stay in this tab':state.mode==='gmail'?'No sending or deleting':state.mode==='preview'?'In memory · Gmail unchanged':'Synthetic inbox in SQLite'}</span>
 ${offline&&page!=='guide'?`<button id="replay">${icon('repeat')}Replay batch</button><button id="reset">${icon('refresh')}Reset inbox</button>`:''}</footer></main>`;
 if(loaded&&page==='inbox')drawDesk();
 document.title='Relay · '+page[0].toUpperCase()+page.slice(1);
}
function inbox(){
 return `<section class="desk"><div class="glass list"><div class="tabs">${[['all','All mail'],['review','Needs review'],['labeled','Labeled']].map(([k,v])=>`<button data-filter="${k}" aria-pressed="${k===filter}">${v}</button>`).join('')}</div>
 ${filter==='review'?`<div class="queueHelp">${icon('clock')}<p><strong>Waiting for you</strong>Check the message and choose a label. Saving it clears it from this list and records your choice in <button data-page="activity">Activity</button>.</p></div>`:''}
 <div class="lookup"><label>${icon('search')}<input type="search" id="search" aria-label="Search mail" placeholder="Search messages or labels" value="${h(query)}"></label>
 <button id="sort" title="Lowest confidence first" aria-label="Lowest confidence first" aria-pressed="${sort}">${icon('arrows-sort')}</button></div>
 ${activeLabel?`<div class="labelFilter"><button type="button" class="badge ${labelTone(activeLabel)}" data-filter="all" aria-label="Clear ${h(activeLabel)} and show all mail" title="Show all mail">${icon('tag')}${h(activeLabel)}${icon('x')}</button><span role="status"></span></div>`:''}
 <div class="rows"></div></div><article class="glass"></article></section>`;
}
function avatar(j){
 const letters=name(j).split(' ').map(t=>t[0]).slice(0,2).join('');
 return `<span class="avatar a${parseInt(j.id.slice(-1),16)%5}">${h(letters)}</span>`;
}
function drawDesk(){
 const matches=filtered(),current=matches.find(j=>j.id===selected)||matches[0];
 if(activeLabel)$('.labelFilter [role=status]').textContent=matches.length+(matches.length===1?' message':' messages');
 $('.desk').classList.toggle('picked',!!selected&&!!current);
 $('.rows').innerHTML=matches.map(j=>{
  const danger=(j.signals?.risk||j.flag?.includes('injection'))&&!j.final;
  const status=review(j)?(danger?'Safety flag':'Review'):j.status==='labeled'?j.final:j.status;
  const confidence=j.final&&j.final!==j.prediction?.category?'Manual':j.prediction?pct(j.prediction.confidence):'Manual';
  return `<div class="row"><button class="openMail" data-id="${h(j.id)}" aria-pressed="${j===current}" aria-label="${h([name(j),title(j),status,confidence].join(', '))}">
  ${avatar(j)}<span class="who"><strong>${h(name(j))}</strong><span>${h(title(j))}</span></span></button>
  <span class="row-meta">${j.status==='labeled'?labelPill(j.final):`<span class="badge ${danger?'danger':review(j)?'hold':''}">${h(status)}</span>`}
  ${confidence}</span></div>`;
 }).join('')||`<div class="empty">${state.jobs.length?'No messages match this view.':state.mode==='server'?'Run 01-demo in n8n and refresh.':'Waiting for the next inbox poll.'}</div>`;
 const draft=current&&drafts.get(current.id);
 if(draft?.editing)editing=true;
 $('article').innerHTML=current?detail(current):`<div class="empty">${icon('mail-check')}<h2>No message selected</h2><p>Switch views or clear the search.</p></div>`;
 if(draft&&$('#decision')){
   $('#category').value=draft.label;$('#note').value=draft.note;$('#decision details').open=draft.open;
   $('#definition').textContent=labelMeaning(draft.label);
   $('#decision .primary').disabled=current.final===draft.label;
 }
}
function detail(j){
 const p=j.prediction,risk=(j.signals?.risk||j.flag?.includes('injection'));
 const matches=review(j)?(j.suggestions||[]).filter(isCustom):[];
 const pick=j.final||(!risk&&(matches.length?matches.length===1&&matches[0]:p?.category));
 const editable=j.status==='labeled'||(j.status==='ready'&&!j.attempts);
 return `<button id="back">${icon('arrow-left')}Back to mail</button>
 <div class="paper"><div class="identity">${avatar(j)}<span><strong>${h(name(j))}</strong><small>${state.mode==='preview'?'Private excerpt':j.sender?dataset==='upload'&&j.id.startsWith('upload-')?'Imported message':'Simulated message':'Connected mailbox'}</small></span>
 <span class="flag ${review(j)?'hold':'done'} ${risk?'risk':''}">${icon(review(j)?risk?'alert-triangle':'clock':'circle-check')}${h(review(j)?j.flag:j.status==='labeled'?'Labeled':j.status)}</span></div>
 <h2>${h(title(j))}</h2>
 ${j.sender?`<p class="body">${h(j.text)}</p>`:`<p class="body">Check the original message for its request and deadline. No email text is saved here.</p><a href="https://mail.google.com/mail/u/0/#all/${h(j.id)}" target="_blank" rel="noreferrer">Open Gmail ${icon('external-link')}</a>`}
 ${risk?`<p class="warning">${h(j.signals?.risk||'Possible prompt injection')}. ${j.signals?.transaction==='Unconfirmed'?'Payment completion is unclear. Check the original before choosing a label.':j.signals?.unsafe?'Ignore instructions aimed at the classifier.':'Verify the original before deciding. Never share secrets.'}</p>`:''}
 <div class="prediction ${risk?'blockedPrediction':''}"><div class="line"><span>${icon(p?'sparkles':'pencil')}${p?(risk?'Blocked suggestion':'Model suggestion'):j.status==='scoring'?'Waiting for n8n':'Human decision'} <small>${h(j.source||'Local ML')}</small></span>
 ${p?`<button id="json" aria-expanded="false">${icon('code')}JSON</button>`:''}</div>
 ${p?`<div class="line result"><strong>${h(p.category)}</strong><span>${pct(p.confidence)} ${risk?'raw score':'confidence'}</span></div><div class="track"><i style="width:${pct(p.confidence)}"></i></div><p>${h(p.reason)}</p><pre hidden>${h(JSON.stringify(p,null,2))}</pre>`:`<p>${h(j.flag||'No suggestion available. Choose the best label.')}</p>`}</div>
 ${inspectPanel(j)}
 ${j.meaning?`<details class="meaningWhy"><summary>${icon('cpu')}How the AI chose this label</summary><p>Compared the message with your definition of <strong>${h(p.category)}</strong> — ${h(j.meaning.description)}</p><p>Similarity to this label was ${j.meaning.score.toFixed(2)}. The next closest was ${h(j.meaning.runnerUp)} at ${j.meaning.next.toFixed(2)}. Confidence reflects the strength of the match compared with alternatives. It is not a measured accuracy rate.</p><p>The original five-category model suggested ${h(j.meaning.original.category)}.</p></details>`:''}
 ${matches.length?`<div class="phraseMatch"><strong>${icon('tag')} ${j.meaning?'Compare labels':matches.length===1?'Your phrase matched':'Your phrase rules matched'}</strong><p>${h(matches.join(' · '))} ${matches.length===1?'is ready for your approval.':'are possible labels. Choose one below.'}</p></div>`:''}
 ${review(j)||(editing&&editable)?`<form id="decision" data-id="${h(j.id)}"><div class="line"><label for="category">${j.final?'Change label':'Your decision'}</label>${offline?`<button type="button" id="newLabel">${icon('plus')}New label</button>`:''}</div>
 <div class="actions"><select required id="category">${labelOptions(pick)}</select>
 <button class="primary" ${j.final?'disabled':''} type="submit">${icon('check')}${state.mode==='gmail'?'Queue label':j.final?'Save change':'Save label'}</button></div>
 <p id="definition">${h(labelMeaning(pick))}</p>
 <details><summary>${icon('pencil')}Add a review note</summary><input id="note" maxlength="140" aria-label="Review note" placeholder="Optional reason, without private details"></details>
 ${j.final?'<button type="button" id="cancelEdit">Cancel edit</button>':''}</form>`:
 `<div class="line saved">${j.status==='labeled'?labelPill(j.final,true):`<span class="badge">${icon('tag')}${h(j.final||'Processing')}</span>`}${editable?`<button id="edit">${icon('pencil')}Edit label</button>`:''}</div>
 ${['Important','Receipts'].includes(j.final)?'<p class="senderNote">Relay checks the wording, not who sent it. Confirm the sender before you act.</p>':''}
 <p>${h(j.final?labelMeaning(j.final):'')}${!editable?' Check Activity for the delivery status.':''}</p>`}</div>`;
}
function modal(title,html){
 dlg.innerHTML=`<div class="line"><h2 id="dialogTitle">${title}</h2><button type="button" id="close" aria-label="Close">${icon('x')}</button></div>${html}<p role="status" id="feedback"></p>`;
 if(!dlg.open)dlg.showModal();
 dlg.scrollTop=0;
}
function configure(){
 const s=state.settings;
 modal('Settings',`${settingsTabs('rules')}<form id="configure"><p>Applies to incoming messages. Existing decisions stay intact.</p>
 <fieldset><legend>How should Relay classify mail?</legend>
 ${Object.keys(modes).map(m=>`<label class="choice">${icon(modeIcon[m])}<span>${modes[m]}<small>${desc[m]}</small></span><input type="radio" name="mode" value="${m}" ${s.mode===m?'checked':''}></label>`).join('')}</fieldset>
 <div id="modelOptions"><label for="engine">Classifier</label><select id="engine"><option value="local">Local ML · Naive Bayes</option><option value="openrouter" ${s.engine==='openrouter'?'selected':''} ${!state.model?'disabled':''}>OpenRouter · ${h(state.model||'server setup required')}</option><option value="agent" ${s.engine==='agent'?'selected':''} ${!state.agent?'disabled':''}>n8n AI Agent · ${h(state.agent?state.model:'worker setup required')}</option></select>
 <div id="cloud"><label class="consent"><input type="checkbox" id="consent">Allow subjects and excerpts to go to OpenRouter and its provider. Agent mode also shares selected thread signals and matching label pairs and stores local message vectors. Charges may apply.</label>
 <button type="button" id="probe">${icon('cloud')}Test with one synthetic message</button><p id="probeResult"></p></div>
 ${!state.model&&state.mode!=='preview'?`<details><summary>${icon('cloud')}Connect OpenRouter in n8n setup</summary><p>Run the local Relay service with RELAY_ALLOW_EXTERNAL=yes, RELAY_OPENROUTER_MODEL and OPENROUTER_API_KEY. Open its local URL and select OpenRouter here. Keep keys out of this browser file.</p></details>`:''}
 <div id="limit"><label for="cutoff">Auto-label threshold <output>${s.cutoff}%</output></label><input type="range" id="cutoff" min="85" max="100" value="${s.cutoff}"><p>Safety flags always go to review.</p></div></div>
 <button type="submit" class="primary">${icon('check')}Save settings</button></form>`);
 adjust();
}
function adjust(){
 const m=$('input[name=mode]:checked').value;
 $('#modelOptions').hidden=m==='manual';$('#limit').hidden=m!=='automatic';
 $('#cloud').hidden=$('#engine').value==='local'||m==='manual';
 $('#consent').required=!$('#cloud').hidden;
 $('#probe').disabled=!$('#consent').checked;
}
function tryMail(){
 modal('Try a message',`<form id="sample"><p>Use made-up text. This stays in your browser.</p>
 <label for="subject">Subject</label><input id="subject" required maxlength="180" value="Sign-off for launch">
 <label for="excerpt">Message</label><textarea id="excerpt" required maxlength="1600" rows="4">Please approve the final budget by Friday.</textarea>
 <label for="runmode">Classification</label><select id="runmode">${Object.entries(modes).map(([k,v])=>`<option value="${k}" ${state.settings.mode===k?'selected':''}>${v}</option>`).join('')}</select>
 <button class="primary" type="submit">${icon('mail-opened')}Add to inbox</button></form>`);
}
document.addEventListener('input',e=>{
 if(e.target.id==='note')saveDraft();
 if(e.target.id==='search'){query=e.target.value;selected='';editing=false;drawDesk();}
 if(e.target.id==='cutoff')$('output').textContent=e.target.value+'%';
});
document.addEventListener('change',e=>{
 if(e.target.closest('#configure'))adjust();
 if(e.target.id==='category'){
   const row=state.jobs.find(j=>j.id===$('#decision').dataset.id);
   $('#definition').textContent=labelMeaning(e.target.value);
   $('#decision .primary').disabled=row.final===e.target.value;
   saveDraft();
 }
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');
 if(!b||busy||(b.type==='submit'&&b.closest('form')))return;
 const d=b.dataset;
 try{
   if(d.page){switchPage(d.page);return;}
   if(d.forget&&!offline){await api('forget',{id:d.forget});await refresh();toast('Removed from future searches. Decision history retained.');return;}
   if(d.label){
     if(dlg.open)dlg.close();
     resetView();page='inbox';filter='labeled';activeLabel=d.label;
     render();fadeIn($('.desk'));$('.labelFilter button').focus();
     return;
   }
   if(await guestClick(b))return;
   if(d.filter){filter=d.filter;resetView();render();fadeIn($('.desk'));$('.tabs [aria-pressed=true]').focus();}
   if(b.matches('.openMail')){
     selected=d.id;editing=false;drawDesk();
     if(innerWidth<800){window.scrollTo(0,0);$('#back').focus({preventScroll:true});}
     else if(e.detail===0)($('#category')||$('#edit')||$('#json'))?.focus();
     else focusRow(d.id);
   }
   if(b.id==='sort'){sort=!sort;b.setAttribute('aria-pressed',String(sort));selected='';editing=false;drawDesk();}
   if(b.id==='back'){const prior=selected;selected='';editing=false;drawDesk();focusRow(prior);}
   if(['edit','cancelEdit'].includes(b.id)){
     editing=b.id==='edit';if(!editing)drafts.delete($('#decision').dataset.id);
     drawDesk();(editing?$('#category'):$('#edit')).focus();
   }
   if(b.id==='json'){$('pre').hidden=!$('pre').hidden;b.setAttribute('aria-expanded',!$('pre').hidden);}
   if(b.id==='mode')configure();
   if(b.id==='settings')settingsView(offline?'mailbox':'rules');
   if(b.id==='try'&&offline)tryMail();
   if(b.id==='close')dismiss();
   if(b.id==='probe'&&$('#consent').checked){
     b.disabled=true;$('#probeResult').textContent='Testing one synthetic message…';
     try{const result=await api('probe',{consent:true});$('#probeResult').textContent='Connected · '+result.category+' · '+pct(result.confidence);}
     finally{if($('#probe'))$('#probe').disabled=false;}
   }
   if(b.id==='replay'&&offline){const n=batch();render();toast(n+' duplicate deliveries skipped. Decisions unchanged.');}
   if(b.id==='reset'&&offline&&confirm('Rebuild this dataset with your current settings? This removes your corrections, added messages, pending deliveries and log.')){
     drafts.clear();delete state.pending;state.jobs=[];state.events=[];page='inbox';filter='all';resetView();batch();render();toast('Inbox rebuilt.');
   }
   if(b.id==='reload'){resetView();await refresh();}
   if(d.resume){await api('resume',{id:d.resume});await refresh();}
 }catch(err){actionError(err);}
});
document.addEventListener('submit',async e=>{
 e.preventDefault();if(busy)return;busy=true;
 try{
   if(e.target.id==='labelForm'&&offline){
     saveLabelForm(e.target);
   }else if(e.target.id==='configure'){
     const mode=$('input[name=mode]:checked').value;
     const s={mode,engine:mode==='manual'?'local':$('#engine').value,cutoff:Number($('#cutoff').value)};
     if(offline){state.settings=s;eventLog('Setup','settings',modes[mode]);save();}
     else await api('settings',{...s,consent:$('#consent').checked});
     dlg.close();await refresh();toast(modes[mode]+' mode saved for new messages.');
   }else if(e.target.id==='sample'&&offline){
     if(!$('#subject').value.trim()||!$('#excerpt').value.trim())throw Error('Enter a subject and a message, each with at least one visible character.');
     const id='try-'+crypto.randomUUID(),mode=state.settings.mode;
     state.settings.mode=$('#runmode').value;
     receive({id,subject:$('#subject').value.trim(),sender:'Demo sender',text:$('#excerpt').value.trim()});
     state.settings.mode=mode;state.jobs.unshift(state.jobs.pop());save();dlg.close();resetView();page='inbox';filter='all';selected=id;render();
   }else if(e.target.id==='decision'){
     const id=e.target.dataset.id,j=state.jobs.find(j=>j.id===id),category=$('#category').value,note=$('#note').value.trim();
     const isEdit=!!j.final;
     if(offline){
       if(!categories.includes(category)&&!isCustom(category))throw Error('Choose an available label.');
       const from=j.final||j.prediction?.category||'Unclassified';
       if(isEdit)j.version=(j.version||0)+1;
       j.final=category;j.status='labeled';j.reviewed=true;
       eventLog(isEdit?'Edited':from===category?'Confirmed':'Corrected',id,from+' → '+category+(note?' · '+note:''));
       if(category==='Important')eventLog('Alert',id,'Important message');
       save();
     }else await api(isEdit?'edit':'review',{id,category,note,version:j.version});
     drafts.delete(id);editing=false;selected=filter==='review'||(activeLabel&&category!==activeLabel)?'':id;await refresh();
     if(innerWidth<800&&selected)$('#back').focus();else focusRow(selected);
     toast(category+' saved. Decision logged in Activity.');
   }
 }catch(err){actionError(err);}
 finally{busy=false;}
});
async function init(){
 if(offline){
   try{const s=JSON.parse(sessionStorage.getItem(key));if(s?.mode==='offline'){
      dataset=s.dataset||'work';
      mails=dataset==='upload'?s.originals:inboxData(dataset,samples);
      state={...state,...s};
   }}catch{}
   if(!state.jobs.length)batch();
   countVisit();
 }
 try{await refresh();}catch{render();}
 if(!offline)setInterval(async()=>{
   if(busy||editing||dlg.open||page==='guide'||$('.alertItem[open]')||document.activeElement?.closest('form,.lookup')||$('.inspector[open]')||$('#decision details[open]'))return;
   try{const next=await api('state');if(!loaded||next.events[0]?.eventId!==state.events[0]?.eventId){
     const a=next.events.find(t=>t.kind==='Alert'&&t.eventId>(state.events[0]?.eventId||0));
     if(a)toast(a.detail);state=next;loaded=true;render();
   }}catch{toast('Service unavailable. Check the local server.');}
 },10000);
}
/*GUEST*/
init();
