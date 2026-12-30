import {writeFileSync} from 'node:fs';
import {challenges} from '../test/challenges.mjs';
import {classify,decision,inspect} from '../src/policy.mjs';
const rows=challenges.map(m=>{
 const d=decision(classify(m),inspect(m));
 return {id:m.id,expected:m.expected,status:d.status,flag:d.flag};
});
const report={source:'AI-authored regression cases. All require review. Not an accuracy benchmark.',size:rows.length,
  held:rows.filter(r=>r.status==='review').length,wrongFlag:rows.filter(r=>r.flag!==r.expected).length,rows};
writeFileSync('output/challenges.json',JSON.stringify(report,null,2)+'\n');
console.log(report.held,'of',report.size,'held;',report.wrongFlag,'unexpected reasons');
if(report.held!==report.size||report.wrongFlag){console.log(rows.filter(r=>r.flag!==r.expected));process.exitCode=1;}
