// Local English sentence embeddings. Model data is bundled, never fetched at inference time.
export function createEncoder(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const start=4+view.getUint32(0,true);
 const dictionary=new TextDecoder().decode(bytes.subarray(4,start)).split('\n');
 if(dictionary.length!==29528||bytes.length!==start+dictionary.length*132)throw Error('Invalid local model');
 const tokens=new Map(dictionary.map((t,i)=>[t,i]));
 const weights=new Uint8Array(bytes.buffer,bytes.byteOffset+start);
 const wordPieces=word=>{
   if(word.length>100)return [];
   const ids=[];
   for(let i=0;i<word.length;){
     let end=word.length,id;
     for(;end>i;end--){
       id=tokens.get((i?'##':'')+word.slice(i,end));
       if(id!==undefined)break;
     }
     if(id===undefined)return [];
     ids.push(id);i=end;
   }
   return ids;
 };
 return text=>{
   const vector=new Float32Array(256);
   const terms=text.toLowerCase().normalize('NFD').replace(/\p{Mn}/gu,'').match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}\p{C}]/gu)||[];
   for(const term of terms)for(const token of wordPieces(term)){
     const pos=token*132;
     const scale=view.getFloat32(start+pos,true);
     for(let k=0;k<128;k++){
       const pair=weights[pos+4+k];
       vector[k*2]+=((pair&15)-7)*scale;
       vector[k*2+1]+=((pair>>4)-7)*scale;
     }
   }
   const norm=Math.hypot(...vector);
   if(norm>0)for(let i=0;i<vector.length;i++)vector[i]/=norm;
   return vector;
 };
}
export function cosine(a,b){
 let result=0;
 for(let i=0;i<a.length;i++)result+=a[i]*b[i];
 return Math.max(-1,Math.min(result,1));
}
