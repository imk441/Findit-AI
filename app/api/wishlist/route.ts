import { cookies } from 'next/headers';
import { database } from '../../../lib/storage';
import { lookupProduct, productLocation } from '../../../lib/retailers';
import { z } from 'zod';
async function identity(){const jar=await cookies();let id=jar.get('findit_session')?.value;if(!id || !/^[a-f0-9-]{36}$/.test(id)){id=crypto.randomUUID();jar.set('findit_session',id,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:31536000});}return id;}
export async function GET(){try{const owner=await identity();const rows=await database().prepare('SELECT product,target,details FROM wishlist WHERE owner = ? ORDER BY created DESC').bind(owner).all<{product:string;target:number;details:string|null}>();return Response.json({items:rows.results.filter(r=>r.details).map(r=>({product:r.product,target:r.target,details:JSON.parse(r.details!)}))},{headers:{'Cache-Control':'private, no-store'}});}catch(e){console.error(e);return Response.json({error:'Your wishlist is unavailable. Please retry.'},{status:503});}}
const snapshot = z.object({
  id: z.string().max(300),
  name: z.string().trim().min(1).max(240),
  description: z.string().max(350),
  brand: z.string().max(240),
  image: z.string().max(4096),
  price: z.number().positive().finite(),
  originalPrice: z.number().positive().finite().nullable(),
  checkedAt: z.string().datetime(),
  cachedListing: z.boolean().optional(),
  departments: z.array(z.string().max(60)).max(20).optional(),
  clothingTypes: z.array(z.string().max(60)).max(20).optional(),
});
const saveRequest = z.object({
  url: z.string().max(500),
  target: z.number().int().min(1).max(10000000),
  details: snapshot.optional(),
});

export async function POST(req:Request){
  const input=saveRequest.safeParse(await req.json().catch(()=>null));
  if(!input.success)return Response.json({error:'Invalid product or price target.'},{status:400});
  const {url,target,details}=input.data;
  let location;
  try{
    location=productLocation(url);
  }catch{
    return Response.json({error:'Unsupported store or product link.'},{status:400});
  }
  const {endpoint,s}=location;
  const id=s.id+':'+endpoint.split('/').pop();
  if(details && details.id!==id)return Response.json({error:'Product link mismatch.'},{status:400});
  try{
    const owner=await identity();
    // Save the displayed listing even when the retailer is offline.
    // URL-only requests are explicit price refreshes.
    const product=details ? {
      ...details, id, url:endpoint, store:s.name, category:s.category,
      image:details.image.startsWith('https://cdn.shopify.com/')?details.image:'',
      available:null
    } : await lookupProduct(endpoint);
    await database().prepare(
      'INSERT INTO wishlist (id,owner,product,target,created,details) VALUES (?,?,?,?,?,?) '+
      'ON CONFLICT(owner,product) DO UPDATE SET target=excluded.target, details=excluded.details'
    ).bind(crypto.randomUUID(),owner,product.id,target,Date.now(),JSON.stringify(product)).run();
    return Response.json({ok:true,details:product},{headers:{'Cache-Control':'no-store'}});
  }catch(error){
    console.error(error);
    return Response.json({error:details?'Could not save this product. Please retry.':'Could not refresh this price.'},{status:503});
  }
}
export async function DELETE(req:Request){try{const owner=await identity();const {product}=await req.json() as {product:string};if(typeof product!=='string'||product.length>300)return Response.json({error:'Invalid product.'},{status:400});await database().prepare('DELETE FROM wishlist WHERE owner=? AND product=?').bind(owner,product).run();return Response.json({ok:true});}catch(e){console.error(e);return Response.json({error:'Could not remove. Please retry.'},{status:503});}}
