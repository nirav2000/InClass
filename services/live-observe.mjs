// InClass learning-device enrollment, private alerts and voluntary live sharing.
// Never use a parent passkey token as a learner-device credential. No audio,
// arbitrary keystrokes, background screenshots, remote commands or hidden capture.
const ROOT="https://apps-monitor-api.nirav2000-github.workers.dev/app-monitor/inclass-observe/";
const STORE="inclass:paired-observation-device:v1";
const VIEW_ONLY=new URLSearchParams(globalThis.location?.search||"").get("observe")==="1";
const id=()=>crypto.randomUUID();
const bounded=(x,n=200)=>String(x??"").trim().slice(0,n);
const localDevice=()=>{try{const d=JSON.parse(localStorage.getItem(STORE)||"null");return /^[a-zA-Z0-9-]{16,80}$/.test(d?.id)&&/^[a-f0-9]{64}$/.test(d?.token)?d:null}catch{return null}};
let visit=null,share=null,learnerTimer=null,learnerBusy=false,viewer=null,viewerTimer=null,parentDialog=null,parentAuth=null,notice=null,learnerDialog=null,deviceStatus="Not paired",lastMarked=null,requestChain=Promise.resolve(),generation=0;
export function isLessonTab(track){return track?.kind==="video"&&track.getSettings?.().displaySurface==="browser"}
export function sessionDescription(state,now=Date.now()){if(!state||state.status!=="active"||now-state.lastSeenAt>90000)return "Offline";if(!state.share||state.share.expiresAt<=now)return "Learning · screen not shared";return state.share.mode==="screen"?"Screen sharing permitted":"Lesson view shared"}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
function button(label,action){const b=el("button",label);b.type="button";b.onclick=()=>void action();return b}
async function req(route,{body,headers={},query={},keepalive=false}={}){
 const u=new URL(ROOT+route);for(const [key,val] of Object.entries(query))if(val!=null)u.searchParams.set(key,val);
 const control=new AbortController(),timeout=setTimeout(()=>control.abort(),10000);
 try{
  const r=await fetch(u,{method:body===undefined?"GET":"POST",headers:{...headers,...(body===undefined?{}:{"Content-Type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store",credentials:"omit",redirect:"error",signal:control.signal,keepalive});
  const result=await r.json().catch(()=>({}));if(!r.ok||result.ok!==true){const e=Error(result.error||"Observation service HTTP "+r.status);e.status=r.status;throw e}return result;
 }finally{clearTimeout(timeout)}
}
function deviceReq(d,route,body,query={},keepalive=false){return req(route,{body,query:{...query,device:d.id},headers:{Authorization:"Bearer "+d.token},keepalive})}
function serial(task){const run=requestChain.then(task);requestChain=run.catch(()=>{});return run}
function currentInfo(){return {subject:bounded(document.getElementById("subjectSelect")?.value,60),pack:bounded(document.getElementById("weekSelect")?.value,100)}}
function inLesson(){return !document.getElementById("appShell")?.classList.contains("hidden")&&!VIEW_ONLY}
function setDeviceStatus(text){deviceStatus=text;renderNotice();if(learnerDialog?.open)learnerDialog.querySelector("[data-observe-status]").textContent=text}
function renderNotice(){
 if(!notice)return;
 const paired=!!localDevice();
 notice.hidden=!paired||VIEW_ONLY;
 if(!paired)return;
 const label=notice.querySelector("[data-observe-label]");
 label.textContent=share?"Live "+(share.mode==="screen"?"screen":"lesson")+" sharing is on":visit?"Parent session alerts enabled · "+deviceStatus:"Learning device paired · parent alerts enabled";
 notice.querySelector("[data-observe-start]").hidden=!visit||!!share;
 notice.querySelector("[data-observe-stop]").hidden=!share;
}
function installNotice(){
 if(notice)return;notice=el("aside");notice.className="inclassObserveNotice";notice.setAttribute("role","region");notice.setAttribute("aria-label","Parent observation status");
 const label=el("span");label.dataset.observeLabel="";const start=button("Share lesson or screen",openLearner);start.dataset.observeStart="";
 const stop=button("Stop live sharing",()=>stopShare("Sharing stopped"));stop.dataset.observeStop="";
 const settings=button("Observation settings",openLearner);settings.dataset.observeSettings="";
 notice.append(label,start,stop,settings);document.body.append(notice);renderNotice();
}
function begin(info={}){
 const d=localDevice();if(!d||VIEW_ONLY||!inLesson())return;
 const pack=info.packId||info.pack||currentInfo().pack,subject=info.subject||currentInfo().subject;if(!pack)return;
 if(visit){if(visit.pack!==pack)lastMarked=null;visit.pack=pack;visit.subject=subject;renderNotice();return}
 const v={id:id(),device:d,subject,pack,started:false};visit=v;lastMarked=null;setDeviceStatus("Connecting");
 void serial(async()=>{
  if(visit!==v)return;
  try{const result=await deviceReq(d,"start",{id:v.id,subject:v.subject,pack:v.pack});if(visit!==v){await deviceReq(d,"end",{id:v.id}).catch(()=>{});return}v.started=true;
   const n=result.session?.notification;setDeviceStatus(n?.suppressed?"Session connected · alerts disabled in App Monitor":n?.ok===false?"Session connected · alert delivery needs attention":"Session connected");
   if(!learnerTimer)learnerTimer=setInterval(()=>void heartbeat(),5000);
  }catch(e){if(visit!==v)return;setDeviceStatus(e.message);if(e.status===401){visit=null;localStorage.removeItem(STORE);renderNotice()}else if(!learnerTimer)learnerTimer=setInterval(()=>void heartbeat(),5000)}
 });
}
function end(reason="Lesson ended"){
 const v=visit;visit=null;lastMarked=null;stopShare(reason);
 clearInterval(learnerTimer);learnerTimer=null;renderNotice();
 if(v)void serial(()=>deviceReq(v.device,"end",{id:v.id},{},true)).catch(()=>{});
}
function visibleText(node){return node&&node.getClientRects().length>0&&!node.closest("[hidden],.hidden")?bounded(node.innerText||node.textContent,500):""}
function lessonView(){
 const root=document.querySelector("#lessonRoot"),rows=[];
 if(root){
  // Only app-authored visible teaching text; never read input values, free
  // text, notes, other tabs, other apps, or browser/device history.
  for(const e of root.querySelectorAll("h2,h3,h4,.questionText,.promptLabel,.feedback,#aePracticeCue,#aeSchoolResult")){
   const r=e.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight||r.width===0)continue;
   const text=visibleText(e);if(text)rows.push({kind:/^H[234]$/.test(e.tagName)?"heading":"text",text});if(rows.length>=12)break;
  }
 }
 return {heading:bounded(document.getElementById("heroTitle")?.textContent,160),rows,lastMarked};
}
async function heartbeat(){
 const v=visit;if(!v||learnerBusy||!inLesson())return;learnerBusy=true;
 try{await serial(async()=>{
  if(visit!==v)return;
  if(!v.started){const x=await deviceReq(v.device,"start",{id:v.id,subject:v.subject,pack:v.pack});v.started=true;setDeviceStatus(x.session?.notification?.ok===false?"Alert delivery needs attention":"Session connected")}
  const s=share;const result=await deviceReq(v.device,"heartbeat",{id:v.id,subject:v.subject,pack:v.pack,share:s?.ready?s.id:undefined,view:s?.ready?lessonView():undefined});
  if(s?.ready&&share===s){
   if(!result.session?.share||result.session.share.id!==s.id){stopShare("Sharing permission expired");return}
   if(s.mode==="screen"&&s.peer){
    const a=await deviceReq(v.device,"answer-for-device",undefined,{session:v.id});
    if(share!==s)return;
    if(a.closed){stopShare("Parent closed viewing");return}
    if(a.answer&&!s.peer.remoteDescription)await s.peer.setRemoteDescription(a.answer);
   }
  }
 })}catch(e){if(visit===v){if(share)stopShare("Live connection lost; sharing stopped");setDeviceStatus(e.message);if(e.status===401){localStorage.removeItem(STORE);end("Device no longer paired")}else if(e.status===409){end("Session expired");if(inLesson())setTimeout(()=>begin(currentInfo()),1000)}}}
 finally{learnerBusy=false}
}
function closeMedia(s){s?.stream?.getTracks().forEach(t=>t.stop());try{s?.peer?.close()}catch{}}
function stopShare(reason="Sharing stopped"){
 const s=share;share=null;generation++;if(s)closeMedia(s);renderNotice();
 if(learnerDialog?.open)learnerDialog.querySelector("[data-observe-status]").textContent=reason;
 if(s?.visit)void serial(()=>deviceReq(s.visit.device,"stop-share",{id:s.visit.id,share:s.id},{},true)).catch(()=>{});
}
function gathered(peer,ms=6000){return new Promise(resolve=>{if(peer.iceGatheringState==="complete")return resolve();let timer;const done=()=>{clearTimeout(timer);peer.removeEventListener("icegatheringstatechange",on);resolve()};const on=()=>{if(peer.iceGatheringState==="complete")done()};peer.addEventListener("icegatheringstatechange",on);timer=setTimeout(done,ms)})}
async function startShare(mode){
 const v=visit;if(!v||!v.started||share||!inLesson()||document.hidden){setDeviceStatus("Open a connected lesson first");return}
 const s={id:id(),mode,visit:v,stream:null,peer:null,ready:false};share=s;const version=++generation;renderNotice();
 try{
  if(mode==="screen"){
   if(!navigator.mediaDevices?.getDisplayMedia||typeof RTCPeerConnection!=="function")throw Error("This browser cannot share its screen. Use Share lesson instead.");
   // The learner must explicitly select the current InClass tab in the system picker.
   const stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:"browser",frameRate:{ideal:8,max:12}},audio:false,preferCurrentTab:true,selfBrowserSurface:"include",surfaceSwitching:"exclude",monitorTypeSurfaces:"exclude"});
   s.stream=stream;if(generation!==version||share!==s||document.hidden){closeMedia(s);return}
   const track=stream.getVideoTracks()[0];if(!isLessonTab(track))throw Error("Only a browser tab may be shared. Use Share lesson if tab capture is unavailable.");
   if(track.getCaptureHandle&&navigator.mediaDevices?.setCaptureHandleConfig&&track.getCaptureHandle()?.handle!==captureHandle)throw Error("Select the InClass tab, not another tab.");
   for(const a of stream.getAudioTracks())a.stop();
   track.addEventListener("ended",()=>{if(share===s)stopShare("Screen sharing ended")},{once:true});
   s.peer=new RTCPeerConnection({iceServers:[]});s.peer.addTrack(track,stream);
   s.peer.addEventListener("connectionstatechange",()=>{if(share===s&&["failed","closed"].includes(s.peer.connectionState))stopShare("Video connection failed; use Share lesson")});
  }
  await serial(async()=>{
   if(share!==s||generation!==version||visit!==v)return;
   await deviceReq(v.device,"share",{id:v.id,share:s.id,mode,view:lessonView()});
   if(share!==s)return;
   s.ready=true;
   if(s.peer){await s.peer.setLocalDescription(await s.peer.createOffer());await gathered(s.peer);if(share!==s||generation!==version)return;await deviceReq(v.device,"offer",{id:v.id,share:s.id,description:s.peer.localDescription.toJSON()})}
  });
  if(share===s){if(learnerDialog?.open)learnerDialog.close();renderNotice()}
 }catch(e){if(share===s){stopShare(e.message);if(learnerDialog?.open)learnerDialog.querySelector("[data-observe-status]").textContent=e.message}else closeMedia(s)}
}
let captureHandle="";
function setupHandle(){try{captureHandle=id();navigator.mediaDevices?.setCaptureHandleConfig?.({handle:captureHandle,exposeOrigin:false,permittedOrigins:[location.origin]})}catch{captureHandle=""}}
async function freshPair(){
 if(inLesson()||VIEW_ONLY)throw Error("Pair from the InClass home screen");
 // Create a transient admin session only to enroll this device. Do not keep it
 // in the shared App Monitor session store on a learner's browser.
 await new Promise((resolve,reject)=>{if(window.AppsPasskeyAuth)return resolve();const s=el("script");s.src="https://nirav2000.github.io/Apps/apps-passkey-auth.js?v=1";s.onload=resolve;s.onerror=reject;document.head.append(s)});
 const key="inclass:pair-admin:"+id(),auth=window.AppsPasskeyAuth.create({baseUrl:"https://apps-monitor-api.nirav2000-github.workers.dev/app-monitor",sessionStoreKey:key,failureStoreKey:"inclass:pair-failures"});
 try{await auth.passkeyLogin();const session=await auth.validateSession();if(session?.method!=="passkey")throw Error("Parent passkey required");const d=await req("enrol",{body:{label:"InClass learning device"},headers:auth.authHeaders()});localStorage.setItem(STORE,JSON.stringify({id:d.id,token:d.token}));setDeviceStatus("Device paired. Parent will receive enabled session alerts.")}
 finally{try{await auth.logout()}catch{}localStorage.removeItem(key)}
}
function openLearner(){
 if(!learnerDialog){
  learnerDialog=el("dialog");learnerDialog.className="inclassObserveDialog";
  learnerDialog.append(el("h2","Learning device & sharing"),el("p","Pairing lets your parent know when a lesson starts. Live viewing is separate: choose to share each lesson or browser tab. No live microphone audio is sent. You can stop whenever you want."));
  const msg=el("p");msg.dataset.observeStatus="";msg.setAttribute("role","status");learnerDialog.append(msg);
  const pair=button("Parent: pair this device with passkey",async()=>{if(!confirm("Pair this learning device? Future lesson starts send a private alert to the parent."))return;pair.disabled=true;try{await freshPair();learnerDialog.close()}catch(e){msg.textContent=e.message}finally{pair.disabled=false}});pair.dataset.pair="";
  const unpair=button("Stop alerts on this device",()=>{if(!confirm("Disconnect this learning device? Your parent can revoke it in their private view."))return;end("Unpaired");localStorage.removeItem(STORE);renderNotice();learnerDialog.close()});unpair.dataset.unpair="";
  const lesson=button("Share current lesson (no video)",()=>startShare("lesson"));lesson.dataset.lessonShare="";
  const screen=button("Share InClass browser tab (video)",()=>startShare("screen"));screen.dataset.screenShare="";
  learnerDialog.append(pair,unpair,lesson,screen,button("Close",()=>learnerDialog.close()));document.body.append(learnerDialog);
 }
 learnerDialog.querySelector("[data-pair]").hidden=!!localDevice()||inLesson()||VIEW_ONLY;
 learnerDialog.querySelector("[data-unpair]").hidden=!localDevice();
 learnerDialog.querySelector("[data-lesson-share]").hidden=!visit?.started||!!share;
 learnerDialog.querySelector("[data-screen-share]").hidden=!visit?.started||!!share||!navigator.mediaDevices?.getDisplayMedia||typeof RTCPeerConnection!=="function";
 learnerDialog.querySelector("[data-observe-status]").textContent=localDevice()?deviceStatus:"Not paired. A parent must pair from the home screen.";
 if(!learnerDialog.open)learnerDialog.showModal();
}
async function parentRequest(route,body,query){if(!parentAuth)throw Error("Parent passkey required");return req(route,{body,query,headers:parentAuth.authHeaders()})}
function parentStatus(s){if(parentDialog?.open)parentDialog.querySelector("[data-observe-parent-status]").textContent=s}
function closeViewer(notify=true){
 const v=viewer;viewer=null;try{v?.peer?.close()}catch{}if(parentDialog){const video=parentDialog.querySelector("video");video.srcObject=null;video.hidden=true;parentDialog.querySelector("[data-live-content]").replaceChildren()}
 if(v&&notify&&v.share?.mode==="screen")void parentRequest("close-view",{device:v.device,share:v.share.id}).catch(()=>{});
}
function renderView(s){
 const area=parentDialog.querySelector("[data-live-content]");area.replaceChildren();const view=s.share?.view;if(!view)return;
 area.append(el("h3",view.heading||"Shared lesson"));
 for(const row of view.rows||[])area.append(el(row.kind==="heading"?"h4":"p",row.text));
 if(view.lastMarked)area.append(el("p","Last marked: "+view.lastMarked.question+" · "+view.lastMarked.response+" · "+(view.lastMarked.correct?"Correct":"Incorrect")));
}
async function connectVideo(v,offer){
 if(v.peer||viewer!==v)return;const peer=new RTCPeerConnection({iceServers:[]});v.peer=peer;
 peer.ontrack=e=>{if(viewer!==v)return;const video=parentDialog.querySelector("video");video.hidden=false;video.srcObject=e.streams[0]||new MediaStream([e.track]);void video.play().catch(()=>{})};
 peer.onconnectionstatechange=()=>{if(viewer===v)parentStatus(peer.connectionState==="connected"?"Live video connected":"Video "+peer.connectionState+" · shared lesson view remains available")};
 await peer.setRemoteDescription(offer);await peer.setLocalDescription(await peer.createAnswer());await gathered(peer);
 if(viewer!==v){peer.close();return}await parentRequest("answer",{device:v.device,share:v.share.id,description:peer.localDescription.toJSON()});parentStatus("Connecting video · same-network peer connection");
}
async function refreshParent(){
 if(!parentDialog?.open||!parentAuth||parentDialog.dataset.busy==="yes")return;
 parentDialog.dataset.busy="yes";
 try{
  const {devices}=await parentRequest("devices");if(!parentDialog.open)return;
  const list=parentDialog.querySelector("[data-observe-devices]");list.replaceChildren();
  if(!devices.length)list.append(el("p","No enrolled learning devices yet."));
  for(const d of devices){const section=el("section");section.append(el("h3",d.label),el("p",sessionDescription(d.session)),el("p",d.session?.subject||""));
   if(d.session?.notification?.ok===false)section.append(el("p","Alert delivery needs attention"));
   if(d.session?.share)section.append(button("View shared lesson",()=>{closeViewer();viewer={device:d.id,share:d.session.share,peer:null};void refreshParent()}));
   section.append(button("Revoke device",async()=>{if(!confirm("Revoke this device and end its sharing?"))return;try{await parentRequest("revoke",{device:d.id});if(viewer?.device===d.id)closeViewer(false);await refreshParent()}catch(e){parentStatus(e.message)}}));list.append(section)
  }
  const v=viewer;if(!v)return;
  const d=devices.find(x=>x.id===v.device);if(!d?.session?.share||d.session.share.id!==v.share.id){closeViewer(false);parentStatus("Sharing stopped or expired");return}
  const result=await parentRequest("observe",undefined,{device:v.device});if(viewer!==v)return;
  renderView(result.session);if(result.session.share.mode==="screen"&&result.offer&&!v.peer){try{await connectVideo(v,result.offer)}catch(e){try{v.peer?.close()}catch{}parentStatus("Video unavailable: "+e.message+" · shared lesson text remains visible")}}
  else if(result.session.share.mode==="lesson")parentStatus("Live lesson view · updated every few seconds");
 }catch(e){closeViewer(false);parentStatus(e.message);if(e.status===401)parentAuth=null}
 finally{if(parentDialog)delete parentDialog.dataset.busy}
}
async function authenticateParent(){
 try{parentStatus("Checking parent passkey…");const monitor=await import("./app-monitor-notes.js");parentAuth=await monitor.signIn();if(!parentDialog.open){parentAuth=null;return}parentStatus("Parent connected · waiting for an explicitly shared lesson");await refreshParent();clearInterval(viewerTimer);viewerTimer=setInterval(()=>void refreshParent(),2000)}
 catch(e){parentStatus(e.message)}
}
function openParent(){
 if(!parentDialog){
  parentDialog=el("dialog");parentDialog.className="inclassObserveDialog";parentDialog.append(el("h2","Parent live observation"),el("p","Paired devices report lesson starts. Video or lesson content appears only when the learner chooses to share. Video uses a direct connection and may not work across networks."));
  const status=el("p");status.dataset.observeParentStatus="";status.setAttribute("role","status");
  const devices=el("div");devices.dataset.observeDevices="";
  const video=el("video");video.controls=true;video.playsInline=true;video.muted=true;video.autoplay=true;video.hidden=true;
  const content=el("div");content.dataset.liveContent="";
  parentDialog.append(button("Connect parent passkey",authenticateParent),button("Stop viewing",()=>{closeViewer();parentStatus("Viewing closed")}),button("Close",()=>parentDialog.close()),status,devices,video,content);
  parentDialog.addEventListener("close",()=>{clearInterval(viewerTimer);viewerTimer=null;closeViewer();parentAuth=null;devices.replaceChildren()});document.body.append(parentDialog);
 }
 if(!parentDialog.open)parentDialog.showModal();parentStatus("Connect your existing parent passkey to view.");
}
if(typeof window!=="undefined"){
 window.InClassObserve={begin,end,openLearner,openParent};
 setupHandle();installNotice();
 document.addEventListener("visibilitychange",()=>{if(document.hidden)stopShare("Page hidden; live sharing stopped")});
 window.addEventListener("pagehide",()=>end("Page closed"));
 window.addEventListener("pageshow",()=>{if(inLesson())begin(currentInfo())});
 window.addEventListener("inclass:attempt",e=>{if(share&&e.detail){const x=e.detail;lastMarked={question:bounded(x.question||x.item),response:bounded(x.response,160),correct:x.correct===true}}});
 window.addEventListener("inclass:lessonchange",e=>{if(inLesson())begin({packId:e.detail?.packId,subject:currentInfo().subject})});
 if(VIEW_ONLY)openParent();else if(inLesson())begin(currentInfo());
}
