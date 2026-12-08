import {recoverSchoolEvidence} from "./recording-recovery.mjs";
// Local-first review, explicit owner-only cloud opt-in. No microphone/transcript inference.
const OWNER="2AJSfYdtg5URWHv7HCzpNMmKIlg2";
const ROOT="https://inclass-recordings.nirav2000-github.workers.dev/v1/recordings/";
const KEY="inclass:review:v1",PREFIX="inclass:review:session:",OPT="inclass:review:private-backup";
const MAX=16*1024*1024, IDLE_MS=30000;
const uuid=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
const copy=x=>JSON.parse(JSON.stringify(x));
const safe=x=>String(x??"").slice(0,500);
const read=()=>{let rows={};try{rows=JSON.parse(localStorage.getItem(KEY)||"{}")||{};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k?.startsWith(PREFIX)){try{const row=JSON.parse(localStorage.getItem(k));if(row?.id)rows[row.id]=row}catch{}}}}catch{}return rows};
const saveRow=row=>localStorage.setItem(PREFIX+row.id,JSON.stringify(row));
const enabled=()=>localStorage.getItem(OPT)==="on";
let active=null,dialog=null,busy=null,cloudRows=[],objectURL=null,pendingSync=false,lastStatus="",localError="";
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
 let corrected=0,firstCorrect=0,delayedCorrect=0;
 for(const rows of groups.values()){if(rows[0].correct)firstCorrect++;let missed=false;for(const a of rows){if(!a.correct)missed=true;else if(missed){corrected++;break}}const first=rows[0].at||rows[0].ts;if(first&&rows.some(a=>a.correct&&(a.at||a.ts)-first>=86400000))delayedCorrect++;}
 return {attempts:attempts.length,correct:attempts.filter(a=>a.correct).length,byScope,corrected,firstCorrect,items:groups.size,delayedCorrect,assistedCorrect:attempts.filter(a=>a.correct&&(a.hints>0||a.answerRevealed)).length,
  drafts:events.filter(e=>e.kind==="school-draft").length,hints:events.filter(e=>e.kind==="hint").length,
  revealed:events.filter(e=>e.kind==="answer-audio").length,mistakes:attempts.filter(a=>!a.correct),
  evidence:attempts.length?"Marked answers; independence not assumed":"No marked answers; learning not established"};
}
function persist(){if(!active)return;try{saveRow(active);localError=""}catch(e){localError="Device review storage unavailable; marked answers may still exist in lesson progress. "+e.message;status(localError)}}
function append(kind,detail={}){
 if(!active)return;
 const now=Date.now(),e={...copy(detail),kind,at:now,elapsedMs:now-active.startedAt};
 if(active.visibleSince!=null)active.interactionWindowMs=(active.interactionWindowMs||0)+Math.min(IDLE_MS,Math.max(0,now-Math.max(active.lastActivityAt,active.visibleSince)));
 active.events.push(e);if(active.events.length>1000){active.events.shift();active.truncated=true}
 active.lastActivityAt=now;
 persist();
}
function startLesson(info={}){
 if(!info.packId)return;
 if(active?.packId===info.packId&&active?.learnerId===info.learnerId)return;
 endLesson("lesson changed");
 active={id:uuid(),type:"learning",schema:1,packId:info.packId,subject:info.subject||"",learnerId:info.learnerId||"Sai",startedAt:Date.now(),lastActivityAt:Date.now(),events:[],status:"active",visibleMs:0,interactionWindowMs:0,visibleSince:document.hidden?null:Date.now()};
 persist();
}
function touchVisible(){if(active?.visibleSince!=null){const now=Date.now();active.visibleMs+=now-active.visibleSince;active.interactionWindowMs=(active.interactionWindowMs||0)+Math.min(IDLE_MS,Math.max(0,now-Math.max(active.lastActivityAt,active.visibleSince)));active.visibleSince=null}}
function endLesson(reason="ended"){
 if(!active)return;
 touchVisible();active.endedAt=Date.now();active.durationMs=active.endedAt-active.startedAt;active.reason=reason;active.status="ended";
 persist();active=null;void sync();
}
function ensureActive(detail){if(detail.packId&&(!active||active.packId!==detail.packId||(detail.learnerId&&detail.learnerId!==active.learnerId)))startLesson({packId:detail.packId,subject:detail.subject,learnerId:detail.learnerId})}
function queueAttempt(event){try{ensureActive(event);append("attempt",event)}catch(e){status("Review event could not be saved: "+e.message)}}
function interaction(kind,detail){try{ensureActive(detail);append(kind,detail)}catch(e){status("Review event could not be saved: "+e.message)}}
async function owner(){const f=await import("./family-notes.js");const p=await f.currentParent();if(!p||p.auth.currentUser?.uid!==OWNER)throw Error("Parent Firebase sign-in required");return p}
const ref=(p,id)=>p.F.doc(p.db,"families",OWNER,"learners","sai","progress",id);
const collection=p=>p.F.collection(p.db,"families",OWNER,"learners","sai","progress");
async function token(p){if(p.auth.currentUser?.uid!==OWNER)throw Error("Parent account changed");return p.auth.currentUser.getIdToken()}
async function hash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),x=>x.toString(16).padStart(2,"0")).join("")}
function url(id,part){if(!cleanID(id)||!Number.isInteger(part.index)||!Number.isInteger(part.sizeBytes)||!(/^[a-f0-9]{64}$/.test(part.sha256)))throw Error("Invalid recording identity");return ROOT+id+"/"+part.index+"/"+part.sha256}
async function request(p,path,method="GET",blob){const response=await fetch(path,{method,headers:{Authorization:"Bearer "+await token(p),...(blob?{"Content-Type":(blob.type||"video/mp4").split(";")[0]}:{})},...(blob?{body:blob}:{}),cache:"no-store",credentials:"omit",redirect:"error"});if(!response.ok)throw Error("Private recording storage HTTP "+response.status);return response}
async function upload(p,id,part,blob,previous){
 if(!blob||!blob.size)throw Error("Local media unavailable; original retained");
 const data={index:part.index,startedAtMs:part.startedAtMs||0,durationMs:part.durationMs||0,sizeBytes:blob.size,status:part.status||"unverified",mimeType:blob.type||part.mimeType||"video/mp4",verification:part.verification||null,blocks:[]};
 for(let at=0;at<blob.size;at+=MAX){
  if(!enabled())throw Error("Automatic backup disabled");
  const block=blob.slice(at,at+MAX,data.mimeType),sha256=await hash(block),entry={index:part.index,sizeBytes:block.size,sha256};
  const prior=(previous?.blocks||[previous]).find(x=>x?.sha256===sha256&&x?.sizeBytes===block.size);
  let exists=false;if(prior)try{exists=Number((await request(p,url(id,entry),"HEAD")).headers.get("Content-Length"))===block.size}catch{}
  if(!exists){const reply=await (await request(p,url(id,entry),"PUT",block)).json();if(reply.sha256!==sha256||reply.bytes!==block.size)throw Error("Cloud checksum not verified")}
  data.blocks.push(entry);
 }
 if(data.blocks.length===1)data.sha256=data.blocks[0].sha256;
 return data;
}
async function downloadPart(p,id,part){
 const chunks=[];let bytes=0;for(const block of part.blocks||[part]){const blob=await (await request(p,url(id,block))).blob();if(blob.size!==block.sizeBytes||await hash(blob)!==block.sha256)throw Error("Playback checksum mismatch");chunks.push(blob);bytes+=blob.size}
 if(bytes!==part.sizeBytes)throw Error("Recording byte count mismatch");return new Blob(chunks,{type:part.mimeType||"video/mp4"});
}
async function writeDoc(p,id,row){
 const value=copy(row);if(new TextEncoder().encode(JSON.stringify(value)).length>800000)throw Error("Review exceeds Firestore document limit; original retained locally");
 await p.F.setDoc(ref(p,id),value);
}
export function historicalEvidence(meta,attempts=[]){
 const started=Date.parse(meta.createdAt),end=started+(meta.durationMs||0);
 if(!Number.isFinite(started)||!meta.durationMs)return [];
 const key=a=>a.id||[a.ts,a.packId,a.activity,a.item,a.response].join("|");const seen=new Set((meta.events||[]).filter(e=>e.attempt).map(e=>key(e.attempt)));
 return attempts.filter(a=>Number.isFinite(a.ts)&&a.ts>=started&&a.ts<=end).sort((a,b)=>a.ts-b.ts).filter(a=>{const k=key(a);if(seen.has(k))return false;seen.add(k);return true}).map(attempt=>({at:attempt.ts-started,label:"Recovered marked answer from device analytics",attempt}));
}
function withEvidence(meta){
 const attempts=[...(window.InClassData?.getAttempts("Sai")||[]),...(window.InClassData?.getAttempts("sai")||[])];
 const extra=historicalEvidence(meta,attempts),events=[...(meta.events||[]),...extra];
 // The historical recorder sometimes labelled a French recording as English.
 // Look only for time-matched saved assessment evidence, without rewriting
 // that original label or inferring any unsubmitted answers.
 const pack=(window.WEEKS||window.INCLASS_WEEKS||[]).find(w=>w.id==="2026-12-07-french-avoir-etre");
 const actualPack=pack||(typeof WEEKS!=="undefined"?WEEKS.find(w=>w.id==="2026-12-07-french-avoir-etre"):null);
 const seen=new Set(),fallback=[];
 if(actualPack)for(const learner of ["Sai","sai"]){
  const progress=window.InClassData?.getJson("inclass:"+actualPack.id+":"+learner,{})||{};
  for(const event of recoverSchoolEvidence(meta,actualPack,progress.aeSchoolHistory,[...events,...fallback]))if(!seen.has(event.attempt.id)){seen.add(event.attempt.id);fallback.push(event)}
 }
 return {...meta,events:[...events,...fallback].sort((a,b)=>a.at-b.at),historicalRecovered:extra.length+fallback.length}
}
async function sync(){
 if(!enabled()||navigator.onLine===false){if(enabled())status("Offline · local data retained");return false}
 if(busy){pendingSync=true;return busy}
 busy=(async()=>{
  const p=await owner(),all=read();
  for(const row of Object.values(all)){
   if(row.status!=="ended"||row.syncedAt)continue;
   if(!enabled())return false;
   await writeDoc(p,"inclass-review-"+row.id,{app:"inclass-review",...row});
   const latest=read()[row.id];if(latest)saveRow({...latest,syncedAt:Date.now()})
  }
  const rec=window.InClassSessionRecorder;if(!rec?.listLocal)return;
  await rec.recoverLocal?.();
  let failures=0;
  for(const original of await rec.listLocal()){
   if(!enabled())return false;
   const meta=withEvidence(original);
   if(meta.status==="recording"||meta.status==="empty"||!cleanID(meta.id))continue;
   const id="inclass-recording-"+meta.id,localParts=meta.storageFormat==="chunks-v2"?await rec.listParts(meta.id):[{index:0,startedAtMs:0,durationMs:meta.durationMs||0,status:"unverified",sizeBytes:meta.byteCount||0}];
   const snapshot=await p.F.getDoc(ref(p,id)),old=snapshot.exists()?snapshot.data():null;
   if(old?.deleted===true)continue;
   const fingerprint=JSON.stringify([meta.updatedAt||meta.createdAt,meta.durationMs,meta.status,meta.events.length,meta.markers?.length||0,localParts.map(x=>[x.index,x.sizeBytes,x.status])]);
   if(old?.fingerprint===fingerprint&&old.cloudStatus==="backed up")continue;
   const parts=[];let error=null;
   for(const part of localParts){
    try{
     const blob=meta.storageFormat==="chunks-v2"?await rec.readPart(meta.id,part):await rec.readLegacy(meta.id);
     if(!blob)throw Error("Local media unavailable");
     const prior=old?.parts?.find(x=>x.index===part.index);
     parts.push(await upload(p,meta.id,part,blob,prior));
    }catch(e){error=String(e.message||e);const prior=old?.parts?.find(x=>x.index===part.index);if(prior)parts.push(prior)}
   }
   if(!enabled())return false;
   await writeDoc(p,id,{app:"inclass-recording",id:meta.id,createdAt:meta.createdAt,subject:meta.subject||"",week:meta.week||"",durationMs:meta.durationMs||0,status:meta.status||"unverified",recordingError:meta.recordingError||null,cloudStatus:!error&&parts.length===localParts.length&&parts.length?"backed up":"partial",cloudError:error,parts,events:meta.events||[],markers:meta.markers||[],lessons:meta.lessons||[],historicalRecovered:meta.historicalRecovered,fingerprint,updatedAt:Date.now()});
   if(error||!localParts.length||parts.length!==localParts.length)failures++;
  }
  status(failures?"Needs attention: "+failures+" incomplete cloud backups; local originals retained":"Private backup up to date");return !failures;
 })().catch(e=>{status("Needs attention: "+e.message+" · local originals retained");return false}).finally(()=>{busy=null;if(pendingSync){pendingSync=false;queueMicrotask(()=>void sync())}});
 status("Syncing private review…");return busy;
}
function status(s){lastStatus=s;if(dialog)dialog.querySelector("[data-review-status]").textContent=s}
async function loadCloud(){
 const p=await owner(),q=p.F.query(collection(p),p.F.where("app","in",["inclass-review","inclass-recording"]));
 const snap=await p.F.getDocs(q);return snap.docs.map(d=>d.data()).filter(x=>!x.deleted);
}
function el(tag,text){const x=document.createElement(tag);if(text!=null)x.textContent=text;return x}
function button(text,fn){const b=el("button",text);b.type="button";b.onclick=fn;return b}
function revoke(){if(objectURL)URL.revokeObjectURL(objectURL);objectURL=null}
function section(title){const x=el("section");x.append(el("h3",title));return x}
function learningCard(row,recordings=[]){
 const s=summarise(row.events),card=section((row.subject||"Lesson")+" · "+new Date(row.startedAt).toLocaleString("en-GB"));
 card.append(el("p",row.packId||""),el("p",fmt(row.durationMs||Date.now()-row.startedAt)+" elapsed · "+fmt(row.visibleMs)+" page visible (not proof of active study)"),
  el("p",s.attempts+" marked · "+s.correct+" correct · "+s.firstCorrect+"/"+s.items+" first-time correct · "+s.corrected+" items later corrected · "+s.hints+" explicit hints · "+s.drafts+" committed drafts"),el("p",s.evidence),el("p","Within 30 seconds of activity: "+fmt(row.interactionWindowMs)+" (estimate). Assisted correct answers: "+s.assistedCorrect+". Independence and retention require separate evidence."));
 if(row.truncated)card.append(el("p","Earlier interactions omitted because the session exceeded the local event limit."));
 const matching=recordings.filter(r=>{const start=Date.parse(r.createdAt);return Number.isFinite(start)&&start<=(row.endedAt||Date.now())&&start+(r.durationMs||0)>=row.startedAt});
 card.append(el("p",matching.length?matching.length+" overlapping recording(s). Use question timestamps below.":"No overlapping recording in this review."));
 for(const [scope,result] of Object.entries(s.byScope))card.append(el("p",scope+": "+result.correct+"/"+result.total+" marked"));
 const detail=el("details");detail.append(el("summary","Question evidence and timeline"));
 for(const e of row.events||[]){
  const text=e.kind==="attempt"?[e.question||e.item,e.correct?"Correct":"Incorrect",e.response!=null?"Answer: "+safe(e.response):"",e.expected!=null?"Expected: "+safe(e.expected):"",e.feedback||"",e.durationMs!=null?"Elapsed estimate: "+fmt(e.durationMs):"",e.hints!=null?"Hints: "+e.hints:"",e.answerRevealed?"Answer audio used":"",e.committedDrafts?.length?"Draft history: "+e.committedDrafts.join(" → "):""].filter(Boolean).join(" · "):[e.kind,e.question||e.label||e.item||"",e.response??""].join(" · ");
  const line=el("p",fmt(e.elapsedMs)+" · "+text);detail.append(line);
  if(e.kind==="attempt"){const recording=matching.find(r=>e.at>=Date.parse(r.createdAt)&&e.at<=Date.parse(r.createdAt)+(r.durationMs||0));if(recording)line.append(button("View video evidence",()=>void playEvidence(recording,e.at-Date.parse(recording.createdAt))))}
 }
 card.append(detail);return card;
}
async function playEvidence(row,ms=0,partOverride=null){
 try{
  if(row.local&&window.InClassSessionRecorder?.openAt){dialog.close();await window.InClassSessionRecorder.openAt(row.id,ms);return}
  const part=partOverride||(row.parts||[]).find(x=>ms>=x.startedAtMs&&ms<x.startedAtMs+x.durationMs);
  if(!part)throw Error("No saved recording part covers this timestamp");
  const p=await owner(),blob=await downloadPart(p,row.id,part);
  if(!dialog?.open)return;
  revoke();objectURL=URL.createObjectURL(blob);
  const video=dialog.querySelector("video");video.hidden=false;
  video.onloadedmetadata=()=>{const offset=Math.max(0,(ms-part.startedAtMs)/1000);if(Number.isFinite(video.duration)&&offset>=video.duration){status("This timestamp is beyond the playable footage.");return}try{video.currentTime=offset}catch{}void video.play().catch(()=>{})};
  video.src=objectURL;video.scrollIntoView({block:"nearest"});status("Private recording part loaded");
 }catch(e){status(e.message)}
}
function recordingCard(row,local){
 const card=section((row.subject||"Recording")+" · "+new Date(row.createdAt).toLocaleString("en-GB"));
 card.append(el("p",(row.week||"")+" · "+fmt(row.durationMs)+" · "+(row.status||"unverified")+" · "+(row.cloudStatus||"device only")));
 if(row.recordingError||row.cloudError)card.append(el("p",row.recordingError||row.cloudError));
 card.append(el("p",(row.events||[]).filter(e=>e.attempt).length+" marked answers matched to recording time"+(row.historicalRecovered?" · "+row.historicalRecovered+" recovered from existing device history":"")+". "+((row.parts||[]).length&&(row.parts||[]).every(x=>x.verification?.verified)?"Part durations verified.":"Historical or partial footage may not cover the whole session.")));
 if(local)card.append(button("Open local recording library",()=>{dialog.close();window.InClassSessionRecorder.open()}));
 for(const part of row.parts||[]){
  card.append(button("Play private part "+(part.index+1)+" · "+(part.verification?.verified?"duration verified":"unverified / partial"),()=>void playEvidence({...row,local:false},part.startedAtMs,part)));
 }
 const detail=el("details");detail.append(el("summary","Recording timeline"));
 for(const event of row.events||[]){const line=el("p",fmt(event.at)+" · "+(event.attempt?[event.attempt.question||event.attempt.item,event.attempt.correct?"Correct":"Incorrect","Answer: "+safe(event.attempt.response),"Expected: "+safe(event.attempt.expected)].join(" · "):event.label||""));if(local||row.parts?.length)line.append(button("Video at this time",()=>void playEvidence(row,event.at)));detail.append(line)}
 card.append(detail);return card;
}
async function render(){
 const body=dialog.querySelector("[data-review-body]");body.replaceChildren();
 const local=Object.values(read());let rec=[];try{rec=await window.InClassSessionRecorder?.listLocal?.()||[]}catch(e){status("Local recording library unavailable: "+e.message)}
 const recordings=new Map(cloudRows.filter(x=>x.app==="inclass-recording").map(x=>[x.id,x]));
 for(const original of rec){const row=withEvidence(original);recordings.set(row.id,{...(recordings.get(row.id)||{}),...row,local:true})}
 const recordingRows=[...recordings.values()].sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
 const map=new Map(cloudRows.filter(x=>x.app==="inclass-review").map(x=>[x.id,x]));for(const row of local)map.set(row.id,row);
 for(const row of [...map.values()].sort((a,b)=>b.startedAt-a.startedAt))body.append(learningCard(row,recordingRows));
 for(const row of recordingRows)body.append(recordingCard(row,row.local));
 if(!body.children.length)body.append(el("p","No sessions saved here yet."));
}
function open(){
 if(!dialog){
  dialog=el("dialog");dialog.className="inclassPrivateReview";
  dialog.innerHTML='<header><h2>Parent session review</h2><button type="button" data-close>Close</button></header><p>Learning evidence is saved locally even when recording is unavailable. Private backup requires the existing family Firebase account. Enabling it on this device backs up existing and future local learning evidence and screen/microphone recordings to private storage. No data goes to public GitHub.</p><label><input type="checkbox" data-opt> Enable private automatic backup on this device</label><p data-review-status role="status"></p><div data-actions></div><video controls playsinline hidden></video><div data-review-body></div>';
  document.body.append(dialog);dialog.querySelector("[data-close]").onclick=()=>dialog.close();
  dialog.addEventListener("close",()=>{revoke();dialog.querySelector("video").removeAttribute("src");cloudRows=[];dialog.querySelector("[data-review-body]").replaceChildren()});
  const actions=dialog.querySelector("[data-actions]");
  actions.append(button("Account sign-in",()=>{dialog.close();window.InClassCompactTools?.openSync()}),button("Use existing passkey",async()=>{try{status("Connecting existing family account…");const family=await import("./family-notes.js");await family.signInWithExistingPasskey();status("Family account connected. Enable backup if desired.");if(enabled())await sync();cloudRows=await loadCloud();await render()}catch(e){status(e.message)}}),button("Refresh & sync",async()=>{const ok=await sync();const previous=lastStatus;try{cloudRows=await loadCloud();status(enabled()&&!ok?previous+" · cloud review loaded":"Cloud review loaded")}catch(e){status(e.message+" · local review available")}await render()}),button("Print / save report",()=>printNode(dialog.querySelector("[data-review-body]"),"InClass parent session review")));
  dialog.querySelector("[data-opt]").onchange=async e=>{if(e.target.checked){try{await owner();localStorage.setItem(OPT,"on");await sync();cloudRows=await loadCloud();await render()}catch(err){e.target.checked=false;localStorage.removeItem(OPT);status(err.message)}}else{localStorage.removeItem(OPT);status("Automatic backup disabled; previous private backups remain")}};
 }
 dialog.querySelector("[data-opt]").checked=enabled();dialog.showModal();status(localError||lastStatus||(enabled()?"Private backup enabled":"Local only"));void render();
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
 window.InClassPrivateReview={startLesson,endLesson,queueAttempt,interaction,recordingReady:()=>void sync(),recoverEvidence:withEvidence,open,printLesson};
 window.addEventListener("inclass:lessonchange",e=>{const packId=e.detail?.packId;if(packId&&!document.getElementById("appShell")?.classList.contains("hidden"))startLesson({packId,learnerId:e.detail?.learner,subject:document.getElementById("subjectSelect")?.value})});
 document.addEventListener("click",e=>{const b=e.target?.closest?.("#lessonRoot button,#lessonRoot a,#stepNav button,#stepNav a");if(!active||!b)return;append("lesson-action",{label:safe(b.getAttribute("aria-label")||b.textContent||b.id).trim(),item:b.id||null})},true);
 let lastScroll=0;window.addEventListener("scroll",()=>{if(active&&Date.now()-lastScroll>5000){lastScroll=Date.now();append("scroll")}}, {passive:true});
 window.addEventListener("online",()=>void sync());
 window.addEventListener("focus",()=>void sync());
 window.addEventListener("pagehide",()=>endLesson("page hidden or closed"));
 window.addEventListener("pageshow",()=>{if(!active&&!document.getElementById("appShell")?.classList.contains("hidden"))startLesson({packId:document.getElementById("weekSelect")?.value,subject:document.getElementById("subjectSelect")?.value,learnerId:document.getElementById("learnerSelect")?.value})});
 document.addEventListener("visibilitychange",()=>{if(!active)return;if(document.hidden){touchVisible();persist()}else if(active.visibleSince==null){active.visibleSince=Date.now();persist()}});
 // Recover prior interrupted learning sessions without inventing their end time.
 const all=read();for(const row of Object.values(all)){if(row.status==="active"){row.status="ended";row.reason="interrupted";row.endedAt=row.lastActivityAt;row.durationMs=Math.max(0,row.lastActivityAt-row.startedAt);try{saveRow(row)}catch(e){status(e.message)}}}
 if(!document.getElementById("appShell")?.classList.contains("hidden")){const packId=document.getElementById("weekSelect")?.value;if(packId)startLesson({packId,subject:document.getElementById("subjectSelect")?.value,learnerId:document.getElementById("learnerSelect")?.value})}
 void sync();
}
