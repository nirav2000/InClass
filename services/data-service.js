(function(){
  function session(){return window.InClassAuth?window.InClassAuth.getSession():{userId:"local-user"};}
  function provider(){return window.InClassFirebaseProvider||null;}
  function scoped(key){const s=session();return "inclass:v2:"+(s.dataOwnerId||s.userId)+":"+key;}

  function getJson(key,fallback){
    try{
      const modern=localStorage.getItem(scoped(key));
      if(modern!==null)return JSON.parse(modern);
      const legacy=localStorage.getItem(key);
      if(legacy!==null){
        const value=JSON.parse(legacy);
        localStorage.setItem(scoped(key),JSON.stringify(value));
        return value;
      }
    }catch(e){}
    return fallback;
  }

  function setJson(key,value){
    localStorage.setItem(scoped(key),JSON.stringify(value));
    const p=provider();
    if(p&&typeof p.setJson==="function"){
      Promise.resolve(p.setJson({userId:session().userId,key,value})).catch(()=>{});
    }
    return value;
  }

  function remove(key){
    localStorage.removeItem(scoped(key));
    localStorage.removeItem(key);
    const p=provider();
    if(p&&typeof p.remove==="function")Promise.resolve(p.remove({userId:session().userId,key})).catch(()=>{});
  }

  function attemptKey(learnerId){return "analytics:"+learnerId;}
  function recordAttempt(evt){
    const learnerId=evt.learnerId||"unknown";
    const event=Object.assign({ts:Date.now(),id:globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2)},evt);
    const key=attemptKey(learnerId);
    const rows=getJson(key,[]);
    rows.push(event);
    localStorage.setItem(scoped(key),JSON.stringify(rows.slice(-1000)));
    if(typeof CustomEvent==="function"&&typeof window.dispatchEvent==="function")window.dispatchEvent(new CustomEvent("inclass:attempt",{detail:event}));
    window.InClassPrivateReview?.queueAttempt(event);
    const p=provider();
    if(p&&typeof p.recordAttempt==="function")Promise.resolve(p.recordAttempt(Object.assign({userId:session().userId},event))).catch(()=>{});
  }
  function getAttempts(learnerId){return getJson(attemptKey(learnerId),[]);}

  function learnerSummary(learnerId){
    const attempts=getAttempts(learnerId);
    const required=attempts.filter(x=>x.scope!=="extension" && x.scope!=="understanding");
    const understanding=attempts.filter(x=>x.scope==="understanding");
    const extension=attempts.filter(x=>x.scope==="extension");
    const total=attempts.length;
    const correct=attempts.filter(x=>x.correct===true).length;
    const requiredCorrect=required.filter(x=>x.correct===true).length;
    const extensionCorrect=extension.filter(x=>x.correct===true).length;
    const byItem={};
    required.forEach(x=>{
      const k=x.item||x.skill||"Unknown";
      byItem[k]=byItem[k]||{item:k,total:0,wrong:0};
      byItem[k].total++;
      if(x.correct===false)byItem[k].wrong++;
    });
    const issues=Object.values(byItem).filter(x=>x.wrong>0).sort((a,b)=>b.wrong-a.wrong).slice(0,6);
    return {
      learnerId,total,correct,accuracy:total?Math.round(correct/total*100):null,
      requiredTotal:required.length,
      requiredCorrect,
      requiredAccuracy:required.length?Math.round(requiredCorrect/required.length*100):null,
      understandingTotal:understanding.length,
      understandingCorrect:understanding.filter(x=>x.correct===true).length,
      understandingAccuracy:understanding.length?Math.round(understanding.filter(x=>x.correct===true).length/understanding.length*100):null,
      understandingIssues:Object.entries(understanding.filter(x=>x.correct===false).reduce((acc,x)=>{
        const k=x.item||x.skill||"Unknown";acc[k]=(acc[k]||0)+1;return acc;
      },{})).map(([item,wrong])=>({item,wrong})).sort((a,b)=>b.wrong-a.wrong).slice(0,6),
      extensionTotal:extension.length,
      extensionCorrect,
      extensionAccuracy:extension.length?Math.round(extensionCorrect/extension.length*100):null,
      issues
    };
  }

  function classSummary(learnerIds){
    const learners=(learnerIds||[]).map(learnerSummary);
    const common={};
    learners.forEach(l=>l.issues.forEach(x=>{common[x.item]=(common[x.item]||0)+x.wrong;}));
    const commonIssues=Object.entries(common).map(([item,wrong])=>({item,wrong})).sort((a,b)=>b.wrong-a.wrong).slice(0,8);
    const requiredAttempts=learners.reduce((a,l)=>a+l.requiredTotal,0);
    const requiredCorrect=learners.reduce((a,l)=>a+l.requiredCorrect,0);
    return {
      learners,commonIssues,
      requiredAttempts,
      requiredAccuracy:requiredAttempts?Math.round(requiredCorrect/requiredAttempts*100):null,
      extensionAttempts:learners.reduce((a,l)=>a+l.extensionTotal,0)
    };
  }

  async function hydrateUser(){
    const p=provider();
    if(!p||typeof p.hydrateUser!=="function")return false;
    const snapshot=await p.hydrateUser(session());
    if(!snapshot||typeof snapshot!=="object")return false;
    Object.entries(snapshot).forEach(([key,value])=>localStorage.setItem(scoped(key),JSON.stringify(value)));
    window.dispatchEvent(new CustomEvent("inclass:datahydrated"));
    return true;
  }

  window.addEventListener("inclass:authchange",()=>{hydrateUser().catch(()=>{});});

  window.InClassData={
    getJson,setJson,remove,recordAttempt,getAttempts,learnerSummary,classSummary,
    scopedKey:scoped,hydrateUser,isCloudConnected:()=>!!provider()
  };
})();