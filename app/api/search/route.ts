import {brandSizes} from '../../../lib/brand-sizes';
import snapshots from './clothing.json';
import { searchRetailers,searchLink,visualCandidates,relevant,parseQuery } from '../../../lib/retailers';
export async function GET(req:Request){const u=new URL(req.url);const q=(u.searchParams.get('q')||'').trim();const mode=u.searchParams.get('mode')||'text';if(q.length>500)return Response.json({error:'Please use a shorter search.'},{status:400});try{
 if(mode==='sizes'){
   const result=await brandSizes(q);
   return Response.json(result,{headers:{'Cache-Control':'no-store'}});
 }
 if(mode==='link'){const product=await searchLink(q);return Response.json({products:[product],sources:[{store:product.store,ok:true,count:1}],query:product.name,checkedAt:product.checkedAt},{headers:{'Cache-Control':'no-store'}});}const result=mode==='image' && !q ? await visualCandidates() : await searchRetailers(q,u.searchParams.get('store')||undefined,u.searchParams.get('category')||undefined);
 // Preserve failed source statuses and never infer availability from a snapshot.
 if(mode!=='image'){
   const {q:term,max}=parseQuery(q);
   const unavailable=new Set(result.sources.filter(source=>!source.ok).map(source=>source.store));
   for(const item of snapshots){
     if(!unavailable.has(item.store)||(max&&item.price>max))continue;
     if(!relevant({id:1,handle:item.id,title:item.name,body:item.description},term))continue;
     result.products.push({...item,cachedListing:true,available:null});
   }
 }
 if(!result.products.length&&result.sources.length&&result.sources.every(s=>!s.ok))return Response.json({...result,error:'The hosted backend cannot access these store feeds right now. Use the direct store-search links below; no product prices could be retrieved.'},{status:502});return Response.json(result,{headers:{'Cache-Control':'no-store'}});}catch(e){return Response.json({error:e instanceof Error?e.message:'Product lookup failed. Please retry.'},{status:400});}}
