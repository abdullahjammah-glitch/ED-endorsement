// Experimental local inference only. No clinical data should be sent while online.
const MODEL='Qwen2.5-0.5B-Instruct-q4f32_1-MLC';
let engine=null,loading=false,busy=false;
const send=(type,extra={})=>postMessage({type,...extra});
self.addEventListener('message',async ({data:m})=>{
 if(m.type==='init'){
  if(engine||loading)return;loading=true;
  try{
   if(!navigator.gpu)throw Error('WebGPU unavailable');
   const {CreateMLCEngine,prebuiltAppConfig}=await import('https://esm.run/@mlc-ai/web-llm@0.2.79');
   if(!prebuiltAppConfig.model_list.some(x=>x.model_id===MODEL))throw Error('Model unavailable in this runtime');
   engine=await CreateMLCEngine(MODEL,{initProgressCallback:p=>send('progress',{progress:p.progress,text:p.text})},{context_window_size:2048});
   send('ready');
  }catch(e){send('init-error',{message:'Local model could not load. Check WebGPU, available memory and connection.'});}
  finally{loading=false}
  return;
 }
 if(m.type!=='extract')return;
 if(!engine||busy||navigator.onLine!==false){send('error',{id:m.id,message:'Local AI is not ready or the device is online.'});return}
 busy=true;
 try{
  const result=await engine.chat.completions.create({messages:[{role:'system',content:m.prompt},{role:'user',content:JSON.stringify({dictation:m.text})}],temperature:0,max_tokens:350,stream:false,response_format:{type:'json_object'}});
  if(navigator.onLine!==false)throw Error('Network reconnected');
  const content=result.choices?.[0]?.message?.content;
  if(typeof content!=='string')throw Error('No output');
  send('result',{id:m.id,content});
 }catch(e){send('error',{id:m.id,message:'Local inference failed. Use the basic review or try again.'});}
 finally{busy=false}
});
