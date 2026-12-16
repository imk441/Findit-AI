'use client';
import {useEffect,useRef,useState} from 'react';
import {mergeDetails,listedSizes} from '../lib/stock';

import type {Product} from '../lib/catalog';
let active=0;const queue:(()=>void)[]=[];
function scheduled<T>(task:()=>Promise<T>):Promise<T>{return new Promise((resolve,reject)=>{const start=()=>{active++;task().then(resolve,reject).finally(()=>{active--;queue.shift()?.();});};if(active<3)start();else queue.push(start);});}
async function loadOptions(product:Product){
  const params=new URLSearchParams({mode:'sizes',q:product.url});
  const response=await fetch('/api/search?'+params);
  if(!response.ok)return product;
  const {product:full,sizes,cached}=await response.json() as {
    product:Product|null;sizes:string[];cached:boolean
  };
  const current=full?mergeDetails(product,full):product;
  const useCache=cached && !listedSizes(current).length;
  return {
    ...current,
    sizes:useCache || (!cached && sizes.length) ? sizes : current.sizes,
    cachedSizes:useCache,
    sizeChecked:true,
  };
}

export function ProductStock({product,onLoaded,background=false}:{product:Product;background?:boolean;onLoaded:(p:Product)=>void}){
  const root=useRef<HTMLDivElement>(null);
  const callback=useRef(onLoaded);
  callback.current=onLoaded;
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    if(product.sizeChecked || (product.detailsLoaded && product.sizes?.length))return;
    let stopped=false;
    const start=()=>{
      setLoading(true);
      scheduled(async()=>stopped?undefined:loadOptions(product)).then(full=>{
        if(!stopped && full && full!==product)callback.current(full);
      }).catch(()=>{
        // Preserve the existing labels when the retailer is unreachable.
      }).finally(()=>{if(!stopped)setLoading(false);});
    };
    if(background){
      start();
      return ()=>{stopped=true;};
    }
    const observer=new IntersectionObserver(entries=>{
      if(!entries.some(entry=>entry.isIntersecting))return;
      observer.disconnect();
      start();
    },{rootMargin:'400px'});
    if(root.current)observer.observe(root.current);
    return ()=>{stopped=true;observer.disconnect();};
  },[product,background]);
  if(background)return null;
  const sizes=listedSizes(product);
  return <div className="card-stock" ref={root}>
    {sizes.length ? <>
      <strong>{product.cachedSizes?'Last seen sizes':'Sizes'}</strong>
      {sizes.map(size=>{
        const variants=product.variants?.filter(v=>v.size===size)??[];
        const sold=!product.cachedSizes && (product.available===false || (variants.length>0 && variants.every(v=>v.available===false)));
        const available=!product.cachedSizes && !sold && variants.some(v=>v.available===true);
        const status=sold?'Sold out':available?'In stock':'Stock unconfirmed';
        return <span key={size} title={status} aria-label={size+' · '+status}
          className={sold?'sold-size':available?'available-size':'listed-size'}>{size}</span>;
      })}
      {product.cachedSizes && <small>Stock unconfirmed</small>}
    </> : loading ? <span>Checking sizes…</span> :
      <a href={product.url} target="_blank" rel="noopener noreferrer">Check sizes at {product.store}</a>}
  </div>;
}
