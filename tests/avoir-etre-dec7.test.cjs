/* InClass regression test: 7 December 2026 French avoir versus etre
 * Reuses the same DOM harness as the prior avoir lesson; no live child data.
 */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const index=read("index.html"),sw=read("sw.js");
assert(index.includes('data/2026-12-07-french-avoir-etre.js'));
assert(index.indexOf('src="french-avoir-etre.js"')>index.indexOf('src="french-etre.js"'));
assert(index.includes('href="french-avoir-etre.css"'));
assert(sw.includes("'./data/2026-12-07-french-avoir-etre.js'"));
assert(sw.includes("'./french-avoir-etre.js'"));
const packs={INCLASS_WEEKS:[],renderFrench(){throw Error("Old French renderer should not open this lesson");}};
vm.runInNewContext(read("data/2026-12-07-french-avoir-etre.js"),{window:packs});
const pack=packs.INCLASS_WEEKS[0];
assert.equal(pack.id,"2026-12-07-french-avoir-etre");
assert.equal(pack.dueAt,"2026-12-11T08:30:00Z");
assert.equal(pack.questions.length,7);
assert.equal(Array.from(pack.questions,x=>x.answer).join(","),"a,a,suis,avons,a,es,sont");
assert.equal(Array.from(pack.questions,x=>x.before+" "+x.after).join(" / "),"Elle un chien. / Il un ordinateur. / Je amusant. / Nous un oiseau. / Elle une soeur. / Tu intelligent. / Ils sportifs.");
const idMap=new Map();
const convertDataset=s=>s.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase());
const parseAttrs=src=>{
  const a={};let m;const re=/([a-zA-Z][\w-]*)\s*=\s*"([^"]*)"/g;
  while((m=re.exec(src)))a[m[1]]=m[2];
  // Support boolean HTML attributes such as data-av-concept-feedback.
  for (const match of src.matchAll(/\bdata-[\w-]+(?=\s|\/|$)/g)) {
    if (!Object.hasOwn(a,match[0])) a[match[0]]="";
  }
  return a;
};
class Node{
  constructor(tag,attrs={}){
    this.tagName=tag.toUpperCase();this.attributes={...attrs};this.id=attrs.id||null;
    this.dataset={};this.children=[];this.parent=null;this.textContent="";
    this.value="";this.disabled=false;this.onclick=null;this.className=attrs.class||"";this.listeners={};
    this.classList={
      add:name=>{this.className=[...new Set(this.className.split(/\s+/).concat(name))].filter(Boolean).join(" ");},
      remove:name=>{this.className=this.className.split(/\s+/).filter(x=>x&&x!==name).join(" ");},
      toggle:(name,force)=>{
        const has=this.className.split(/\s+/).includes(name);
        if(force===true||(!has&&force!==false)){this.classList.add(name);return true;}
        if(has)this.classList.remove(name);return false;
      },
      contains:name=>this.className.split(/\s+/).includes(name)
    };
    Object.entries(attrs).forEach(([k,v])=>{if(k.startsWith("data-"))this.dataset[convertDataset(k)]=v;});
    if(this.id)idMap.set(this.id,this);
  }
  setAttribute(k,v){this.attributes[k]=String(v);}
  getAttribute(k){return this.attributes[k]||null;}
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  dispatchEvent(event){for(const fn of this.listeners[event.type]||[])fn(event);}
  focus(){this.dispatchEvent({type:"focus"});}
  matches(sel){
    if(sel==="button")return this.tagName==="BUTTON";
    if(sel.startsWith("[")&&sel.endsWith("]"))return Object.hasOwn(this.attributes,sel.slice(1,-1));
    return false;
  }
  querySelectorAll(sel){
    const result=[];
    const walk=x=>{x.children.forEach(ch=>{if(ch.matches(sel))result.push(ch);walk(ch);});};
    walk(this);return result;
  }
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  set innerHTML(content){
    const forget=x=>{x.children.forEach(forget);if(x.id&&idMap.get(x.id)===x)idMap.delete(x.id);};
    this.children.forEach(forget);this.children=[];this._html=content;
    const stack=[this];
    const tags=/<(\/?)([a-zA-Z][\w-]*)([^>]*)>/g;
    const voidTags=new Set(["input","img","br","hr","meta","link"]);
    let m;
    while((m=tags.exec(content))){
      const tag=m[2].toLowerCase();
      if(m[1]==="/"){if(stack.length>1)stack.pop();continue;}
      const attrs=parseAttrs(m[3]);
      const node=new Node(tag,attrs);
      const parent=stack[stack.length-1];node.parent=parent;parent.children.push(node);
      if(!voidTags.has(tag)&&!m[3].trim().endsWith("/"))stack.push(node);
    }
  }
  get innerHTML(){return this._html||"";}
}
const lessonRoot=new Node("div",{id:"lessonRoot"});
const document={
  getElementById:id=>idMap.get(id)||null,
  querySelectorAll:sel=>lessonRoot.querySelectorAll(sel)
};
const $=id=>{const n=document.getElementById(id);assert(n,"Missing element "+id);return n;};

