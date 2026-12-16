import type {Product} from './catalog';
const unique=(values:string[])=>[...new Set(values.map(s=>s.trim().toUpperCase()).filter(Boolean))];
export function confirmedStock(product:Pick<Product,'variants'>){
 const variants=product.variants||[];
 const known=variants.some(v=>typeof v.available==='boolean');
 const available=variants.filter(v=>v.available===true);
 const colors=unique(available.map(v=>v.color));
 const sizes=unique(available.map(v=>v.size));
 const colorKeys=[...new Set(available.map(v=>v.color.trim().toUpperCase()))];
 const groups=colorKeys.map(color=>({color,sizes:unique(available.filter(v=>v.color.trim().toUpperCase()===color).map(v=>v.size))}));
 return {known,colors,sizes,groups,variantCount:available.length};
}

export function listedSizes(product: Product) {
  const variants = product.variants ?? [];
  return unique([...variants.map(v => v.size), ...(product.sizes ?? [])]);
}

export function mergeDetails(preview: Product, full: Product): Product {
  return {
    ...full,
    sizes: full.sizes?.length ? full.sizes : preview.sizes,
    available: full.available ?? preview.available,
    variants: full.variants?.length ? full.variants : preview.variants,
  };
}
