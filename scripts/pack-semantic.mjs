// Optional reproducible build for the bundled, pinned MIT model. No Python or model runtime required.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=process.argv[2]||'tmp/potion8';
function verified(name,expected){
 const b=readFileSync(dir+'/'+name);
 assert.equal(createHash('sha256').update(b).digest('hex'),expected,'Check the pinned '+name+' revision.');
 return b;
}
const tensor=verified('model.safetensors','f65d0f325faadc1e121c319e2faa41170d3fa07d8c89abd48ca5358d9a223de2');
const tokenizer=JSON.parse(verified('tokenizer.json','e67e803f624fb4d67dea1c730d06e1067e1b14d830e2c2202569e3ef0f70bb50'));
const start=8+Number(tensor.readBigUInt64LE());
const header=JSON.parse(tensor.subarray(8,start)).embeddings;
assert.deepEqual(header.shape,[29528,256]);
assert.equal(header.dtype,'F32');
assert.equal(header.data_offsets[0],0);
const [n,width]=header.shape;
const tokens=Object.entries(tokenizer.model.vocab).sort((a,b)=>a[1]-b[1]).map(([word,id],i)=>{assert.equal(i,id);return word;});
assert.equal(tokens.length,n);
const vocabulary=Buffer.from(tokens.join('\n'));
const size=Buffer.alloc(4);
size.writeUInt32LE(vocabulary.length);
const values=Buffer.alloc(n*(width/2+4));
for(let i=0;i<n;i++){
 const row=Array.from({length:width},(_,k)=>tensor.readFloatLE(start+4*(width*i+k)));
 const scale=Math.max(...row.map(Math.abs))/7||1;
 values.writeFloatLE(scale,i*(width/2+4));
 row.forEach((v,k)=>{values[i*(width/2+4)+4+(k>>1)]|=(Math.round(v/scale)+7)<<((k%2)*4);});
}
mkdirSync('models',{recursive:true});
writeFileSync('models/potion-8m.bin',Buffer.concat([size,vocabulary,values]));
