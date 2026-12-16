import {recognise,referenceModel} from './recognition';
import {tailoredOutline,bomberOutline,openTanJacket} from './silhouette';
import {shades,garmentColour,compatibleColour,colourMatch,dominant,matchesColour,namedColour,type Colour} from './garment-colour';
import type {Product} from './catalog';

type Sample={colour:Colour;term:string;vector:number[];image:string;product:Product};
type Task={resolve:(vector:number[])=>void;reject:(reason:Error)=>void};

function similarity(a:number[],b:number[]){
  return a.reduce((score,x,i)=>score+x*b[i],0);
}

async function pixels(src:string,frame=224){
  const img=new Image();
  img.src=src;
  await img.decode();
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=224;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='white';
  ctx.fillRect(0,0,224,224);
  const scale=frame/Math.max(img.naturalWidth,img.naturalHeight);
  const width=img.naturalWidth*scale, height=img.naturalHeight*scale;
  ctx.drawImage(img,(224-width)/2,(224-height)/2,width,height);
  const rgba=ctx.getImageData(0,0,224,224).data;
  const rgb=new Uint8Array(224*224*3);
  for(let i=0,j=0;i<rgba.length;i+=4){
    rgb[j++]=rgba[i];
    rgb[j++]=rgba[i+1];
    rgb[j++]=rgba[i+2];
  }
  return rgb;
}

async function thumbnail(image:string,signal:AbortSignal){
  const direct=new URL(image);
  direct.searchParams.set('width','224');
  for(const path of [direct.href,'/api/image?url='+encodeURIComponent(image)]){
    try{
      const response=await fetch(path,{credentials:'omit',signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])});
      if(!response.ok)continue;
      const src=URL.createObjectURL(await response.blob());
      try{return await pixels(src);}
      finally{URL.revokeObjectURL(src);}
    }catch{if(signal.aborted)break;}
  }
}

const patterns:Record<string,RegExp>={
  coat:/\b(?:over|rain|pea|top|trench)?coats?\b/i,
  blazer:/\bblazers?\b/i,
  jacket:/\bjackets?\b/i,
  hoodie:/\bhoodies?\b/i,
  sweater:/\b(?:sweaters?|pullover|cardigans?)\b/i,
  shirt:/\b(?:(?:t|tee|polo)[ -]?)?shirts?\b|\b(?:tees?|blouses?)\b/i,
  jeans:/\bjeans?\b/i,
  trousers:/\b(?:trousers?|pants?)\b/i,
  dress:/\bdress(?:es)?\b/i,
  kurta:/\bkurt[ai]s?\b/i,
};
export const itemTypes=Object.keys(patterns);
export type Selection={item:string;shade:string;alternative?:string;uncertain?:boolean};
function itemName(name:string){
  const title=name.replace(/_/g,' ');
  if(/\b(?:waist[ -]?coat|coat rack|coat hanger|coat belt|unstitched)\b/i.test(title))return '';
  return itemTypes.find(key=>patterns[key].test(title))||'';
}

