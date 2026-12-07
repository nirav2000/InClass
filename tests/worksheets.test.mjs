import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
// Match the scripts actually loaded by InClass. Adding a lesson to the app
// without adding a print sheet must fail this test and block the release gate.
const sourceFiles=Array.from(read("index.html").matchAll(/src="(data[/][^"]+[.]js)"/g),m=>m[1]).filter(x=>x!=="data/manifest.js");
function load(){
 const window={INCLASS_WEEKS:[]};
 const context=vm.createContext({window});
 for(const file of sourceFiles)vm.runInContext(read(file),context,{filename:file});
 vm.runInContext(read("worksheets/worksheet-builder.js"),context,{filename:"worksheets/worksheet-builder.js"});
 return {packs:window.INCLASS_WEEKS,api:window.InClassWorksheets};
}
const {packs,api}=load();
test("New être paper pack preserves school directions, all eight forms and five questions each way",()=>{
 const w=packs.find(x=>x.etreHomework);
 assert.ok(w,"The latest être pack must be registered");
 assert.equal(w.forms.length,8);
 assert.equal(w.forms.map(x=>x.fr).join("|"),"je suis|tu es|il est|elle est|nous sommes|vous êtes|ils sont|elles sont");
 assert.match(w.schoolTask.test,/five English-to-French, five French-to-English/i);
 assert.equal(w.dueAt,"2026-12-04T08:30:00Z");
 const p=api.build(w);
 assert.deepEqual(Array.from(api.audit(p)),[]);
 const school=p.sections.filter(x=>x.tier==="required");
 assert.equal(school.length,2);
 assert.equal(school[0].questions.length,5);
 assert.equal(school[1].questions.length,5);
 assert.match(p.school,/Friday 4 December 2026/);
 assert.match(p.school,/FIVE English-to-French/i);
 assert.ok(p.sections.some(x=>x.tier==="understanding"&&x.questions.length>=3));
 assert.ok(p.sections.some(x=>x.tier==="extension"&&x.questions.length>=2));
});


test("December 7 French sheet preserves all seven teacher-authored items and marking keys",()=>{
 const w=packs.find(x=>x.avoirEtreHomework);
 assert.ok(w,"The new assignment must be registered");
 assert.equal(w.dueAt,"2026-12-11T08:30:00Z");
 assert.equal(w.questions.length,7);
 assert.equal(w.questions.map(x=>x.answer).join(","),"a,a,suis,avons,a,es,sont");
 assert.equal(w.questions.map(x=>x.before+" | "+x.after).join(" / "),"Elle | un chien. / Il | un ordinateur. / Je | amusant. / Nous | un oiseau. / Elle | une soeur. / Tu | intelligent. / Ils | sportifs.");
 const paper=api.build(w);
 assert.deepEqual(Array.from(api.audit(paper)),[]);
 const school=paper.sections.filter(x=>x.tier==="required").flatMap(x=>x.questions);
 assert.equal(school.length,7,"The teacher set exactly seven blanks");
 for(let i=0;i<7;i++){
  assert.ok(school[i].prompt.includes(w.questions[i].before));
  assert.ok(school[i].prompt.includes(w.questions[i].after));
  assert.equal(school[i].answer,w.questions[i].answer);
 }
 assert.match(paper.school,/ORIGINAL.*SCHOOL EXERCISE BOOK/i);
 assert.ok(paper.sections.some(x=>x.tier==="understanding"&&x.questions.length>=3));
 assert.ok(paper.sections.some(x=>x.tier==="extension"&&x.questions.length>=2));
});
test("Every loaded lesson version has an individually curated worksheet and answer key",()=>{
 assert.ok(packs.length>=8,"Historical lessons must not be removed");
 assert.equal(new Set(packs.map(w=>w.id)).size,10);
 for(const lesson of packs){
   const worksheet=api.build(lesson);
   assert.ok(worksheet,lesson.id+" needs a curated paper worksheet");
   assert.deepEqual(Array.from(api.audit(worksheet)),[],lesson.id);
   assert.equal(worksheet.subject,lesson.subject);
   assert.ok(worksheet.school.length>60,lesson.id+" loses the school task");
   assert.ok(worksheet.concepts.length>=3);
   for(const field of ["backward","forward","crossTopic"])assert.ok(worksheet.connections[field].length>40,lesson.id+" missing "+field);
   const school=worksheet.sections.filter(s=>s.tier==="required").flatMap(s=>s.questions);
   const understanding=worksheet.sections.filter(s=>s.tier==="understanding").flatMap(s=>s.questions);
   const extension=worksheet.sections.filter(s=>s.tier==="extension").flatMap(s=>s.questions);
   assert.ok(school.length>=2&&understanding.length>=1&&extension.length>=1,lesson.id);
   assert.ok(worksheet.sections.flatMap(s=>s.questions).every(q=>q.prompt&&q.answer&&q.lines>=1),lesson.id+" incomplete answer key");
 }
});

