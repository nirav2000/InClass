// Read-only recovery helpers. Never manufacture footage or edit original blobs.
export async function mp4Boxes(blob,{limit=4096}={}){
 const boxes=[];let offset=0,reason=null;
 while(offset<blob.size&&boxes.length<limit){
  const bytes=await blob.slice(offset,offset+16).arrayBuffer(),v=new DataView(bytes);
  if(v.byteLength<8){reason="Incomplete box header";break}
  let size=v.getUint32(0),header=8,type=String.fromCharCode(...new Uint8Array(bytes,4,4));
  if(size===1){if(v.byteLength<16){reason="Incomplete extended header";break}const n=v.getBigUint64(8);if(n>BigInt(Number.MAX_SAFE_INTEGER)){reason="Unsupported box size";break}size=Number(n);header=16}
  else if(size===0)size=blob.size-offset;
  if(!/^[\x20-\x7e]{4}$/.test(type)||size<header||size>blob.size-offset){reason="Invalid or truncated media box";break}
  boxes.push({type,offset,size});offset+=size;
 }
 return {boxes,parsedBytes:offset,complete:offset===blob.size,reason:reason||(offset<blob.size?"Box inspection limit reached":null)}
}
export async function independentMP4Clips(blob){
 const scan=await mp4Boxes(blob),starts=scan.boxes.filter(b=>b.type==="ftyp").map(b=>b.offset),clips=[];
 // Never guess by searching for byte strings inside compressed media.
 for(let i=0;i<starts.length;i++){
  const start=starts[i],end=starts[i+1]??scan.parsedBytes;
  const boxes=scan.boxes.filter(b=>b.offset>=start&&b.offset<end);
  if(boxes.some(b=>b.type==="moov")&&boxes.some(b=>b.type==="mdat")&&end>start)clips.push({start,end,blob:blob.slice(start,end,"video/mp4"),fragmented:boxes.some(b=>b.type==="moof")});
 }
 return {...scan,clips}
}
export async function inspectPart(rows,type="video/mp4",probe){
 const originals=rows.filter(r=>r?.video?.size>0).sort((a,b)=>a.chunkIndex-b.chunkIndex);
 const combined=new Blob(originals.map(r=>r.video),{type}),candidates=[];
 const add=async(blob,label,extra={})=>{if(!blob.size)return;let result;try{result=await probe(blob)}catch(e){result={playable:false,durationMs:null,reason:String(e?.message||e)}}candidates.push({blob,label,...extra,...result})};
 if(combined.size)await add(combined,"Assembled original part");
 let structure=null;
 if(/mp4|quicktime/i.test(type)&&combined.size){
  structure=await independentMP4Clips(combined);
  for(const c of structure.clips.slice(0,32))if(c.start!==0||c.end!==combined.size)await add(c.blob,"Independent MP4 clip at byte "+c.start,{start:c.start,end:c.end});
 }
 // If concatenation is damaged, independently finalised original chunks may
 // still be usable. Do not count the same bytes twice or imply coverage.
 const assembled=candidates[0];
 if(originals.length>1&&(!assembled?.playable||structure?.clips?.length>1||structure?.complete===false)){
  for(const row of originals.slice(0,32)){
   if(candidates.some(c=>c.blob===row.video))continue;
   await add(row.video,"Original chunk "+row.chunkIndex,{chunkIndex:row.chunkIndex});
  }
 }
 return {chunkCount:originals.length,bytes:combined.size,candidates,structure:structure?{complete:structure.complete,parsedBytes:structure.parsedBytes,reason:structure.reason,boxes:structure.boxes.map(b=>b.type)}:null,scanLimited:originals.length>32||!!(structure?.clips.length>32)};
}
export function probeVideo(blob,timeoutMs=4000){
 return new Promise(resolve=>{
  const video=document.createElement("video"),url=URL.createObjectURL(blob);let timer,done=false;
  const finish=result=>{if(done)return;done=true;clearTimeout(timer);video.onloadedmetadata=video.onerror=null;video.removeAttribute("src");video.load();URL.revokeObjectURL(url);resolve(result)};
  video.preload="metadata";video.muted=true;
  video.onloadedmetadata=()=>{const d=video.duration*1000;finish({playable:Number.isFinite(d)&&d>0&&video.videoWidth>0,durationMs:Number.isFinite(d)?Math.round(d):null,reason:Number.isFinite(d)&&d>0&&video.videoWidth>0?"Video metadata readable":"Duration or video track unavailable"})};
  video.onerror=()=>finish({playable:false,durationMs:null,reason:"Browser could not read video metadata"});
  timer=setTimeout(()=>finish({playable:false,durationMs:null,reason:"Metadata check timed out"}),timeoutMs);video.src=url;
 });
}
export function recoverSchoolEvidence(meta,pack,history,existing=[]){
 const start=Date.parse(meta.createdAt),end=start+(meta.durationMs||0),out=[];
 if(!Number.isFinite(start)||end<=start||!pack?.id)return out;
 for(const run of Array.isArray(history)?history:[]){
  const ts=Date.parse(run.at);if(!Number.isFinite(ts)||ts<start||ts>end||!Array.isArray(run.results))continue;
  for(const a of run.results){
   if(typeof a.correct!=="boolean"||typeof a.response!=="string"||typeof a.expected!=="string")continue;
   const item=String(a.number),q=pack.questions?.find(q=>String(q.n)===item);
   if(!q||a.expected!==q.answer)continue;
   if([...existing,...out].some(e=>e.attempt?.packId===pack.id&&e.attempt.activity==="avoir-etre-school"&&String(e.attempt.item)===item&&e.attempt.response===a.response&&e.attempt.correct===a.correct&&Math.abs((e.attempt.ts??start+e.at)-ts)<=2000))continue;
   out.push({at:ts-start,label:"Recovered from saved school assessment (batch submission time)",attempt:{id:"school-history-"+pack.id+"-"+ts+"-"+item,ts,packId:pack.id,subject:pack.subject,learnerId:"Sai",activity:"avoir-etre-school",item,scope:"required",question:q.before+" ___ "+q.after,response:a.response,expected:a.expected,correct:a.correct,inputMode:run.mode||null,evidenceSource:"saved school assessment",timestampBasis:"batch submission"}});
  }
 }
 return out
}