export async function photoSearch(reference:string,keyword:string,signal:AbortSignal,
  search:(term:string)=>Promise<Product[]>,progress:(message:string)=>void, useAI=true,
  choice:Selection={item:'',shade:''},detected:(value:Selection)=>void=()=>{},autoConfirm=false){
  const worker=useAI?new Worker('/vision/garment.js'):null;
  const tasks=new Map<number,Task>();
  let sequence=0;
  let stopped=false;
  function stop(){
    stopped=true;
    worker?.terminate();
    tasks.forEach(task=>task.reject(new Error('Photo matching stopped. Please retry.')));
    tasks.clear();
  }
  if(worker)worker.onerror=stop;
  signal.addEventListener('abort',stop,{once:true});
  if(worker)worker.onmessage=({data})=>{
    const task=tasks.get(data.id);
    if(data.error)task?.reject(new Error('The image model could not load.'));
    else task?.resolve(data.vector);
    tasks.delete(data.id);
  };
  function encode(input:Uint8Array){
    signal.throwIfAborted();
    if(stopped)throw Error('The image model could not start.');
    return new Promise<number[]>((resolve,reject)=>{
      const id=++sequence;
      const timeout=setTimeout(()=>{tasks.delete(id);reject(new Error('Image processing timed out.'));},45000);
      tasks.set(id,{
        resolve:value=>{clearTimeout(timeout);resolve(value);},
        reject:error=>{clearTimeout(timeout);reject(error);}
      });
      worker?.postMessage({id,pixels:input},[input.buffer]);
    });
  }
  try{
    progress('Recognising your product on this device…');
    const photo=await pixels(reference);
    const explicit=choice.item||itemName(keyword);
    const [ref,samples,weights,references]=await Promise.all([
      worker?encode(photo.slice()):Promise.resolve([] as number[]),
      fetch('/vision/garments.json?v=4',{signal}).then(r=>r.json() as Promise<Sample[]>),
      fetch('/vision/types.json?v=3',{signal}).then(r=>r.json() as Promise<Record<string,number[]>>),
      worker&&!explicit?referenceModel(signal):undefined
    ]);
    signal.throwIfAborted();
    // Fit the reference to the frame, then inspect the centre at higher magnification.
    // Only the full-frame vector is used for comparing catalogue photos.
    const crop=worker&&!explicit?await encode(await pixels(reference,315)):[];
    signal.throwIfAborted();
    const features=ref.concat(crop);
    const scores=recognise(features,weights,references);
    // Restrict catalogue overrides to near-identical images. Similar shapes alone
    // are not enough to overrule a prediction on a different garment.
    let known:Sample|undefined;
    let closest=9920;
    if(worker)for(const sample of samples){
      const match=similarity(ref,sample.vector);
      if(match>closest){closest=match;known=sample;}
    }
    // Respect the user's choice and verified upper-body catalogue matches.
    // For isolated garments, check the silhouette before accepting a conflicting
    // prediction, even when Auto-confirm is on.
    const predicted=known?.term||(worker?scores[0].term:'');
    const tailored=!explicit&&(!known||['trousers','jeans'].includes(predicted))&&
      !['sweater','hoodie'].includes(predicted)&&tailoredOutline(photo);
    const layered=!known&&['sweater','shirt','jacket'].includes(predicted)?openTanJacket(photo):undefined;
    const bomber=!tailored&&!explicit&&!known&&predicted==="shirt"&&bomberOutline(photo);
    const item=explicit||(bomber||layered?'jacket':tailored&&predicted!=='blazer'?'coat':predicted);
    const referenceColour=garmentColour(photo,item);
    const label=known&&known.term===item&&namedColour(known.product.name+' '+known.product.id);
    const tone=dominant(referenceColour);
    const measured=layered&&item==='jacket'&&tone==='brown'&&referenceColour.histogram[shades.indexOf("beige")]>.15?'beige':tone;
    const inferred=label==='olive'||(measured==='green'&&label==='brown')?'green':label||measured;
    const target=choice.shade==='any'?'':choice.shade||namedColour(keyword)||inferred;
    // Score margins are relative to this classifier, not probabilities.
    const automatic=worker&&!explicit&&!known&&!tailored&&!bomber&&!layered;
    const margin=scores[0].score-scores[1].score;
    const alternative=layered&&!explicit?(predicted==='jacket'?scores[1].term:predicted):bomber?"shirt":tailored?(item==='coat'?'blazer':'coat'):automatic?scores[1].term:undefined;
    const needsConfirmation=!!automatic&&!autoConfirm&&
      (margin<(references ? .10 : .06)||(margin<.16&&target==='navy'&&['coat','jacket','shirt','blazer'].includes(item)));
    detected({item,shade:target,alternative,uncertain:needsConfirmation});
    if(needsConfirmation||(!item&&!keyword)||(!target&&choice.shade!=='any'))return [];
    const vectors=new Map<string,number[]>();
    const colours=new Map<string,Colour>();
    const candidates=new Map<string,Product>();
    const accept=(p:Product)=>!item||itemName(p.name)===item;
    const words=keyword.toLowerCase().replace(/\b(?:navy|navey|navvy)[ -]+blue\b/g,'navy').split(/\s+/).filter(w=>w&&!namedColour(w)&&!itemName(w));
    for(const sample of samples){
      const p=sample.product;
      if(!accept(p))continue;
      vectors.set(sample.image,sample.vector.map(n=>n/10000));
      colours.set(sample.image,sample.colour);
      if(words.every(w=>(p.name+' '+p.brand).toLowerCase().includes(w)))candidates.set(p.id,p);
    }
    progress('Looking for similar products across stores…');
    const terms=new Set([[...words,item].join(' ').trim(),[target,...words,item].join(' ').trim()].filter(Boolean));
    const feeds=await Promise.allSettled([...terms].map(search));
    signal.throwIfAborted();
    for(const feed of feeds){
      if(feed.status!=='fulfilled')continue;
      const counts=new Map<string,number>();
      for(const p of feed.value){
        if(!p.image||!accept(p))continue;
        const label=namedColour(p.name+' '+p.id);
        if(!compatibleColour(target,label))continue;
        const count=counts.get(p.store)??0;
        if(candidates.has(p.id)||count<4||vectors.has(p.image))candidates.set(p.id,p);
        counts.set(p.store,count+1);
      }
    }
    const ranked:{product:Product;score:number}[]=[];
    const remaining=[...candidates.values()].sort((a,b)=>Number(vectors.has(b.image))-Number(vectors.has(a.image)));
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(25000)]);
    let next=0;
    async function compare(){
      while(next<remaining.length && !deadline.aborted){
        const product=remaining[next++];
        let vector=vectors.get(product.image);
        let colour=colours.get(product.image);
        if(!colour || (worker && !vector)){
          const input=await thumbnail(product.image,deadline);
          if(!input || deadline.aborted)continue;
          colour=garmentColour(input,item);
          if(worker && matchesColour(target,colour,product.name,product.id)){
            try{vector=await encode(input);}
            catch{signal.throwIfAborted();continue;}
          }
        }
        if(!matchesColour(target,colour,product.name,product.id))continue;
        const colourScore=colourMatch(referenceColour,colour);
        const weight=choice.shade||namedColour(keyword)?0.06:0.22;
        const score=worker && vector ? similarity(ref,vector)*(1-weight)+colourScore*weight : colourScore;
        ranked.push({product,score});
        if(!signal.aborted)progress('Compared '+ranked.length+' product photos…');
      }
    }
    await Promise.all(Array.from({length:6},compare));
    signal.throwIfAborted();

    return ranked.sort((a,b)=>b.score-a.score).slice(0,30).map(entry=>entry.product);
  }finally{
    signal.removeEventListener('abort',stop);
    stop();
  }
}