test("English school assessment formats and exact lists are kept",()=>{
 for(const id of ["2026-09-25-english-plurals-y5","2026-11-09-english-floss-y5"]){
  const w=packs.find(x=>x.id===id),p=api.build(w),school=p.sections.find(s=>s.tier==="required").questions;
  assert.equal(school.length,12,id+" requires a 12-question test");
  assert.equal(school.filter(q=>q.adultCue).length,4,id+" requires 4 adult dictation prompts");
  assert.equal(school.filter(q=>q.category==="writing").length,4,id+" requires 4 original sentences");
  const words=w.schoolTask?.year5Words||w.words.map(x=>x.word);
  assert.equal(words.length,12);
  for(const word of words)assert.ok(school.some(q=>q.answer.includes(word)||q.prompt.includes(word)),id+": "+word);
 }
 const floss=api.build(packs.find(x=>x.flossHomework));
 assert.match(floss.note,/Year 6.*optional/);
 assert.match(floss.note,/Forbidden.*not strict|forbidden.*not strict/i);
 const cat=api.build(packs.find(x=>x.vocabularyChoiceHomework));
 assert.equal(cat.sections[0].questions.length,20);
 assert.match(cat.note,/third (source )?page/);
});

test("French paper sheets do not invent official school questions",()=>{
 const p=packs.find(x=>x.spiderAlphabetHomework),sheet=api.build(p);
 assert.match(sheet.school,/ORIGINAL spider diagram/i);
 assert.match(sheet.school,/ORIGINAL alphabet sheet/i);
 assert.match(sheet.note,/extra revision/);
 assert.match(sheet.sections[1].note,/NOT a claim about the official/);
 const avoir=api.build(packs.find(x=>x.avoirHomework));
 assert.equal(avoir.sections[0].questions.length,6);
 assert.match(avoir.school,/Friday 6 Nov/);
 const opinion=api.build(packs.find(x=>x.id==="2026-10-05-french-opinions"));
 const v2=api.build(packs.find(x=>x.opinionsV2));
 assert.match(opinion.note,/conflicts/i);
 assert.match(v2.focus,/say/i);
 assert.equal(v2.sections[0].questions.length,4);
});

