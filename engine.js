const urls=["https://huggingface.co/ozanmrcan/hubert-base-phoneme-en-onnx-int8/resolve/main/phoneme.onnx","https://huggingface.co/Xenova/wav2vec2-base-960h/resolve/main/onnx/model_quantized.onnx"]
const alphabet='____|ETAONIHSRDLUMWCFGY PBVK\'XJQZ'.replace(' ','')
const ipa='AA AE AH AO AW AY B CH D DH EH ER EY F G HH IH IY JH K L M N NG OW OY P R S SH T TH UH UW V W Y Z ZH ?'.split(' ')
let models,ort,generate
async function init(){
 ort=await import('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs')
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/'
 const sizes=[0,0]
 return Promise.all(urls.map(async(url,i)=>{
 const response=await fetch(url)
 if(!response.ok)throw Error('download '+response.status)
 const reader=response.body.getReader(),chunks=[]
 for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);sizes[i]+=value.length
 if(chunks.length%12===0)postMessage({progress:'음성 모델 준비 중 · '+Math.round((sizes[0]+sizes[1])/1e6)+' MB'})}
 return ort.InferenceSession.create(await new Blob(chunks).arrayBuffer(),{executionProviders:['wasm']})
 }))
}
async function decode(m,x,i){
 const feeds={}
 for(const name of m.inputNames)feeds[name]=name.includes('mask')?new ort.Tensor('int64',new BigInt64Array(x.length).fill(1n),[1,x.length]):new ort.Tensor('float32',x,[1,x.length])
 const {data,dims}=(await m.run(feeds))[m.outputNames[0]],w=dims[2],seq=[]
 let prev=-1
 for(let j=0;j<data.length;j+=w){
 let k=0;for(let a=1;a<w;a++)if(data[j+a]>data[j+k])k=a
 if(k!==prev&&k!==(i?0:40))seq.push({s:(i?alphabet:ipa)[k]||'?',t:j/w*.02})
 prev=k}
 return seq
}
onmessage=async({data})=>{
 try{
 if(data.verb){
 if(!generate){const lib=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');lib.env.allowLocalModels=false;lib.env.backends.onnx.wasm.numThreads=1
 generate=await lib.pipeline('text-generation','onnx-community/Qwen2.5-0.5B-Instruct',{dtype:'q4',device:'wasm',progress_callback:p=>{if(p.total>1e7&&p.progress)postMessage({qprogress:'Qwen 준비 중 '+Math.round(p.progress)+'%'})}})}
 const y=await generate([{role:'user',content:'Write one short English sentence using the exact past tense verb "'+data.verb+'". Output only the sentence.'}],{max_new_tokens:40,do_sample:false})
 postMessage({example:y[0].generated_text.at(-1).content});return}
 const x=data.x,mean=x.reduce((a,b)=>a+b,0)/x.length,sd=Math.sqrt(x.reduce((a,b)=>a+(b-mean)**2,0)/x.length)
 if(sd<.001)throw Error('quiet')
 for(let j=0;j<x.length;j++)x[j]=(x[j]-mean)/sd
 models??=await init()
 postMessage({progress:'철자와 발음을 각각 분석하고 있습니다.'})
 const ph=await decode(models[0],x,0),letters=await decode(models[1],x,1)
 postMessage({ph,letters})
 }catch(e){postMessage({error:String(e),q:!!data.verb})}
}
