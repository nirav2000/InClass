// Local-first review, explicit owner-only cloud opt-in. No microphone/transcript inference.
const OWNER="2AJSfYdtg5URWHv7HCzpNMmKIlg2";
const ROOT="https://inclass-recordings.nirav2000-github.workers.dev/v1/recordings/";
const KEY="inclass:review:v1",OPT="inclass:review:private-backup";
const MAX=24*1024*1024;
const uuid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
const copy=x=>JSON.parse(JSON.stringify(x));
const safe=x=>String(x??"").slice(0,500);
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY)||"{}")}catch{return {}}};
const save=x=>localStorage.setItem(KEY,JSON.stringify(x));
const enabled=()=>localStorage.getItem(OPT)==="on";
let active=null,dialog=null,busy=null,cloudRows=[],objectURL=null;
const cleanID=x=>/^[a-zA-Z0-9-]{8,100}$/.test(x);
const fmt=ms=>Math.floor(Math.max(0,ms||0)/60000)+"m "+Math.floor(Math.max(0,ms||0)%60000/1000)+"s";
export function summarise(events=[]){
 const attempts=events.filter(e=>e.kind==="attempt"&&typeof e.correct==="boolean");
 const byScope={required:{total:0,correct:0},understanding:{total:0,correct:0},extension:{total:0,correct:0}};
 const groups=new Map();
 for(const a of attempts){
  const scope=byScope[a.scope]||byScope.required;scope.total++;scope.correct+=Number(a.correct);
  const k=[a.packId,a.activity,a.item].join("|");
  if(!groups.has(k))groups.set(k,[]);groups.get(k).push(a);
 }
 let corrected=0;
 for(const rows of groups.values()){let missed=false;for(const a of rows){if(!a.correct)missed=true;else if(missed){corrected++;break}}}
 return {attempts:attempts.length,correct:attempts.filter(a=>a.correct).length,byScope,corrected,
  drafts:events.filter(e=>e.kind==="school-draft").length,hints:events.filter(e=>e.kind==="hint").length,
  revealed:events.filter(e=>e.kind==="answer-audio").length,mistakes:attempts.filter(a=>!a.correct),
  evidence:attempts.length?"Marked answers; independence not assumed":"No marked answers; learning not established"};
}
function persist(){if(!active)return;const all=read();all[active.id]=copy(active);save(all)}
function append(kind,detail={}){
 if(!active)return;
 const e={...copy(detail),kind,at:Date.now(),elapsedMs:Date.now()-active.startedAt};
 active.events.push(e);if(active.events.length>1000){active.events.shift();active.truncated=true}
 active.lastActivityAt=Date.now();
 persist();
}
function startLesson(info={}){
 if(!info.packId)return;
 if(active?.packId===info.packId&&active?.learnerId===info.learnerId)return;
 endLesson("lesson changed");
 active={id:uuid(),type:"learning",schema:1,packId:info.packId,subject:info.subject||"",learnerId:info.learnerId||"Sai",startedAt:Date.now(),lastActivityAt:Date.now(),events:[],status:"active",visibleMs:0,visibleSince:document.hidden?null:Date.now()};
 persist();
}
function touchVisible(){if(active?.visibleSince!=null){active.visibleMs+=Date.now()-active.visibleSince;active.visibleSince=null}}
function endLesson(reason="ended"){
 if(!active)return;
 touchVisible();active.endedAt=Date.now();active.durationMs=active.endedAt-active.startedAt;active.reason=reason;active.status="ended";
 persist();active=null;void sync();
}
function ensureActive(detail){if(detail.packId&&(!active||active.packId!==detail.packId))startLesson({packId:detail.packId,subject:detail.subject,learnerId:detail.learnerId})}
function queueAttempt(event){ensureActive(event);append("attempt",event)}
function interaction(kind,detail){ensureActive(detail);append(kind,detail)}
async function owner(){const f=await import("./family-notes.js");const p=await f.currentParent();if(!p||p.auth.currentUser?.uid!==OWNER)throw Error("Parent Firebase sign-in required");return p}
const ref=(p,id)=>p.F.doc(p.db,"families",OWNER,"learners","sai","progress",id);
const collection=p=>p.F.collection(p.db,"families",OWNER,"learners","sai","progress");
async function token(p){if(p.auth.currentUser?.uid!==OWNER)throw Error("Parent account changed");return p.auth.currentUser.getIdToken()}
async function hash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("")}
function url(id,part){if(!cleanID(id)||!Number.isInteger(part.index)||!Number.isInteger(part.sizeBytes)||!(/^[a-f0-9]{64}$/.test(part.sha256)))throw Error("Invalid recording identity");return ROOT+id+"/"+part.index+"/"+part.sha256}
async function request(p,path,method="GET",blob){const response=await fetch(path,{method,headers:{Authorization:"Bearer "+await token(p),...(blob?{"Content-Type":(blob.type||"video/mp4").split(";")[0]}:{})},...(blob?{body:blob}:{}),cache:"no-store",credentials:"omit",redirect:"error"});if(!response.ok)throw Error("Private recording storage HTTP "+response.status);return response}
async function upload(p,id,part,blob){
 if(!blob||!blob.size||blob.size>MAX)throw Error("Part missing or exceeds 24 MiB; local original retained");
 const sha256=await hash(blob),data={index:part.index,startedAtMs:part.startedAtMs||0,durationMs:part.durationMs||0,sizeBytes:blob.size,status:part.status||"unverified",mimeType:blob.type,verification:part.verification||null,sha256};
 const reply=await (await request(p,url(id,data),"PUT",blob)).json();
 if(reply.sha256!==sha256||reply.bytes!==blob.size)throw Error("Cloud checksum not verified");
 return data;
}
async function writeDoc(p,id,row){
 const value=copy(row);if(new TextEncoder().encode(JSON.stringify(value)).length>800000)throw Error("Review exceeds Firestore document limit; original retained locally");
 await p.F.setDoc(ref(p,id),value);
}
async function sync(){
 if(!enabled()||navigator.onLine===false)return;
 if(busy)return busy;
 busy=(async()=>{
  const p=await owner(),all=read();
  for(const row of Object.values(all)){
   if(row.status!=="ended"||row.syncedAt)continue;
   await writeDoc(p,"inclass-review-"+row.id,{app:"inclass-review",...row});
   const latest=read();if(latest[row.id]){latest[row.id].syncedAt=Date.now();save(latest)}
  }
  const rec=window.InClassSessionRecorder;if(!rec?.listLocal)return;
  for(const meta of await rec.listLocal()){
   if(meta.status==="recording"||meta.status==="empty"||!cleanID(meta.id))continue;
   const id="inclass-recording-"+meta.id,localParts=meta.storageFormat==="chunks-v2"?await rec.listParts(meta.id):[{index:0,startedAtMs:0,durationMs:meta.durationMs||0,status:"unverified",sizeBytes:meta.byteCount||0}];
   const snapshot=await p.F.getDoc(ref(p,id)),old=snapshot.exists()?snapshot.data():null;
   const parts=[];let error=null;
   for(const part of localParts){
    try{
     const blob=meta.storageFormat==="chunks-v2"?await rec.readPart(meta.id,part):await rec.readLegacy(meta.id);
     if(!blob)throw Error("Local media unavailable");
     const digest=await hash(blob);
     const prior=old?.parts?.find(x=>x.index===part.index&&x.sha256===digest&&x.sizeBytes===blob.size);
     if(prior){parts.push(prior);continue}
     parts.push(await upload(p,meta.id,part,blob));
    }catch(e){error=String(e.message||e);break}
   }
   await writeDoc(p,id,{app:"inclass-recording",id:meta.id,createdAt:meta.createdAt,subject:meta.subject||"",week:meta.week||"",durationMs:meta.durationMs||0,status:meta.status||"unverified",recordingError:meta.recordingError||null,cloudStatus:!error&&parts.length===localParts.length&&parts.length?"backed up":"partial",cloudError:error,parts,events:meta.events||[],markers:meta.markers||[],lessons:meta.lessons||[],updatedAt:Date.now()});
   if(error)throw Error(error);
  }
  status("Private backup up to date");
 })().catch(e=>status("Needs attention: "+e.message+" · local originals retained")).finally(()=>{busy=null});
 status("Syncing private review…");return busy;
}
function status(s){if(dialog)dialog.querySelector("[data-review-status]").textContent=s}
async function loadCloud(){
 const p=await owner(),q=p.F.query(collection(p),p.F.where("app","in",["inclass-review","inclass-recording"]));
 const snap=await p.F.getDocs(q);return snap.docs.map(d=>d.data());
}
function el(tag,text){const x=document.createElement(tag);if(text!=null)x.textContent=text;return x}
function button(text,fn){const b=el("button",text);b.type="button";b.onclick=fn;return b}
function revoke(){if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null}
function section(title){const x=el("section");x.append(el("h3",title));return x}
function learningCard(row){
 const s=summarise(row.events),card=section((row.subject||"Lesson")+" · "+new Date(row.startedAt).toLocaleString("en-GB"));
 card.append(el("p",row.packId||""),el("p",fmt(row.durationMs||Date.now()-row.startedAt)+" elapsed · "+fmt(row.visibleMs)+" page visible (not proof of active study)"),
  el("p",s.attempts+" marked · "+s.correct+" correct · "+s.corrected+" items later corrected · "+s.hints+" explicit hints · "+s.drafts+" committed drafts"),el("p",s.evidence));
 for(const [scope,result] of Object.entries(s.byScope))card.append(el("p",scope+": "+result.correct+"/"+result.total+" marked"));
 const detail=el("details");detail.append(el("summary","Question evidence and timeline"));
 for(const e of row.events||[]){
  const text=e.kind==="attempt"?[e.question||e.item,e.correct?"Correct":"Incorrect",e.response!=null?"Answer: "+safe(e.response):"",e.expected!=null?"Expected: "+safe(e.expected):"",e.feedback||"",e.durationMs!=null?"Elapsed estimate: "+fmt(e.durationMs):"",e.hints!=null?"Hints: "+e.hints:"",e.answerRevealed?"Answer audio used":"",e.committedDrafts?.length?"Draft history: "+e.committedDrafts.join(" → "):""].filter(Boolean).join(" · "):[e.kind,e.question||e.item||"",e.response??""].join(" · ");
  detail.append(el("p",fmt(e.elapsedMs)+" · "+text));
 }
 card.append(detail);return card;
}
function recordingCard(row,local){
 const card=section((row.subject||"Recording")+" · "+new Date(row.createdAt).toLocaleString("en-GB"));
 card.append(el("p",(row.week||"")+" · "+fmt(row.durationMs)+" · "+(row.status||"unverified")+" · "+(row.cloudStatus||"device only")));
 if(row.recordingError||row.cloudError)card.append(el("p",row.recordingError||row.cloudError));
 if(local)card.append(button("Open local recording library",()=>{dialog.close();window.InClassSessionRecorder.open()}));
 for(const part of row.parts||[]){
  card.append(button("Play part "+(part.index+1)+" · "+(part.verification?.verified?"duration verified":"unverified / partial"),async()=>{
   try{const p=await owner(),blob=await (await request(p,url(row.id,part))).blob();if(await hash(blob)!==part.sha256)throw Error("Playback checksum mismatch");revoke();objectURL=URL.createObjectURL(blob);const video=dialog.querySelector("video");video.src=objectURL;video.hidden=false;video.scrollIntoView({block:"nearest"});await video.play().catch(()=>{});status("Private recording part loaded");}catch(e){status(e.message)}
  }));
 }
 const detail=el("details");detail.append(el("summary","Recording timeline"));
 for(const event of row.events||[])detail.append(el("p",fmt(event.at)+" · "+(event.attempt?[event.attempt.question||event.attempt.item,event.attempt.correct?"Correct":"Incorrect",safe(event.attempt.response),safe(event.attempt.expected)].join(" · "):event.label||"")));
 card.append(detail);return card;
}
async function render(){
 const body=dialog.querySelector("[data-review-body]");body.replaceChildren();
 const local=Object.values(read()),rec=await window.InClassSessionRecorder?.listLocal?.()||[];
 const map=new Map(cloudRows.filter(x=>x.app==="inclass-review").map(x=>[x.id,x]));for(const row of local)map.set(row.id,row);
 for(const row of [...map.values()].sort((a,b)=>b.startedAt-a.startedAt))body.append(learningCard(row));
 const recordings=new Map(cloudRows.filter(x=>x.app==="inclass-recording").map(x=>[x.id,x]));
 for(const row of rec)recordings.set(row.id,{...(recordings.get(row.id)||{}),...row,local:true});
 for(const row of [...recordings.values()].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))))body.append(recordingCard(row,row.local));
 if(!body.children.length)body.append(el("p","No sessions saved here yet."));
}
function open(){
 if(!dialog){
  dialog=el("dialog");dialog.className="inclassPrivateReview";
  dialog.innerHTML='<header><h2>Parent session review</h2><button type="button" data-close>Close</button></header><p>Learning evidence is saved locally even when recording is unavailable. Private backup requires the existing family Firebase account. No data goes to public GitHub.</p><label><input type="checkbox" data-opt> Enable private automatic backup on this device</label><p data-review-status role="status"></p><div data-actions></div><video controls playsinline hidden></video><div data-review-body></div>';
  document.body.append(dialog);dialog.querySelector("[data-close]").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{revoke();dialog.querySelector("video").removeAttribute("src");cloudRows=[];dialog.querySelector("[data-review-body]").replaceChildren()});
  const actions=dialog.querySelector("[data-actions]");
  actions.append(button("Account sign-in",()=>{dialog.close();window.InClassCompactTools?.openSync()}),button("Refresh & sync",async()=>{await sync();try{cloudRows=await loadCloud();status("Cloud review loaded")}catch(e){status(e.message+" · local review available")}await render()}),button("Print / save report",()=>printNode(dialog.querySelector("[data-review-body]"),"InClass parent session review")));
  dialog.querySelector("[data-opt]").onchange=async e=>{if(e.target.checked){try{await owner();localStorage.setItem(OPT,"on");await sync();cloudRows=await loadCloud();await render()}catch(err){e.target.checked=false;localStorage.removeItem(OPT);status(err.message)}}else{localStorage.removeItem(OPT);status("Automatic backup disabled; previous private backups remain")}};
 }
 dialog.querySelector("[data-opt]").checked=enabled();dialog.showModal();status(enabled()?"Private backup enabled":"Local only");void render();
 if(enabled())void (async()=>{await sync();try{cloudRows=await loadCloud();if(dialog.open)await render()}catch(e){status(e.message)}})();
}
function printNode(node,title){
 if(!node)return;
 const frame=document.createElement("iframe");frame.className="inclassPrintFrame";document.body.append(frame);
 const doc=frame.contentDocument;doc.open();doc.write("<!doctype html><html><head><title>InClass export</title></head><body></body></html>");doc.close();
 const style=doc.createElement("style");style.textContent="body{font:14px/1.5 system-ui,sans-serif;color:#122e42;margin:20px}h1,h2,h3{break-after:avoid}section,table{break-inside:auto}table{border-collapse:collapse;width:100%}td,th{border:1px solid #aaa;padding:6px}img,svg{max-width:100%;height:auto}button,video,.hidden,[hidden]{display:none!important}input,textarea,select{border:1px solid #999;padding:3px;font:inherit}details{display:block}p{overflow-wrap:anywhere}@page{size:A4;margin:14mm}";doc.head.append(style);
 const heading=doc.createElement("h1");heading.textContent=title;doc.body.append(heading);
 const clone=node.cloneNode(true);
 clone.querySelectorAll("details").forEach(x=>x.open=true);
 const original=node.querySelectorAll("input,textarea,select"),fields=clone.querySelectorAll("input,textarea,select");
 fields.forEach((x,i)=>{const src=original[i],span=doc.createElement("span");span.textContent=src?.type==="checkbox"?(src.checked?"☑":"☐"):(src?.value||"________");x.replaceWith(span)});
 clone.querySelectorAll("script,iframe,button,video,audio").forEach(x=>x.remove());doc.body.append(doc.importNode(clone,true));
 frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),60000);
}
function printLesson(){const node=document.querySelector("#lessonRoot");if(node)printNode(node,document.querySelector("#heroTitle")?.textContent||"InClass lesson")}
if(typeof window!=="undefined"){
 window.InClassPrivateReview={startLesson,endLesson,queueAttempt,interaction,recordingReady:()=>void sync(),open,printLesson};
 window.addEventListener("inclass:lessonchange",e=>{const packId=e.detail?.packId;if(packId&&!document.getElementById("appShell")?.classList.contains("hidden"))startLesson({packId,learnerId:e.detail?.learner,subject:document.getElementById("subjectSelect")?.value})});
 window.addEventListener("online",()=>void sync());
 window.addEventListener("focus",()=>void sync());
 window.addEventListener("pagehide",()=>endLesson("page hidden or closed"));
 document.addEventListener("visibilitychange",()=>{if(!active)return;if(document.hidden){touchVisible();persist()}else if(active.visibleSince==null){active.visibleSince=Date.now();persist()}});
 // Recover prior interrupted learning sessions without inventing their end time.
 const all=read();let changed=false;for(const row of Object.values(all)){if(row.status==="active"){row.status="ended";row.reason="interrupted";row.endedAt=row.lastActivityAt;row.durationMs=Math.max(0,row.lastActivityAt-row.startedAt);changed=true}}if(changed)save(all);
 if(!document.getElementById("appShell")?.classList.contains("hidden")){const packId=document.getElementById("weekSelect")?.value;if(packId)startLesson({packId,subject:document.getElementById("subjectSelect")?.value,learnerId:document.getElementById("learnerSelect")?.value})}
 void sync();
}
