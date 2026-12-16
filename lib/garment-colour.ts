export const shades=['black','white','grey','navy','blue','green','olive','beige','brown','red','maroon','orange','yellow','pink','purple'];

// Separate dark neutrals from saturated dark fabrics before grouping by hue.
function shade(r:number,g:number,b:number){
  const v=Math.max(r,g,b),d=v-Math.min(r,g,b),s=d/(v||1);
  // Preserve a distinct blue cast even in the shadows of dark navy cloth.
  if(b>=18&&b<106&&b-r>=8&&b-g>=5&&g>=r-4)return 'navy';
  // Muted olive has similar red and green levels with much less blue.
  // Test this before brown, which needs stronger red dominance.
  if(v>=32&&v<160&&g-b>=Math.max(9,v*.105)&&
     r-g<=.38*(g-b)&&g-r<=.65*(g-b))return 'olive';
  if(v>=22&&v<155&&r>b+9&&g>=b+1&&r>=g+4)return 'brown';
  if(v<28||d<Math.max(11,v*.135)){
    return v<82?'black':v>=188?'white':'grey';
  }
  const h=((v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d)+6)%6*60;
  if(h>=185&&h<259)return v<106?'navy':'blue';
  if(h>=259&&h<317)return 'purple';
  if(h>=317||h<16)return v<112?'maroon':s<.48||h>=317&&h<343?'pink':'red';
  if(h<65){
    if(h>=44&&v>175&&s>.23)return 'yellow';
    if(s<.4&&v>149)return 'beige';
    if(v<172)return 'brown';
    return h<43?'orange':'yellow';
  }
  return h<93?'olive':'green';
}

export function garmentColour(rgb:Uint8Array,term='shirt'){
  const histogram=shades.map(()=>0);
  const lower=term==='jeans'||term==='trousers';
  const outer=['coat','blazer','jacket'].includes(term);
  const cy=lower?136:outer?99:term==='handbag'||term==='sneakers'?112:86;
  let total=0;
  for(let y=cy-38;y<=cy+38;y+=2){
    for(let x=72;x<=152;x+=2){
      const i=(y*224+x)*3;
      const r=rgb[i],g=rgb[i+1],b=rgb[i+2];
      // Downweight background that continues to either side of the model.
      const backdrop=[56,168].some(edge=>{
        const j=(y*224+edge)*3;
        return Math.abs(rgb[j]-r)+Math.abs(rgb[j+1]-g)+Math.abs(rgb[j+2]-b)<27;
      });
      // For open coats, sample both lapels instead of the shirt between them.
      const dx=outer?(Math.abs(x-112)-16)/12:(x-112)/21;
      const weight=Math.exp(-(dx*dx+((y-cy)/27)**2))*(backdrop ? .18 : 1);
      histogram[shades.indexOf(shade(r,g,b))]+=weight;
      total+=weight;
    }
  }
  return {histogram:histogram.map(n=>n/total)};
}
export type Colour=ReturnType<typeof garmentColour>;
export function colourMatch(reference:Colour,candidate:Colour){
  return reference.histogram.reduce((sum,n,i)=>sum+Math.min(n,candidate.histogram[i]),0);
}
const aliases:Record<string,string>={navey:'navy',navvy:'navy',brn:'brown',nvy:'navy',blu:'blue',gry:'grey',grn:'green',gray:'grey',charcoal:'grey',cream:'beige',ivory:'white',blk:'black',wht:'white',burgundy:'maroon',camel:'brown',tan:'brown',khaki:'beige',mustard:'yellow',teal:'green'};
export function namedColour(text:string){
  return text.toLowerCase().split(/[^a-z]+/).map(w=>aliases[w]||w).find(w=>shades.includes(w))||'';
}
export function dominant(colour:Colour){
  const peak=Math.max(...colour.histogram);
  const greens=greenShare(colour);
  if(greens>=.30&&greens>=peak)return 'green';
  // Deep shadows lose hue. Prefer visible navy when it nearly ties black.
  const navy=colour.histogram[shades.indexOf('navy')];
  if(peak===colour.histogram[shades.indexOf('black')]&&navy>=.30&&peak-navy<=.06)return 'navy';
  return peak>=.30?shades[colour.histogram.indexOf(peak)]:'';
}
function greenShare(colour:Colour){
  return colour.histogram[shades.indexOf('olive')]+colour.histogram[shades.indexOf('green')];
}
export function compatibleColour(target:string,label:string){
  return !label||!target||target===label||
    (target==='green'&&label==='olive')||(target==='olive'&&label==='green');
}
export function matchesColour(target:string,colour:Colour,name:string,id:string){
  if(!target)return true;
  const label=namedColour(name+' '+id);
  if(!compatibleColour(target,label))return false;
  const share=target==='green'?greenShare(colour):colour.histogram[shades.indexOf(target)];
  if(target==='olive'||target==='green')return share>=.32&&dominant(colour)==='green';
  if(label===target&&share>=.23)return true;
  return dominant(colour)===target && share>=(target==='black'||target==='white' ? .55 : .32);
}
