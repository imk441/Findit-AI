// Geometric evidence for a front-facing, isolated tailored coat. Work in the
// foreground bounding box so different amounts of surrounding space are OK.
export function tailoredOutline(rgb:Uint8Array){
  const n=224;
  const mask=new Uint8Array(n*n);
  let left=n,right=0,top=n,bottom=0;
  for(let y=0;y<n;y++){
    let first=n,last=0,count=0;
    for(let x=0;x<n;x++){
      const i=(y*n+x)*3;
      if(Math.max(rgb[i],rgb[i+1],rgb[i+2])>=157)continue;
      mask[y*n+x]=1;
      first=Math.min(first,x);
      last=x;
      count++;
    }
    if(count<5)continue;
    left=Math.min(left,first);
    right=Math.max(right,last);
    top=Math.min(top,y);
    bottom=y;
  }
  const width=right-left+1,height=bottom-top+1;
  if(height<56||width/height<.57||width/height>1.24)return false;
  const at=(x:number,y:number)=>mask[y*n+left+Math.round(x*(width-1))];
  let sleeves=0,body=0,shoulders=0,waist=0;
  for(let y=top;y<=bottom;y++){
    const h=(y-top)/height;
    if(h<.14||h>.91)continue;
    if(h<.29&&at(.23,y)&&at(.77,y))shoulders++;
    if(at(.42,y)&&at(.5,y)&&at(.58,y))body++;
    if(h<.48)continue;
    // Both cuffs must be separated from a filled torso by strips of background.
    // Two legs leave a central gap instead.
    function gap(reverse:boolean){
      let arm=0,space=0;
      for(let k=0;k<40;k++){
        if(at(reverse?1-k/100:k/100,y)){
          if(space>=2&&arm>=5)return k;
          arm++;
          space=0;
        }else if(arm>=5)space++;
      }
      return 0;
    }
    const a=gap(false),b=gap(true);
    if(a&&b&&Math.abs(a-b)<10){
      sleeves++;
      if(h<.73&&a+b>=39)waist++;
    }
  }
  return body>.60*height&&shoulders>.08*height&&sleeves>.17*height&&waist>.045*height;
}

// A zipped bomber photographed flat can look like a shirt at thumbnail size.
// Look for a continuous central zip and a contrasting ribbed waistband.
export function bomberOutline(rgb:Uint8Array){
  const n=224;
  const light=(x:number,y:number)=>{
    const i=(y*n+x)*3;
    return (rgb[i]+rgb[i+1]+rgb[i+2])/3;
  };
  let left=n,right=0,top=n,bottom=0;
  for(let y=0;y<n;y++){
    for(let x=0;x<n;x++){
      if(light(x,y)>145)continue;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
  }
  const w=right-left,h=bottom-top;
  if(h<60||w/h<.78||w/h>1.36)return false;
  const sample=(x:number,y:number)=>light(left+Math.round(w*x),top+Math.round(h*y));
  let zip=0,hem=0;
  for(let i=25;i<78;i++){
    const y=i/100,l=sample(.37,y),r=sample(.63,y);
    if(l>145||r>145)return false;
    if([.47,.49,.51,.53].some(x=>Math.abs(sample(x,y)-(l+r)/2)>9))zip++;
  }
  for(let i=83;i<99;i++){
    const y=i/100;
    if([.3,.7].every(x=>sample(x,y)<sample(x,.66)*.78)&&
       sample(.5,y)>Math.max(sample(.3,y),sample(.7,y))+9)hem++;
  }
  return zip>=22&&hem>=3;
}

// Detect a light inner layer on a tan jacket between two open panels. Look for consistent
// fabric on both sides down to a short, level hem above darker trousers.
export function openTanJacket(rgb:Uint8Array){
  const value=(x:number,y:number)=>{
    const i=(y*224+x)*3;
    const r=rgb[i],g=rgb[i+1],b=rgb[i+2];
    return {light:(r+g+b)/3,spread:Math.max(r,g,b)-Math.min(r,g,b),warmth:r-b};
  };
  for(const offset of [16,22,29,36]){
    let rows=0,lit=0,last=0;
    for(let y=40;y<198;y+=2){
      let pair=false;
      for(let x=104;x<=120;x+=2){
        const centre=value(x,y);
        if(centre.light<148||centre.spread>24)continue;
        const a=value(x-offset,y),b=value(x+offset,y);
        if(Math.min(a.warmth,b.warmth)<32||
           Math.abs(a.warmth-b.warmth)>50||centre.light-(a.light+b.light)/2<22)continue;
        if(Math.abs(value(x-3,y).light-centre.light)>37||Math.abs(value(x+3,y).light-centre.light)>37)continue;
        if(y-last>10){rows=0;lit=0;}
        rows++;
        if(Math.max(a.light,b.light)>145&&Math.max(a.warmth,b.warmth)>35)lit++;
        last=y;
        pair=true;
        break;
      }
      if(!pair||rows<18||y<106||lit<rows*.48)continue;
      for(let dy=8;dy<=30&&y+dy<224;dy+=4){
        if(y+dy+8<224&&[112-offset,112,112+offset].every(x=>value(x,y+dy).light<80&&value(x,y+dy+8).light<95)){
          return true;
        }
      }
    }
  }
}
