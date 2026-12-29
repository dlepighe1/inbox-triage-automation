// The Gmail and n8n consoles expose only their original five mapped labels.
function customLabels(){
 return offline&&Array.isArray(state.labels)?state.labels:[];
}
function isCustom(value){return customLabels().some(l=>l.name===value);}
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
 return state.jobs.filter(j=>j.final===name||(review(j)&&j.suggestions?.includes(name))).length;
}
function labelManager(forMessage='',index=-1){
 const list=customLabels(),item=list[index],inUse=item&&labelUse(item.name);
 const controls=list.map((l,i)=>{
   const count=labelUse(l.name);
   return `<div class="labelRow"><div><span class="badge userLabel">${h(l.name)}</span>
   <small>${count?count+' linked · ':''}${l.phrases.length?h(l.phrases.join(', ')):'Manual selection'}</small></div>
   <button data-modify="${i}" aria-label="Edit ${h(l.name)}">${icon('pencil')}</button>
   <button data-drop="${i}" aria-label="Remove ${h(l.name)}">${icon('x')}</button></div>`;
 }).join('');
 modal(forMessage?'New label':'Settings',`${forMessage?'':settingsTabs('labels')}
 <form id="labelForm" data-index="${index}" data-message="${h(forMessage)}">
 ${forMessage?'':`<div class="line"><strong>${item?'Edit label':'Custom labels'}</strong><span class="badge">Guest demo</span></div>`}
 <p>${forMessage?'Create a label, then save your decision on the message.':'Add a choice to the five built-in categories. Your labels stay in this tab when you switch inboxes.'}</p>
 <label for="customName">Label name</label>
 <input id="customName" required maxlength="32" autocomplete="off" placeholder="Interviews" value="${h(item?.name)}" ${inUse?'readonly':''}>
 ${inUse?'<small>Linked labels keep their name so past decisions stay clear.</small>':''}
 <label for="customNote">Meaning <small>Optional</small></label>
 <input id="customNote" maxlength="120" autocomplete="off" placeholder="Interview invitations and scheduling" value="${h(item?.description)}">
 <label for="customTerms">Match phrases <small>Optional</small></label>
 <input id="customTerms" maxlength="398" autocomplete="off" placeholder="interview, phone screen" value="${h(item?.phrases.join(', '))}">
 <small id="labelHint">Separate up to eight phrases with commas. A match in new mail asks you to review the label. Leave blank to choose it yourself.</small>
 <p id="matchPreview" aria-live="polite"></p>
 <button type="submit" class="primary">${icon(item?'check':'plus')}${item?'Save changes':forMessage?'Create & select':'Create label'}</button>
 </form>
 ${forMessage?'':`${controls?`<div class="myLabels"><strong>Your labels</strong>${controls}</div>`:''}
 <small class="labelFoot">The model, Gmail workflow and benchmark use the original five categories. Only Important raises a priority alert.</small>`}`);
 $('#customTerms').oninput=()=>{
   const preview=$('#matchPreview');
   preview.textContent='';
   try{
     const trial=createLabel({name:'Example',phrases:$('#customTerms').value},[],[]);
     if(!trial.phrases.length)return;
     const count=state.jobs.filter(m=>labelMatches(m,[trial]).length).length;
     preview.textContent=`${count} of ${state.jobs.length} messages matched. Existing decisions stay unchanged.`;
   }catch(err){preview.textContent=err.message;}
 };
 if(item)$('#customTerms').oninput();
 if(forMessage||item)$('#customName').focus();
}
function saveLabelForm(form){
 const list=customLabels(),index=Number(form.dataset.index),old=list[index],id=form.dataset.message;
 const input={name:$('#customName').value,description:$('#customNote').value,phrases:$('#customTerms').value};
 const next=createLabel(input,list.filter((_,i)=>i!==index),categories);
 if(old&&old.name!==next.name&&labelUse(old.name))throw Error('This name is linked to a message. Choose a different label on that message first.');
 if(old){
   list[index]=next;
   for(const draft of drafts.values())if(draft.label===old.name)draft.label=next.name;
 }else list.push(next);
 state.labels=list;
 eventLog(old?'Updated':'Created','Custom labels',old&&old.name!==next.name?old.name+' → '+next.name:next.name);
 save();
 if(id&&drafts.has(id))drafts.get(id).label=next.name;
 dlg.close();
 render();
 if(id){
   $('#category')?.focus();
   toast('Label selected. Save the decision to apply it.');
 }else {
   toast(next.name+(old?' updated.':' created.')+(next.phrases.length?' Try a new message to test your phrases.':' Choose it when reviewing or editing mail.'));
 }
}
function removeLabel(index){
 const list=customLabels(),label=list[index];
 if(!label)return;
 if(labelUse(label.name))throw Error('This label is linked to mail. Finish matching reviews and change messages using it to another label before removing it.');
 if(!confirm('Remove “'+label.name+'” and its phrases from this demo?'))return;
 list.splice(index,1);
 for(const draft of drafts.values())if(draft.label===label.name)draft.label='';
 eventLog('Removed','Custom labels',label.name);
 save();render();labelManager();
 $('#feedback').textContent=label.name+' removed.';
}
