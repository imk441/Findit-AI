import {lookupProduct,lookupSizes,productLocation} from './retailers';
import {database} from './storage';
import {listedSizes} from './stock';

const day=24*60*60*1000;

export async function brandSizes(link:string){
  const {endpoint}=productLocation(link);
  const checked=Date.now();
  const product=await lookupProduct(endpoint).catch(()=>null);
  let sizes=product?listedSizes(product):[];
  if(!sizes.length)sizes=await lookupSizes(endpoint).catch(()=>[]);
  try{
    if(sizes.length){
      await database().prepare(
        'INSERT INTO brand_sizes (url, labels, checked) VALUES (?, ?, ?) '+
        'ON CONFLICT(url) DO UPDATE SET labels=excluded.labels, checked=excluded.checked '+
        'WHERE excluded.checked >= brand_sizes.checked'
      ).bind(endpoint,JSON.stringify(sizes),checked).run();
    }else{
      const row=await database().prepare(
        'SELECT labels FROM brand_sizes WHERE url=? AND checked>=?'
      ).bind(endpoint,checked-day).first<{labels:string}>();
      if(row)return {product,sizes:JSON.parse(row.labels) as string[],cached:true};
    }
  }catch{
    // The live lookup still works while storage is unavailable.
  }
  return {product,sizes,cached:false};
}
