(()=>{
"use strict";
const previousFrench=window.renderFrench;
const el=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const clean=s=>String(s??"").normalize("NFC").toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g," ").replace(/[.!?]+$/,"");
const mix=a=>a.slice().sort(()=>Math.random()-.5);
const cap=s=>s[0].toUpperCase()+s.slice(1);
const QUESTIONS=[
 {id:"forms",ask:"Why are am, is and are different forms of one verb?",answers:["They are different ways of expressing being.","They are three unrelated verbs.","They tell us three different times."],right:0,why:"They all belong to the verb to be. The person changes, so the verb form changes.",hint:"Look for the idea shared by am, is and are."},
 {id:"pronouns",ask:"Sai is a pupil. He is happy. Which word replaces Sai?",answers:["pupil","He","happy"],right:1,why:"He is a pronoun. It points to Sai without repeating his name.",hint:"Find the short word pointing back to Sai."},
 {id:"conjugation",ask:"If tu es means you are, which sentence means she is?",answers:["Elle es","Elle est","Tu est"],right:1,why:"Elle takes est, while tu takes es. Changing forms to match the subject is conjugation.",hint:"Look at the subject: it has changed from tu to elle."},
 {id:"tense",ask:"Which English sentence is in the present tense?",answers:["We were here.","We are here.","We will be here."],right:1,why:"Are is present. Were is past and will be is future.",hint:"Choose what is true now."},
 {id:"avoir",ask:"How is 'I have a cat' different from 'the cat is black'?",answers:["Both use avoir.","The first uses avoir (have), the second uses être (be).","The second is future."],right:1,why:"J’ai un chat = I have a cat. Le chat est noir = The cat is black. They use different verbs for different meanings.",hint:"One says who HAS the cat. The other says what the cat IS like."}
];
const TIMES=[
 {id:"past",name:"Past",icon:"↶",english:"I was",french:"J’étais",why:"This was true earlier. J’étais is an imperfect past form; French has other past forms too."},
 {id:"present",name:"Present",icon:"◎",english:"I am",french:"Je suis",why:"This is true now, or generally true. These present-tense forms are Friday's required learning."},
 {id:"future",name:"Future",icon:"➜",english:"I will be",french:"Je serai",why:"This will be true later. Je serai is future; it is not required for Friday."}
];
function record(type,id,ok,scope,meta={}){
 recordLearningAttempt(type,id,ok,Object.assign({scope},meta));
}
function conceptBox(q){
 return '<div class="etConceptBox" data-et-concept="'+q.id+'"><strong>'+esc(q.ask)+'</strong><div class="etChoices">'+
 q.answers.map((a,i)=>'<button type="button" class="secondary" data-et-answer="'+i+'">'+esc(a)+'</button>').join("")+
 '</div><p class="feedback" data-et-feedback aria-live="polite"></p></div>';
}
function timeBox(t){
 return '<button type="button" class="etTimeCard'+(t.id==="present"?" etPresent etSelected":"")+'" data-et-time="'+t.id+'" aria-pressed="'+String(t.id==="present")+'">'+
 '<span class="etTimeIcon">'+t.icon+'</span><strong>'+t.name+'</strong><span>'+t.english+'</span><small lang="fr-FR">'+t.french+'</small><em>🔊 Listen</em></button>';
}
function renderEtre(){
 const w=state.week,forms=w.forms;
 const byId=id=>forms.find(f=>f.id===id);
 setNav([["etSchool","School task"],["etUnderstand","Understand"],["etTenses","Tenses"],["etForms","Eight forms"],["etListen","Hear & recall"],["etWrite","Write"],["etTest","10-question test"],["etConnect","Connections"]]);
 el("lessonRoot").innerHTML=
 '<section id="etSchool" class="etIntro"><p class="eyebrow">MONSIEUR BLOOM · FRENCH 5F · 30 NOV 2026</p><h3>Être — to be</h3>'+
 '<p>One of the most useful verbs in French. Learn the meaning, sound, spelling and how to use it.</p>'+
 '<div class="etRequirements"><span>Due Friday 4 Dec · 8:30am</span><span>10 questions: 5 English → French / 5 French → English</span></div>'+
 '<p><strong>School requirement:</strong> learn the verb <em>être</em> from the attached sheet. The exact test questions were not provided.</p>'+
 '<details><summary>Show Monsieur Bloom’s exact instructions</summary><p>'+esc(w.sourceInstruction)+'</p><small>'+esc(w.source)+'</small></details></section>'+
 panel("etUnderstand",1,"What are forms, and why do they exist?",
   '<p class="tip">Start with the English you already know. We say <em>I am</em>, <em>you are</em>, <em>he is</em> — not “I is”. French also changes the verb to fit who is being described.</p>'+
   '<div class="etExamples"><div><small>ENGLISH</small><p>I <b>am</b>.</p><p>You <b>are</b>.</p><p>He <b>is</b>.</p></div><div><small>FRENCH</small><p>Je <b>suis</b>.</p><p>Tu <b>es</b>.</p><p>Il <b>est</b>.</p></div></div>'+
   '<p class="etKey"><strong>What stays the same?</strong> The meaning of being. <strong>What changes?</strong> The subject (who we mean) and the matching form of the verb.</p>'+
   '<div class="etTerms">'+w.concepts.map(x=>'<div><strong>'+esc(x.term)+'</strong><p>'+esc(x.meaning)+'</p></div>').join("")+'</div>'+
   '<div class="etConceptTitle"><strong>Understand it yourself</strong><span id="etConceptCount">0/5 secure</span></div>'+QUESTIONS.map(conceptBox).join("")
 )+
 panel("etTenses",2,"Where does the present tense fit?",
   '<p class="tip"><strong>Tense tells us when something happens or is true.</strong> Like the earlier <em>avoir</em> lesson, we can look at past, present and future side by side.</p>'+
   '<div class="etTimeMap"><div class="etTimeCards">'+TIMES.map(timeBox).join("")+'</div>'+
   '<p id="etTimeWhy" class="etTimeWhy" aria-live="polite">'+esc(TIMES[1].why)+'</p>'+
   '<p class="etTimeNote">This is a simplified first map. French has several past tenses and other constructions. <strong>Only present tense is needed for Friday.</strong></p></div>'+
   '<p class="tip">The <em>person</em> determines which present-tense form we choose; the <em>time</em> tells us which tense to use. We keep time fixed for this homework.</p>'
 )+
 panel("etForms",3,"All eight forms on the school sheet",
   '<p class="tip">Tap 🔊 and say the French aloud. Notice that <em>tu es</em> and <em>il est</em> sound alike but have different spellings. The accent in <em>êtes</em> matters.</p>'+
   '<div class="etTableWrap"><table class="etTable"><thead><tr><th>French</th><th>English</th><th>Who?</th><th>Hear</th></tr></thead><tbody>'+
   forms.map(f=>'<tr><td><b>'+esc(f.fr)+'</b></td><td>'+esc(f.en)+'</td><td>'+esc(f.qualifier||"—")+'</td><td><button type="button" class="etHear" data-et-hear="'+f.id+'">🔊</button></td></tr>').join("")+
   '</tbody></table></div><div id="etHeardCount" class="etHeardCount">0 of 8 heard</div>'+
   '<div class="etContrast"><strong>Look for the differences</strong><p>tu <b>es</b> / il <b>est</b> · je <b>suis</b> / nous <b>sommes</b> · vous <b>êtes</b></p>'+
   '<button type="button" class="secondary" id="etContrastHear">🔊 Hear the contrast</button>'+
   '<p><em>Tu</em> refers to one person. In this school sheet, <em>vous</em> is a group; outside school, <em>vous</em> can also politely address one person.</p></div>'
 )+
 panel("etListen",4,"Meaning → sound → recall",
   '<p class="tip">Look at the English cue. Say the French aloud. Then listen, reveal and compare.</p>'+
   '<div class="etActivity"><small>RECALL THE FRENCH</small><h4 id="etOralCue"></h4>'+
   '<div class="etActions"><button class="primary" id="etOralAudio">🔊 Listen</button><button class="secondary" id="etOralReveal">Reveal</button><button class="secondary" id="etOralNext">Next →</button></div>'+
   '<p id="etOralAnswer" class="etModel" aria-live="polite"></p></div>'+
   '<div class="etActivity"><small>WHICH VERB GOES WITH THE PRONOUN?</small><h4 id="etChooseCue"></h4><div id="etChooseOptions" class="etActions"></div>'+
   '<p id="etChooseFeedback" class="feedback" aria-live="polite"></p><button type="button" class="secondary" id="etChooseNext">New subject →</button></div>'
 )+
 panel("etWrite",5,"Spell the whole form yourself",
   '<p class="tip">No model at first. The pronoun is part of the answer, and the accent in <em>êtes</em> counts. Say the answer before writing it.</p>'+
   '<div class="etActivity"><small>ENGLISH → FRENCH</small><h4 id="etWriteCue"></h4>'+
   '<div class="etActions"><button type="button" id="etType" class="secondary etActive">⌨️ Type</button><button type="button" id="etPencil" class="secondary">✏️ Apple Pencil</button></div>'+
   '<p id="etPencilHelp" class="tip hidden">Use Scribble and the Français keyboard on iPad (choose it using 🌐). Confirm the recognised text before marking any handwriting mistake.</p>'+
   '<textarea id="etWriteAnswer" rows="2" lang="fr-FR" spellcheck="false" autocapitalize="none" placeholder="Write the complete French phrase"></textarea>'+
   '<div class="etActions"><button type="button" id="etWriteCheck" class="primary">Check spelling</button><button type="button" id="etWriteAudio" class="secondary">🔊 Model</button><button type="button" id="etWriteNext" class="secondary">Another form →</button></div>'+
   '<p id="etWriteFeedback" class="feedback" aria-live="polite"></p></div>'
 )+
 panel("etTest",6,"Practice the exact 5 + 5 test structure",
   '<p class="tip">Five questions English → French and five French → English. Every form on the reference sheet appears at least once. This is an <strong>InClass mock</strong>, not the teacher’s actual questions.</p>'+
   '<div class="etActivity"><button type="button" id="etStartMock" class="primary">Start 10-question test</button><div id="etMockArea"></div></div>'+
   '<div id="etTestHistory" class="etTestHistory"></div>'
 )+
 panel("etConnect",7,"Optional: reuse earlier French learning",
   '<p class="tip">You previously learned <em>avoir</em> (have), animals, colours and opinions. Now reuse those building blocks with <em>être</em> (be).</p>'+
   '<div class="etBridges"><div><span>AVOIR · HAVE</span><b>J’ai un chien noir.</b><small>I have a black dog.</small></div>'+
   '<div><span>ÊTRE · BE</span><b>Le chien est noir.</b><small>The dog is black.</small></div>'+
   '<div><span>OPINION · LIKE</span><b>J’aime les chiens.</b><small>I like dogs.</small></div></div>'+
   '<p class="tip">These sentences contain familiar words but do different jobs. A new combination checks whether you understand the grammar, not whether you recognise an old example.</p>'+
   '<div class="etBuildChoices"><label>Animal<select id="etAnimal">'+w.animalLinks.map(a=>'<option value="'+a.id+'">'+esc(a.en)+'</option>').join("")+'</select></label>'+
   '<label>Description<select id="etAdjective">'+w.descriptions.map(a=>'<option value="'+a.id+'">'+esc(a.en)+'</option>').join("")+'</select></label>'+
   '<label>How many?<select id="etPlural"><option value="one">One</option><option value="many">Several</option></select></label></div>'+
   '<div class="etActivity"><small>BUILD A NEW SENTENCE</small><h4 id="etBuildCue"></h4><input lang="fr-FR" id="etBuildAnswer" autocapitalize="none" spellcheck="false" placeholder="Write French here">'+
   '<div class="etActions"><button type="button" class="primary" id="etBuildCheck">Check</button><button type="button" class="secondary" id="etBuildHear">🔊 Listen</button><button type="button" class="secondary" id="etBuildNext">New combination →</button></div>'+
   '<p id="etBuildFeedback" class="feedback" aria-live="polite"></p></div>'+
   '<div class="etPrior"><strong>Earlier French lessons</strong><p>Open the original without losing its progress.</p>'+
   w.priorPacks.map(id=>{const p=(window.INCLASS_WEEKS||[]).find(x=>x.id===id);return p?'<button type="button" class="secondary" data-et-prior="'+esc(id)+'">'+esc(p.title)+' →</button>':"";}).join("")+
   '</div>'
 );

 // Conceptual understanding has its own counter and analytics scope.
 const conceptCount=()=>QUESTIONS.filter(q=>(getProgress().etreConceptMastery||{})[q.id]).length;
 function refreshConcepts(){el("etConceptCount").textContent=conceptCount()+"/5 secure";}
 document.querySelectorAll("[data-et-concept]").forEach(card=>{
  const q=QUESTIONS.find(x=>x.id===card.dataset.etConcept),buttons=Array.from(card.querySelectorAll("[data-et-answer]")),feedback=card.querySelector("[data-et-feedback]");
  const markMastered=()=>{
   if(!(getProgress().etreConceptMastery||{})[q.id])return;
   buttons.forEach(b=>{b.disabled=true;b.classList.toggle("is-correct",Number(b.dataset.etAnswer)===q.right);});
   feedback.className="feedback good";feedback.textContent="Understood ✓ "+q.why;
  };
  markMastered();
  buttons.forEach(b=>{
   b.onclick=()=>{
    if(b.disabled)return;
    const answer=Number(b.dataset.etAnswer),ok=answer===q.right;
    const p=getProgress();p.etreConceptAttempts=(p.etreConceptAttempts||0)+1;
    if(ok){p.etreConceptMastery=p.etreConceptMastery||{};p.etreConceptMastery[q.id]=true;}
    else{p.etreConceptMisses=p.etreConceptMisses||{};p.etreConceptMisses[q.id]=(p.etreConceptMisses[q.id]||0)+1;}
    saveProgress(p);record("etre-concept",q.id,ok,"understanding",{response:q.answers[answer],expected:q.answers[q.right]});
    feedback.className="feedback "+(ok?"good":"try");feedback.textContent=ok?q.why:q.hint+" Try again.";
    if(ok)markMastered();else b.classList.add("is-tried");
    refreshConcepts();renderHistory();
   };
  });
 });
 refreshConcepts();
 document.querySelectorAll("[data-et-time]").forEach(b=>{
  b.onclick=()=>{
   const t=TIMES.find(x=>x.id===b.dataset.etTime);
   document.querySelectorAll("[data-et-time]").forEach(x=>{x.classList.toggle("etSelected",x===b);x.setAttribute("aria-pressed",String(x===b));});
   el("etTimeWhy").textContent=t.why;speak(t.french,"fr-FR");
  };
 });
 function hear(f){
  speak(cap(f.fr),"fr-FR");
  const p=getProgress();p.etreHeard=p.etreHeard||{};
  if(!p.etreHeard[f.id]){p.etreHeard[f.id]=true;saveProgress(p);}
  el("etHeardCount").textContent=Object.keys(p.etreHeard).length+" of 8 heard";
 }
 el("etHeardCount").textContent=Object.keys(getProgress().etreHeard||{}).length+" of 8 heard";
 document.querySelectorAll("[data-et-hear]").forEach(b=>{b.onclick=()=>hear(byId(b.dataset.etHear));});
 el("etContrastHear").onclick=()=>speak("Tu es. Il est. Je suis. Nous sommes. Vous êtes. Ils sont.","fr-FR");

 const oral=mix(forms);let oralIndex=0;
 const oralForm=()=>oral[oralIndex%8];
 function renderOral(){const f=oralForm();el("etOralCue").textContent=cap(f.en)+(f.qualifier?" ("+f.qualifier+")":"");el("etOralAnswer").textContent="";}
 el("etOralAudio").onclick=()=>hear(oralForm());
 el("etOralReveal").onclick=()=>{el("etOralAnswer").textContent=cap(oralForm().fr);};
 el("etOralNext").onclick=()=>{oralIndex++;renderOral();};
 renderOral();

 const choose=mix(forms);let chooseIndex=0,choiceDone=false;
 function renderChoice(){
  const f=choose[chooseIndex%8];choiceDone=false;
  el("etChooseCue").textContent="Which verb goes with "+f.pronoun+"?";
  const wrong=["suis","es","est","sommes","êtes","sont"].filter(x=>x!==f.verb);
  const opts=mix([f.verb,...mix(wrong).slice(0,3)]);
  if((f.verb==="es"||f.verb==="est")&&!opts.includes(f.verb==="es"?"est":"es"))opts[opts.findIndex(x=>x!==f.verb)]=f.verb==="es"?"est":"es";
  el("etChooseOptions").innerHTML=mix(opts).map(x=>'<button type="button" class="secondary" data-et-option="'+esc(x)+'">'+esc(x)+'</button>').join("");
  el("etChooseFeedback").textContent="";
  el("etChooseOptions").querySelectorAll("[data-et-option]").forEach(b=>{
   b.onclick=()=>{
    if(choiceDone)return;choiceDone=true;
    const ok=b.dataset.etOption===f.verb;
    record("etre-choose",f.id,ok,"required",{response:b.dataset.etOption,expected:f.verb});
    const p=getProgress();p.etreRecognition=(p.etreRecognition||0)+1;if(ok)p.etreRecognitionCorrect=(p.etreRecognitionCorrect||0)+1;saveProgress(p);
    el("etChooseFeedback").textContent=ok?"Correct ✓ "+cap(f.fr):"Check the subject. "+f.pronoun+" needs "+f.verb+".";
    el("etChooseFeedback").className="feedback "+(ok?"good":"try");
    el("etChooseOptions").querySelectorAll("button").forEach(x=>x.disabled=true);
   };
  });
 }
 el("etChooseNext").onclick=()=>{chooseIndex++;renderChoice();};renderChoice();

 const spell=mix(forms);let spellIndex=0,spellMode="type",spellFinished=false;
 const currentSpell=()=>spell[spellIndex%8];
 function showSpell(){const f=currentSpell();el("etWriteCue").textContent=cap(f.en)+(f.qualifier?" ("+f.qualifier+")":"");el("etWriteAnswer").value="";el("etWriteFeedback").textContent="";spellFinished=false;el("etWriteCheck").disabled=false;}
 el("etType").onclick=()=>setMode("type");el("etPencil").onclick=()=>setMode("pencil");
 function setMode(mode){
  spellMode=mode;el("etType").classList.toggle("etActive",mode==="type");
  el("etPencil").classList.toggle("etActive",mode==="pencil");
  el("etPencilHelp").classList.toggle("hidden",mode!=="pencil");
  el("etWriteAnswer").classList.toggle("etPencilLines",mode==="pencil");el("etWriteAnswer").focus();
 }
 el("etWriteAudio").onclick=()=>hear(currentSpell());
 el("etWriteNext").onclick=()=>{spellIndex++;showSpell();};
 el("etWriteCheck").onclick=()=>{
  if(spellFinished)return;
  const f=currentSpell(),answer=el("etWriteAnswer").value.trim();
  if(!answer){el("etWriteFeedback").textContent="Write an answer first.";return;}
  const ok=clean(answer)===clean(f.fr);
  if(spellMode==="pencil"&&!ok){
   el("etWriteFeedback").textContent="iPad read: '"+answer+"'. Correct the transcription if Scribble got it wrong. Model: "+cap(f.fr)+". This attempt is not counted.";
   el("etWriteFeedback").className="feedback try";return;
  }
  const p=getProgress();p.etreSpellingAttempts=(p.etreSpellingAttempts||0)+1;if(ok)p.etreSpellingCorrect=(p.etreSpellingCorrect||0)+1;saveProgress(p);
  record("etre-spell",f.id,ok,"required",{response:answer,expected:f.fr,inputMode:spellMode});
  el("etWriteFeedback").textContent=ok?"Correct ✓ "+cap(f.fr):"Compare with "+cap(f.fr)+". Check the subject, verb and accents.";
  el("etWriteFeedback").className="feedback "+(ok?"good":"try");
  if(ok){spellFinished=true;el("etWriteCheck").disabled=true;}
 };
 showSpell();

 // Five of eight entries English→French, and the remaining three + two repeated in reverse.
 // Exactly 5+5, all eight are included, and English answers accept shared meanings.
 let test=null;
 function makeQuestions(){
  const all=mix(forms);
  return [
   ...all.slice(0,5).map(f=>({direction:"e2f",f})),
   ...mix(all.slice(5).concat(mix(all.slice(0,5)).slice(0,2))).map(f=>({direction:"f2e",f}))
  ];
 }
 function renderHistory(){
  const p=getProgress(),h=p.etreTestHistory||[],last=h[h.length-1],understood=conceptCount();
  el("etTestHistory").innerHTML="<strong>Parent review · "+esc(state.learner)+"</strong>"+
   "<p>Concepts understood: "+understood+"/5 · Tests: "+h.length+" · Best: "+(typeof p.etreBestTest==="number"?p.etreBestTest+"/10":"not tested")+"</p>"+
   (last?"<p>Latest: "+last.score+"/10 · English→French: "+last.e2f+"/5 · French→English: "+last.f2e+"/5</p>"+
    (last.missed.length?"<p>Revisit: "+last.missed.map(x=>esc(x.form)).join(", ")+"</p>":"<p>All correct ✓</p>"):
    "<p>No ten-question test taken yet.</p>")+
   "<small>Understanding and unseen transfer are recorded independently from the school-style test.</small>";
 }
 function renderTest(){
  if(!test)return;
  if(test.index===10){markTest();return;}
  const i=test.index,q=test.questions[i],english=q.direction==="e2f";
  const prompt=english?cap(q.f.en)+(q.f.qualifier?" ("+q.f.qualifier+")":""):cap(q.f.fr);
  el("etMockArea").innerHTML='<div class="etTestQ"><small>QUESTION '+(i+1)+' OF 10 · '+(english?"ENGLISH → FRENCH":"FRENCH → ENGLISH")+'</small>'+
   '<h4>'+esc(prompt)+'</h4><form id="etTestForm"><label for="etTestAnswer">Your answer</label>'+
   '<input id="etTestAnswer" '+(english?'lang="fr-FR"':'lang="en-GB"')+' autocomplete="off" spellcheck="false" value="'+esc(test.answers[i]||"")+'">'+
   '<div class="etActions"><button id="etBack" type="button" class="secondary"'+(i===0?" disabled":"")+'>← Back</button>'+
   '<button class="primary" type="submit">'+(i===9?"Mark all ten":"Save & next →")+'</button></div></form>'+
   '<p class="tip">No hints or marks until the whole test ends.</p></div>';
  function save(){test.answers[i]=el("etTestAnswer").value.trim();}
  el("etBack").onclick=()=>{save();test.index--;renderTest();};
  el("etTestForm").onsubmit=e=>{e.preventDefault();save();test.index++;renderTest();};
  el("etTestAnswer").focus();
 }
 function markTest(){
  if(test.submitted)return;test.submitted=true;
  const details=test.questions.map((q,i)=>{
   const expected=q.direction==="e2f"?q.f.fr:q.f.en,response=test.answers[i]||"";
   return {id:q.f.id,form:q.f.fr,direction:q.direction,expected,response,correct:clean(expected)===clean(response)};
  });
  const e2f=details.filter(d=>d.direction==="e2f"&&d.correct).length;
  const f2e=details.filter(d=>d.direction==="f2e"&&d.correct).length;
  const missed=details.filter(d=>!d.correct),score=e2f+f2e;
  const p=getProgress();p.etreTestsCompleted=(p.etreTestsCompleted||0)+1;
  p.etreBestTest=Math.max(p.etreBestTest||0,score);
  p.etreTestHistory=(p.etreTestHistory||[]).concat([{at:new Date().toISOString(),score,e2f,f2e,missed:missed.map(d=>({id:d.id,form:d.form,direction:d.direction,response:d.response,expected:d.expected}))}]).slice(-20);
  saveProgress(p);
  details.forEach(d=>record("etre-school-mock",d.id,d.correct,"required",{response:d.response,expected:d.expected,direction:d.direction,assessment:"ten-5-plus-5"}));
  el("etMockArea").innerHTML='<div class="etResult"><strong>'+score+'/10</strong><p>English→French: '+e2f+'/5 · French→English: '+f2e+'/5</p>'+
   '<div class="etReviewRows">'+details.map((d,i)=>'<div class="'+(d.correct?"is-right":"is-wrong")+'"><b>'+(d.correct?"✓ ":"✗ ")+(i+1)+'. '+esc(d.form)+'</b><span>Your answer: '+esc(d.response||"(blank)")+'</span><span>Expected: '+esc(d.expected)+'</span></div>').join("")+'</div>'+
   '<button id="etAgain" class="primary" type="button">Try a new test</button></div>';
  el("etAgain").onclick=startTest;renderHistory();
 }
 function startTest(){test={questions:makeQuestions(),answers:Array(10).fill(""),index:0,submitted:false};el("etStartMock").classList.add("hidden");renderTest();}
 el("etStartMock").onclick=startTest;renderHistory();

 // Unseen animal sentence: subject + est/sont + correctly agreed adjective.
 const nouns={chien:["dog","dogs"],chat:["cat","cats"],lapin:["rabbit","rabbits"],souris:["mouse","mice"]};
 function model(){
  const a=w.animalLinks.find(x=>x.id===el("etAnimal").value),d=w.descriptions.find(x=>x.id===el("etAdjective").value);
  const plural=el("etPlural").value==="many",adj=(a.gender==="f"?d.f:d.m)+(plural?"s":"");
  const fr=cap(plural?a.plural:(a.gender==="f"?"la ":"le ")+a.noun)+" "+(plural?"sont":"est")+" "+adj+".";
  const en="The "+nouns[a.id][plural?1:0]+" "+(plural?"are":"is")+" "+d.en+".";
  return {fr,en,key:a.id+"/"+d.id+"/"+(plural?"plural":"singular")};
 }
 function showBuilder(){el("etBuildCue").textContent=model().en;el("etBuildAnswer").value="";el("etBuildFeedback").textContent="";}
 ["etAnimal","etAdjective","etPlural"].forEach(id=>{el(id).onchange=showBuilder;});
 el("etBuildNext").onclick=()=>{
  el("etAnimal").value=mix(w.animalLinks)[0].id;el("etAdjective").value=mix(w.descriptions)[0].id;
  el("etPlural").value=Math.random()>.5?"one":"many";showBuilder();
 };
 el("etBuildHear").onclick=()=>speak(model().fr,"fr-FR");
 el("etBuildCheck").onclick=()=>{
  const target=model(),response=el("etBuildAnswer").value.trim(),ok=clean(response)===clean(target.fr);
  const p=getProgress();p.etreTransferAttempts=(p.etreTransferAttempts||0)+1;if(ok)p.etreTransferCorrect=(p.etreTransferCorrect||0)+1;saveProgress(p);
  record("etre-unseen",target.key,ok,"extension",{response,expected:target.fr});
  el("etBuildFeedback").textContent=ok?"Bravo ✓ You matched the subject, verb and adjective.":"Compare with "+target.fr+" Notice est vs sont and adjective agreement.";
  el("etBuildFeedback").className="feedback "+(ok?"good":"try");
 };
 el("etAnimal").value=w.animalLinks[0].id;el("etAdjective").value=w.descriptions[0].id;el("etPlural").value="one";showBuilder();
 document.querySelectorAll("[data-et-prior]").forEach(b=>{b.onclick=()=>{
  const prior=(window.INCLASS_WEEKS||[]).find(x=>x.id===b.dataset.etPrior);
  if(!prior)return;
  el("subjectSelect").value=prior.subject;populateWeeks(prior.id);el("weekSelect").value=prior.id;
  state.week=prior;localStorage.setItem("inclass:lastWeek",prior.id);renderWeek();window.scrollTo({top:0,behavior:"smooth"});
 };});
 renderProgress();
}
window.renderFrench=function(){
 if(state.week&&state.week.etreHomework){
  if(typeof window.InClassPronunciationCleanup==="function")window.InClassPronunciationCleanup();
  return renderEtre();
 }
 return previousFrench();
};
})();