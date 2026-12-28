import {readFileSync as read,writeFileSync as write,mkdirSync,copyFileSync} from 'node:fs';
const folder='.relay-host/';
const asset=file=>JSON.stringify(read(file,'utf8'));
const worker=read('hosting/worker.mjs','utf8')+'\nexport default createApp('+asset('Relay.html')+','+asset('Guide.html')+');\n';
mkdirSync(folder+'drizzle',{recursive:true});
mkdirSync(folder+'worker',{recursive:true});
copyFileSync('hosting/0000_visits.sql',folder+'drizzle/0000_visits.sql');
write(folder+'worker/index.js',worker);
