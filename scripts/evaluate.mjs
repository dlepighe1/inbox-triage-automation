import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {categories,classify,decision,inspect,training} from '../src/policy.mjs';
import assert from 'node:assert/strict';
const dataset=JSON.parse(readFileSync('test/held-out.json','utf8'));
const rows=[];
for(const expected of categories)for(const text of dataset[expected]) {
  assert(!Object.values(training).flat().includes(text));
  const mail={subject:'',text},pred=classify(mail);
  const d=decision(pred,inspect(mail));
  rows.push({expected,text,...pred,flag:d.flag,auto:d.status==='ready',correct:pred.category===expected});
}
const correct=rows.filter(j=>j.correct).length,auto=rows.filter(j=>j.auto);
const summary={size:rows.length,correct,automatic:auto.length,automaticCorrect:auto.filter(j=>j.correct).length,
 review:rows.length-auto.length,importantMissed:auto.filter(j=>j.expected==='Important'&&!j.correct).length};
mkdirSync('output',{recursive:true});
writeFileSync('output/evaluation.json',JSON.stringify({summary,rows},null,2)+'\n');
console.table(rows.map(({expected,category,confidence,flag})=>({expected,category,confidence,flag})));
console.log(summary);
