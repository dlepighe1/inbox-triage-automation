// Guest-only labels. The five model categories and the n8n service stay fixed.
const normalized=value=>value.normalize('NFKC').trim().replace(/\s+/gu,' ');
const fold=value=>normalized(value).toLowerCase();
const unsafeText=/[\p{Cc}\p{Cf}<>]/u;
export function createLabel(input,existing,base){
  const name=normalized(input.name);
  if(!name||name.length>32||unsafeText.test(name)||!/[\p{L}\p{N}]/u.test(name))
    throw Error('Enter a label with a letter or number, up to 32 characters. Leave out angle brackets and hidden characters.');
  const taken=[...base,...existing.map(l=>l.name),'Review','Needs review','All mail','Labeled','Safety flag','Unclassified','Manual','Alert','Skipped','Processing'];
  if(taken.some(n=>fold(n)===fold(name)))throw Error('That name is already a label or status. Choose a different name.');
  const description=normalized(input.description||'');
  if(description.length>120||unsafeText.test(description))throw Error('Use a description up to 120 characters, without angle brackets or hidden characters.');
  const phrases=[...new Set((input.phrases||'').split(',').map(fold).filter(Boolean))];
  if(phrases.length>8||phrases.some(p=>p.length>48||unsafeText.test(p)||!/[\p{L}\p{N}]/u.test(p)))
    throw Error('Use up to eight phrases with a letter or number, at most 48 characters each. Leave out angle brackets and hidden characters.');
  if(input.semantic&&!description)throw Error('Describe what belongs in this label to enable meaning-based classification.');
  return {name,description,phrases,...(input.semantic===true?{semantic:true}:{})};
}
function containsPhrase(text,phrase){
  // Literal text only. A word such as "rent" must not match "current".
  const word=c=>/[\p{L}\p{N}\p{M}]/u.test(c||'');
  for(let i=text.indexOf(phrase);i!==-1;i=text.indexOf(phrase,i+1)){
    if((!word(phrase[0])||!word(text[i-1]))&&(!word(phrase.at(-1))||!word(text[i+phrase.length])))return true;
  }
  return false;
}
export function labelMatches(mail,labels){
  if(!labels.length)return [];
  const parts=[fold(mail.subject),fold(mail.text)];
  return labels.filter(l=>l.phrases.some(p=>parts.some(t=>containsPhrase(t,p)))).map(l=>l.name);
}
export function applyLabelRules(mail,decision,labels,mode,flags){
  if(mode==='manual'||flags.unsafe||flags.risk||flags.empty||!decision.prediction)return decision;
  const suggestions=labelMatches(mail,labels);
  if(!suggestions.length)return decision;
  return {...decision,status:'review',flag:decision.flag||'Custom label match',suggestions};
}