test("Printing includes all lessons, parent mode, A4, screen-free writing space and PWA offline files",()=>{
 const html=read("worksheets/print.html");
 for(const file of sourceFiles)assert.ok(html.includes('../'+file),file+" absent from print page");
 assert.match(html,/Parent answer &amp; marking guide/);
 const css=read("worksheets/worksheet-print.css");
 assert.match(css,/@page\s*\{\s*size:A4/i);
 assert.match(css,/@media print/);
 assert.match(css,/writing/);
 const app=read("index.html"),sw=read("sw.js"),home=read("welcome.js");
 for(const file of ["worksheets/print.html","worksheets/worksheet-builder.js","worksheets/worksheet-print.js","worksheets/worksheet-print.css","worksheets/worksheet-links.js","worksheets/worksheet-links.css"]){
  assert.ok(sw.includes('./'+file),file+" must be available offline");
 }
 assert.match(app,/worksheets\/worksheet-links.js/);
 assert.match(home,/Printable worksheet/);
 assert.match(home,/Paper completed/);
 assert.match(read("worksheets/worksheet-links.js"),/inclass:paper:/);
 assert.match(read("worksheets/worksheet-links.js"),/understanding/);
 assert.match(read("worksheets/worksheet-links.js"),/transfer/);
});

function renderPage(id,mode){
 const dom=new Map(),printed={count:0};
 const element=key=>{
   if(!dom.has(key))dom.set(key,{value:"",innerHTML:"",textContent:"",hidden:false,events:{},addEventListener(type,callback){this.events[type]=callback;}});
   return dom.get(key);
 };
 const window={INCLASS_WEEKS:packs,InClassWorksheets:api,print(){printed.count++;}};
 const document={getElementById:element};
 const location={search:"?lesson="+encodeURIComponent(id)+"&mode="+mode,href:""};
 vm.runInNewContext(read("worksheets/worksheet-print.js"),{window,document,location,URLSearchParams,encodeURIComponent},{filename:"worksheets/worksheet-print.js"});
 return {element,location,printed};
}
test("Child print preview and separate parent guide actually render and print controls work",()=>{
 const id="2026-11-09-english-floss-y5";
 const child=renderPage(id,"student");
 assert.equal(child.element("error").hidden,true);
 assert.match(child.element("printRoot").innerHTML,/Pencil-and-paper learning alternative/);
 assert.match(child.element("printRoot").innerHTML,/Dictation 1/);
 assert.match(child.element("printRoot").innerHTML,/My final check/);
 assert.doesNotMatch(child.element("printRoot").innerHTML,/Answer \/ what to look for/);
 child.element("printButton").events.click();
 assert.equal(child.printed.count,1);
 child.element("modePicker").value="answers";
 child.element("modePicker").events.change();
 assert.match(child.location.href,/mode=answers/);
 const adult=renderPage(id,"answers");
 assert.match(adult.element("printRoot").innerHTML,/Parent answer and marking guide/);
 assert.match(adult.element("printRoot").innerHTML,/Answer \/ what to look for/);
 assert.match(adult.element("printRoot").innerHTML,/Record learning separately/);
 assert.doesNotMatch(adult.element("printRoot").innerHTML,/My final check/);
});

test("Saving paper review does not falsely auto-award interactive test marks",()=>{
 const storage=new Map(),listeners={};
 const view={innerHTML:"",elements:{},callbacks:{},
   querySelector(x){
     if(x==="#savePaperReview")return {addEventListener(type,callback){view.callbacks[type]=callback;}};
     if(x==="#paperCompleted")return {checked:true};
     if(x==="#paperNotes")return {value:"Needed a clue about short vowels"};
     if(x==="#paperFeedback")return (view.elements.feedback??={textContent:""});
     if(x==="summary small")return (view.elements.summary??={textContent:""});
   },
   querySelectorAll(){
     return [["schoolCorrect","3"],["schoolTotal","4"],["understandingCorrect","1"],["understandingTotal","2"],["transferCorrect",""],["transferTotal",""]].map(([f,v])=>({dataset:{paperField:f},value:v}));
   }
 };
 const target={parentNode:{insertBefore(node){assert.equal(node,view);}}};
 const document={addEventListener(type,fn){listeners[type]=fn;},
  getElementById(id){return id==="stepNav"?target:id==="inclassPaperPanel"?null:null;},
  createElement(){return view;},
  dispatchEvent(){}
 };
 const window={InClassAuth:{getSession(){return {role:"parent"};}},InClassData:{getJson(k,d){return storage.get(k)??d;},setJson(k,v){storage.set(k,v);}}};
 vm.runInNewContext(read("worksheets/worksheet-links.js"),{document,window,localStorage:{},Date,CustomEvent:class{},encodeURIComponent},{filename:"worksheets/worksheet-links.js"});
 listeners["inclass:lessonchange"]({detail:{packId:"2026-11-09-english-floss-y5",learner:"Sai"}});
 assert.match(view.innerHTML,/Printable worksheet/);
 assert.match(view.innerHTML,/Parent answer guide/);
 view.callbacks.click();
 const value=storage.get("inclass:paper:2026-11-09-english-floss-y5:Sai");
 assert.equal(value.completed,true);
 assert.equal(value.school.correct,3);
 assert.equal(value.school.total,4);
 assert.equal(value.understanding.correct,1);
 assert.equal(value.transfer,null);
 assert.equal(value.reviewMethod,"adult-entered-paper");
 assert.equal(storage.has("inclass:2026-11-09-english-floss-y5:Sai"),false);
});
