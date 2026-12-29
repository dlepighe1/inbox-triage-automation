import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createEncoder} from './embeddings.mjs';
import {createRanker,semanticDecision} from './semantic.mjs';
import {createLabel} from './labels.mjs';
import {randomUUID} from 'node:crypto';
import {samples,inspect,route,categories,defaultSettings} from './policy.mjs';

export function labelMap(input) {
  if (!input || Object.keys(input).length!==5 || !categories.every(c=>/^Label_\d+$/.test(input[c]))
    || new Set(Object.values(input)).size!==5) throw Error('Supply five distinct Gmail user label IDs');
  return input;
}
export class Ledger {
  constructor(path, labels=null, preview=false, custom=[]) {
    if(preview && (labels||path!==':memory:'))throw Error('Preview requires a memory-only mailbox');
    if(!Array.isArray(custom)||labels&&custom.length)throw Error('Custom labels require a sample or preview mailbox');
    this.custom=[];
    for(const l of custom){
      if(!l||typeof l.name!=='string'||(l.semantic!==undefined&&typeof l.semantic!=='boolean')||
        !Array.isArray(l.phrases??[])||!(l.phrases??[]).every(p=>typeof p==='string'))throw Error('Invalid label definition');
      this.custom.push(createLabel({...l,phrases:(l.phrases??[]).join(',')},this.custom,categories));
    }
    this.allowed=new Set([...categories,...this.custom.map(l=>l.name)]);
    this.preview=preview?new Map():null;
    this.labels = labels && labelMap(labels);
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
    this.db.exec(
      'CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, status TEXT, flags TEXT, prediction TEXT, flag TEXT, final TEXT, created INTEGER, lease TEXT, expires INTEGER, attempts INTEGER DEFAULT 0);'+
      'CREATE TABLE IF NOT EXISTS events (eventId INTEGER PRIMARY KEY, kind TEXT, id TEXT, detail TEXT, stamp INTEGER);'
    );
    this.db.exec('CREATE TABLE IF NOT EXISTS preferences (id INTEGER PRIMARY KEY, value TEXT)');
    const cols=this.db.prepare('PRAGMA table_info(jobs)').all().map(c=>c.name);
    for(const [k,t] of Object.entries({version:'INTEGER DEFAULT 0',previous:'TEXT',config:'TEXT',source:"TEXT DEFAULT 'Local ML'",extra:'TEXT'}))
      if(!cols.includes(k))this.db.exec('ALTER TABLE jobs ADD COLUMN '+k+' '+t);
  }
  settings(){
    const val=this.db.prepare('SELECT value FROM preferences WHERE id=1').get()?.value;
    return val?JSON.parse(val):{...defaultSettings};
  }
  configure({mode,engine,cutoff}){
    if(this.preview&&engine!=='local')throw Error('Preview runs locally');
    if(!['automatic','assisted','manual'].includes(mode)||!['local','openrouter'].includes(engine)||
      !Number.isInteger(cutoff)||cutoff<85||cutoff>100)throw Error('Invalid settings');
    return this.tx(()=>{
      this.db.prepare('INSERT OR REPLACE INTO preferences VALUES(1,?)').run(JSON.stringify({mode,engine,cutoff}));
      this.event('Setup','settings',mode+' · '+engine+' · '+cutoff+'%');
      return {ok:true};
    });
  }
  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {const value=fn(); this.db.exec('COMMIT'); return value;}
    catch(e){this.db.exec('ROLLBACK'); throw e;}
  }
  event(kind,id,detail) {
    this.db.prepare('INSERT INTO events(kind,id,detail,stamp) VALUES(?,?,?,?)').run(kind,id,detail,Date.now());
  }
  job(id) {return this.db.prepare('SELECT * FROM jobs WHERE id=?').get(id);}
  claim(input,model) {
    const mail = (this.labels||this.preview) ? input : samples.find(x=>x.id===input.id);
    if (!mail || ((this.labels||this.preview) && !/^[0-9a-f]{8,32}$/.test(mail.id)) ||
        typeof mail.id!=='string' || typeof mail.subject!=='string' || typeof mail.text!=='string') throw Error('Invalid intake');
    const {id}=mail, subject=mail.subject.slice(0,250), text=mail.text.slice(0,1600);
    const flags=inspect({subject,text});
    return this.tx(()=>{
      const added=this.db.prepare("INSERT INTO jobs(id,status,flags,created) VALUES(?, 'scoring', ?, ?) ON CONFLICT(id) DO NOTHING")
        .run(id, JSON.stringify(flags),Date.now()).changes;
      if(!added){this.event('Skipped',id,'Duplicate delivery'); return {id,accepted:false};}
      if(this.preview)this.preview.set(id,{sender:'Gmail preview',subject:subject||'(No subject)',text});
      const config=this.settings();
      const remote=config.engine==='openrouter';
      const skip=config.mode==='manual'||(remote&&(flags.unsafe||flags.empty));
      this.db.prepare('UPDATE jobs SET config=?,source=? WHERE id=?').run(JSON.stringify(config),skip?'Manual':remote?'OpenRouter · '+(model||'unavailable'):'Local ML',id);
      if(skip){
        const flag=flags.unsafe?'Possible prompt injection':flags.empty?'Missing message text':'Manual classification';
        this.db.prepare("UPDATE jobs SET status='review',flag=? WHERE id=?").run(flag,id);
        this.event('Review',id,flag);
        return {id,accepted:true,engine:'manual'};
      }
      return {id,subject,text,accepted:true,engine:config.engine};
    });
  }
  commit({id,prediction},remote=false) {
    return this.tx(()=>{
      const row=this.job(id);
      if (!row) throw Error('Missing claim');
      if (row.status!=='scoring') return {id,status:row.status};
      const config=JSON.parse(row.config)||defaultSettings;
      if((config.engine==='openrouter')!==remote)throw Error('Wrong model');
      const flags=JSON.parse(row.flags);
      const base=route(prediction,flags,config);
      let d=base;
      if(!remote&&this.custom.length){
        const mail=this.preview?this.preview.get(id):samples.find(s=>s.id===id);
        d=semanticDecision(mail,base,this.custom,config,flags,()=>{
          this.ranker??=createRanker(createEncoder(readFileSync(new URL('../models/potion-8m.bin',import.meta.url))));
          return this.ranker;
        });
        if(d.modelError)this.event('Alert',id,'Meaning model unavailable. Review manually.');
      }
      if(remote&&!d.prediction){d.flag='Provider failed';this.event('Alert',id,'OpenRouter failed. Review manually.');}
      const final=d.status==='ready'?d.prediction.category:null;
      const state=final && !this.labels?'labeled':d.status;
      const extra=d.meaning||d.suggestions?JSON.stringify({meaning:d.meaning,suggestions:d.suggestions}):null;
      this.db.prepare('UPDATE jobs SET status=?,prediction=?,flag=?,final=?,extra=?,source=? WHERE id=?')
        .run(state,JSON.stringify(d.prediction),d.flag,final,extra,d.meaning?'Meaning AI':row.source,id);
      this.event(d.flag?'Review':this.labels?'Queued':'Labeled',id,d.meaning?[d.flag,d.prediction.category,'Meaning AI'].filter(Boolean).join(' · '):d.flag||final);
      if(final==='Important') this.event('Alert',id,'Important message');
      return {id,status:state,prediction:d.prediction,flag:d.flag};
    });
  }
  review({id,category,note=''}) {
    if(!this.allowed.has(category)||typeof note!=='string'||note.length>140) throw Error('Invalid correction');
    return this.tx(()=>{
      const row=this.job(id);
      if(row?.status!=='review') throw Error('Already handled or not reviewable');
      const from=JSON.parse(row.prediction)?.category||'Unclassified';
      this.db.prepare('UPDATE jobs SET final=?,status=? WHERE id=?').run(category,this.labels?'ready':'labeled',id);
      this.event(from===category?'Confirmed':'Corrected',id,from+' → '+category+(note.trim()?' · '+note.trim():''));
      if (category==='Important') this.event('Alert',id,'Important message');
      return {ok:true};
    });
  }
  edit({id,version,category,note=''}) {
    if(!this.allowed.has(category)||typeof note!=='string'||note.length>140)throw Error('Invalid edit');
    return this.tx(()=>{
      const row=this.job(id);
      if(!row||row.version!==version||row.final===category||
         !(row.status==='labeled'||(row.status==='ready'&&row.attempts===0)))throw Error('Stale or in-flight decision');
      const previous=this.labels&&row.status==='labeled'?row.final:row.previous;
      const needsDelivery=this.labels&&previous!==category;
      this.db.prepare('UPDATE jobs SET version=version+1,previous=?,final=?,status=?,lease=NULL,attempts=0 WHERE id=?')
        .run(needsDelivery?previous:null,category,needsDelivery?'ready':'labeled',id);
      this.event('Edited',id,row.final+' → '+category+(note.trim()?' · '+note.trim():''));
      if(category==='Important') this.event('Alert',id,'Important message');
      return {ok:true};
    });
  }
  sweep(now=Date.now()) {
    this.tx(()=>{
      const stale=this.db.prepare("SELECT * FROM jobs WHERE (status='scoring' AND created < ?) OR (status='leased' AND expires < ?)").all(now-300000,now);
      for (const row of stale) {
        if(row.status==='scoring') {
          this.db.prepare("UPDATE jobs SET status='review',flag='Interrupted classification' WHERE id=?").run(row.id);
          this.event('Alert',row.id,'Classification interrupted. Review manually.');
        } else {
          const hold=row.attempts>=3;
          this.db.prepare("UPDATE jobs SET status=?,lease=NULL WHERE id=?").run(hold?'blocked':'ready',row.id);
          this.event('Alert',row.id,hold?'Label delivery paused. Check Gmail and n8n.':'Label not acknowledged. Retrying.');
        }
      }
    });
  }
  take(now=Date.now()) {
    if(!this.labels) throw Error('Gmail is disabled');
    this.sweep(now);
    return this.tx(()=>{
      const row=this.db.prepare("SELECT * FROM jobs WHERE status='ready' ORDER BY attempts,created,id LIMIT 1").get();
      if(!row) return [];
      const lease=randomUUID();
      this.db.prepare("UPDATE jobs SET status='leased',lease=?,expires=?,attempts=attempts+1 WHERE id=?").run(lease,now+300000,row.id);
      return [{id:row.id,labelId:this.labels[row.final],previousId:row.previous?this.labels[row.previous]:null,lease}];
    });
  }
  ack({id,lease,returnedId,labelIds}) {
    return this.tx(()=>{
      const row=this.job(id);
      if(!row || !lease || row.lease!==lease || id!==returnedId || !Array.isArray(labelIds) ||
          !labelIds.includes(this.labels[row.final])||(row.previous&&labelIds.includes(this.labels[row.previous]))) throw Error('Unverified label');
      if (row.status==='leased') {
        this.db.prepare("UPDATE jobs SET status='labeled' WHERE id=?").run(id);
        this.event('Labeled',id,row.final);
      }
      return {ok:true};
    });
  }
  resume(id) {
    return this.tx(()=>{
      if(!this.db.prepare("UPDATE jobs SET status='ready',attempts=0 WHERE id=? AND status='blocked'").run(id).changes)
        throw Error('Not blocked');
      this.event('Resumed',id,'Operator requested label retry');
      return {ok:true};
    });
  }
  snapshot() {
    this.sweep();
    const jobs=this.db.prepare("SELECT id,status,prediction,final,flag,created,version,source,attempts,extra FROM jobs ORDER BY created,rowid").all()
      .map(({extra,...j})=>({...j,...JSON.parse(extra||'{}'),prediction:JSON.parse(j.prediction),...(this.preview?this.preview.get(j.id):!this.labels?samples.find(s=>s.id===j.id):{})}));
    return {jobs,labels:this.custom,settings:this.settings(),mode:this.preview?'preview':this.labels?'gmail':'server',events:this.db.prepare('SELECT * FROM events ORDER BY eventId DESC LIMIT 300').all()};
  }
}
