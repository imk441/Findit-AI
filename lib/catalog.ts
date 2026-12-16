export type Product={id:string;name:string;description:string;brand:string;category:string;image:string;store:string;url:string;price:number;originalPrice:number|null;available:boolean|null;checkedAt:string;departments?:string[];clothingTypes?:string[];sizes?:string[];colors?:string[];images?:{url:string;alt:string}[];variants?:{id:string;size:string;color:string;image?:string;available:boolean|null}[];availableSizes?:string[];detailsLoaded?:boolean;sizeChecked?:boolean;cachedSizes?:boolean;cachedListing?:boolean};
export const money=(v:number)=>'Rs. '+v.toLocaleString('en-PK',{maximumFractionDigits:0});
export function discountPercent({ price, originalPrice }: Pick<Product, 'price' | 'originalPrice'>) {
  return originalPrice && originalPrice > price ? (originalPrice - price) * 100 / originalPrice : 0;
}
export { storeNames } from './stores';
