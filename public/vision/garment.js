// TinyCLIP ViT-8M/16, MIT. Quantized vision branch extracted from
// huggingface.co/onnx-community/TinyCLIP-ViT-8M-16-Text-3M-YFCC15M-ONNX
// ONNX Runtime Web 1.20.1, MIT. Run locally, including on non-isolated pages.
importScripts('/vision/ort.wasm.min.js');
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=new URL('./',self.location.href).href;
const model=ort.InferenceSession.create('/vision/garment.onnx');
self.onmessage=async ({data:{id,pixels}})=>{
  try{
    const session=await model;
    const area=224*224;
    const input=new Float32Array(area*3);
    for(let c=0;c<3;c++){
      const mean=[.48145466,.4578275,.40821073][c];
      const std=[.26862954,.26130258,.27577711][c];
      for(let i=0;i<area;i++)input[c*area+i]=(pixels[i*3+c]/255-mean)/std;
    }
    const result=await session.run({pixel_values:new ort.Tensor('float32',input,[1,3,224,224])});
    const features=result.image_embeds.data;
    const norm=Math.hypot(...features)||1;
    self.postMessage({id,vector:Array.from(features,x=>x/norm)});
  }catch(error){self.postMessage({id,error:String(error)})}
};
