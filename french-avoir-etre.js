(()=>{
"use strict";
// New homework extension: overlays no older French renderer, pack or learner data.
const previousFrench=window.renderFrench;
const $=id=>document.getElementById(id);
const escape=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=s=>String(s??"").normalize("NFC").trim().toLocaleLowerCase("fr").replace(/[’‘]/g,"'").replace(/[.!?]+$/,"").trim();
const copy=x=>JSON.parse(JSON.stringify(x));
const FOUNDATIONS=[
 {id:"meaning",ask:"You want to say 'she has a dog'. Which meaning must the verb express?",options:["Something she has","What she is like","A future event"],answer:0,
  why:"Avoir means to have. A dog is something she has, so elle a un chien.",
  hint:"Is the sentence about owning/having something or describing what she is?"},
 {id:"form",ask:"What changes between 'she has a dog' and 'we have a dog'?",options:["Only the dog","The subject and the form of avoir","The tense changes to past"],answer:1,
  why:"The meaning stays 'have', but the subject changes from elle to nous, so a becomes avons.",
  hint:"Keep the idea of having; change WHO has it."},
 {id:"no-shortcut",ask:"Which rule is reliable for choosing avoir or être?",options:["Use avoir whenever a noun follows","Use être whenever a noun follows","Decide the meaning of the sentence first"],answer:2,
  why:"Choose by meaning. 'Elle a un chien' uses avoir, but 'Elle est professeur' uses être even though a noun follows.",
  hint:"A noun or adjective can be a clue, but there are exceptions. What does the whole sentence mean?"},
 {id:"compare",ask:"Which is the correct French for 'He is intelligent'?",options:["Il a intelligent","Il est intelligent","Il ont intelligent"],answer:1,
  why:"Intelligent describes him, so use être. Il takes est.",
  hint:"Being intelligent is a description, not something he owns."},
 {id:"transfer",ask:"You haven't seen this exact sentence: 'Nous ___ heureux' (We are happy). What goes in the blank?",options:["avons","sommes","ont"],answer:1,
  why:"Heureux describes what we are like. Use être; with nous, the form is sommes.",
  hint:"Use the two decisions: have or be? Then which subject? 'Nous' means we."}
];
const TIMES=[
 {id:"past",name:"Past",icon:"↶",examples:["j'avais","j'étais"],en:["I had","I was"],why:"Past describes an earlier time. French has several ways to describe the past."},
 {id:"present",name:"Present",icon:"◎",examples:["j'ai","je suis"],en:["I have","I am"],why:"Present means now or generally true. All seven worksheet blanks are in the present tense."},
 {id:"future",name:"Future",icon:"➜",examples:["j'aurai","je serai"],en:["I will have","I will be"],why:"Future describes what will be true later. You don't need to learn these forms for Friday."}
];
function render(){
 const w=state.week;
 if(!w||!w.avoirEtreHomework)return;
 const q=w.questions;
 const record=(activity,item,correct,scope,meta={})=>
  recordLearningAttempt(activity,item,correct,Object.assign({scope:scope||"required"},meta));
 const save=fn=>{const p=getProgress();fn(p);saveProgress(p);return p;};
 const voice=(text)=>speak(text,"fr-FR");
 const interaction=(kind,detail)=>window.InClassPrivateReview?.interaction(kind,{packId:w.id,learnerId:state.learner,...detail});
 setNav([["aeSchool","School task"],["aeRule","How to choose"],["aeTable","Forms"],["aeWhy","Understand"],["aeWork","Seven school blanks"],["aePractice","New examples"],["aeExtend","Connections"]]);
 const ref=(items,verb)=>{
   return '<div class="aeRefCol"><strong>'+escape(verb)+'</strong><span>'+(verb==="avoir"?"to have":"to be")+'</span>'+
    items.map((x,i)=>'<div class="aeForm"><span>'+escape(x.full)+'</span><button type="button" class="aeAudio" data-ae-say="'+escape(x.full)+'" aria-label="Hear '+escape(x.full)+'">🔊</button></div>').join("")+'</div>';
 };
 const conceptBox=c=>'<div class="aeConcept" data-ae-concept="'+c.id+'"><strong>'+escape(c.ask)+'</strong>'+
    '<div class="aeChoices">'+c.options.map((x,i)=>'<button type="button" class="secondary" data-ae-choice="'+i+'">'+escape(x)+'</button>').join("")+'</div>'+
    '<p class="feedback" data-ae-feedback aria-live="polite"></p></div>';
 const tenseCard=t=>'<button class="aeTenseCard'+(t.id==="present"?" aeCurrent aeSelected":"")+'" type="button" data-ae-tense="'+t.id+'" aria-pressed="'+(t.id==="present")+'">'+
    '<span class="aeTenseIcon">'+t.icon+'</span><strong>'+t.name+'</strong>'+
    '<span>'+t.en[0]+'</span><small lang="fr-FR">'+t.examples[0]+'</small>'+
    '<span>'+t.en[1]+'</span><small lang="fr-FR">'+t.examples[1]+'</small></button>';
 const exactSent=x=>escape(x.before)+' <span class="aeGap">________</span> '+escape(x.after);
 $("lessonRoot").innerHTML=
 '<section class="aeIntro" id="aeSchool"><p class="eyebrow">MONSIEUR BLOOM · YEAR 5 FRENCH · 7 DECEMBER 2026</p>'+
 '<h3>To have or to be?</h3><p>Which verb belongs in each sentence — <strong>avoir</strong> or <strong>être</strong>? Then choose its form to match the pronoun.</p>'+
 '<div class="aeDetails"><span>School deadline · Fri 11 Dec, 08:30</span><span>7 original questions · worksheet in exercise book</span></div>'+
 '<p><strong>School requirement:</strong> Complete sentences 1–7 on the sheet stuck in your French exercise book. Use the two reference tables at the top, as Monsieur Bloom instructed. InClass is extra help — completing it does <em>not</em> hand in your Teams homework.</p>'+
 '<details><summary>Show Monsieur Bloom’s instructions</summary><p>'+escape(w.sourceInstruction)+'</p><small>'+escape(w.source)+'</small></details></section>'+
 panel("aeRule",1,"Two decisions — meaning first, spelling second",
  '<div class="aeTwoSteps"><div><span class="aeStepNumber">1</span><strong>What does it mean?</strong>'+
   '<p><em>Avoir</em> means <strong>to have</strong> — for something someone has or a relationship, like <em>she has a sister</em>.</p>'+
   '<p><em>Être</em> means <strong>to be</strong> — for what someone is like or what someone is, like <em>he is intelligent</em>.</p></div>'+
   '<div><span class="aeStepNumber">2</span><strong>Who is the subject?</strong>'+
   '<p>Choose the verb form that matches the person: <strong>je, tu, il, elle, nous, vous, ils, elles</strong>.</p>'+
   '<p>For example: <em>tu as</em> = you have, but <em>tu es</em> = you are.</p></div></div>'+
  '<div class="aeWorked"><strong>Worked example (not from the school sheet)</strong><p><em>Tu ___ un chat.</em> → You <strong>have</strong> a cat. So choose <strong>avoir</strong>. For <strong>tu</strong>, it becomes <strong>as</strong>.</p>'+
   '<p><em>Tu ___ content.</em> → You <strong>are</strong> happy. So choose <strong>être</strong>. For <strong>tu</strong>, it becomes <strong>es</strong>.</p></div>'+
  '<p class="aeCaution">A noun after the gap is <em>not</em> an infallible rule. For example, <strong>elle est professeur</strong> means she is a teacher, but uses être. Always check the meaning first.</p>'
 )+
 panel("aeTable",2,"All the forms — from your last two French lessons",
  '<p class="tip">These are the same two present-tense verbs you previously learnt, now side by side. Tap a phrase to hear it, then cover the table and try from memory.</p>'+
  '<div class="aeReferences">'+ref(w.reference.avoir,"avoir")+ref(w.reference.etre,"être")+'</div>'+
  '<div class="aeSoundNotes"><strong>Watch the spellings:</strong> <em>tu as</em> and <em>il a</em> sound similar, as do <em>tu es</em> and <em>il est</em>. <em>Vous êtes</em> has an accent. The subject tells you which form to write.</div>'
 )+
 panel("aeWhy",3,"Understand why these choices work",
  '<p class="tip">A <strong>verb</strong> expresses an action or a state. A <strong>form</strong> is a version chosen to fit its <strong>subject</strong>. Using the right form is called <strong>conjugation</strong>. Tap a term below if you need a refresher.</p>'+
  '<div class="aeGlossary">'+w.terms.map(x=>'<details><summary>'+escape(x.term)+'</summary><p>'+escape(x.meaning)+'</p></details>').join("")+'</div>'+
  '<p class="tip">The verbs can also change with time. These three time ideas are called <strong>past, present and future</strong>.</p>'+
  '<div class="aeTimeline"><div class="aeTimelineCards">'+TIMES.map(tenseCard).join("")+'</div>'+
  '<p class="aeTimeNote" id="aeTimeNote">'+escape(TIMES[1].why)+'</p>'+
  '<p class="aeTimeSmall">French has more than one past tense. This is just a first map; Friday’s work uses the present only. Tap the cards to compare audio.</p></div>'+
  '<div class="aeCheckHead"><strong>Concept questions</strong><span id="aeConceptCount">0/5 understood</span></div>'+
  FOUNDATIONS.map(conceptBox).join("")
 )+
 panel("aeWork",4,"Complete the seven school sentences",
  '<p class="tip"><strong>Required school work:</strong> These are the seven numbered sentences on the sheet in Sai’s book, in exactly the same order. Fill only the missing verb form. Using the reference tables above is allowed.</p>'+
  '<div class="aeModeBar"><button type="button" id="aeModeType" class="secondary aeActive">⌨️ Type</button><button type="button" id="aeModePencil" class="secondary">✏️ Apple Pencil</button>'+
  '<p id="aePencilInfo" class="aePencilInfo hidden">For iPad Scribble, select the French keyboard using 🌐. Before marking, check and confirm the handwriting transcription so a recognition error is not treated as a French mistake.</p></div>'+
  '<div class="aeSchoolRows">'+q.map(x=>'<div class="aeSchoolRow"><span class="aeIndex">'+x.n+'.</span>'+
  '<label for="aeSchool'+x.n+'">'+escape(x.before)+' <input id="aeSchool'+x.n+'" data-ae-input="'+x.n+'" lang="fr-FR" spellcheck="false" autocapitalize="none" autocorrect="off" autocomplete="off" aria-label="Verb for sentence '+x.n+'" /> '+escape(x.after)+'</label>'+
  '<span class="aeItemFeedback" id="aeItemFeedback'+x.n+'" aria-live="polite"></span></div>').join("")+'</div>'+
  '<div class="aeSchoolActions"><button type="button" class="primary" id="aeMarkAll">Mark my seven answers</button><button type="button" class="secondary" id="aeFresh">New attempt</button></div>'+
  '<p class="aeTranscription hidden" id="aeTranscription" aria-live="polite"></p>'+
  '<div class="aeSchoolResult" id="aeSchoolResult" aria-live="polite"></div>'+
  '<p class="aeSchoolReminder"><strong>Before Friday:</strong> Copy the correct forms into the <em>original sheet in your exercise book</em>, and follow the school’s hand-in instructions. InClass cannot submit this on Teams.</p>'+
  '<label class="aeBookCheck"><input id="aeBookDone" type="checkbox"/> I have completed the original sheet in my exercise book (local reminder, not Teams submission).</label>'
 )+
 panel("aePractice",5,"Try different examples — use the same two decisions",
  '<p class="tip">This practice mixes animal and description words you already know with new combinations. It changes according to mistakes rather than simply replaying the same sentence.</p>'+
  '<div class="aePracticeCard"><div class="aeCaps">NEW EXAMPLE · UNDERSTANDING + RETRIEVAL</div>'+
  '<h4 id="aePracticeCue"></h4><div class="aeActions"><button type="button" class="secondary" id="aePracticeHear">🔊 Hear sentence</button>'+
  '<button type="button" class="secondary" id="aePracticeHint">Why this verb?</button></div>'+
  '<div class="aeChoices" id="aePracticeVerb"><button type="button" class="secondary" data-ae-verb="avoir">avoir · to have</button>'+
  '<button type="button" class="secondary" data-ae-verb="être">être · to be</button></div>'+
  '<input id="aePracticeAnswer" placeholder="Write the missing form" lang="fr-FR" spellcheck="false" autocapitalize="none"/>'+
  '<div class="aeActions"><button type="button" class="primary" id="aePracticeCheck">Check both decisions</button><button type="button" class="secondary" id="aePracticeNext">Another sentence →</button></div>'+
  '<p id="aePracticeFeedback" class="feedback" aria-live="polite"></p></div>'
 )+
 panel("aeExtend",6,"Optional: make three connected sentences",
  '<p class="tip">Backward connections: pets and colours → avoir → être → opinions. Forward connection: using the same words in new contexts prepares you for longer conversations. This is <strong>not</strong> additional school homework.</p>'+
  '<div class="aeStories"><div><small>Earlier · possession</small><strong>J’ai un chien.</strong><span>I have a dog.</span></div>'+
  '<div><small>Now · description</small><strong>Le chien est noir.</strong><span>The dog is black.</span></div>'+
  '<div><small>Earlier · opinion</small><strong>J’aime les chiens.</strong><span>I like dogs.</span></div></div>'+
  '<label for="aeStoryDraft">Create your own THREE sentences using a different animal: one with <em>avoir</em>, one with <em>être</em>, one with an opinion.</label>'+
  '<textarea id="aeStoryDraft" rows="4" lang="fr-FR" placeholder="Write three original sentences…"></textarea>'+
  '<div class="aeActions"><button id="aeStorySave" type="button" class="secondary">Save for parent review</button><button id="aeStoryAudio" type="button" class="secondary">🔊 Hear what I wrote</button></div>'+
  '<p id="aeStoryFeedback" class="feedback" aria-live="polite"></p>'+
  '<div class="aeHistory" id="aeHistory"></div>'
 );

 // All concept checks are saved separately from the seven school answers.
 const mastered=()=>FOUNDATIONS.filter(c=>(getProgress().aeConceptMastery||{})[c.id]).length;
 const refreshConcept=()=>{$("aeConceptCount").textContent=mastered()+"/5 understood";};
 function refreshHistory(){
  const p=getProgress(),h=p.aeSchoolHistory||[],last=h[h.length-1];
  $("aeHistory").innerHTML='<strong>Parent review · '+escape(state.learner)+'</strong>'+
   '<p><strong>School first attempt:</strong> '+(last?last.score+'/7':'not attempted')+' · Attempts: '+h.length+
   ' · Best: '+(typeof p.aeBestScore==="number"?p.aeBestScore+'/7':'—')+'</p>'+
   '<p><strong>Understanding:</strong> '+mastered()+'/5 concepts · '+(p.aeConceptAttempts||0)+' concept attempts</p>'+
   '<p><strong>Optional unseen practice:</strong> '+(p.aeTransferCorrect||0)+'/'+(p.aeTransferAttempts||0)+' correct</p>'+
   (last&&last.mistakes.length?'<p><strong>Forms to revisit:</strong> '+last.mistakes.map(x=>escape(x.number+'. '+x.before+' → '+x.expected)).join(' · ')+'</p>':'')+
   (p.aeStoryDraft?'<p>Optional original story drafted; needs adult feedback (not automatically marked).</p>':'')+
   '<small>The school-sheet completion checkbox is only a local reminder. Paper assessment results remain separate from interactive results.</small>';
 }
 document.querySelectorAll("[data-ae-concept]").forEach(card=>{
  const c=FOUNDATIONS.find(x=>x.id===card.dataset.aeConcept);
  const buttons=Array.from(card.querySelectorAll("[data-ae-choice]"));
  const feedback=card.querySelector("[data-ae-feedback]");
  function setSecure(){
   if(!(getProgress().aeConceptMastery||{})[c.id])return;
   buttons.forEach(b=>{b.disabled=true;b.classList.toggle("aeCorrect",Number(b.dataset.aeChoice)===c.answer);});
   feedback.className="feedback good";feedback.textContent="Understood ✓ "+c.why;
  }
  setSecure();
  let questionStarted=Date.now(),tries=0;
  buttons.forEach(b=>b.onclick=()=>{
   if(b.disabled)return;
   const answer=Number(b.dataset.aeChoice),ok=answer===c.answer;
   save(p=>{p.aeConceptAttempts=(p.aeConceptAttempts||0)+1;
    if(ok){p.aeConceptMastery=p.aeConceptMastery||{};p.aeConceptMastery[c.id]=true;}
    else{p.aeConceptMisses=p.aeConceptMisses||{};p.aeConceptMisses[c.id]=(p.aeConceptMisses[c.id]||0)+1;}});
   record("avoir-etre-concept",c.id,ok,"understanding",{question:c.ask,response:c.options[answer],expected:c.options[c.answer],durationMs:Date.now()-questionStarted,attemptNumber:++tries,hints:tries-1,feedback:ok?c.why:c.hint});
   feedback.className="feedback "+(ok?"good":"try");
   feedback.textContent=ok?c.why:c.hint+" Try again.";
   if(ok)setSecure();
   refreshConcept();refreshHistory();
  });
 });
 refreshConcept();
 document.querySelectorAll("[data-ae-tense]").forEach(b=>b.onclick=()=>{
  const t=TIMES.find(x=>x.id===b.dataset.aeTense);
  document.querySelectorAll("[data-ae-tense]").forEach(x=>{x.classList.toggle("aeSelected",x===b);x.setAttribute("aria-pressed",String(x===b));});
  $("aeTimeNote").textContent=t.why;
  voice(t.examples.join(". "));
 });
 document.querySelectorAll("[data-ae-say]").forEach(b=>b.onclick=()=>voice(b.dataset.aeSay));

 // School sheet: support correction and multiple attempts; score the first untouched
 // submission independently of any review or retry. School reference is allowed.
 let handedInMode="type",confirmed=false,marked=false;
 const fields=q.map(x=>$("aeSchool"+x.n));
 const drafts=new Map();let schoolRun=0;
 fields.forEach((field,i)=>{const x=q[i];field.addEventListener("focus",()=>{if(!drafts.has(x.n))drafts.set(x.n,{started:Date.now(),edits:[]});});field.addEventListener("change",()=>{const entry=drafts.get(x.n)||{started:Date.now(),edits:[]};const value=field.value.trim().slice(0,120);if(entry.edits.at(-1)!==value){entry.edits.push(value);if(entry.edits.length>12)entry.edits.splice(1,1);interaction("school-draft",{item:String(x.n),question:x.before+" ___ "+x.after,response:value,attemptNumber:schoolRun+1,elapsedMs:Date.now()-entry.started});}drafts.set(x.n,entry);});});
 function resetSchool(){
  q.forEach(x=>{$("aeSchool"+x.n).value="";$("aeItemFeedback"+x.n).textContent="";});
  confirmed=false;marked=false;schoolRun++;drafts.clear();
  $("aeMarkAll").disabled=false;
  $("aeMarkAll").textContent="Mark my seven answers";
  $("aeSchoolResult").innerHTML="";
  $("aeTranscription").textContent="";$("aeTranscription").classList.add("hidden");
 }
 function schoolMode(mode){
  handedInMode=mode;confirmed=false;
  $("aeModeType").classList.toggle("aeActive",mode==="type");
  $("aeModePencil").classList.toggle("aeActive",mode==="pencil");
  $("aePencilInfo").classList.toggle("hidden",mode!=="pencil");
  $("aeSchoolRows")?.classList.toggle("aePencilMode",mode==="pencil");
 }
 $("aeModeType").onclick=()=>schoolMode("type");$("aeModePencil").onclick=()=>schoolMode("pencil");
 function allInputs(){return q.map(x=>({x,answer:$("aeSchool"+x.n).value.trim()}));}
 $("aeMarkAll").onclick=()=>{
  if(marked)return;
  const inputs=allInputs();
  if(inputs.some(item=>!item.answer)){
   interaction("incomplete-submission",{filled:inputs.filter(item=>item.answer).length,total:7});
   $("aeSchoolResult").textContent="Fill all seven blanks before marking. You may use the two reference tables.";
   return;
  }
  if(handedInMode==="pencil"&&!confirmed){
   confirmed=true;
   $("aeTranscription").classList.remove("hidden");
   $("aeTranscription").textContent="Your iPad recognised: "+inputs.map(({x,answer})=>x.n+"="+answer).join(" · ")+". Correct any Scribble mistakes in the boxes before confirming.";
   $("aeMarkAll").textContent="Confirm transcription & mark";
   return;
  }
  marked=true;
  const answers=allInputs().map(({x,answer})=>({...x,response:answer,correct:norm(answer)===norm(x.answer)}));
  const score=answers.filter(a=>a.correct).length;
  save(p=>{p.aeBestScore=Math.max(p.aeBestScore||0,score);
   p.aeSchoolHistory=(p.aeSchoolHistory||[]).concat([{at:new Date().toISOString(),score,mode:handedInMode,
    results:answers.map(a=>({number:a.n,response:a.response,correct:a.correct,expected:a.answer})),
    mistakes:answers.filter(a=>!a.correct).map(a=>({number:a.n,before:a.before,response:a.response,expected:a.answer}))
   }]).slice(-25);
  });
  answers.forEach(a=>{
   record("avoir-etre-school",String(a.n),a.correct,"required",{question:a.before+" ___ "+a.after,response:a.response,expected:a.answer,inputMode:handedInMode,verb:a.verb,assessment:"school-7",attemptNumber:schoolRun+1,feedback:a.reason,durationMs:drafts.has(a.n)?Date.now()-drafts.get(a.n).started:null,committedDrafts:drafts.get(a.n)?.edits||[]});
   $("aeItemFeedback"+a.n).textContent=(a.correct?"✓ ":"✗ ")+a.answer+" · "+a.reason;
   $("aeItemFeedback"+a.n).className="aeItemFeedback "+(a.correct?"aeCorrectFeedback":"aeWrongFeedback");
  });
  $("aeSchoolResult").innerHTML='<div class="aeScore">'+score+'/7</div>'+
   '<p>'+(score===7?"All seven matched the school worksheet ✓":"Look at the explanations. The meaning decides the verb; the pronoun decides its form.")+'</p>'+
   '<p>First submission recorded. You can start a fresh attempt without overwriting this result.</p>';
  $("aeMarkAll").disabled=true;refreshHistory();renderProgress();
 };
 $("aeFresh").onclick=resetSchool;
 $("aeBookDone").checked=!!getProgress().aeBookCompleted;
 $("aeBookDone").onchange=()=>{save(p=>{p.aeBookCompleted=!!$("aeBookDone").checked;p.aeBookAt=p.aeBookCompleted?new Date().toISOString():null;});renderProgress();};

 // Lightweight adaptive selection: choose earlier misses first, then rotate
 // unseen/recently insecure exercises, not predetermined endless repeats.
 let practiceIndex=0,practiceVerb=null,practiceDone=false;
 function pickPractice(){
  const p=getProgress(),stats=p.aePracticeStats||{};
  const ordered=w.practiceTransfer.slice().sort((a,b)=>{
   const a1=stats[a.id]||{},b1=stats[b.id]||{};
   const aScore=(a1.correct||0)*2-(a1.wrong||0)*3+(a1.seen||0)*0.3;
   const bScore=(b1.correct||0)*2-(b1.wrong||0)*3+(b1.seen||0)*0.3;
   return aScore-bScore;
  });
  // Choose a low-mastery item; avoid immediate repeats when alternatives exist.
  return ordered.find(x=>x.id!==String(practiceIndex))||ordered[0];
 }
 let currentPractice=null,practiceStarted=0,practiceHints=0,practiceRevealed=false;
 function showPractice(){
  currentPractice=pickPractice();practiceStarted=Date.now();practiceHints=0;practiceRevealed=false;practiceIndex=currentPractice.id;practiceVerb=null;practiceDone=false;
  $("aePracticeCue").textContent=currentPractice.sentence;
  $("aePracticeAnswer").value="";$("aePracticeFeedback").textContent="";$("aePracticeCheck").disabled=false;
  document.querySelectorAll("[data-ae-verb]").forEach(x=>{x.classList.remove("aeActive");x.disabled=false;});
 }
 document.querySelectorAll("[data-ae-verb]").forEach(b=>b.onclick=()=>{
  if(practiceDone)return;practiceVerb=b.dataset.aeVerb;
  document.querySelectorAll("[data-ae-verb]").forEach(x=>x.classList.toggle("aeActive",x===b));
 });
 $("aePracticeHint").onclick=()=>{
  $("aePracticeFeedback").textContent="Ask: does it say what someone HAS, or what someone IS? Then match the pronoun to that verb’s table.";
  practiceHints++;interaction("hint",{item:currentPractice.id,question:currentPractice.sentence});
  save(p=>{p.aeHintsUsed=(p.aeHintsUsed||0)+1;});
 };
 $("aePracticeHear").onclick=()=>{practiceRevealed=true;interaction("answer-audio",{item:currentPractice.id,question:currentPractice.sentence});voice(currentPractice.sentence.replace("___",currentPractice.answer));};
 $("aePracticeCheck").onclick=()=>{
  if(practiceDone)return;
  if(!practiceVerb||!$("aePracticeAnswer").value.trim()){$("aePracticeFeedback").textContent="Choose avoir/être and write a verb form.";return;}
  const formCorrect=norm($("aePracticeAnswer").value)===norm(currentPractice.answer);
  const verbCorrect=practiceVerb===currentPractice.verb;
  const ok=formCorrect&&verbCorrect;
  save(p=>{p.aeTransferAttempts=(p.aeTransferAttempts||0)+1;if(ok)p.aeTransferCorrect=(p.aeTransferCorrect||0)+1;
   p.aePracticeStats=p.aePracticeStats||{};
   const stat=p.aePracticeStats[currentPractice.id]||(p.aePracticeStats[currentPractice.id]={correct:0,wrong:0,seen:0});
   stat.seen++;stat[ok?"correct":"wrong"]++;
  });
  record("avoir-etre-unseen",currentPractice.id,ok,"extension",{question:currentPractice.sentence,response:$("aePracticeAnswer").value,selectedVerb:practiceVerb,expected:currentPractice.answer,expectedVerb:currentPractice.verb,durationMs:Date.now()-practiceStarted,hints:practiceHints,answerRevealed:practiceRevealed,feedback:currentPractice.why});
  $("aePracticeFeedback").textContent=ok?"Correct ✓ "+currentPractice.why:
   "The correct answer is "+currentPractice.answer+" ("+currentPractice.verb+"). "+currentPractice.why;
  $("aePracticeFeedback").className="feedback "+(ok?"good":"try");
  practiceDone=true;$("aePracticeCheck").disabled=true;
  refreshHistory();
 };
 $("aePracticeNext").onclick=showPractice;
 showPractice();

 $("aeStoryDraft").value=getProgress().aeStoryDraft||"";
 $("aeStorySave").onclick=()=>{
  const draft=$("aeStoryDraft").value.trim();
  save(p=>{p.aeStoryDraft=draft;p.aeStoryDate=new Date().toISOString();});
  $("aeStoryFeedback").textContent=draft?"Draft saved for adult feedback — not automatically marked.":"Draft cleared.";
  refreshHistory();
 };
 $("aeStoryAudio").onclick=()=>{const sentence=$("aeStoryDraft").value.trim();if(sentence)voice(sentence);};
 refreshHistory();renderProgress();
}
window.renderFrench=function(){
 if(state.week&&state.week.avoirEtreHomework){
  if(typeof window.InClassPronunciationCleanup==="function")window.InClassPronunciationCleanup();
  return render();
 }
 return previousFrench();
};
})();