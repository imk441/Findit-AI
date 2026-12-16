import {namedColour} from './garment-colour';
import type { Product } from './catalog';
import { productAttributes,productBrand } from './product-details';
import { apparelFilters,nonClothing } from './apparel';
import { stores } from './stores';
export { stores } from './stores';
type Raw={options_with_values?:{name:string;values:string[]}[];id:number;title:string;handle:string;body?:string;body_html?:string;type?:string;product_type?:string;vendor?:string;image?:string|{src?:string};images?:{src:string;alt?:string}[];options?:{name:string;values?:string[]}[];price?:string;price_min?:string;compare_at_price_max?:string;available?:boolean;tags?:string[]|string;variants?:{id?:number|string;option1?:string;option2?:string;option3?:string;price:string;compare_at_price?:string;available?:boolean}[]};
function plain(s:string){return s.replace(/<[^>]+>/g,' ').replace(/&nbsp;|&#160;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();}
function safeImage(s:string){try{const u=new URL(s.startsWith('//')?'https:'+s:s);return u.protocol==='https:'&&u.hostname==='cdn.shopify.com'?u.href:'';}catch{return '';}}
export function normalize(p:Raw,s:typeof stores[number]):Product|null{if(!p.handle||!p.title||!p.id||nonClothing([p.title,p.type,p.product_type].join(' ')))return null;const prices=p.variants?.map(v=>Number(v.price)).filter(v=>Number.isFinite(v)&&v>0)||[];const price=Number(p.price_min||p.price||Math.min(...prices));if(!Number.isFinite(price)||price<=0)return null;const old=Number(p.compare_at_price_max||p.variants?.[0]?.compare_at_price||0);const tags=Array.isArray(p.tags)?p.tags:typeof p.tags==='string'?p.tags.split(',').map(t=>t.trim()):[];const mainImage=safeImage((typeof p.image==='string'?p.image:p.image?.src)||p.images?.[0]?.src||'');const gallery=[...(mainImage?[{url:mainImage,alt:p.title}]:[]),...(p.images||[]).map(i=>({url:safeImage(i.src),alt:i.alt||p.title}))].filter((i,n,all)=>i.url&&all.findIndex(x=>x.url===i.url)===n);return {...productAttributes(p.title,{...p,options:p.options_with_values?.length?p.options_with_values:p.options,tags}),images:gallery,...apparelFilters(p.title,[p.type||'',p.product_type||'',p.vendor||'',...tags]),id:s.id+':'+p.handle,name:p.title.slice(0,240),description:plain(p.body||p.body_html||p.type||p.product_type||'').slice(0,350),brand:productBrand(p.vendor,s.name),category:s.category,image:mainImage,store:s.name,url:s.origin+'/products/'+encodeURIComponent(p.handle),price,originalPrice:old>price?old:null,available:p.available??(p.variants?.some(v=>typeof v.available==='boolean')?p.variants.some(v=>v.available===true):null),checkedAt:new Date().toISOString()};}
async function readJSON(url:string){const r=await fetch(url,{credentials:'omit',redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:'application/json'}});if(r.status>=300&&r.status<400)throw new Error('The store redirected this request. Please try another product or store.');if(!r.ok)throw new Error('Store returned '+r.status);const length=Number(r.headers.get('content-length')||0);if(length>4000000)throw Error('Store response too large');const text=await r.text();if(text.length>4000000)throw Error('Store response too large');return JSON.parse(text);}
export function parseQuery(input:string){const budget=input.match(/(?:under|below|less than|up to)\s*(?:rs\.?\s*|pkr\s*)?([\d,]+)(k)?/i);const max=budget?Number(budget[1].replaceAll(',',''))*(budget[2]?1000:1):null;let q=input.replace(/(?:under|below|less than|up to)\s*(?:rs\.?\s*|pkr\s*)?[\d,]+k?(?:\s*pkr)?/ig,'').replace(/\b(?:find me|find|show me|looking for|please|buy|a pair of|a|the|some)\b/ig,' ').replace(/\s+/g,' ').trim();q=q.replace(/\b(?:navey|navvy)\b/ig,'navy').replace(/\bnavy[ -]+blue\b/ig,'navy').replace(/\bheadphones\b/ig,'headphone').replace(/\bt-shirts?\b/ig,'shirt');return {q:q.slice(0,120),max};}
export function relevant(p:Raw,q:string){
 if(!q)return true;
 if(nonClothing(q))return false;
 if(/\bcoats?\b/i.test(q)&&(!/\b(?:over|pea|trench|rain|top)?coats?\b/i.test(p.title)||/\bwaist[ -]?coat/i.test(p.title)))return false;
 if(/\bnavy\b/i.test(q)){
   const label=namedColour(p.title+' '+p.handle);
   if(label&&label!=='navy')return false;
 }
 const text=plain([p.title,p.handle,p.body,p.body_html,p.type,p.product_type,...(Array.isArray(p.tags)?p.tags:typeof p.tags==='string'?p.tags.split(','):[])].filter(Boolean).join(' ')).toLowerCase();
 const words=q.toLowerCase().match(/[a-z0-9]+/g)||[];
 return words.every(word=>{
  if(['with','and','for','in','of'].includes(word))return true;
  if(['earbud','earbuds','airbud','airbuds'].includes(word))return /\b(?:earbuds?|airbuds?|earphones?|tws)\b/.test(text);
  if(['headphone','headphones'].includes(word))return /\b(?:headphones?|headsets?)\b/.test(text);
  if(word==='coat')return true;
  const base=word.length>3&&word.endsWith('s')?word.slice(0,-1):word;
  return new RegExp('\\b'+base+'s?\\b','i').test(text);
 });
}
async function suggestions(s:typeof stores[number],q:string):Promise<Raw[]>{
  const u=new URL('/search/suggest.json',s.origin);
  u.searchParams.set('q',q);
  u.searchParams.set('resources[type]','product');
  u.searchParams.set('resources[limit]','10');
  u.searchParams.set('resources[options][unavailable_products]','last');
  const d=await readJSON(u.href);
  return d.resources?.results?.products||[];
}

export async function visualCandidates(){
  const terms=['hoodie','shirt','jeans','kurta','dress','jacket','coat','sweater','trousers','blazer'];
  const groups=await Promise.all(stores.map(async (store,index)=>{
    const queries=[terms[index%terms.length]];
    const feeds=await Promise.allSettled(queries.map(q=>suggestions(store,q)));
    const products=feeds.flatMap(feed=>feed.status==='fulfilled'?feed.value.slice(0,5):[])
      .map(row=>normalize(row,store)).filter((item):item is Product=>!!item?.image);
    return {products,source:{store:store.name,ok:feeds.some(feed=>feed.status==='fulfilled'),count:products.length}};
  }));
  return {products:groups.flatMap(group=>group.products),sources:groups.map(group=>group.source),checkedAt:new Date().toISOString()};
}

export async function searchRetailers(input:string,selected?:string,category?:string){const {q,max}=parseQuery(input);const active=stores.filter(s=>(!selected||selected==='All stores'||s.name===selected)&&(!category||category==='All products'||s.category===category));const statuses:{store:string;ok:boolean;count:number;reason?:string}[]=[];const results=await Promise.all(active.map(async s=>{try{let rows:Raw[];if(q){rows=await suggestions(s,q);}else{const d=await readJSON(s.origin+'/products.json?limit=12');rows=d.products||[];}const items=rows.filter(p=>relevant(p,q)).map(p=>normalize(p,s)).filter((p):p is Product=>!!p&&(!max||p.price<=max));statuses.push({store:s.name,ok:true,count:items.length});return items;}catch(e){console.error('Retailer search failed',s.name,e instanceof Error?e.message:e);statuses.push({store:s.name,ok:false,count:0,reason:e instanceof Error&&e.message.includes('403')?'Access denied by store (403)':'Store unavailable'});return [];}}));// Keep each store's relevance order while showing a range of stores first.
const products:Product[]=[];
for(let i=0;i<Math.max(0,...results.map(rows=>rows.length));i++){
  for(const rows of results)if(rows[i])products.push(rows[i]);
}
return {products,sources:statuses,query:q,max,checkedAt:new Date().toISOString()};}
export function productLocation(link:string){
 const raw=link.trim().match(/https?:\/\/[^\s<>"']+/i)?.[0]??link.trim();
 let u:URL;
 try{
   u=new URL(/^https?:/i.test(raw)?raw:'https://'+raw.replace(/^\/\//,''));
 }catch{throw Error('Paste a complete product link from a supported store.');}
 if(u.protocol==='http:')u.protocol='https:';
 const s=stores.find(s=>new URL(s.origin).hostname.replace(/^www\./,'')===u.hostname.replace(/^www\./,''));if(!s||u.protocol!=='https:'||u.port||u.username||u.password)throw Error('Paste a product link from one of the supported stores listed below the search box.');const match=decodeURIComponent(u.pathname).match(/(?:^|\/)products\/([a-z0-9_-]+)(?:\.html)?\/?$/i);if(!match)throw Error('Paste a full product page link containing /products/.');
 return {s,endpoint:s.origin+'/products/'+match[1]};
}

export async function lookupProduct(link:string){
 const {s,endpoint}=productLocation(link);
 let d;
 try {
   d=await readJSON(endpoint+'.js');
   if(!Array.isArray(d?.variants) || !d.id)throw Error('Incomplete product data');
 } catch {
   // Product JSON uses major currency units, unlike the Ajax response.
   const response=await readJSON(endpoint+'.json');
   const product=response.product && normalize(response.product,s);
   if(!product)throw Error('Product details unavailable.');
   return {...product,detailsLoaded:true};
 }
 const fromCents=(n:unknown)=>typeof n==='number'?String(n/100):undefined;const raw:Raw={...d,price:fromCents(d.price),price_min:fromCents(d.price_min),compare_at_price_max:fromCents(d.compare_at_price_max),image:d.featured_image,images:(d.images||[]).map((src:string)=>({src})),options:(d.options||[]).map((o:string|{name:string;values?:string[]})=>typeof o==='string'?{name:o}:o),variants:(d.variants||[]).map((v:{id:number;option1?:string;option2?:string;option3?:string;available?:boolean;price:number;compare_at_price:number|null})=>({...v,price:String(v.price/100),compare_at_price:v.compare_at_price?String(v.compare_at_price/100):undefined}))};const p=normalize(raw,s);if(!p)throw Error('The store did not return a valid product.');return {...p,detailsLoaded:true};}

// Read only the first product's size selector. Related products can have different sizes.
export function pageSizes(html:string):string[] {
  const main=html.split(/<main\b[^>]*>/i)[1] ?? html;
  const product=main.split(/<\/main>|<product-recommendations\b|<section\b[^>]*related-products/i)[0]
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const section=product.match(/(?:select\s+size|>\s*size\s*:?[\s<]|name=["'](?:options\[)?size\b)[\s\S]{0,18000}/i)?.[0];
  if(!section)return [];
  const block=section.split(/<\/fieldset>|<\/select>|please select the size|add to (?:cart|bag|basket)|>\s*season\s*</i)[0];
  const labels=new Set<string>();
  const add=(raw:string)=>{
    const label=raw.trim().toUpperCase().replace(/&NBSP;/g,' ').replace(/\s*[-–]\s*SOLD OUT$/,'');
    if(/^(?:X{0,4}[SL]|M|[2-8]XL|SMALL|MEDIUM|LARGE|ONE SIZE|FREE SIZE|OS|XS\/S|S\/M|M\/L|L\/XL|(?:EU |UK |US )?\d{1,3}(?:[./-]\d{1,3})?(?:\s*(?:Y|M|YEARS|MONTHS|YRS))?)$/.test(label))labels.add(label);
  };
  for(const match of block.matchAll(/\bvalue\s*=\s*["']([^"']+)["']|>\s*([^<>]{1,24})\s*</gi))add(match[1]??match[2]);
  return [...labels];
}

export async function lookupSizes(link:string){
  const {endpoint}=productLocation(link);
  const response=await fetch(endpoint,{
    headers:{Accept:'text/html'},redirect:'manual',signal:AbortSignal.timeout(8000)
  });
  if(!response.ok || !response.body)return [];
  const reader=response.body.getReader();
  const decoder=new TextDecoder();
  let html='';
  try{
    while(html.length<2500000){
      const {value,done}=await reader.read();
      if(done)break;
      html+=decoder.decode(value,{stream:true});
    }
  }finally{await reader.cancel();}
  const handle=endpoint.split('/').pop();
  for(const script of html.matchAll(/<script\b[^>]*type=["']application\/(?:ld\+)?json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try {
      const data=JSON.parse(script[1]);
      const item=data?.product??data;
      if(item?.handle===handle && Array.isArray(item.variants)){
        const {sizes}=productAttributes(item.title||'',item);
        if(sizes.length)return sizes;
      }
      if(item?.['@type']==='ProductGroup' && Array.isArray(item.hasVariant)){
        const sizes=new Set<string>();
        for(const variant of item.hasVariant){
          if(typeof variant.url!=='string' || new URL(variant.url,endpoint).pathname!==new URL(endpoint).pathname)continue;
          const value=variant.size?.name??variant.size;
          if(typeof value==='string' && value.trim())sizes.add(value.trim().toUpperCase());
        }
        if(sizes.size)return [...sizes];
      }
    }catch{continue;}
  }
  return pageSizes(html);
}

export async function searchLink(link:string){
  const {endpoint,s}=productLocation(link);
  try{
    return await lookupProduct(endpoint);
  }catch{
    const handle=endpoint.split('/').pop()!;
    const queries=[...new Set([handle,handle.replace(/[-_]+/g,' ')])];
    for(const term of queries){
      const rows=await suggestions(s,term).catch(()=>[]);
      const match=rows.find(row=>row.handle?.toLowerCase()===handle.toLowerCase());
      if(match){
        const product=normalize(match,s);
        if(product)return product;
      }
    }
    throw Error('This store could not return the linked product. Check the link or search by product name.');
  }
}