const state={week:pack,learner:"Sai"},clone=x=>JSON.parse(JSON.stringify(x));
let progress={},attempts=[],audio=[],steps=[],cleanups=0,interactions=[];
packs.InClassPrivateReview={interaction:(kind,detail)=>interactions.push({kind,...detail})};
packs.InClassPronunciationCleanup=()=>cleanups++;
const globals={
 window:packs,document,state,
 setNav:s=>steps=s,
 panel:(id,number,title,body)=>'<section id="'+id+'">'+body+'</section>',
 getProgress:()=>clone(progress),
 saveProgress:p=>{progress=clone(p)},
 recordLearningAttempt:(activity,item,correct,extra)=>attempts.push({activity,item,correct,extra}),
 speak:(text,lang)=>audio.push({text,lang}),
 renderProgress:()=>{}
};
vm.runInNewContext(read("french-avoir-etre.js"),globals);
packs.renderFrench();
assert.equal(cleanups,1);
assert.equal(steps.length,7);
assert.equal(document.querySelectorAll("[data-ae-concept]").length,5);
assert.equal(document.querySelectorAll("[data-ae-tense]").length,3);
assert.equal(document.querySelectorAll("[data-ae-say]").length,12);
assert.equal(document.querySelectorAll("[data-ae-input]").length,7);
assert.equal($("lessonRoot").innerHTML.includes("Elle"),true);
assert($("lessonRoot").innerHTML.includes("un ordinateur."));
assert($("lessonRoot").innerHTML.includes("une soeur."));
assert(!$("lessonRoot").innerHTML.includes("une sœur."));

const present=document.querySelectorAll("[data-ae-tense]").find(x=>x.dataset.aeTense==="present");
present.onclick();
assert.equal(audio.at(-1).lang,"fr-FR");
assert(audio.at(-1).text.includes("j'ai"));
assert(audio.at(-1).text.includes("je suis"));

const concept=document.querySelectorAll("[data-ae-concept]").find(x=>x.dataset.aeConcept==="no-shortcut");
const choices=concept.querySelectorAll("[data-ae-choice]");
choices.find(x=>x.dataset.aeChoice==="0").onclick();
assert.equal(progress.aeConceptMisses["no-shortcut"],1);
assert.equal(progress.aeConceptMastery,undefined);
assert(concept.querySelector("[data-ae-feedback]").textContent.includes("Try again"));
choices.find(x=>x.dataset.aeChoice==="2").onclick();
assert.equal(progress.aeConceptMastery["no-shortcut"],true);
assert.equal($("aeConceptCount").textContent,"1/5 understood");
assert.equal(attempts.at(-1).extra.scope,"understanding");

// Teacher's seven original questions: every correct answer must score exactly 7/7.
pack.questions.forEach(x=>{$("aeSchool"+x.n).value=x.answer;});
$("aeMarkAll").onclick();
assert.equal(progress.aeSchoolHistory.length,1);
assert.equal(progress.aeSchoolHistory.at(-1).score,7);
assert.equal(progress.aeBestScore,7);
assert.equal(attempts.filter(x=>x.activity==="avoir-etre-school").length,7);
$("aeMarkAll").onclick();
assert.equal(progress.aeSchoolHistory.length,1,"Double marking must be blocked");
assert($("aeSchoolResult").innerHTML.includes("7/7"));
const all=attempts.filter(x=>x.activity==="avoir-etre-school");
assert(all.every(x=>x.extra.scope==="required"));

