export function apparelFilters(title:string,metadata:string[]=[]){
 const text=[title,...metadata].join(' ').toLowerCase().replace(/[’']/g,'').replace(/[_/|-]/g,' ');
 const departments:string[]=[];
 const kids=/\b(?:kids?|boys?|girls?|children|child|junior|baby|babies|toddler|infant)\b/.test(text);
 if(kids)departments.push('Kids');
 if(!kids){if(/\b(?:women|womens|woman|ladies|lady|female)\b/.test(text))departments.push('Women');if(/\b(?:men|mens|man|male|gents?|gentlemen)\b/.test(text))departments.push('Men');if(/\bunisex\b/.test(text))departments.push('Men','Women');}
 const clothingTypes:string[]=[];
 if(/\b(?:shirts?|tshirts?|tees?|polos?|tops?|blouses?|kurtas?|kurtis?|hoodies?|sweatshirts?|sweaters?|jackets?|coats?|vests?|knits?|cardigans?)\b/.test(text))clothingTypes.push('Tops');
 if(/\b(?:bottoms?|pants?|trousers?|jeans?|shorts?|skirts?|joggers?|chinos?|cargos?|leggings?|tights?)\b/.test(text))clothingTypes.push('Bottoms');
 if(/\b(?:shirts?|tshirts?)\b/.test(text))clothingTypes.push('Shirts');
 if(/\b(?:pants?|trousers?|jeans?|joggers?|chinos?|cargos?|leggings?|tights?)\b/.test(text))clothingTypes.push('Pants');
 return {departments:[...new Set(departments)],clothingTypes};
}

// Mixed catalogues often include shoes and accessories alongside clothing.
// Check titles and product types, since descriptions can mention styling ideas.
export function nonClothing(label:string){
  return /\b(?:footwear|shoes?|sneakers?|trainers?|sandals?|khussas?|loafers?|heels?|boots?|slippers?|flip[ -]?flops?|mules?|pumps?|ballet flats?|espadrilles?|kolhapuris?|chappals?|handbags?|bags?|purses?|wallets?|backpacks?|belts?|earrings?|jewell?ery|perfumes?|fragrances?|colognes?|body mist|sunglasses|watches|cosmetics|cushions?|bedsheets?|towels?)\b/i.test(label.replace(/_/g,' '));
}
