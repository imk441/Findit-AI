"use client";
import {useState} from 'react';
import type {Product} from '../lib/catalog';
import {confirmedStock,listedSizes} from '../lib/stock';
const tones:Record<string,string>={BLACK:'#202020',WHITE:'#ffffff',BLUE:'#537ea3',NAVY:'#243449',RED:'#a32a32',GREEN:'#537452',OLIVE:'#7a8052',YELLOW:'#dfc655',PINK:'#dba7af',PURPLE:'#82658c',BROWN:'#80604a',BEIGE:'#d4c1a2',GREY:'#a4a5a3',GRAY:'#a4a5a3',ORANGE:'#cc773e',MAROON:'#6f283b',CREAM:'#eee7d1',KHAKI:'#b3a27b',KHAAKI:'#b3a27b',SILVER:'#c6c8ca',GOLD:'#bea257'};
export function StockSummary({product,loading=false,onColourChange}:{product:Product;loading?:boolean;onColourChange?:(colour:string)=>void}){
 const [chosen,setChosen]=useState('');
 const [size,setSize]=useState('');
 const stock=confirmedStock(product);
 const group=stock.groups.find(g=>g.color===chosen)||stock.groups[0];
 const labels=listedSizes(product);
 const soldOut=product.available===false || (
   !!product.variants?.length && product.variants.every(v=>v.available===false)
 );
 if(soldOut || !stock.variantCount || !stock.sizes.length){
   const status=soldOut?'Sold out':loading?'Checking stock…':'Stock by size unconfirmed';
   if(!labels.length && (!stock.variantCount || soldOut)){
     return <div className="stock-unconfirmed" role="status">
       {loading?'Checking sizes…':'Sizes not listed'}
     </div>;
   }
   if(labels.length){
     return <section className="listed-sizes" aria-label="Listed sizes">
       <strong>Sizes</strong>
       {labels.map(label=><span key={label} className={soldOut?'sold-out':''}>{label}</span>)}
       <small role="status">{status}</small>
     </section>;
   }
 }
 return <section className="confirmed-stock" aria-label="Available colours and sizes"><div className="stock-counts"><span>{stock.colors.length?<><strong>{stock.colors.length}</strong> available {stock.colors.length===1?'colour':'colours'}</>:'Colour not provided'}</span><span>{group.sizes.length?<><strong>{group.sizes.length}</strong> available {group.sizes.length===1?'size':'sizes'} for this colour</>:'Size not provided'}</span></div><div className="article-colour-label">Colour: <strong>{group.color||'Not provided'}</strong></div>{stock.colors.length>0&&<div className="article-swatches" aria-label="Select colour">{stock.groups.filter(g=>g.color).map(g=><button type="button" key={g.color} className={g.color===group.color?'active':''} aria-label={g.color} title={g.color} aria-pressed={g.color===group.color} onClick={()=>{setChosen(g.color);setSize('');onColourChange?.(g.color);}}><span style={{background:tones[g.color]||'#d5d5cf'}}>{!tones[g.color]&&g.color.slice(0,2)}</span></button>)}</div>}<div className="article-size-label">SELECT SIZE{size&&group.sizes.includes(size)&&<strong> · {size}</strong>}</div><div className="article-sizes">{group.sizes.length?group.sizes.map(s=><button type="button" key={s} className={size===s?'active':''} aria-pressed={size===s} onClick={()=>setSize(s)}>{s}</button>):<small>Size not provided by the store</small>}</div></section>;
}
