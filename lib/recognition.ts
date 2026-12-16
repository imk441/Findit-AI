// Same order as the kernel ridge targets in neighbours.bin. Each row contains
// two L2-normalised 512-element TinyCLIP embeddings and ten class coefficients.
// Training uses exp(dot - 2), ridge penalty .02 and 1,107 catalogue examples.
const categories=['shirt','coat','blazer','jacket','hoodie','jeans','trousers','dress','kurta','sweater'];
const width=1024;
const stride=width+categories.length;
export async function referenceModel(signal:AbortSignal){
  try{
    const response=await fetch('/vision/neighbours.bin?v=1',{signal});
    if(!response.ok)return;
    const data=await response.arrayBuffer();
    if(data.byteLength===1107*stride*2)return new Int16Array(data);
  }catch{
    signal.throwIfAborted();
    // The original classifier still works independently.
  }
}
export function recognise(features:number[],weights:Record<string,number[]>,references?:Int16Array){
  const kernel=categories.map(()=>0);
  if(references){
    for(let row=0;row<references.length;row+=stride){
      let dot=0;
      for(let i=0;i<width;i++)dot+=features[i]*references[row+i];
      const similarity=Math.exp(dot/32000-2);
      for(let j=0;j<categories.length;j++)kernel[j]+=similarity*references[row+width+j]/320;
    }
  }
  return categories.map((term,j)=>{
    const w=weights[term];
    const linear=features.reduce((s,v,i)=>s+v*w[i],0);
    return {term,score:references?(linear+kernel[j])/2:linear};
  }).sort((a,b)=>b.score-a.score);
}
