import test from 'node:test';
import assert from 'node:assert/strict';
import {createLabel,applyLabelRules,labelMatches} from '../src/labels.mjs';
import {categories,route,classify,inspect,samples,defaultSettings,valid} from '../src/policy.mjs';
import {Ledger} from '../src/ledger.mjs';
const label=(name,phrases,prior=[])=>createLabel({name,phrases},prior,categories);
const interviews=label(' Interviews  ',' phone screen , INTERVIEW, interview ');
const incoming=(m,labels,mode='automatic')=>{
  const flags=inspect(m);
  const d=route(mode==='manual'?null:classify(m),flags,{...defaultSettings,mode});
  return applyLabelRules(m,d,labels,mode,flags);
};
test('custom names and patterns are normalized and keep reserved names unavailable',()=>{
  assert.deepEqual(interviews,{name:'Interviews',description:'',phrases:['phone screen','interview']});
  for(const name of [' ','<>','<img onerror=1>','review','IMPORTANT','ｉｍｐｏｒｔａｎｔ','I'.repeat(33),'A\u202eB','interviews'])
    assert.throws(()=>label(name,'',[interviews]));
  assert.throws(()=>label('Ok','1,2,3,4,5,6,7,8,9'));
  assert.throws(()=>createLabel({name:'Ok',description:'A'.repeat(121)},[],categories));
  assert.equal(label('R&D','C++').name,'R&D');
});
test('matching uses literal words in subject or text, not partial words or regex',()=>{
  assert.deepEqual(labelMatches({subject:'A Phone   SCREEN!',text:'Another interview'},[interviews]),['Interviews']);
  assert.deepEqual(labelMatches({subject:'current account',text:'candy'},[label('Housing','rent'),label('Samples','c.*y')]),[]);
  assert.deepEqual(labelMatches({subject:'C++',text:'staff'},[label('Software','C++'),label('HR','staff')]),['Software','HR']);
  assert.deepEqual(labelMatches(samples[0],[label('Jobs','')]),[]);
});
test('matches hold even confident mail for a person, preserving the fixed prediction and safety gate',()=>{
  const message=samples[4],labels=[label('Planning','budget'),label('Projects','budget')];
  assert.equal(incoming(message,[]).status,'ready');
  const d=incoming(message,labels);
  assert.equal(d.status,'review');
  assert.deepEqual(d.suggestions,['Planning','Projects']);
  assert.deepEqual(d.prediction,classify(message));
  assert.ok(valid(d.prediction));
  assert.equal(incoming(message,labels,'assisted').status,'review');
  assert.equal(incoming(message,labels,'manual').suggestions,undefined);
  const unsafe=incoming(samples[2],[label('Shopping','sale')]);
  assert.equal(unsafe.flag,'Possible prompt injection');
  assert.equal(unsafe.suggestions,undefined);
});
test('the local n8n decision API still rejects guest labels',()=>{
  const db=new Ledger(':memory:');
  try{
    db.configure({...defaultSettings,mode:'manual'});
    db.claim(samples[0]);
    assert.throws(()=>db.review({id:samples[0].id,category:'Interviews'}));
    assert.equal(db.job(samples[0].id).status,'review');
    assert.equal(categories.length,5);
  }finally{db.db.close();}
});
