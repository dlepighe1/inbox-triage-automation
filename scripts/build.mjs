import {readFileSync as read,writeFileSync as write} from 'node:fs';
const txt=p=>read(p,'utf8');
const icons={};
for(const name of 'chart-bar mail-fast inbox history bell refresh shield-check code chevron-down check circle-check arrow-left alert-triangle clock bolt tag repeat external-link mail-check pencil sparkles search adjustments-horizontal arrows-sort settings cpu cloud x plus mail-opened book player-play chevron-right download school briefcase shopping-bag'.split(' ')) {
  icons[name]=txt('node_modules/@tabler/icons/icons/outline/'+name+'.svg').replace('stroke-width="2"','stroke-width="1.75" aria-hidden="true"');
}
const font=read('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2').toString('base64');
const shell=txt('src/shell.html').replace('/*STYLE*/',()=>txt('src/style.css').replace('FONTFILE',font)+'\n'+txt('src/guest.css'));
const licenses='\n<!--\n'+txt('node_modules/@tabler/icons/LICENSE')+'\n'+txt('node_modules/@fontsource-variable/dm-sans/LICENSE').replace(/[ \t]+$/gm,'')+'\n-->';

const chapters=[];
const flow=`<figure class="flow">
 <figcaption>How one Gmail message travels through Relay</figcaption>
 <div>${icons['mail-fast']}<strong>Incoming message</strong><small>Check its ID. Skip a repeat.</small></div>
 ${icons['chevron-down']}
 <div>${icons.cpu}<strong>Decision checks</strong><small>Read the rules, score and safety flags.</small></div>
 ${icons['chevron-down']}
 <div class="fork">
  <div>${icons['circle-check']}<strong>Clear decision</strong><small>Accept the suggestion.</small></div>
  <div>${icons.pencil}<strong>Needs review</strong><small>You choose the label.</small></div>
 </div>
 ${icons['chevron-down']}
 <div>${icons.tag}<strong>Approved queue</strong><small>Apply the label and check Gmail’s reply.</small></div>
 <div class="sidepath">${icons.bell}<strong>Alerts</strong><small>Important decisions and failed runs appear here.</small></div>
</figure>`;
const rich=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/\x60([^\x60]+)\x60/g,'<code>$1</code>');
const content=txt('docs/guide.md').trim().split(/\r?\n\r?\n/).slice(1).map(block=>{
 if(block.startsWith('![')&&block.endsWith('/workflow.png)'))return flow;
 if(block.startsWith('## ')){
   const label=rich(block.slice(3)),id='chapter-'+(chapters.length+1);
   chapters.push(`<a href="#${id}">${label}</a>`);
   return `<h2 id="${id}">${label}</h2>`;
 }
 const list=block.startsWith('- ')?'ul':block.startsWith('1. ')?'ol':'';
 if(list)return '<'+list+'>'+block.split(/\r?\n/).map(s=>'<li>'+rich(s.replace(/^(-|\d+\.) /,''))+'</li>').join('')+'</'+list+'>';
 return '<p>'+rich(block)+'</p>';
}).join('\n').replace('\n<figure class="flow">','<figure class="flow">');
const guide=`<div class="reader"><aside class="glass" aria-label="Chapters">${chapters.join('')}</aside><section class="glass">${content}</section></div>`;
const standalone=`<div id="app"><header><div class="brand"><i>${icons['mail-fast']}</i>Relay</div><span></span><a class="guideLink utility" href="Relay.html">Try the inbox ${icons['chevron-right']}</a></header>
<main><div class="headline"><h1>How Relay works</h1></div>${guide}</main></div></body></html>`;
write('Guide.html',shell.split('<div id="app">')[0].replace('Relay • Inbox triage','How Relay works')+standalone+licenses);
const page=shell
 .replace('/*ICONS*/',()=>JSON.stringify(icons))
 .replace('/*POLICY*/',()=>['src/policy.mjs','src/inboxes.mjs','src/labels.mjs','src/embeddings.mjs','src/semantic.mjs'].map(p=>txt(p).replace(/^import .*;$/gm,'').replaceAll('export ','')).join('\n'))
 .replace('/*MODEL*/',()=>read('models/potion-8m.bin').toString('base64'))
 .replace('/*APP*/',()=>txt('src/ui.js').replace('/*GUEST*/',()=>'\nconst guideHTML='+JSON.stringify(guide)+';\n'+txt('src/guest.js')+'\n'+txt('src/label-ui.js')+'\n'+txt('src/insights.js').replace('/*TRACE*/null',()=>txt('output/agent-proof.json').trim().replaceAll('<','\\u003c'))));
write('Relay.html',page+licenses+'\n<!--\nMinishLab potion-base-8M · quantized for Relay\nhttps://huggingface.co/minishlab/potion-base-8M\n'+txt('models/LICENSE').trim()+'\n-->\n');
