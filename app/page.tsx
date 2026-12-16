'use client';
import {useEffect,useRef,useState} from 'react';
import {Search,ImagePlus,Heart,SlidersHorizontal,Globe2,Bell,X,Check,Sparkles,ShoppingBag,ExternalLink,TrendingDown,ArrowUpRight,RefreshCw,CheckSquare,ChevronLeft,ChevronRight} from 'lucide-react';
import {Product,discountPercent,money,storeNames} from '../lib/catalog';
import {stores,directStoreSearch} from '../lib/stores';
import {apparelFilters} from '../lib/apparel';
import {StockSummary} from '../components/stock-summary';
import {confirmedStock,mergeDetails,listedSizes} from '../lib/stock';
import {ProductStock} from '../components/product-stock';
import {shades} from '../lib/garment-colour';
import {photoSearch,itemTypes,type Selection} from '../lib/vision';
type Saved={product:string;target:number;details:Product};
type Source={store:string;ok:boolean;count:number;reason?:string};
type SearchResponse={products?:Product[];sources?:Source[];checkedAt?:string;error?:string};
export default function Page(){
const [view,setView]=useState('discover'),[mode,setMode]=useState('text'),[query,setQuery]=useState(''),[searched,setSearched]=useState('Latest finds'),[country,setCountry]=useState('Pakistan'),[store,setStore]=useState('All stores'),[max,setMax]=useState(''),[sort,setSort]=useState('recommended'),[saved,setSaved]=useState<Saved[]>([]),[selected,setSelected]=useState<Product|null>(null),[target,setTarget]=useState(''),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[image,setImage]=useState(''),[imageName,setImageName]=useState(''),[items,setItems]=useState<Product[]>([]),[sources,setSources]=useState<Source[]>([]),[checked,setChecked]=useState(''),[comparison,setComparison]=useState<Product[]>([]),[showComparison,setShowComparison]=useState(false),[stockOnly,setStockOnly]=useState(false),[department,setDepartment]=useState('All shoppers'),[clothingType,setClothingType]=useState('All clothing'),[brand,setBrand]=useState('All brands'),[size,setSize]=useState('All sizes'),[color,setColor]=useState('All colours'),[min,setMin]=useState(''),[priceType,setPriceType]=useState<'all'|'discounted'|'full'>('all'),[discount,setDiscount]=useState('0'),[photoIndex,setPhotoIndex]=useState(0),[galleryLoading,setGalleryLoading]=useState(false),[galleryError,setGalleryError]=useState('');
const [wishlistLoading,setWishlistLoading]=useState(true);
const auto={item:'',shade:''};
const [autoConfirm,setAutoConfirm]=useState(false);
useEffect(()=>{
  try{setAutoConfirm(localStorage.getItem('findit.autoConfirm')==='true');}
  catch{/* Storage may be unavailable in private browsing. */}
},[]);
function changeAutoConfirm(enabled:boolean){
  setAutoConfirm(enabled);
  try{localStorage.setItem('findit.autoConfirm',String(enabled));}
  catch{/* Keep the preference for the current page. */}
  if(imageRef.current)runSearch(query,'image',choice,enabled);
}
const [choice,setChoice]=useState<Selection>(auto),[detected,setDetected]=useState<Selection>(auto);
function adjust(next:Selection){
  setChoice(next);
  runSearch(query,'image',next);
}
const requestId=useRef(0),galleryId=useRef(0),imageRef=useRef('');
useEffect(()=>{loadWishlist();runSearch('','text');return()=>{searchController.current?.abort();if(imageRef.current)URL.revokeObjectURL(imageRef.current);};},[]);
async function loadWishlist(){setWishlistLoading(true);try{const r=await fetch('/api/wishlist');const d=await r.json() as {error?:string;items:Saved[]};if(!r.ok)throw Error(d.error);setSaved(d.items.map(entry=>({...entry,details:{
  ...entry.details, sizes:[], variants:[], availableSizes:[], available:null, detailsLoaded:false
}})));}catch{setError('Could not load your wishlist. Use Retry wishlist to try again.');}finally{setWishlistLoading(false);}}
const searchController=useRef<AbortController|null>(null);
function changeMode(next:string){
  if(next===mode)return;
  searchController.current?.abort();
  requestId.current++;
  setLoading(false);
  setQuery('');
  setMode(next);
  setError('');
  setMessage('');
}
async function runSearch(q=query,m=mode,options=choice,confirmAutomatically=autoConfirm){
  q=q.trim();
  const id=++requestId.current;
  searchController.current?.abort();
  const controller=new AbortController();
  searchController.current=controller;
  const signal=controller.signal;
  setLoading(true);
  setError('');
  setMessage('');
  setView('discover');
  try{
    if(m==='image'&&!imageRef.current)throw Error('Choose a product photo first.');
    if(m==='image')resetFilters();
    async function fetchResults(term=q):Promise<SearchResponse>{
      const params=new URLSearchParams({q:term,mode:m});
      const response=await fetch('/api/search?'+params,{signal});
      const data=await response.json() as SearchResponse;
      if(!response.ok&&!data.sources)throw Error(data.error||'Search unavailable. Please retry.');
      return data;
    }
    if(m==='image'){
      const search=async (term:string)=>(await fetchResults(term)).products??[];
      let products:Product[];
      let ai=true;
      let uncertain=false;
      let identified=false;
      const report=(value:Selection)=>{if(!signal.aborted){identified=!!value.item;uncertain=!!value.uncertain;setDetected(value);}};
      try{
        products=await photoSearch(imageRef.current,q,signal,search,setMessage,true,options,report,confirmAutomatically);
      }catch{
        if(signal.aborted)return;
        ai=false;
        products=await photoSearch(imageRef.current,q,signal,search,setMessage,false,options,report,confirmAutomatically);
      }
      if(signal.aborted)return;
      setItems(products);
      setSources([]);
      setChecked('');
      setSearched('Similar products');
      const ranking=ai?'Ranked by garment colour and visual similarity.':'Ranked by garment colour.';
      const cached=products.some(p=>p.cachedListing)?' Confirm last seen prices at the store.':'';
      setMessage(!ai&&!identified?'Automatic recognition is unavailable. Select the item above to search by colour.':uncertain?'The two closest matches are similar. Choose the item above to continue.':products.length?ranking+cached:'No close matches. Choose the item and colour above, or try a closer photo.');
      return;
    }
    const data=await fetchResults();
    if(signal.aborted)return;
    const found=data.products||[];
    if(id!==requestId.current)return;
    setItems(found);
    setSources(data.sources||[]);
    setChecked(found.some(p=>p.cachedListing)?'':data.checkedAt||'');
    setSearched(q?'Results for “'+q+'”':'Latest finds');
    if(data.error&&!found.length)setError(data.error);
    setMessage(found.some(p=>p.cachedListing)?'Some stores are unavailable. Check last seen prices and stock at the store.':'');
  }catch(error){
    if(id!==requestId.current)return;
    setItems([]);
    setSources([]);
    setMessage('');
    setError(error instanceof Error?error.message:'Search failed. Please retry.');
  }finally{
    if(id===requestId.current)setLoading(false);
  }
}
const supportedSaved=saved.filter(entry=>storeNames.includes(entry.details.store));
const pool=view==='wishlist'?supportedSaved.map(s=>s.details):items;
const brandOptions=[...new Set([...storeNames,...pool.map(p=>p.brand)])].sort();
const sizeOptions=[...new Set(pool.flatMap(listedSizes))];
const colorOptions=[...new Set(['BLACK','WHITE','BLUE','NAVY','RED','GREEN','OLIVE','BEIGE','BROWN','GREY','PINK','CREAM',...pool.flatMap(p=>p.colors||[])])].sort();
const photos=selected?.images?.length?selected.images:selected?.image?[{url:selected.image,alt:selected.name}]:[];
let list=pool.filter(p=>{
  const percent=discountPercent(p);
  if (priceType==='discounted' && (percent===0 || percent<Number(discount))) return false;
  if (priceType==='full' && percent>0) return false;
  return (store==='All stores'||p.store===store)&&(!max||p.price<=Number(max))&&(!min||p.price>=Number(min))&&(brand==='All brands'||p.brand===brand)&&(size==='All sizes'||(stockOnly?confirmedStock(p).sizes:listedSizes(p)).includes(size))&&(color==='All colours'||confirmedStock(p).colors.includes(color))&&(size==='All sizes'||color==='All colours'||!p.variants?.length||p.variants.some(v=>v.size===size&&v.color===color&&v.available===true))&&(!stockOnly||p.available===true)&&(department==='All shoppers'||(p.departments||apparelFilters(p.name).departments).includes(department))&&(clothingType==='All clothing'||(p.clothingTypes||apparelFilters(p.name).clothingTypes).includes(clothingType));
});
if(country!=='Pakistan'&&country!=='Worldwide')list=[];if(sort==='low')list.sort((a,b)=>a.price-b.price);if(sort==='high')list.sort((a,b)=>b.price-a.price);if(sort==='discount')list.sort((a,b)=>discountPercent(b)-discountPercent(a));
function updateProduct(full:Product){
  setItems(current=>current.map(x=>x.id===full.id?{...full,image:x.image||full.image}:x));
  setSaved(current=>current.map(x=>x.product===full.id?{...x,details:full}:x));
}
const pendingSizes=size==='All sizes'||loading?[]:pool.filter(product=>
  !list.includes(product) && (!listedSizes(product).length || (stockOnly && !product.detailsLoaded))
);
function resetFilters(){
  setStore('All stores');
  setMin('');
  setMax('');
  setPriceType('all');
  setDiscount('0');
  setStockOnly(false);
  setDepartment('All shoppers');
  setClothingType('All clothing');
  setBrand('All brands');
  setSize('All sizes');
  setColor('All colours');
}
function showWishlist(){
  if(view!=='wishlist')resetFilters();
  setView('wishlist');
}
async function save(p:Product,price:number){
  setBusy(true);
  setError('');
  setMessage('');
  try{
    const response=await fetch('/api/wishlist',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({url:p.url,target:price,details:p})
    });
    const data=await response.json() as {error?:string;ok?:boolean};
    if(!response.ok || !data.ok)throw Error(data.error||'Could not save this product.');
    setSaved(current=>[{product:p.id,target:price,details:p},...current.filter(x=>x.product!==p.id)]);
    setMessage('Saved to your wishlist.');
  }catch(error){
    setError(error instanceof Error?error.message:'Could not save. Please retry.');
  }finally{
    setBusy(false);
  }
}
async function remove(p:Product){setBusy(true);setError('');try{const r=await fetch('/api/wishlist',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({product:p.id})});if(!r.ok)throw Error('Could not remove item. Please retry.');setSaved(s=>s.filter(x=>x.product!==p.id));}catch(e){setError(e instanceof Error?e.message:'Could not remove.');}finally{setBusy(false);}}
async function refreshWishlist(){setBusy(true);setMessage('Checking saved prices with the stores…');let failures=0;const refreshed:Saved[]=[];for(const s of saved){if(!storeNames.includes(s.details.store)){refreshed.push(s);continue;}try{const r=await fetch('/api/wishlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:s.details.url,target:s.target})});const d=await r.json() as {details:Product};if(!r.ok)throw Error();refreshed.push({...s,details:d.details});}catch{failures++;refreshed.push(s);}}setSaved(refreshed);setBusy(false);setMessage(failures?`Updated available prices. ${failures} products could not be refreshed; their last saved prices are shown.`:'All saved prices refreshed from the stores.');}
async function open(p:Product){const id=++galleryId.current;setSelected(p);setPhotoIndex(0);setGalleryError('');setGalleryLoading(true);setTarget(String(saved.find(s=>s.product===p.id)?.target||Math.round(p.price*.9)));try{const r=await fetch('/api/search?'+new URLSearchParams({q:p.url,mode:'link'}));const d=await r.json() as SearchResponse;if(!r.ok||!d.products?.[0])throw Error('The store did not allow the full photo gallery to load. Open the product at the store to see all photos.');if(id===galleryId.current){const full=mergeDetails(p,d.products[0]);setSelected(full);setItems(list=>list.map(x=>x.id===full.id?{...full,image:x.image||full.image}:x));}}catch(e){if(id===galleryId.current)setGalleryError(e instanceof Error?e.message:'Gallery unavailable.');}finally{if(id===galleryId.current)setGalleryLoading(false);}}
function toggleCompare(p:Product){if(comparison.some(x=>x.id===p.id))setComparison(c=>c.filter(x=>x.id!==p.id));else if(comparison.length<3)setComparison(c=>[...c,p]);else setError('Compare up to three products at a time. Remove one to add another.');}
return <div className="app"><header><a className="logo" href="/" aria-label="FindIt AI home"><span className="logo-icon"><Search size={24}/></span>findit<span className="ai">AI</span></a><nav><button className={view==='discover'?'active':''} onClick={()=>setView('discover')}>Discover</button><button className={view==='wishlist'?'active':''} onClick={showWishlist}>Wishlist <span className="count">{supportedSaved.length}</span></button></nav><div className="header-end"><span className="beta">{stores.length} SUPPORTED STORES</span><button className="avatar" onClick={showWishlist} aria-label="Open wishlist">IM</button></div></header>
<main><div className="intro"><div><div className="eyebrow"><Sparkles size={15}/> Search across {stores.length} clothing stores in Pakistan</div><h1>{view==='wishlist'?'Good things come to those who track.':<>Find your next <span>great find.</span></>}</h1><p>{view==='wishlist'?'Saved products, real store prices, and your target price.':'Search clothing for men, women and kids. Compare your finds. Buy directly from the store.'}</p></div><div className="intro-note"><Globe2 size={21}/><div>Shop closer to home.<small>Prices in Pakistani rupees</small></div></div></div>
<section className="search-box" aria-label="Product search"><div className="search-tabs">{[['text','Text search',Search],['image','Image search',ImagePlus]].map(([id,label,Icon])=><button key={String(id)} onClick={()=>changeMode(String(id))} className={mode===id?'chosen':''}>{typeof Icon!=='string'&&<Icon size={18}/>} {String(label)}</button>)}</div>
{mode==='image'&&<div className="upload"><label><ImagePlus size={24}/><strong>{imageName||'Choose a product photo'}</strong><span>JPG, PNG or WebP · up to 10 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>10485760){setError('Choose an image smaller than 10 MB.');return;}if(!['image/jpeg','image/png','image/webp'].includes(f.type)){setError('Choose a JPG, PNG or WebP image.');return;}if(imageRef.current)URL.revokeObjectURL(imageRef.current);const url=URL.createObjectURL(f);imageRef.current=url;setImage(url);setImageName(f.name);e.target.value='';setChoice(auto);setDetected(auto);runSearch(query,'image',auto);}}/></label>{image&&<img src={image} alt="Your search reference"/>}<p>Centre one item in the photo. Check the item and colour below and change either to search again. Your photo stays on this device.</p></div>}
{mode==='image'&&<label className="auto-confirm">
  <input type="checkbox" role="switch" aria-label="Auto-confirm" checked={autoConfirm} onChange={e=>changeAutoConfirm(e.target.checked)}/>
  <span><strong>Auto-confirm</strong> Use the most likely item when the AI is unsure.</span>
</label>}
{mode==='image'&&image&&<div className="photo-options">
<label>Item<select value={choice.item} onChange={e=>adjust({...choice,item:e.target.value})}>
<option value="">Auto{detected.uncertain?' · Confirm item':detected.item&&!choice.item?' · '+detected.item:''}</option>
{itemTypes.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
<label>Colour<select value={choice.shade} onChange={e=>adjust({...choice,shade:e.target.value})}>
<option value="">Auto{!choice.shade?' · '+(detected.shade||'uncertain'):''}</option>
<option value="any">Any colour</option>
{shades.map(t=><option key={t} value={t}>{t}</option>)}</select></label>
{detected.uncertain&&!choice.item&&<button type="button" onClick={()=>adjust({...choice,item:detected.item})}>Search for {detected.item}</button>}
{detected.alternative&&!choice.item&&<button type="button" onClick={()=>adjust({...choice,item:detected.alternative!})}>Search for {detected.alternative} instead</button>}
</div>}
<form onSubmit={e=>{e.preventDefault();runSearch();}}><Search className="search-symbol" size={22}/><input aria-label="Product description" value={query} onChange={e=>{setQuery(e.target.value);if(mode==='image')setChoice(auto);}} placeholder={mode==='image'?'Optional: describe the product, e.g. “black shirt”':'Try “jeans under 5000 PKR” or “white shirt”…'}/><div className="location"><Globe2 size={17}/><select aria-label="Search country" value={country} onChange={e=>setCountry(e.target.value)}><option>Pakistan</option><option>Worldwide</option></select></div><button disabled={loading} className="primary" type="submit">{loading?'Searching…':'Find it'} <Search size={17}/></button></form><div className="suggestions"><span>Try a search</span>{['jeans','shirt under 2000','kurta','hoodie'].map(q=><button key={q} onClick={()=>{setMode('text');setQuery(q);runSearch(q,'text');}}>{q}<ArrowUpRight size={13}/></button>)}</div>
</section>
<div className="sample-banner"><details><summary>View all {storeNames.length} stores</summary><div>{storeNames.join(' · ')}</div>Up to 10 matches per store per search.</details><button onClick={()=>setMessage(stores.length+' stores are supported. Hosted access may be denied by a retailer; direct search links remain available. Worldwide currently includes Pakistan stores only. Delivery, reviews and automated email/push alerts are not provided.')} >Search coverage <ExternalLink size={14}/></button></div>
{error&&<div className="notice" role="alert">{error}<button aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}{message&&<div className="info-note" role="status">{message}<button aria-label="Dismiss message" onClick={()=>setMessage('')}><X size={16}/></button></div>}
<div className="workspace"><aside><h3><SlidersHorizontal size={18}/> Refine your finds</h3><label>Shop for<select value={department} onChange={e=>setDepartment(e.target.value)}>{['All shoppers','Men','Women','Kids'].map(d=><option key={d}>{d}</option>)}</select></label><label>Clothing type<select value={clothingType} onChange={e=>setClothingType(e.target.value)}>{['All clothing','Tops','Bottoms','Shirts','Pants'].map(t=><option key={t}>{t}</option>)}</select></label><label>Store<select value={store} onChange={e=>setStore(e.target.value)}>{['All stores',...storeNames].map(c=><option key={c}>{c}</option>)}</select></label><label>Brand<select value={brand} onChange={e=>setBrand(e.target.value)}><option>All brands</option>{brandOptions.map(b=><option key={b}>{b}</option>)}</select></label><label>Size<select value={size} onChange={e=>setSize(e.target.value)}><option>All sizes</option>{sizeOptions.map(s=><option key={s}>{s}</option>)}</select></label><label>Colour<select value={color} onChange={e=>setColor(e.target.value)}><option>All colours</option>{colorOptions.map(c=><option key={c}>{c}</option>)}</select></label><fieldset className="price-range">
  <legend>Price range (PKR)</legend>
  <div>
    <input aria-label="Minimum price (PKR)" type="number" min="0" value={min} onChange={e=>setMin(e.target.value)} placeholder="Min"/>
    <span>to</span>
    <input aria-label="Maximum price (PKR)" type="number" min="1" value={max} onChange={e=>setMax(e.target.value)} placeholder="Max"/>
  </div>
</fieldset><label>Price type<select value={priceType} onChange={e=>{
  const value=e.target.value;
  setPriceType(value==='discounted'||value==='full'?value:'all');
  if(value!=='discounted')setDiscount('0');
}}>
  <option value="all">All prices</option>
  <option value="discounted">Discounted</option>
  <option value="full">Full price</option>
</select></label>
{priceType==='discounted'&&<label>Minimum discount<select value={discount} onChange={e=>setDiscount(e.target.value)}>
  <option value="0">Any discount</option>
  {[10,20,30,50].map(d=><option key={d} value={d}>{d}% or more</option>)}
</select></label>}
<label className="stock-filter"><input type="checkbox" checked={stockOnly} onChange={e=>setStockOnly(e.target.checked)}/> In stock only</label><p className="filter-help">Select In stock only with a size to see confirmed availability.</p><button className="reset" onClick={resetFilters}>Reset filters</button><div className="side-tip"><div className="tip-icon"><Heart size={21}/></div><h4>Found it. Save it.</h4><p>Save your finds and check their prices whenever you return.</p><button onClick={showWishlist}>View your wishlist</button></div><button className="retry-wishlist" disabled={busy||wishlistLoading} onClick={()=>loadWishlist()}>Retry wishlist</button></aside>
<section className="results">
{pendingSizes.map(product=><ProductStock background key={product.id} product={product} onLoaded={updateProduct}/>)}<div className="result-heading"><div><h2>{view==='wishlist'?'Your wishlist':searched}</h2><span>{loading&&view==='discover'?'Fetching live store data…':`${list.length} products`}{checked&&view==='discover'?' · Checked '+new Date(checked).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}):''}</span></div>{view==='wishlist'?<button className="refresh-button" disabled={busy||wishlistLoading||!supportedSaved.length} onClick={refreshWishlist}><RefreshCw size={15}/> Refresh prices</button>:<label className="sort">Sort by<select aria-label="Sort results" value={sort} onChange={e=>setSort(e.target.value)}><option value="recommended">Recommended</option><option value="low">Lowest price</option><option value="high">Highest price</option><option value="discount">Largest discount</option></select></label>}</div>
{view==='discover'&&sources.length>0&&<details className="store-status"><summary>Store status · {sources.filter(s=>s.ok).length} of {sources.length} responding</summary><div className="source-status">{sources.map(s=><span key={s.store} className={s.ok?'source-ok':'source-failed'}>{s.ok?<Check size={13}/>:<X size={13}/>} {s.store}{!s.ok?(s.reason?.includes('403')?' access denied':' unavailable'):''}</span>)}</div></details>}
{loading&&view==='discover'?<div className="search-loading"><RefreshCw className="spinning" size={32}/><h3>{mode==='image'?'Finding visual matches':'Searching connected stores'}</h3><p>Fetching product names, prices and images directly from retailers.</p></div>:<div className="product-grid">{list.map(p=>{const isSaved=saved.some(s=>s.product===p.id),entry=saved.find(s=>s.product===p.id);return <article className="product" key={p.id}><div className="product-photo" style={{background:p.category==='Fashion'?'#eff1eb':'#edf0f1'}}><span className="product-tag">{p.brand}</span><button disabled={busy||wishlistLoading} aria-pressed={isSaved} className={'heart '+(isSaved?'saved':'')} aria-label={isSaved?'Remove '+p.name+' from wishlist':'Save '+p.name} onClick={()=>isSaved?remove(p):save(p,Math.max(1,Math.round(p.price*.9)))}><Heart size={19} fill={isSaved?'currentColor':'none'}/></button><button className="photo-open" onClick={()=>open(p)} aria-label={"View photos of "+p.name}>{p.image?<img src={p.image} alt={p.name} loading="lazy" onError={e=>{e.currentTarget.style.visibility='hidden';}}/>:<ShoppingBag size={48}/>}</button></div><ProductStock product={p} onLoaded={updateProduct}/><div className="product-body"><div className={'availability '+(p.available===false?'unavailable':'')}>{p.available===true?'In stock':p.available===false?'Currently unavailable':'Check availability at store'}</div><h3>{p.name}</h3><div className="price-line"><div>{p.cachedListing&&<small>Last seen price</small>}<strong>{money(p.price)}</strong>{p.originalPrice&&<del>{money(p.originalPrice)}</del>}</div>{p.originalPrice&&<span className="offer-count">−{Math.round(discountPercent(p))}%</span>}</div>{p.store!==p.brand&&<div className="store-line">{p.store}</div>}{view==='wishlist'&&entry&&<div className={'target-line '+(p.price<=entry.target?'target-reached':'')}><Bell size={14}/>{p.price<=entry.target?'Target reached! ':'Target: '}{money(entry.target)}</div>}<a className="compare visit-store" href={p.url} target="_blank" rel="noopener noreferrer">View at store <ExternalLink size={15}/></a><div className="card-actions"><button onClick={()=>open(p)}>Details</button><button className={comparison.some(x=>x.id===p.id)?'picked':''} onClick={()=>toggleCompare(p)}><CheckSquare size={15}/> Compare</button></div></div></article>})}</div>}
{view==='discover'&&sources.some(s=>!s.ok)&&<section className="direct-search"><h3>Continue your search at the stores</h3><p>These links open the retailer’s own search. Prices will be shown on their website.</p><div>{stores.filter(s=>(store==='All stores'||s.name===store)).map(s=><a key={s.id} href={directStoreSearch(s.origin,[query,department==='All shoppers'?'':department,clothingType==='All clothing'?'':clothingType,color==='All colours'?'':color,size==='All sizes'?'':size,brand==='All brands'?'':brand].filter(Boolean).join(' '))} target="_blank" rel="noopener noreferrer">{s.name}<ExternalLink size={15}/></a>)}</div></section>}{!loading&&!list.length&&!(mode==='image'&&detected.uncertain&&view==='discover')&&<div className="empty"><Search size={34}/><h3>{view==='wishlist'?'No saved finds here yet':'No matching products'}</h3><p>{view==='wishlist'?'Save a product with the heart button, or change your filters.':'Try a broader keyword such as shirt, jeans, coat, or hoodie. Only connected stores are searched.'}</p><button className="primary" onClick={()=>{setQuery('');setMode('text');resetFilters();setView('discover');runSearch('','text');}}>Browse latest products</button></div>}
<div className="tracking-note"><TrendingDown size={24}/><div><strong>A price target makes your wishlist smarter.</strong><p>Refresh saved prices to see when a target is reached. Prices vary by size or colour; confirm the selected variant and shipping at checkout.</p></div></div></section></div><footer><span className="footer-brand">findit AI</span><span>Search anything. Buy smart.</span><span>Store prices when available · PKR</span></footer></main>
{comparison.length>0&&<div className="comparison-bar"><span>{comparison.length} of 3 products selected</span><button className="primary" onClick={()=>setShowComparison(true)}>Compare products</button><button aria-label="Clear comparison" onClick={()=>setComparison([])}><X size={19}/></button></div>}
{showComparison&&<div className="modal-backdrop" onClick={()=>setShowComparison(false)}><section className="modal comparison-modal" role="dialog" aria-modal="true" aria-labelledby="compare-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')setShowComparison(false);}}><button autoFocus className="close" aria-label="Close comparison" onClick={()=>setShowComparison(false)}><X/></button><h2 id="compare-title">Compare your finds</h2><p>These are your selected products. Similar names do not guarantee identical models or variants.</p><div className="comparison-scroll"><table><thead><tr><th>Product</th>{comparison.map(p=><th key={p.id}>{p.name}</th>)}</tr></thead><tbody><tr><th>Store</th>{comparison.map(p=><td key={p.id}>{p.store}</td>)}</tr><tr><th>Price</th>{comparison.map(p=><td key={p.id}><strong>{money(p.price)}</strong></td>)}</tr><tr><th>Was</th>{comparison.map(p=><td key={p.id}>{p.originalPrice?money(p.originalPrice):'Not provided'}</td>)}</tr><tr><th>Availability</th>{comparison.map(p=><td key={p.id}>{p.available===true?'In stock':p.available===false?'Unavailable':'Check at store'}</td>)}</tr><tr><th>Visit</th>{comparison.map(p=><td key={p.id}><a href={p.url} target="_blank" rel="noopener noreferrer">Open product <ExternalLink size={14}/></a></td>)}</tr></tbody></table></div></section></div>}
{selected&&<div className="modal-backdrop" onClick={()=>{setSelected(null);galleryId.current++;}}><section role="dialog" aria-modal="true" aria-labelledby="modal-title" className="modal" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){setSelected(null);galleryId.current++;}}}><button autoFocus className="close" aria-label="Close product details" onClick={()=>{setSelected(null);galleryId.current++;}}><X/></button><span className="eyebrow">{selected.store.toUpperCase()} · {selected.cachedListing?'SAVED LISTING':'LIVE PRODUCT'}</span><h2 id="modal-title">{selected.name}</h2><p>{selected.description||'Open the store listing for product specifications.'}</p><div className="gallery"><div className="gallery-main">{photos.length?<img src={photos[Math.min(photoIndex,photos.length-1)].url} alt={photos[Math.min(photoIndex,photos.length-1)].alt}/>:<p>No product photos provided.</p>}{photos.length>1&&<><button className="gallery-prev" aria-label="Previous photo" onClick={()=>setPhotoIndex(i=>(i-1+photos.length)%photos.length)}><ChevronLeft/></button><button className="gallery-next" aria-label="Next photo" onClick={()=>setPhotoIndex(i=>(i+1)%photos.length)}><ChevronRight/></button></>}</div>{photos.length>0&&<div className="gallery-count">Photo {photoIndex+1} of {photos.length}{galleryLoading?' · Loading all store photos…':''}</div>}{photos.length>1&&<div className="gallery-thumbnails">{photos.map((photo,i)=><button key={photo.url} className={photoIndex===i?'selected':''} aria-label={'View photo '+(i+1)} aria-pressed={photoIndex===i} onClick={()=>setPhotoIndex(i)}><img src={photo.url} alt={photo.alt} loading="lazy"/></button>)}</div>}{galleryError&&<p className="gallery-error" role="status">{galleryError}</p>}<div className="product-attributes"><span>Brand: <strong>{selected.brand}</strong></span><span>Store: <strong>{selected.store}</strong></span></div></div><section className="variant-stock"><h3>Available in this article</h3><StockSummary key={selected.id} product={selected} loading={galleryLoading} onColourChange={colour=>{const variant=selected.variants?.find(v=>v.available===true&&v.color===colour&&v.image);const index=photos.findIndex(photo=>photo.url===variant?.image||photo.alt.toUpperCase()===colour);if(index>=0)setPhotoIndex(index);}}/><p>Size availability can vary by colour.</p></section><div className="offer"><div><strong>{selected.store}</strong><small>Variant prices and shipping may differ.</small></div><div>{selected.cachedListing&&<small>Last seen price</small>}<strong>{money(selected.price)}</strong>{selected.originalPrice&&<small className="best">Was {money(selected.originalPrice)}</small>}</div><a href={selected.url} target="_blank" rel="noopener noreferrer">View product <ExternalLink size={15}/></a></div><div className="price-target"><h3><Bell size={18}/> Set your price target</h3><p>Saved prices can be refreshed from your wishlist. Email and push alerts are not active.</p><form onSubmit={e=>{e.preventDefault();save(selected,Number(target));}}><label>Target price (PKR)<input required type="number" min="1" max="10000000" value={target} onChange={e=>setTarget(e.target.value)}/></label><button disabled={busy||wishlistLoading} className="primary">{busy?'Saving…':saved.some(s=>s.product===selected.id)?'Update target':'Save to wishlist'}</button></form>{saved.some(s=>s.product===selected.id)&&<span className="saved-note"><Check size={15}/> Saved target: {money(saved.find(s=>s.product===selected.id)!.target)}</span>}</div>{error&&<p role="alert" className="modal-error">{error}</p>}</section></div>}</div>
}
