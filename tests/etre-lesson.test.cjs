/* Test real 30 November 2026 etre lesson renderer, without network or user data. */
"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),read=file=>fs.readFileSync(path.join(root,file),"utf8");
const page=read("index.html"),style=read("french-etre.css");
assert(page.includes('data/2026-11-30-french-etre.js'));
assert(page.indexOf('<script src="french-etre.js"')>page.indexOf('<script src="french-spider-alphabet.js"'));
assert(style.includes(".etTimeCards")&&style.includes(".etTimeCard.etPresent"));
const packs={INCLASS_WEEKS:[],renderFrench(){throw Error("Other French lesson was called")}};
vm.runInNewContext(read("data/2026-11-30-french-etre.js"),{window:packs});
const pack=packs.INCLASS_WEEKS[0];
assert.equal(pack.forms.length,8);
assert.equal(pack.dueAt,"2026-12-04T08:30:00Z");
assert.equal(pack.forms.map(f=>f.fr).join("|"),"je suis|tu es|il est|elle est|nous sommes|vous êtes|ils sont|elles sont");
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
    this.value="";this.disabled=false;this.onclick=null;this.className=attrs.class||"";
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
  focus(){}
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
let progress={},attempts=[],sounds=[],nav=[],cleanups=0;
packs.InClassPronunciationCleanup=()=>cleanups++;
const globals={
 window:packs,document,state,
 setNav:x=>nav=x,
 panel:(id,n,title,body)=>'<section id="'+id+'" class="panel">'+body+'</section>',
 norm:x=>String(x||"").normalize("NFC").trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," "),
 shuffle:arr=>arr.slice().reverse(),
 getProgress:()=>clone(progress),saveProgress:p=>{progress=clone(p)},
 recordLearningAttempt:(activity,item,correct,extra)=>attempts.push({activity,item,correct,extra}),
 speak:(text,lang)=>sounds.push({text,lang}),renderProgress:()=>{}
};
vm.runInNewContext(read("french-etre.js"),globals);
packs.renderFrench();
assert.equal(cleanups,1);
assert.equal(nav.length,8);
assert.deepEqual(Array.from(nav,x=>x[0]),["etSchool","etUnderstand","etTenses","etForms","etListen","etWrite","etTest","etConnect"]);
assert.equal(document.querySelectorAll("[data-et-concept]").length,5);
assert.equal(document.querySelectorAll("[data-et-time]").length,3);
assert.equal(document.querySelectorAll("[data-et-hear]").length,8);
assert($("lessonRoot").innerHTML.includes("J’étais")&&$("lessonRoot").innerHTML.includes("Je serai"));
const forms=document.querySelectorAll("[data-et-hear]");
forms.forEach(button=>button.onclick());
assert.equal(Object.keys(progress.etreHeard).length,8);
assert.equal(sounds.length,8);
assert.equal(sounds.at(-1).lang,"fr-FR");

const cards=document.querySelectorAll("[data-et-time]");
const future=cards.find(c=>c.dataset.etTime==="future");
future.onclick();
assert.equal(sounds.at(-1).text,"Je serai");
assert.equal($("etTimeWhy").textContent.includes("later"),true);
assert.equal(future.classList.contains("etSelected"),true);

// Conceptual understanding is not school recall. Wrong answer can be repaired.
const question=document.querySelectorAll("[data-et-concept]").find(x=>x.dataset.etConcept==="forms");
const choice=question.querySelectorAll("[data-et-answer]");
choice.find(x=>x.dataset.etAnswer==="1").onclick();
assert.equal(progress.etreConceptMisses.forms,1);
assert.equal(progress.etreConceptMastery,undefined);
choice.find(x=>x.dataset.etAnswer==="0").onclick();
assert.equal(progress.etreConceptMastery.forms,true);
assert.equal(progress.etreConceptAttempts,2);
assert.equal(attempts.at(-1).extra.scope,"understanding");
assert.equal(progress.etreTestsCompleted||0,0);
assert.equal($("etConceptCount").textContent,"1/5 secure");

