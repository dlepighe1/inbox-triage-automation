import {readFileSync as read,writeFileSync as write} from 'node:fs';
const txt=p=>read(p,'utf8');
const icons={};
for(const name of 'mail-fast inbox history bell refresh shield-check code chevron-down check circle-check arrow-left alert-triangle clock bolt tag repeat external-link mail-check pencil sparkles search adjustments-horizontal arrows-sort settings cpu cloud x plus mail-opened'.split(' ')) {
  icons[name]=txt('node_modules/@tabler/icons/icons/outline/'+name+'.svg').replace('stroke-width="2"','stroke-width="1.75" aria-hidden="true"');
}
const font=read('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2').toString('base64');
const page=txt('src/shell.html')
 .replace('/*STYLE*/',()=>txt('src/style.css').replace('FONTFILE',font))
 .replace('/*ICONS*/',()=>JSON.stringify(icons))
 .replace('/*POLICY*/',()=>txt('src/policy.mjs').replaceAll('export ',''))
 .replace('/*APP*/',()=>txt('src/ui.js'));
write('Relay.html',page+'\n<!--\n'+txt('node_modules/@tabler/icons/LICENSE')+'\n'+txt('node_modules/@fontsource-variable/dm-sans/LICENSE')+'\n-->');