// Second attempt: use 'as' for 'Elle a' — homophone confusion is marked wrong.
$("aeFresh").onclick();
pack.questions.forEach(x=>{$("aeSchool"+x.n).value=x.answer;});
$("aeSchool1").focus();$("aeSchool1").value="est";$("aeSchool1").dispatchEvent({type:"change"});
$("aeSchool1").value="as";$("aeSchool1").dispatchEvent({type:"change"});
$("aeMarkAll").onclick();
assert.equal(interactions.filter(x=>x.kind==="school-draft").length,2);
const wrong=attempts.filter(x=>x.activity==="avoir-etre-school"&&x.item==="1").at(-1);
assert.equal(wrong.extra.question,"Elle ___ un chien.");assert.equal(wrong.extra.response,"as");assert.equal(wrong.extra.expected,"a");assert.deepEqual(Array.from(wrong.extra.committedDrafts),["est","as"]);
assert.equal(progress.aeSchoolHistory.length,2);
assert.equal(progress.aeSchoolHistory.at(-1).score,6);
assert.equal(progress.aeBestScore,7);
assert.equal(progress.aeSchoolHistory.at(-1).mistakes[0].expected,"a");
assert($("aeItemFeedback1").textContent.includes("a ·"));

// No blank submissions. Scribble transcription must be confirmed before recording.
$("aeFresh").onclick();
$("aeMarkAll").onclick();
assert.equal(progress.aeSchoolHistory.length,2);
$("aeModePencil").onclick();
pack.questions.forEach(x=>{$("aeSchool"+x.n).value=x.answer;});
$("aeMarkAll").onclick();
assert.equal(progress.aeSchoolHistory.length,2);
assert($("aeTranscription").textContent.includes("iPad recognised"));
$("aeMarkAll").onclick();
assert.equal(progress.aeSchoolHistory.length,3);
assert.equal(progress.aeSchoolHistory.at(-1).mode,"pencil");

// Practice combines meaning and form; wrong verbs never receive correctness.
const cue=$("aePracticeCue").textContent;
assert(cue.includes("___"));
const id=pack.practiceTransfer.find(x=>x.sentence===cue);
assert(id);
document.querySelectorAll("[data-ae-verb]").find(x=>x.dataset.aeVerb===(id.verb==="avoir"?"être":"avoir")).onclick();
$("aePracticeAnswer").value=id.answer;
$("aePracticeHint").onclick();$("aePracticeHear").onclick();$("aePracticeCheck").onclick();
assert.equal(attempts.at(-1).extra.hints,1);assert.equal(attempts.at(-1).extra.answerRevealed,true);
assert.equal(progress.aeTransferCorrect||0,0);
assert.equal(progress.aeTransferAttempts,1);
assert.equal(attempts.at(-1).correct,false);
$("aePracticeNext").onclick();
const next=pack.practiceTransfer.find(x=>x.sentence===$("aePracticeCue").textContent);
assert(next);
document.querySelectorAll("[data-ae-verb]").find(x=>x.dataset.aeVerb===next.verb).onclick();
$("aePracticeAnswer").value=next.answer;
$("aePracticeCheck").onclick();
assert.equal(progress.aeTransferCorrect,1);
assert.equal(progress.aeTransferAttempts,2);
assert.equal(attempts.at(-1).extra.scope,"extension");

// Original workbook completion is a local reminder, not a Teams hand-in.
$("aeBookDone").checked=true;$("aeBookDone").onchange();
assert.equal(progress.aeBookCompleted,true);
$("aeStoryDraft").value="J'ai un chat. Le chat est noir. J'aime les chats.";
$("aeStorySave").onclick();
assert.equal(progress.aeStoryDraft,"J'ai un chat. Le chat est noir. J'aime les chats.");
assert($("aeStoryFeedback").textContent.includes("adult feedback"));
packs.renderFrench();
assert.equal($("aeBookDone").checked,true);
assert.equal($("aeConceptCount").textContent,"1/5 understood");
assert($("aeHistory").innerHTML.includes("3"));
console.log("PASS: faithful seven school blanks, have/be concept repair, audio, 7/7 and 6/7 marking, pencil confirmation, separate transfer and parent review.");