// Record correct handwriting without automatically penalising a likely Scribble typo.
$("etPencil").onclick();
$("etWriteAnswer").value="bad scribble text";
$("etWriteCheck").onclick();
assert.equal(progress.etreSpellingAttempts||0,0);
assert.equal(attempts.filter(x=>x.activity==="etre-spell").length,0);
// Switch to typing and check an exact provided form.
$("etType").onclick();
const writingCue=$("etWriteCue").textContent;
const current=pack.forms.find(f=>writingCue===f.en[0].toUpperCase()+f.en.slice(1)+(f.qualifier?" ("+f.qualifier+")":""));
assert(current,"Writing prompt not mapped to a printed school form");
$("etWriteAnswer").value=current.fr;
$("etWriteCheck").onclick();
assert.equal(progress.etreSpellingCorrect,1);

// The mock must cover every printed form, with exactly five questions each way.
$("etStartMock").onclick();
const seen=new Set(),directions=[];
for(let i=0;i<10;i++){
 const html=$("etMockArea").innerHTML;
 const english=html.includes("ENGLISH → FRENCH");
 const prompt=html.match(/<h4>([^<]+)<\/h4>/)?.[1];
 assert(prompt,"No visible test question "+(i+1));
 const f=pack.forms.find(f=>{
  const expected=english?f.en[0].toUpperCase()+f.en.slice(1)+(f.qualifier?" ("+f.qualifier+")":""):
   f.fr[0].toUpperCase()+f.fr.slice(1);
  return prompt===expected;
 });
 assert(f, "Unrecognised prompt "+prompt);
 seen.add(f.id);directions.push(english?"e2f":"f2e");
 $("etTestAnswer").value=english?f.fr:f.en;
 $("etTestForm").onsubmit({preventDefault(){}});
}
assert.equal(directions.filter(x=>x==="e2f").length,5);
assert.equal(directions.filter(x=>x==="f2e").length,5);
assert.equal(seen.size,8);
assert.equal(progress.etreTestsCompleted,1);
assert.equal(progress.etreBestTest,10);
assert.equal(progress.etreTestHistory.at(-1).e2f,5);
assert.equal(progress.etreTestHistory.at(-1).f2e,5);
assert.equal(attempts.filter(x=>x.activity==="etre-school-mock").length,10);
assert.equal(attempts.filter(x=>x.activity==="etre-school-mock"&&x.extra.scope!=="required").length,0);

// A second test distinguishes errors and doesn't overwrite the prior best.
$("etAgain").onclick();
for(let i=0;i<10;i++){
 const html=$("etMockArea").innerHTML,english=html.includes("ENGLISH → FRENCH");
 const prompt=html.match(/<h4>([^<]+)<\/h4>/)?.[1];
 const f=pack.forms.find(f=>prompt===(english?f.en[0].toUpperCase()+f.en.slice(1)+(f.qualifier?" ("+f.qualifier+")":""):f.fr[0].toUpperCase()+f.fr.slice(1)));
 assert(f);
 $("etTestAnswer").value=i===0?"definitely incorrect":english?f.fr:f.en;
 $("etTestForm").onsubmit({preventDefault(){}});
}
assert.equal(progress.etreTestsCompleted,2);
assert.equal(progress.etreTestHistory.at(-1).score,9);
assert.equal(progress.etreBestTest,10);

// Transfer: familiar animals with a new grammatical structure.
$("etAnimal").value="souris";
$("etAdjective").value="petit";
$("etPlural").value="many";
$("etPlural").onchange();
assert.equal($("etBuildCue").textContent,"The mice are small.");
$("etBuildAnswer").value="Les souris sont petites.";
$("etBuildCheck").onclick();
assert.equal(progress.etreTransferCorrect,1);
assert.equal(attempts.at(-1).extra.scope,"extension");
assert.equal(attempts.at(-1).correct,true);

// Revisit restores conceptual learning and school attempt history.
packs.renderFrench();
const restored=document.querySelectorAll("[data-et-concept]").find(x=>x.dataset.etConcept==="forms");
assert(restored.querySelectorAll("[data-et-answer]").every(x=>x.disabled));
assert.equal($("etConceptCount").textContent,"1/5 secure");
assert($("etTestHistory").innerHTML.includes("Tests: 2"));
console.log("PASS: être data, source, eight forms, tense audio, concept repair, Pencil, exact 5+5 mock, all-eight coverage, independent transfer and saved review.");
