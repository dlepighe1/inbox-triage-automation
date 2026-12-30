// Connected consoles only expose labels configured by the local operator.
function customLabels(){
 return Array.isArray(state.labels)?state.labels:[];
}
function isCustom(value){return customLabels().some(l=>l.name===value);}
function labelTone(value){return isCustom(value)?'userLabel':value==='Important'?'important':'';}
function labelPill(value,withIcon=false){
 const label=h(value),hint='Show all mail labeled '+label;
 return `<button type="button" class="badge ${labelTone(value)}" data-label="${label}" title="${hint}" aria-label="${hint}">${withIcon?icon('tag'):''}${label}</button>`;
}
function labelMeaning(value){
 if(categories.includes(value))return definitions[value];
 const custom=customLabels().find(l=>l.name===value);
 return custom?custom.description||'Your custom label for this demo.':'Choose a label.';
}
function labelOptions(pick){
 const option=name=>`<option value="${h(name)}" ${name===pick?'selected':''}>${h(name)}</option>`;
 const prompt=pick?'':'<option value="">Choose a label</option>';
 const builtIn=categories.map(option).join('');
 return prompt+(customLabels().length?`<optgroup label="Your labels">${customLabels().map(l=>option(l.name)).join('')}</optgroup><optgroup label="Built-in categories">${builtIn}</optgroup>`:builtIn);
}
function labelUse(name){
 return state.jobs.filter(j=>j.final===name||(review(j)&&(j.prediction?.category===name||j.suggestions?.includes(name)))).length;
}
function labelManager(forMessage='',index=-1){
 const list=customLabels(),item=list[index],inUse=item&&labelUse(item.name);
 const controls=list.map((l,i)=>{
   const count=labelUse(l.name);
   return `<div class="labelRow"><div>${labelPill(l.name)}
   <small>${count?count+' linked · ':''}${l.semantic?'Meaning AI · '+h(l.description):l.phrases.length?h(l.phrases.join(', ')):'Manual selection'}</small></div>
   <button data-modify="${i}" aria-label="Edit ${h(l.name)}">${icon('pencil')}</button>
   <button data-drop="${i}" aria-label="Remove ${h(l.name)}">${icon('x')}</button></div>`;
 }).join('');
 modal(forMessage?'New label':'Settings',`${forMessage?'':settingsTabs('labels')}
 <form id="labelForm" data-index="${index}" data-message="${h(forMessage)}">
 ${forMessage?'':`<div class="line"><strong>${item?'Edit label':'Custom labels'}</strong><span class="badge">Guest demo</span></div>`}
 <p>${forMessage?'Create a label, then save your decision.':state.settings.mode==='manual'?'Manual mode leaves labeling to you.':'Saving rechecks your inbox and keeps your edits.'} ${!item?'<button type="button" id="labelExample">Use an example</button>':''}</p>
 <label for="customName">Label name</label>
 <input id="customName" required maxlength="32" autocomplete="off" placeholder="Interviews" value="${h(item?.name)}" ${inUse?'readonly':''}>
 ${inUse?'<small>Linked labels keep their name so past decisions stay clear.</small>':''}
 <label for="customNote">Meaning <small>Optional</small></label>
 <input id="customNote" maxlength="120" autocomplete="off" placeholder="Interviews, recruiting and hiring conversations" value="${h(item?.description)}">
 <div class="meaningSettings"><label class="consent" for="customAI"><input type="checkbox" id="customAI" ${item?.semantic?'checked':''}>${icon('sparkles')}Classify by meaning</label>
 <small id="aiHelp"></small>
 <details id="meaningTrial" hidden><summary>${icon('mail-opened')}Test a message</summary>
 <label for="trialSubject">Subject</label><input id="trialSubject" maxlength="250" autocomplete="off" placeholder="Next steps">
 <label for="trialBody">Message</label><textarea rows="2" id="trialBody" maxlength="1600" placeholder="Paste a fictional message here"></textarea>
 <p role="status" id="trialResult"></p></details></div>
 <label for="customTerms">Match phrases <small>Optional</small></label>
 <input id="customTerms" maxlength="398" autocomplete="off" placeholder="interview, phone screen" value="${h(item?.phrases.join(', '))}">
 <small id="labelHint">Phrase matches alone always need review. Separate up to eight with commas.</small>
 <p id="matchPreview" aria-live="polite"></p>
 <button type="submit" class="primary">${icon(item?'check':'plus')}${item?'Save changes':forMessage?'Create & select':'Create label'}</button>
 </form>
 ${forMessage?'':`${controls?`<div class="myLabels"><div class="line"><strong>Your labels</strong><a id="exportLabels" download="relay-labels.json" href="data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(list,null,2))}">${icon('download')} Export labels</a></div>${controls}</div>`:''}
 <small class="labelFoot">Labels stay in this tab. The benchmark and live Gmail workflow keep the original five categories.</small>`}`);
 bindMeaningPreview(index);
 $('#customTerms').oninput=()=>{
   const preview=$('#matchPreview');
   preview.textContent='';
   try{
     const trial=createLabel({name:'Example',phrases:$('#customTerms').value},[],[]);
     if(!trial.phrases.length)return;
     const count=state.jobs.filter(m=>labelMatches(m,[trial]).length).length;
     preview.textContent=`${count} of ${state.jobs.length} messages matched.`;
   }catch(err){preview.textContent=err.message;}
 };
 if(item)$('#customTerms').oninput();
 if(forMessage||item)$('#customName').focus();
}
function saveLabelForm(form){
 const list=customLabels(),index=Number(form.dataset.index),old=list[index],id=form.dataset.message;
 const input=readLabelFields();
 const next=createLabel(input,list.filter((_,i)=>i!==index),categories);
 if(old&&old.name!==next.name&&labelUse(old.name))throw Error('This name is linked to a message. Choose a different label on that message first.');
 if(editing)saveDraft();
 if(old){
   if(activeLabel===old.name)activeLabel=next.name;
   list[index]=next;
   for(const draft of drafts.values())if(draft.label===old.name)draft.label=next.name;
 }else list.push(next);
 state.labels=list;
 eventLog(old?'Updated':'Created','Custom labels',(old&&old.name!==next.name?old.name+' → '+next.name:next.name)+(next.semantic?' · Meaning AI':''));
 const changed=recheckInbox(state,drafts,guestDecision,eventLog);
 save();
 if(id&&drafts.has(id))drafts.get(id).label=next.name;
 dlg.close();
 render();
 if(id){
   $('#category')?.focus();
   toast('Label selected. Save the decision to apply it.');
 }else {
   toast('Label saved.'+(changed?` ${changed} message${changed===1?'':'s'} updated.`:''));
 }
}
function readLabelFields(){
 return {name:$('#customName').value,description:$('#customNote').value,phrases:$('#customTerms').value,semantic:$('#customAI').checked};
}
function bindMeaningPreview(index){
 const toggle=$('#customAI'),note=$('#customNote'),trial=$('#meaningTrial');
 const explain=()=>{
   const active=toggle.checked;
   trial.hidden=!active;
   $('#aiHelp').textContent=!active?'Add a meaning and turn this on to recognize similar ideas, even when the wording differs.':
     state.settings.mode==='automatic'?`Automatic mode can apply a strong match at ${state.settings.cutoff}% confidence. Uncertain matches wait for you.`:
     state.settings.mode==='assisted'?'Assisted mode suggests a label and waits for your approval.':'Manual mode skips AI. Switch to Automatic in Rules to use meaning-based labels.';
   if(!active||!trial.open)return;
   const output=$('#trialResult'),mail={subject:$('#trialSubject').value.trim(),text:$('#trialBody').value.trim()};
   output.textContent='This preview does not change your inbox.';
   if(!mail.text)return;
   try{
     const other=customLabels().filter((_,i)=>i!==index);
     const label=createLabel(readLabelFields(),other,categories);
     const result=guestDecision(mail,[...other,label],state.settings);
     const predicted=result.prediction;
     const action=result.status==='ready'?'Auto-label':'Needs review';
     output.textContent=[action,predicted?.category,predicted&&pct(predicted.confidence),result.meaning?'Meaning AI':predicted?'Built-in model':'',result.flag,result.suggestions?.join(', ')].filter(Boolean).join(' · ');
   }catch(err){output.textContent=err.message;}
 };
 let touched=false;
 $('#labelForm').addEventListener('input',e=>{
   if(e.target===toggle)touched=true;
   if(e.target===note&&!touched)toggle.checked=!!note.value.trim();
   explain();
 });
 trial.ontoggle=()=>{if(trial.isConnected)explain();};
 if($('#labelExample'))$('#labelExample').onclick=()=>{
   let name='Job applications',suffix=2;
   while(customLabels().some(l=>l.name.toLowerCase()===name.toLowerCase()))name='Job applications '+suffix++;
   $('#customName').value=name;note.value='Interviews, recruiting and hiring conversations';
   $('#customTerms').value='';$('#matchPreview').textContent='';
   $('#trialSubject').value='Next steps';
   $('#trialBody').value='Are you available to meet our recruiter to discuss the role?';
   toggle.checked=true;trial.open=true;explain();
 };
 explain();
}
function removeLabel(index){
 const list=customLabels(),label=list[index];
 if(!label)return;
 if(labelUse(label.name))throw Error('This label is linked to mail. Finish matching reviews and change messages using it to another label before removing it.');
 if(!confirm('Remove “'+label.name+'” and its phrases from this demo?'))return;
 list.splice(index,1);
 if(activeLabel===label.name)activeLabel='';
 for(const draft of drafts.values())if(draft.label===label.name)draft.label='';
 eventLog('Removed','Custom labels',label.name);
 save();render();labelManager();
 $('#feedback').textContent=label.name+' removed.';
}
