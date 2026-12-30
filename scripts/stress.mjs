// Scam-style and everyday messages through the full local policy. Reports misses instead of hiding them.
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import * as current from '../src/policy.mjs';
export const sets=JSON.parse(readFileSync(new URL('../test/stress.json',import.meta.url)));
export function stress(group,{classify,inspect,route,defaultSettings}=current){
  const rows=sets[group].map(([truth,subject,text])=>{
    const d=route(classify({subject,text}),inspect({subject,text}),defaultSettings);
    return {subject,truth,got:d.status==='ready'?d.prediction.category:'hold',flag:d.flag};
  });
  const scams=rows.filter(r=>r.truth==='hold'),normal=rows.filter(r=>r.truth!=='hold');
  return {scams:scams.length,scamsHeld:scams.filter(r=>r.got==='hold').length,normal:normal.length,
    normalLabeled:normal.filter(r=>r.got===r.truth).length,normalWrong:normal.filter(r=>r.got!=='hold'&&r.got!==r.truth).length,rows};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const other=process.argv[2]?await import(pathToFileURL(resolve(process.argv[2]))):undefined;
  const report={note:sets.note,tuned:stress('tuned',other),fresh:stress('fresh',other)};
  for(const k of ['tuned','fresh']){const {rows,...n}=report[k];console.log(k,n);console.log(rows.filter(r=>r.truth==='hold'&&r.got!=='hold').map(r=>'  missed '+r.subject+' → '+r.got).join('\n'));}
  if(!other)writeFileSync('output/stress.json',JSON.stringify(report,null,2)+'\n');
}
