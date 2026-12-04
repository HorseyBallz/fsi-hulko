/* ---------- Paste from Studis: read the "Dílčí hodnocení" table of a course detail and fill in the matching rows ---------- */
// the table has one row per activity (name, min, max, points) and, under it, a row per written attempt (order no., points, date);
// it is read from the copied HTML, or from the tab-separated text a browser puts on the clipboard with a copied table
const SVG_PASTE=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M9 11h6M9 15h4"/></svg>`;
const fold=s=>String(s==null?"":s).normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase().replace(/\s+/g," ").trim();
// what kind of item a row is, from its Czech, Slovak or English name; rows are matched kind by kind, in order
function itemKind(n){const x=fold(n);
  if(/pulsemestr|polsemestr|mid-?term/.test(x))return "mid";
  if(/zkousk|skusk|\bexam/.test(x))return "exam";
  if(/projekt|project/.test(x))return "proj";
  if(/domac|homework|ukol/.test(x))return "hw";
  if(/samostatn|independent/.test(x))return "self";
  if(/pisem|pisom|test|kontroln/.test(x))return "test";
  if(/cvicen|labor|\blab|exercis/.test(x))return "lab";
  return "other";
}
// a course code can start with a digit, hold a hyphen or a small letter (1M, BPC-EL1, IMHa)
// (no lookbehind: a Safari before 16.4 would reject the whole file)
const IS_HEAD=/(?:^|[^\p{L}\p{N}-])([\p{Lu}\p{N}][\p{L}\p{N}-]{0,11}) - (?=[^\n]{2,90}?\([^)\n]{0,12}\d{4}\/\d{4}\))/gu;
// the course a pasted page is about: a code this tracker knows first, else a word that looks like a code (two or more
// capitals or digits: IMHa, N2, 1M, but not "Studis - …" from the page's own title); none = the card's own course
function isCode(body,known){const all=[...body.matchAll(IS_HEAD)].map(m=>m[1]);
  return all.find(c=>known.has(c))||all.find(c=>(c.match(/[\p{Lu}\p{N}]/gu)||[]).length>=2)||null}
const IS_COLS={name:/^(nazev|name|title)/,ord:/^(por|order|no\b|#)/,min:/^min/,max:/^max/,pts:/^(body|points|pts|score)$/,date:/^(datum|date)/};
function isGrid(g){
  for(let i=0;i<g.length;i++){const col={};g[i].forEach((c,j)=>{const x=fold(c);for(const k in IS_COLS)if(col[k]==null&&IS_COLS[k].test(x))col[k]=j});
    if(col.name!=null&&col.max!=null&&col.pts!=null)return {i,col}}
  return null;
}
function isParse(html,text){
  let g=null,h=null,body=text||"";
  if(html){const doc=new DOMParser().parseFromString(html,"text/html");body=doc.body.textContent||body;
    for(const tb of doc.querySelectorAll("table")){const x=[...tb.rows].map(tr=>[...tr.cells].map(c=>c.textContent.replace(/\s+/g," ").trim()));const y=isGrid(x);if(y){g=x;h=y;break}}}
  if(!g&&text){const x=text.split(/\r?\n/).map(l=>l.split("\t").map(c=>c.replace(/\s+/g," ").trim()));const y=isGrid(x);if(y){g=x;h=y}}
  // the course: "ILG - LINEÁRNÍ ALGEBRA (A.R. 2026/2027)" at the top of the detail
  const code=isCode(body,knownCodes());
  if(!g)return {code,rows:[]};
  const cell=(row,k)=>h.col[k]!=null&&row[h.col[k]]!=null?row[h.col[k]]:"";
  const rows=[];let last=null;
  for(const row of g.slice(h.i+1)){
    const n=cell(row,"name");if(!n)continue;
    const ord=cell(row,"ord"),mx=cell(row,"max"),dm=/(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/.exec(cell(row,"date"));
    const date=dm?`${dm[3]}-${dm[2].padStart(2,"0")}-${dm[1].padStart(2,"0")}`:"";
    if(mx===""&&ord!==""&&last){last.kids.push({ord:num(ord),pts:num(cell(row,"pts")),date});continue}
    last={n,max:num(mx),min:num(cell(row,"min")),pts:num(cell(row,"pts")),kids:[]};rows.push(last);
  }
  return {code,rows};
}
// what the paste would change: one line per Studis row, each with the tracker row it goes to
function isPlan(d,rows){
  const r=cs(d.c),parts=partsOf(d),plan=[],taken=new Set();
  const base=parts.filter(p=>!p.custom).map(p=>({...p,kind:itemKind(d.parts[+p.key.slice(1)].en)}));
  const by={};rows.forEach(x=>{const k=itemKind(x.n);(by[k]=by[k]||[]).push(x)});
  const line=(src,p,pts,max)=>{const mxCh=max>0&&p&&num(p.max)!==max,ptCh=pts!=null&&(!p||num(p.val)!==pts);
    plan.push({src,key:p?p.key:null,to:p?p.n:null,a:p?p.val:"",b:pts,am:p?p.max:"",bm:max,mxCh,ptCh:ptCh,ch:!p?(max>0||pts!=null):mxCh||ptCh})};
  for(const kind in by){const list=by[kind];
    if(kind==="exam"){
      if(!d.exam){list.forEach(x=>line(x.n,null,x.pts,x.max));continue}
      for(const x of list){
        const tries=x.kids.filter(y=>y.ord>=1&&y.ord<=3&&y.pts!=null);
        if(!tries.length&&x.pts!=null)tries.push({ord:Math.max(1,r.exam.filter(v=>num(v)!=null).length),pts:x.pts,date:""});
        if(!tries.length)plan.push({src:x.n,exam:-1,b:null,ch:false});
        for(const y of tries){const i=y.ord-1,dt=(r.examDate||[])[i]||"";
          const ch=num(r.exam[i])!==y.pts||(!!y.date&&!S.noDates&&dt!==y.date);
          plan.push({src:x.n,exam:i,a:r.exam[i],b:y.pts,date:y.date,ch})}
      }
      continue;
    }
    const mine=base.filter(p=>p.kind===kind&&!taken.has(p.key));
    // several Studis rows into one tracker row (e.g. 6 labs into "Labs (6 × 3 pts)"): add them up
    if(mine.length===1&&list.length>1){const p=mine[0];taken.add(p.key);
      // the max is left alone here: Studis may not list every lab yet
      const got=list.filter(x=>x.pts!=null);
      line(list.map(x=>x.n).join(" + "),p,got.length?fmt(got.reduce((a,x)=>a+x.pts,0)):null,0);continue}
    list.forEach((x,i)=>{
      let p=mine[i];if(p)taken.add(p.key);
      // no regular row left: an own row with the same name (from an earlier paste), or a new one
      if(!p)p=parts.find(q=>q.custom&&fold(q.n)===fold(x.n));
      line(x.n,p,x.pts,x.max);
    });
  }
  return plan;
}
let isState=null;
function openImport(code){
  closeModal();const t=L();
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">${t.isTitle(esc(code))}</h2>
    <p>${t.isHow}</p><textarea id="is-in" placeholder="${t.isPh}" aria-label="${t.isPh}"></textarea><div id="is-out"></div>
    <div class="acts"><button class="btn plain" type="button" id="m-cancel">${t.cancel}</button><button class="btn" type="button" id="is-go" disabled>${t.isApply(0)}</button></div></div>`;
  document.body.append(m);isState={code,target:null,plan:[]};
  m.addEventListener("click",e=>{if(e.target===m)closeModal(true)});
  m.querySelector("#m-cancel").onclick=()=>closeModal(true);
  m.querySelector("#is-go").onclick=applyImport;
  const ta=m.querySelector("#is-in");
  ta.addEventListener("paste",e=>{const cd=e.clipboardData;if(!cd)return;e.preventDefault();
    const html=cd.getData("text/html"),text=cd.getData("text/plain");ta.value=text.slice(0,4000);showImport(isParse(html,text))});
  ta.addEventListener("input",()=>showImport(isParse("",ta.value)));
  document.addEventListener("keydown",modalKey);ta.focus();
}
function showImport(res){
  const t=L(),out=document.getElementById("is-out"),go=document.getElementById("is-go");if(!out)return;
  isState.plan=[];isState.target=null;
  const fail=msg=>{out.innerHTML=msg?`<div class="verdict warn">${msg}</div>`:"";go.disabled=true;go.textContent=t.isApply(0)};
  if(!res.rows.length)return fail(document.getElementById("is-in").value.trim()?t.isNone:"");
  let code=isState.code,note="";
  if(res.code&&res.code!==code){if(!allCourses().some(x=>x.c===res.code))return fail(t.isUnknown(esc(res.code)));note=t.isOther(esc(res.code),esc(code));code=res.code}
  const d=allCourses().find(x=>x.c===code),plan=isPlan(d,res.rows),n=plan.filter(x=>x.ch).length;
  isState.target=code;isState.plan=plan;
  const v=x=>x==null||x===""?"–":esc(String(x));
  // Studis lists other maximums or extra activities than the built-in course data: offer to report it, without any points
  const odd=plan.filter(x=>x.exam==null&&((x.key&&x.key[0]==="p"&&x.mxCh)||(!x.key&&x.bm>0)));
  if(odd.length){
    const lines=odd.map(x=>x.key?`- ${x.to}: tracker max ${x.am}, Studis max ${x.bm}`:`- ${x.src}: in Studis (max ${x.bm}), not in the tracker`).join("\n");
    const url=`https://github.com/HorseyBallz/fsi-hulko/issues/new?title=${encodeURIComponent(`FSI course data: ${code}`)}&body=${encodeURIComponent(`Studis shows a different points scheme for ${code} than the tracker:\n\n${lines}\n`)}`;
    note+=(note?"<br>":"")+t.isOdd(esc(code),url);
  }
  out.innerHTML=(note?`<div class="verdict info">${note}</div>`:"")+`<table class="impt"><tbody>${plan.map(x=>{
    const to=x.exam!=null?(x.exam<0?"":t.isExamN(x.exam)):x.key?esc(x.to):`<span class="newr">+ ${t.isNew}</span>`;
    const val=x.b==null&&!x.ch?`<span class="to">${t.isEmpty}</span>`:!x.ch?`<span class="to">${v(x.b)} · ${t.isSame}</span>`
      :(x.exam!=null?`${v(x.a)} → <b>${v(x.b)}</b>${x.date&&!S.noDates?` <span class="to">· ${fmtDate(x.date)}</span>`:""}`
      :`${x.ptCh||!x.key?`${x.key?v(x.a)+" → ":""}<b>${v(x.b)}</b>`:v(x.a)} <span class="to">/ ${x.mxCh?`${x.key?v(x.am)+" → ":""}<b>${v(x.bm)}</b>`:v(x.key?x.am:x.bm)}</span>`);
    return `<tr class="${x.ch?"ch":"nc"}"><td>${esc(x.src)}${to?`<div class="to">→ ${to}</div>`:""}</td><td class="n">${val}</td></tr>`}).join("")}</tbody></table><p class="setnote">${t.isNote}</p>`;
  go.disabled=!n;go.textContent=t.isApply(n);if(n)go.focus();
}
function applyImport(){
  if(!isState||!isState.target)return;
  const c=isState.target,r=cs(c),t=L(),todo=isState.plan.filter(x=>x.ch);if(!todo.length)return;
  const pre=preSnap(r),before=r.status;let i=0;
  for(const x of todo){
    if(x.exam!=null){
      if(num(r.exam[x.exam])!==x.b){logIt({c,f:"exam",k:x.exam,a:r.exam[x.exam],b:String(x.b)});r.exam[x.exam]=String(x.b)}
      if(x.date&&!S.noDates){r.examDate=r.examDate||["","",""];if(r.examDate[x.exam]!==x.date){logIt({c,f:"edate",k:x.exam,a:r.examDate[x.exam],b:x.date});r.examDate[x.exam]=x.date}}
    }else if(!x.key){
      r.extra.push({id:"x"+Date.now().toString(36)+(i++),n:x.src,max:x.bm>0?x.bm:"",val:x.b==null?"":String(x.b)});logIt({c,f:"additem",n:x.src});
    }else{
      const own=r.extra.find(y=>y.id===x.key);
      if(x.mxCh){logIt({c,f:"max",k:x.key,n:x.to,a:x.am,b:String(x.bm)});if(own)own.max=x.bm;else r.maxOv[x.key]=x.bm}
      if(x.ptCh){logIt({c,f:"pt",k:x.key,n:x.to,a:x.a==null?"":x.a,b:String(x.b)});if(own)own.val=String(x.b);else r.pts[x.key]=String(x.b)}
    }
  }
  delete r.keep;preNow=pre;autoStatus(c);preNow=null;
  if(r.status!==before)logIt({c,f:"status",a:before,b:r.status,auto:1});
  closeModal();rerender();renderHistory();changed();
  toastMsg(t.isDone(todo.length,c));
}

/* ---------- History: a log of changes to points, exam terms, dates, statuses and courses ---------- */
// entries: {t:time, c:course, f:what (pt/max/exam/edate/credit/status/…), k:key, n:name at that time, a:before, b:after}
const LOGF=["pt","max","exam","edate","credit","due"];
let histN=30;
function logIt(e){S.bkEdits=(S.bkEdits||0)+1;S.log=S.log||[];S.log.push({t:Date.now(),...e});if(S.log.length>300)S.log.splice(0,S.log.length-300)}
function partName(c,key){const d=allCourses().find(x=>x.c===c);const p=d&&partsOf(d).find(p=>p.key===key);return p?p.n:""}
function histLabel(e){
  const t=L(),lb=[t.regular,t.resit1,t.resit2],d=allCourses().find(x=>x.c===e.c);
  const pn=()=>(d&&partsOf(d).find(p=>p.key===e.k)||{}).n||e.n||"";
  switch(e.f){
    case "pt":return pn();case "max":return pn()+" · "+t.max;case "exam":return lb[e.k];case "edate":return lb[e.k]+" · "+t.edate;case "due":return pn()+" · "+t.dueLbl;case "reg":return t.regL;
    case "credit":return t.creditSet;case "status":return t.status+(e.auto?" ("+t.auto+")":"");
    case "retake":return t.hRetake(slotName(e.b));case "unretake":return t.hUnretake;
    case "additem":return t.hAddItem+": "+e.n;case "delitem":return t.hDelItem+": "+e.n;case "addc":return t.hAddC;case "rmc":return t.hRmC;
  }
  return e.f;
}
function histVal(e,v){
  if(v==null||v==="")return "–";
  if(e.f==="status")return L().st[v]||v;
  if(e.f==="edate"||e.f==="due"||e.f==="reg")return fmtDate(v);
  return String(v);
}
function renderHistory(){
  const t=L(),box=document.getElementById("hist"),log=(S.log||[]).slice().reverse();
  const wasOpen=box.querySelector("details")&&box.querySelector("details").open;
  let h=`<details class="addel histd"${wasOpen?" open":""}><summary class="addbtn"><svg class="hico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5"/><path d="M12 7.5V12l3 2"/></svg>${t.histT}${log.length?` (${log.length})`:""}</summary><div class="cbody addbody">`;
  if(!log.length)h+=`<p class="emptyopt">${t.histEmpty}</p>`;
  else{
    let day="";h+=`<ol class="hlist">`;
    for(const e of log.slice(0,histN)){
      const dt=new Date(e.t),dk=dt.toLocaleDateString(LOC(),{weekday:"short",day:"numeric",month:"short"});
      if(dk!==day){day=dk;h+=`<li class="hday">${dk}</li>`}
      const ft=["retake","unretake","additem","delitem","addc","rmc"].includes(e.f);
      h+=`<li class="hrow"><span class="htime mono">${dt.toLocaleTimeString(LOC(),{hour:"2-digit",minute:"2-digit"})}</span><span class="code">${esc(e.c)}</span><span class="hwhat">${esc(histLabel(e))}</span>${ft?"":`<span class="hval mono">${esc(histVal(e,e.a))} → <b>${esc(histVal(e,e.b))}</b></span>`}</li>`;
    }
    h+=`</ol><div class="row" style="justify-content:space-between">${log.length>histN?`<button type="button" class="linkbtn" data-histmore="1">${t.histMore}</button>`:"<span></span>"}<button type="button" class="linkbtn" data-histclear="1" style="color:var(--muted)">${t.histClear}</button></div>`;
  }
  box.innerHTML=h+`</div></details>`;
}
// a field's value when it got focus; on leaving it, a different value is logged once (typing in between is not)
// (the course status is remembered too, so a pass that happened while typing is logged as well)
const FV={},FS={};
document.addEventListener("focusin",e=>{const el=e.target;if(!el.dataset||!LOGF.includes(el.dataset.f))return;
  if(!(el.id in FV))FV[el.id]=el.value;if(!(el.dataset.c in FS))FS[el.dataset.c]=cs(el.dataset.c).status});
document.addEventListener("focusout",e=>{
  const el=e.target;if(refreshing||!el.dataset||!LOGF.includes(el.dataset.f))return;
  const c=el.dataset.c,was=FV[el.id],st=FS[c];delete FV[el.id];delete FS[c];if(was===undefined||was===el.value)return;
  const f=el.dataset.f;logIt({c,f,k:f==="exam"||f==="edate"?+el.dataset.k:el.dataset.k,n:f==="pt"||f==="max"||f==="due"?partName(c,el.dataset.k):"",a:was,b:el.value});
  if(st&&st!==cs(c).status)logIt({c,f:"status",a:st,b:cs(c).status,auto:1});
  renderHistory();changed();
});

/* ---------- Milestones: earned once, celebrated once; the badges show what is true now ---------- */
function milestones(){
  const list=allCourses(),st=stats();
  const clean=SLOTS.some(sl=>{const ds=list.filter(d=>cs(d.c).taken===sl);return ds.length>=2&&ds.every(d=>{const r=cs(d.c);return r.status==="passed"&&r.enroll===1&&calc(d).fails===0})});
  return {pass1:list.some(d=>cs(d.c).status==="passed"),firstA:list.some(d=>gradeOf(d)==="A"),clean,half:st.passed>=total()/2,all:st.passed>=total()};
}
// line icons (lucide): graduation cap, star, double check, mountain, flag
const MS_ICON=Object.fromEntries(Object.entries({pass1:'<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2 9 2 12 0v-5"/>',firstA:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1z"/>',clean:'<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',half:'<path d="m8 3 4 8 5-5 5 15H2z"/>',all:'<path d="M4 22V4c4-2 8 2 16 0v10c-8 2-12-2-16 0"/>'}).map(([k,d])=>[k,`<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`]));
let msReady=false;
function checkMilestones(){
  const got=milestones(),t=L(),fresh=[];S.ms=S.ms||{};
  for(const k in got)if(got[k]&&!S.ms[k]){S.ms[k]=Date.now();fresh.push(t.ms[k])}
  if(fresh.length&&msReady&&!lay().off.ms)celebrate(t.msToast(fresh.join(" · ")));
}
function badgesHtml(){
  const t=L(),got=milestones();
  return `<div class="msrow"><h3 class="grouph">${t.msT}</h3><div class="badges">${Object.keys(MS_ICON).map(k=>`<span class="badge${got[k]?" on":""}" title="${esc(t.msD[k])}"><i aria-hidden="true">${MS_ICON[k]}</i>${t.ms[k]}</span>`).join("")}</div></div>`;
}
// credits per semester: passed (solid) and in progress (lighter) stacked, with the 30-a-semester pace line
function chartHtml(){
  const t=L(),list=allCourses(),slots=slotsShown();
  const data=slots.map(sl=>{const ds=list.filter(d=>cs(d.c).taken===sl);
    const sum=f=>ds.filter(d=>f(cs(d.c).status)).reduce((a,d)=>a+d.cr,0);
    return {sl,p:sum(v=>v==="passed"),g:sum(v=>v==="enrolled"||v==="credit"),f:sum(v=>v==="failed")}});
  const max=Math.max(36,...data.map(x=>x.p+x.g+x.f)),anyF=data.some(x=>x.f),lab=sl=>`${sl[0]}·${t.semAb[sl[1]]}`;
  const tip=x=>esc(t.ccTip(slotName(x.sl),x.p,x.g,x.f));
  return `<figure class="cchart"><figcaption><span class="pmut">${t.ccT}</span><span class="cclegend"><span><i class="sw pass"></i>${t.ccPass}</span><span><i class="sw prog"></i>${t.ccProg}</span>${anyF?`<span><i class="sw fail"></i>${t.ccFail}</span>`:""}<span><i class="sw pace"></i>${t.ccPace}</span></span></figcaption>
    <div class="ccplot" role="img" aria-label="${esc(t.ccT)}: ${data.map(x=>`${lab(x.sl)} ${x.p}+${x.g}${x.f?` ✕${x.f}`:""}`).join(", ")}">
      <div class="ccpace" style="bottom:${30/max*100}%"></div><div class="cctip" aria-hidden="true"></div>
      ${data.map(x=>`<div class="cccol" data-tip="${tip(x)}" tabindex="0"><span class="ccval">${x.p+x.g||(x.f?0:"")}${x.f?` <span class="ccf">✕${x.f}</span>`:""}</span>
        <div class="ccstack" style="height:${(x.p+x.g+x.f)/max*100}%">${x.f?`<b class="seg fail" style="flex:${x.f}"></b>`:""}${x.g?`<b class="seg prog" style="flex:${x.g}"></b>`:""}${x.p?`<b class="seg pass" style="flex:${x.p}"></b>`:""}</div></div>`).join("")}
    </div><div class="ccx">${data.map(x=>`<span>${lab(x.sl)}</span>`).join("")}</div>
    <table class="sr-only"><tr><th>${t.semLbl}</th><th>${t.ccPass}</th><th>${t.ccProg}</th><th>${t.ccFail}</th></tr>${data.map(x=>`<tr><td>${slotName(x.sl)}</td><td>${x.p}</td><td>${x.g}</td><td>${x.f}</td></tr>`).join("")}</table></figure>`;
}

// the chart's tooltip: shown for the column under the pointer (or focused / tapped), it slides from column to column
// and is kept inside the plot so it never runs off the page on a narrow window
function ccShow(col){
  const plot=col.closest(".ccplot"),tip=plot.querySelector(".cctip"),was=tip.classList.contains("on");
  plot.querySelectorAll(".cccol.on").forEach(c=>c!==col&&c.classList.remove("on"));col.classList.add("on");plot.classList.add("hov");
  tip.textContent=col.dataset.tip;tip.classList.toggle("jump",!was);
  const W=plot.clientWidth,w=tip.offsetWidth,h=tip.offsetHeight,cx=col.offsetLeft+col.offsetWidth/2,top=col.querySelector(".ccstack").offsetTop;
  tip.style.left=Math.max(0,Math.min(W-w,cx-w/2))+"px";tip.style.top=Math.max(-h-4,top-h-26)+"px";
  if(!was)requestAnimationFrame(()=>{tip.classList.remove("jump");tip.classList.add("on")});
}
function ccHide(plot){plot.classList.remove("hov");plot.querySelectorAll(".cccol.on").forEach(c=>c.classList.remove("on"));const tip=plot.querySelector(".cctip");if(tip)tip.classList.remove("on")}
document.addEventListener("pointerover",e=>{const c=e.target.closest&&e.target.closest(".cccol");if(c)ccShow(c)});
document.addEventListener("pointerout",e=>{const p=e.target.closest&&e.target.closest(".ccplot");if(p&&!p.contains(e.relatedTarget)&&!p.contains(document.activeElement))ccHide(p)});
document.addEventListener("focusin",e=>{const c=e.target.closest&&e.target.closest(".cccol");if(c)ccShow(c)});
document.addEventListener("focusout",e=>{const p=e.target.closest&&e.target.closest(".ccplot");if(p&&!p.contains(e.relatedTarget))ccHide(p)});

/* ---------- Windows: the plan, chart and milestones each have their own window ---------- */
// the pill under the Credits stepper flows from the year or semester shown before to the new one: the redraw makes new
// dots, so the old one shrinks while the new one grows (same view only; switching views just glides the window)
let dotPrev=null;
function dotMorph(){
  const ds=[...document.querySelectorAll("#planbox .crdots i")],i=ds.findIndex(d=>d.classList.contains("on")),v=S.crView||"year",p=dotPrev;
  dotPrev=i<0?null:{v,i};
  if(!p||p.v!==v||p.i===i||i<0||!ds[p.i]||noMotion()||!ds[i].offsetParent)return;
  // read before animating: a computed style is live and would hand back the animated value
  const look=d=>{const c=getComputedStyle(d);return {width:c.width,backgroundColor:c.backgroundColor}},on=look(ds[i]),off=look(ds[p.i]),ease={duration:480,easing:"cubic-bezier(.2,.8,.2,1)"};
  ds[p.i].animate([on,off],ease);ds[i].animate([off,on],ease);
}
function renderSide(){
  document.getElementById("planbox").innerHTML=creditsHtml();dotMorph();queueMicrotask(syncSegs);
  document.getElementById("msbox").innerHTML=badgesHtml();
  const gr=document.querySelector("#foot .grades");if(gr)gr.innerHTML=gradeChips();
}

/* ---------- Layout: the order of the windows and which are shown, edited in "Edit layout" ---------- */
// S.layout = {order:[window ids], off:{id:true}}; Progress and Courses can be moved but never hidden.
// Courses come first since 5.0 (WINS_OLD is the order before it: a saved layout still in that order was never arranged by hand)
const WINS=["courses","summary","dates","plan","upnext","ms","hist"],WIN_FIXED=["summary","courses"];
const WINS_OLD=["summary","upnext","dates","plan","courses","ms","hist"];
let editing=false;
// Milestones start switched off (WIN_OFF); a window someone switched on is stored as off:false
const WIN_OFF={ms:true,upnext:true};
// a window added in a later version goes right after the window before it in WINS, not to the end of a saved order
const lay=()=>{const l=S.layout||{},o=(l.order||[]).filter(w=>WINS.includes(w));
  WINS.forEach((w,i)=>{if(o.includes(w))return;const prev=WINS.slice(0,i).reverse().find(x=>o.includes(x));o.splice(prev?o.indexOf(prev)+1:0,0,w)});
  return {order:o,off:Object.assign({},WIN_OFF,l.off)}};
const winEl=id=>document.querySelector(`.win[data-win="${id}"]`);
// presets (Settings and the setup) only switch windows on or off; the order stays the way it was arranged
const PRESETS={min:WIN_FIXED,std:["summary","dates","courses","hist"],all:WINS};
const presetNow=()=>{const l=lay();return Object.keys(PRESETS).find(p=>WINS.every(w=>WIN_FIXED.includes(w)||!l.off[w]===PRESETS[p].includes(w)))||""};
const presetOff=p=>{const off={};WINS.forEach(w=>{if(!WIN_FIXED.includes(w))off[w]=!PRESETS[p].includes(w)});return off};
// someone new (or after a full reset) starts on Standard; a saved layout is never changed for them
const stdLayout=()=>({order:WINS.slice(),off:presetOff("std")});
function setPreset(p){
  // in edit mode every window that changes folds or unfolds the way its own switch does
  if(editing){const want=presetOff(p);Object.keys(want).filter(id=>want[id]!==!!lay().off[id]).forEach(id=>toggleWin(id,document.querySelector(`[data-wsw="${id}"]`)));presetSync();return}
  S.layout={order:lay().order,off:presetOff(p)};changed();presetSync();applyLayoutAnim();
}
// outside edit mode a window that was switched off fades and folds to nothing (its gap closing too) before it really
// goes, so the windows below glide up instead of jumping; one switched on does the reverse, growing from nothing while
// the windows below slide down
function applyLayoutAnim(){
  if(editing||noMotion()||behindSettings())return applyLayout();
  const was=winsShown(),off=lay().off,gap=parseFloat(getComputedStyle(document.getElementById("app")).rowGap)||0;
  const grow=(w,from)=>{w.style.overflow="hidden";
    w.animate([from,{height:w.offsetHeight+"px",opacity:1,transform:"none",marginBottom:"0px"}],{duration:380,easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish=()=>w.style.overflow=""};
  // grows only what this applyLayout() shows: a later call may already have shown (and be growing) a window not in was
  const fin=()=>{const hid=[...document.querySelectorAll("#app>.win")].filter(w=>!w.offsetHeight);applyLayout();
    hid.filter(w=>w.offsetHeight).forEach(w=>grow(w,{height:"0px",opacity:0,transform:"scale(.97)",marginBottom:-gap+"px"}))};
  // switched on again while it still folds away (the call before is still running): it grows back from where it got to,
  // and without its going mark that call leaves it alone
  was.filter(w=>w.dataset.going&&!off[w.dataset.win]).forEach(w=>{const c=getComputedStyle(w),from={height:c.height,opacity:c.opacity,transform:c.transform,marginBottom:c.marginBottom};
    delete w.dataset.going;w.getAnimations().forEach(a=>a.cancel());grow(w,from)});
  const going=winsShown().filter(w=>off[w.dataset.win]&&!WIN_FIXED.includes(w.dataset.win)&&!w.dataset.going);
  if(!going.length)return fin();
  let left=going.length;
  going.forEach(w=>{w.dataset.going=1;w.style.overflow="hidden";
    const a=w.animate([{height:w.offsetHeight+"px",opacity:1,transform:"none",marginBottom:"0px"},{height:"0px",opacity:0,transform:"scale(.97)",marginBottom:-gap+"px"}],{duration:340,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
    let done=false;const end=()=>{if(done)return;done=true;
      if(--left)return;fin();going.filter(x=>x.dataset.going).forEach(x=>{delete x.dataset.going;x.style.overflow="";x.getAnimations().forEach(y=>y.cancel())})};
    a.onfinish=end;setTimeout(end,420)});
}
// every preset switch on the page (Settings, the setup) and its line of text show the current choice; none when it's a mix
function presetSync(){
  const t=L(),p=presetNow();
  document.querySelectorAll("[data-layp],[data-wlp]").forEach(b=>b.setAttribute("aria-pressed",String((b.dataset.layp||b.dataset.wlp)===p)));
  document.querySelectorAll("#lp-desc,#wlp-desc").forEach(el=>el.textContent=t.layPDesc[p||"own"]);
  syncSegs();
}
function applyLayout(){
  const L0=lay(),wrap=document.getElementById("app"),foot=document.getElementById("foot");
  // windows are only moved when the order really differs, so a box you are typing in keeps its focus
  const now=[...wrap.querySelectorAll(":scope>.win")].map(w=>w.dataset.win).join();
  // windows that change places glide there (FLIP) instead of jumping
  if(now!==L0.order.join()){const top=new Map(noMotion()?[]:winsShown().map(w=>[w,w.getBoundingClientRect().top]));
    L0.order.forEach(id=>wrap.insertBefore(winEl(id),foot));
    top.forEach((y,w)=>{const dy=y-w.getBoundingClientRect().top;if(Math.abs(dy)>.5)w.animate([{transform:`translateY(${dy}px)`},{transform:"none"}],{duration:420,easing:"cubic-bezier(.2,.8,.2,1)"})})}
  L0.order.forEach(id=>winEl(id).classList.toggle("off",!WIN_FIXED.includes(id)&&!!L0.off[id]));
}
function winBar(id){
  const t=L(),fixed=WIN_FIXED.includes(id),on=fixed||!lay().off[id];
  return `<div class="winbar" tabindex="0" title="${t.layMove}" aria-label="${esc(t.winT[id])} · ${t.layMove}"><span class="grip" aria-hidden="true">⠿</span><b>${t.winT[id]}</b>
    ${fixed?`<span class="wfix">${t.layFixed}</span>`:`<span class="wswl">${on?t.layOn:t.layOff}</span><button type="button" class="wsw" role="switch" aria-checked="${on}" aria-label="${esc(t.winT[id])}" data-wsw="${id}"><span></span></button>`}</div>`;
}
function drawBars(){
  document.querySelectorAll(".winbar").forEach(b=>b.remove());
  if(!editing)return;
  WINS.forEach(id=>winEl(id).insertAdjacentHTML("afterbegin",winBar(id)));
  const t=L();document.getElementById("ed-title").textContent=t.layBarT;document.getElementById("ed-hint").textContent=t.layBarHint;
  document.getElementById("ed-reset").textContent=t.layReset;document.getElementById("ed-done").textContent=t.layDone;
  presetSync();
}
// entering: the toolbar drops in from the top and the windows settle into their previews one after another;
// leaving: the toolbar lifts away, the windows dip, then grow back to full size in the same rolling order
const winsShown=()=>[...document.querySelectorAll("#app>.win")].filter(w=>w.offsetHeight);
const winsBelow=id=>{const ws=winsShown();return ws.slice(ws.indexOf(winEl(id))+1)};
function winsIn(from){
  const an=winsShown().map((w,i)=>w.animate([{opacity:0,transform:from},{opacity:1,transform:"none"}],{duration:340,delay:Math.min(i,8)*45,easing:"cubic-bezier(.2,.8,.2,1)",fill:"backwards"}));
  // if the browser pauses the animations (a background tab), never leave a window invisible
  setTimeout(()=>an.forEach(a=>{try{a.finish()}catch(e){}}),1500);
}
let edBusy=false;
function enterEdit(){
  if(editing||edBusy)return;
  closeSettings(true);editing=true;document.body.classList.add("editing");const bar=document.getElementById("edbar");bar.hidden=false;
  applyLayout();drawBars();edRoom();scrollTo({top:0});
  if(!noMotion()){
    bar.animate([{opacity:0,transform:"translate(-50%,-130%)"},{opacity:1,transform:"translate(-50%,0)"}],{duration:380,easing:"cubic-bezier(.2,.9,.3,1.15)"});
    document.querySelector(".top").animate([{transform:"translateY(-60px)"},{transform:"none"}],{duration:380,easing:"cubic-bezier(.2,.8,.2,1)"});snapSoon();
    winsIn("scale(.94) translateY(14px)");
  }
  document.querySelector(".winbar").focus({preventScroll:true});
}
function exitEdit(now){
  if(!editing||edBusy)return;
  const finish=()=>{
    editing=false;edBusy=false;document.body.classList.remove("editing");document.getElementById("edbar").hidden=true;
    document.getElementById("app").style.paddingTop="";
    drawBars();applyLayout();alignRows();
    if(!now&&!noMotion()){winsIn("scale(.97) translateY(-10px)");document.querySelector(".top").animate([{transform:"translateY(40px)"},{transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.8,.2,1)"})}
    snapSoon();
  };
  if(now||noMotion())return finish();
  edBusy=true;
  document.getElementById("edbar").animate([{opacity:1,transform:"translate(-50%,0)"},{opacity:0,transform:"translate(-50%,-130%)"}],{duration:220,easing:"ease-in",fill:"forwards"});
  winsShown().forEach(w=>w.animate([{opacity:1,transform:"none"},{opacity:0,transform:"scale(.97)"}],{duration:200,easing:"ease-in",fill:"forwards"}));
  setTimeout(()=>{document.querySelectorAll("#app>.win,#edbar").forEach(el=>el.getAnimations().forEach(a=>a.cancel()));finish()},230);
}
// switching a window on / off in edit mode: the switch knob slides (the switch is updated, not redrawn) and the
// window folds up to just its bar, or unfolds back to its preview
function toggleWin(id,sw){
  const l=lay(),off=!l.off[id],w=winEl(id),t=L();
  l.off[id]=off;S.layout={order:lay().order,off:l.off};changed();
  sw.setAttribute("aria-checked",String(!off));sw.previousElementSibling.textContent=off?t.layOff:t.layOn;
  if(noMotion()){w.classList.toggle("off",off);return}
  const h0=w.offsetHeight,bar=w.querySelector(".winbar").offsetHeight,body=[...w.children].filter(c=>!c.classList.contains("winbar"));
  // flipped again half-way: the last fold or unfold stops where it is (not the switch knob's slide in the bar)
  const op=body.map(c=>getComputedStyle(c).opacity);[w,...body].forEach(e=>e.getAnimations().forEach(a=>a.cancel()));
  if(off){
    // fold: the preview shrinks under the bar first, then the window really switches off
    const a=w.animate([{height:h0+"px"},{height:bar+"px"}],{duration:300,easing:"cubic-bezier(.4,0,.2,1)"});
    body.forEach((c,i)=>c.animate([{opacity:op[i]},{opacity:0}],{duration:220,fill:"forwards"}));
    // a fold cancelled by switching back on must not switch the window off when its fallback timer fires
    let done=false;const end=()=>{if(done)return;done=true;a.cancel();w.classList.add("off");body.forEach(c=>c.getAnimations().forEach(x=>x.cancel()))};
    a.onfinish=end;a.oncancel=()=>done=true;setTimeout(end,380);
  }else{
    // unfold: the window switches on, then grows from its bar to the full preview while the content fades in
    const shut=w.classList.contains("off");w.classList.remove("off");const h1=w.offsetHeight;
    w.animate([{height:h0+"px"},{height:h1+"px"}],{duration:340,easing:"cubic-bezier(.2,.8,.2,1)"});
    body.forEach((c,i)=>c.animate([{opacity:shut?0:op[i]},{opacity:1}],{duration:300,delay:80,fill:"backwards"}));
  }
}
// the toolbar floats over the top of the page, so the page starts below it (its height differs on a phone)
function edRoom(){if(editing)document.getElementById("app").style.paddingTop=(document.getElementById("edbar").offsetHeight+24)+"px"}
addEventListener("resize",edRoom);
function saveLayout(){S.layout={order:[...document.querySelectorAll("#app>.win")].map(w=>w.dataset.win),off:lay().off};changed()}
// dragging a window by its bar: it follows the pointer, the others slide out of its way
let wdrag=null;
function wplace(){
  const d=wdrag,win=d.win,want=d.top0+(d.y+scrollY-d.y0);
  let r=win.getBoundingClientRect(),base=r.top+scrollY-d.tx;
  const vis=[...document.querySelectorAll("#app>.win")].filter(w=>w!==win&&w.offsetHeight);
  const mid=want+r.height/2,i=vis.findIndex(w=>{const b=w.getBoundingClientRect();return b.top+scrollY+b.height/2>mid});
  const before=i<0?document.getElementById("foot"):vis[i];
  if(win.nextElementSibling!==before){
    const rects=new Map(vis.map(w=>[w,w.getBoundingClientRect().top]));
    win.parentNode.insertBefore(win,before);
    if(!noMotion())vis.forEach(w=>{const dy=rects.get(w)-w.getBoundingClientRect().top;if(dy)w.animate([{transform:`translateY(${dy}px)`},{transform:"none"}],{duration:200,easing:"cubic-bezier(.2,.8,.2,1)"})});
    r=win.getBoundingClientRect();base=r.top+scrollY-d.tx;
  }
  d.tx=want-base;win.style.transform=`translateY(${d.tx}px)`;
}
document.addEventListener("pointerdown",e=>{
  if(!editing||wdrag)return;const bar=e.target.closest(".winbar");if(!bar||e.target.closest(".wsw"))return;
  e.preventDefault();const win=bar.parentElement,r=win.getBoundingClientRect();
  wdrag={win,pid:e.pointerId,y0:e.clientY+scrollY,y:e.clientY,top0:r.top+scrollY,tx:0};
  win.classList.add("lifted");
  wdrag.timer=setInterval(()=>{if(!wdrag)return;const y=wdrag.y,m=70;if(y<m){scrollBy({top:-14,behavior:"instant"});wplace()}else if(y>innerHeight-m){scrollBy({top:14,behavior:"instant"});wplace()}},16);
});
addEventListener("pointermove",e=>{if(wdrag&&e.pointerId===wdrag.pid){wdrag.y=e.clientY;wplace()}});
function wdrop(){
  if(!wdrag)return;const d=wdrag;wdrag=null;clearInterval(d.timer);
  const w=d.win,tx=d.tx;w.style.transform="";w.classList.remove("lifted");
  if(tx&&!noMotion())w.animate([{transform:`translateY(${tx}px)`},{transform:"none"}],{duration:180,easing:"ease-out"});
  saveLayout();
}
addEventListener("pointerup",wdrop);addEventListener("pointercancel",wdrop);
// keyboard: Alt + ↑ / ↓ on a window bar moves the window one place
document.addEventListener("keydown",e=>{
  if(!editing)return;
  if(e.key==="Escape"&&!document.getElementById("modal")){exitEdit();return}
  const bar=e.target.closest&&e.target.closest(".winbar");if(!bar||!e.altKey||(e.key!=="ArrowUp"&&e.key!=="ArrowDown"))return;
  e.preventDefault();const win=bar.parentElement,sib=e.key==="ArrowUp"?win.previousElementSibling:win.nextElementSibling;
  if(!sib||!sib.classList.contains("win"))return;
  e.key==="ArrowUp"?win.parentNode.insertBefore(win,sib):win.parentNode.insertBefore(sib,win);
  saveLayout();bar.focus();
});

/* ---------- Version history page ---------- */
let logSel=0;
const logDate=iso=>new Date(iso+"T12:00:00").toLocaleDateString(LOC(),{day:"numeric",month:"short",year:"numeric"});
function renderLog(anim){
  const t=L(),k=LI(),e=CHANGELOG[logSel];
  document.getElementById("lg-title").textContent=t.logT;document.getElementById("lg-desc").textContent=t.logDesc;
  const lg=document.getElementById("logo2");setLogo(lg);lg.alt=t.logoAlt;snapSoon();
  verChip();
  const sb=document.getElementById("set-btn2");sb.setAttribute("aria-label",t.settings);sb.title=t.settings;
  const bb=document.getElementById("log-back");bb.setAttribute("aria-label",t.logBack);bb.title=t.logBack;
  document.getElementById("loglist").setAttribute("aria-label",t.logVers);
  document.getElementById("lg-ver").textContent=t.verLbl(APP_VER,logDate(APP_DATE));
  // a major version and its updates share the codename's colours: the x.0 glows, the updates after it are quieter
  const kind=x=>x.major?"major":codeOf(x)?"sub":"";
  // one group per major (5.x … 1.x): x.0 first, then its updates newest first; the group of the version on screen is open
  const majs=[...new Set(CHANGELOG.map(x=>parseInt(x.v,10)))],selM=parseInt(e.v,10);
  const item=i=>{const x=CHANGELOG[i],cn=codeOf(x),kd=kind(x);
    return `<li><button type="button" class="logitem${kd?" "+kd:""}${i===logSel?" on":""}" data-logv="${i}"${i===logSel?' aria-current="true"':""}>
    <span class="lv mono">${x.v}</span><span class="lt">${esc(x.t[k]||x.t[1])}</span><span class="ld">${logDate(x.d)}${kd?` <b class="lmaj ${kd}">${cn?cn.n:t.logMajor}</b>`:""}</span></button></li>`};
  document.getElementById("loglist").innerHTML=`<h2 class="grouph">${t.logVers}</h2>${majs.map(M=>{
    const ix=CHANGELOG.map((x,i)=>i).filter(i=>parseInt(CHANGELOG[i].v,10)===M).sort((a,b)=>(CHANGELOG[b].v===M+".0.0")-(CHANGELOG[a].v===M+".0.0")||a-b),cn=CODENAMES[M];
    return `<details class="loggrp" data-maj="${M}"${M===selM?" open":""}><summary><b>v${M}</b>${cn?`<span>${cn.n}</span>`:""}</summary><ol>${ix.map(item).join("")}</ol></details>`}).join("")}${betaBtn()}`;
  const sec=(key,cls)=>e[key]&&e[key].length?`<section class="logcat ${cls}"><h3><span class="tag">${t.logCat[key]}</span></h3><ul>${e[key].map(x=>`<li>${esc(x[k]||x[1])}</li>`).join("")}</ul></section>`:"";
  const m=document.getElementById("logmain"),cn=codeOf(e),kd=kind(e);
  const cnt=key=>(e[key]||[]).length,sum=t.logMajSub(cnt("n")+cnt("i")+cnt("f"),cnt("n"),cnt("i"),cnt("f"));
  m.dataset.maj=parseInt(e.v,10);m.classList.toggle("major",kd==="major");m.classList.toggle("sub",kd==="sub");
  const head=kd==="major"?`<p class="logmajor">${cn?`<em>${t.logFam(parseInt(e.v,10))}</em>`:""}<span>${cn?cn.n:t.logMajor}</span><small>${sum}</small></p>${cn?`<p class="logwhy">${esc(cn.why[k]||cn.why[1])}</p>`:""}`
    :kd==="sub"?`<p class="logmajor sub"><span>${cn.n}</span><small>${t.logUpd(e.v)}</small></p>`:"";
  m.innerHTML=`${head}<p class="logkicker mono">${logDate(e.d)}</p><h2 class="logtitle"><span class="mono">${e.v}</span> ${esc(e.t[k]||e.t[1])}</h2>${verUse(e.v)}${sec("n","n")}${sec("i","i")}${sec("f","f")}${e.link?`<p style="margin:0"><a class="btn plain" href="${e.link[0]}" target="_blank" rel="noopener" title="${esc(e.link[1][k]||e.link[1][1])}" aria-label="${esc(e.link[1][k]||e.link[1][1])}"><span class="betalogo">${HMARK()}<b>Hulko</b><i>BETA</i></span></a></p>`:""}`;
  if(anim&&!noMotion())m.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"none"}],{duration:260,easing:"cubic-bezier(.2,.8,.2,1)"});
}
function openLog(){
  closeSettings(true);exitEdit(true);logSel=0;logBackY=scrollY;renderLog();document.body.classList.add("inlog");
  swap("app","logview");
}
let logBackY=0;
function closeLog(){swap("logview","app",()=>{document.body.classList.remove("inlog");alignRows();scrollTo({top:logBackY,behavior:"instant"})})}
// the page is left at once when the tracker locks itself
function leaveLogNow(){const v=document.getElementById("logview");if(v.hidden)return;v.hidden=true;document.getElementById("app").hidden=false;document.body.classList.remove("inlog")}

/* ---------- Up next: the next step of every running course, most urgent first ---------- */
let upAll=false;
function urgency(d,k,r){
  let u=10;const du=nextDue(d,k,r);
  if(du)u+=Math.max(0,60-du.n*4);
  if(d.exam)u+=[0,25,55][Math.min(2,k.fails)];
  if(k.zeroRisk)u+=45;
  if((d.t==="Cr+Ex"||d.t==="Cr")&&!k.creditOk)u+=15;
  return u;
}
/* ---------- Timetable: an iCal (.ics) export of your week, so dates get their start time ---------- */
// every lesson of a known course is kept as {c: course, k: kind, d: day, s: start in minutes}; weekly repeats are
// expanded (RRULE FREQ=WEEKLY with UNTIL / COUNT / INTERVAL, EXDATE). Times with a time zone are taken as local time.
function knownCodes(){const set=new Set(allCourses().map(d=>d.c));for(const k in PCAT[prog()])PCAT[prog()][k].forEach(r=>set.add(r[0]));return set}
const icsWhen=v=>{const m=/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/.exec(v||"");if(!m)return null;
  return m[7]?new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5])):new Date(+m[1],m[2]-1,+m[3],+(m[4]||0),+(m[5]||0))};
const isoOf=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
function parseTimetable(text){
  const lines=String(text).replace(/\r?\n[ \t]/g,"").split(/\r?\n/),evs=[];let e=null;
  for(const ln of lines){
    if(ln==="BEGIN:VEVENT"){e={ex:[]};continue}
    if(ln==="END:VEVENT"){if(e)evs.push(e);e=null;continue}
    if(!e)continue;const i=ln.indexOf(":");if(i<0)continue;
    const name=ln.slice(0,i).split(";")[0].toUpperCase(),val=ln.slice(i+1);
    if(name==="EXDATE")e.ex.push(...val.split(",").map(v=>{const w=icsWhen(v);return w?isoOf(w):""}));else e[name]=val;
  }
  const codes=knownCodes(),own=new Set(allCourses().map(d=>d.c)),out=[],esc1=s=>(s||"").replace(/\\[,;n]/g," ");
  for(const ev of evs){
    const txt=`${esc1(ev.SUMMARY)} ${esc1(ev.DESCRIPTION)}`;
    // your own courses before the catalogue's ("FIT VUT" in a description is also a catalogue course), the summary before the description
    const c=[own,codes].reduce((x,set)=>x||icsCode(esc1(ev.SUMMARY),set)||icsCode(esc1(ev.DESCRIPTION),set),null);const st=icsWhen(ev.DTSTART);if(!c||!st)continue;
    // fin: a real exam (not a midterm or credit test), which may fill an empty exam term
    const f=fold(txt),fin=/zkousk|skusk|\bexam/.test(f)&&!/pulsem|polsem|mid-?term/.test(f),k=fin||/zkous|skusk|exam|zapoct|test|pisem|pisom|zkouska/.test(f)?"exam":/cvic|exerc|lab|semin|pocitac/.test(f)?"ex":/predn|lecture|prednas/.test(f)?"lec":"other";
    const s=st.getHours()*60+st.getMinutes(),en=icsWhen(ev.DTEND),days=[],e=en&&en.getHours()*60+en.getMinutes()>s?en.getHours()*60+en.getMinutes():s+90;
    const rr=Object.fromEntries((ev.RRULE||"").split(";").filter(Boolean).map(x=>x.split("=")));
    if(rr.FREQ==="WEEKLY"){const step=7*(+rr.INTERVAL||1),until=rr.UNTIL?icsWhen(rr.UNTIL):null,count=+rr.COUNT||0;
      for(let n=0,d=new Date(st);n<(count||40);n++,d=new Date(d.getFullYear(),d.getMonth(),d.getDate()+step)){if(until&&d>until)break;days.push(isoOf(d))}}
    else days.push(isoOf(st));
    for(const d of days)if(!ev.ex.includes(d))out.push(fin?{c,k,d,s,e,x:1}:{c,k,d,s,e});
  }
  return out;
}
// the course of an event: a known code among its words, a whole word first (BPC-EL1), then its parts split at "-" (IZP-cv)
function icsCode(s,codes){const w=s.split(/[^\p{L}\p{N}-]+/u).filter(Boolean);
  return w.find(x=>codes.has(x))||w.flatMap(x=>x.split("-")).find(x=>codes.has(x))||null}
// the timetable's exams go into the exam terms of a course that has no exam dates yet: up to three days ahead, in date order
function ttExams(ev){
  const out=[];if(S.noDates)return out;
  for(const d of allCourses()){const r=cs(d.c);if(!d.exam||r.status==="passed"||r.status==="failed"||(r.examDate||[]).some(Boolean))continue;
    const days=[...new Set(ev.filter(e=>e.c===d.c&&e.x&&daysTo(e.d)>=0).map(e=>e.d))].sort().slice(0,3);
    if(days.length){days.forEach((iso,i)=>dtSet(`ex|${d.c}|${i}`,iso));out.push(d.c)}}
  return out;
}
function importTimetable(file){
  const t=L(),fr=new FileReader();
  fr.onload=()=>{const ev=parseTimetable(fr.result);if(!ev.length)return toastMsg(t.ttNone,3200,true);
    S.tt={at:Date.now(),ev};const ex=ttExams(ev);changed();rerender();renderSettings();welRefresh();
    const msg=t.ttDone(ev.length,new Set(ev.map(x=>x.c)).size);
    if(!ex.length)return toastMsg(msg,3200);
    undoToast(msg+" "+t.ttExams(ex.length),()=>{ex.forEach(c=>[0,1,2].forEach(i=>dtSet(`ex|${c}|${i}`,"")));rerender();renderHistory()})};
  fr.readAsText(file);
}
document.getElementById("tt-file").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(f)importTimetable(f);e.target.value=""});
function ttDesc(){const t=L();if(!S.tt)return t.ttNo;const ev=S.tt.ev;return t.ttHave(ev.length,new Set(ev.map(x=>x.c)).size)}
// the start time of a course on a day: an exam term only matches an exam event; a deadline or test takes an exam / test
// event first, then the course's exercise (tests are written there), then any lesson
function ttTime(c,iso,exam){
  const ev=(S.tt&&S.tt.ev||[]).filter(e=>e.c===c&&e.d===iso);if(!ev.length)return null;
  for(const k of exam?["exam"]:["exam","ex","lec","other"]){const e=ev.filter(x=>x.k===k).sort((a,b)=>a.s-b.s)[0];if(e)return e.s}
  return null;
}
const hhmm=m=>`${Math.floor(m/60)}:${String(m%60).padStart(2,"0")}`;
const atOf=(iso,m)=>{const [y,mo,d]=iso.split("-").map(Number);return new Date(y,mo-1,d,Math.floor(m/60),m%60)};
// "in 3 days", or with the hours-and-minutes setting and a known time: "in 2 d 4 h", "in 3 h 20 min", "in 40 min"
function cdText(iso,m){
  const t=L();if(!S.preciseCd||m==null)return t.dueIn(daysTo(iso));
  const diff=Math.round((atOf(iso,m)-Date.now())/6e4);if(diff<=0)return t.cdNow;
  return t.cdIn(Math.floor(diff/1440),Math.floor(diff%1440/60),diff%60);
}
// a new day while the page stayed open (an installed app left running overnight): every "in N days" is drawn again
let cdDay=isoOf(new Date());
function cdTick(){
  if(!S||document.hidden)return;const day=isoOf(new Date());
  if(day!==cdDay){cdDay=day;return rerender()}
  if(S.preciseCd&&!document.getElementById("app").hidden){renderDates();renderUpNext()}
}
setInterval(cdTick,60000);document.addEventListener("visibilitychange",cdTick);addEventListener("focus",cdTick);
/* ---------- Dates: every exam term and deadline ahead in one list, and all of them as one calendar file ---------- */
let datesAll=false;
function allDates(){
  const t=L(),lb=[t.regular,t.resit1,t.resit2],out=[];if(S.noDates)return out;
  for(const d of allCourses()){const r=cs(d.c);if(r.status==="passed"||r.status==="failed")continue;
    if(d.exam){const pl=planOf(calc(d),r);
      let on=false;
      (r.examDate||[]).forEach((iso,i)=>{if(!iso||i<pl||num(r.exam[i])!=null||daysTo(iso)<0)return;out.push({iso,d,what:`${t.examCap} · ${lb[i]}`,uid:"exam"+i,plan:!on,m:ttTime(d.c,iso,true)});on=true});
      if(r.reg)out.push({iso:r.reg,d,what:t.regWhat,uid:"reg",m:null})}
    const ps=partsOf(d);
    for(const [key,iso] of Object.entries(r.due||{})){const p=ps.find(x=>x.key===key);if(iso&&p&&num(p.val)==null)out.push({iso,d,what:p.n,uid:key,m:ttTime(d.c,iso,false)})}
  }
  // a date with a known time is over once that time has passed
  const now=Date.now();
  return out.map(x=>({...x,n:daysTo(x.iso)})).filter(x=>x.n>=0&&!(x.m!=null&&atOf(x.iso,x.m)<now)).sort((a,b)=>a.n-b.n||(a.m??1440)-(b.m??1440)||a.d.c.localeCompare(b.d.c));
}
// exam clashes among the dates ahead: two exams on one day or on back-to-back days, and, once a timetable is imported, an
// exam that starts during another course's class. shortcut: an exam is taken to last 2 hours and a class without a known
// end 90 minutes (the timetable has no exam length); change if a course's exam is longer
const EXAM_MIN=120;
function clashes(list){
  const t=L(),ex=list.filter(x=>x.plan),out=[],hit=new Set(),key=x=>x.d.c+"|"+x.uid;
  for(let i=0;i<ex.length;i++)for(let j=i+1;j<ex.length;j++){const a=ex[i],b=ex[j],gap=Math.abs(a.n-b.n);
    if(a.d.c===b.d.c||gap>1)continue;
    out.push(gap?t.clNext(a.d.c,b.d.c,fmtDay(a.iso)):t.clSame(a.d.c,b.d.c,fmtDay(a.iso)));hit.add(key(a));hit.add(key(b))}
  for(const x of ex){if(x.m==null)continue;
    const cl=((S.tt&&S.tt.ev)||[]).filter(e=>e.d===x.iso&&e.c!==x.d.c&&e.k!=="exam"&&e.s<x.m+EXAM_MIN&&(e.e??e.s+90)>x.m);
    for(const c of new Set(cl.map(e=>e.c))){out.push(t.clClass(x.d.c,c,fmtDay(x.iso),hhmm(x.m)));hit.add(key(x))}}
  return {out,hit,key};
}
const fmtDay=iso=>{const [y,m,d]=iso.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString(LOC(),{weekday:"short",day:"numeric",month:"short"})};
function renderDates(){
  const t=L(),box=document.getElementById("datesbox");if(!box)return;
  // the nearest date on one line above the courses; the full list is the Dates window
  const nl=document.getElementById("nextline"),nx=S.noDates?[]:allDates();
  nl.hidden=!nx.length;
  nl.innerHTML=nx.length?(x=>`<button type="button" class="nextitem" data-goto="${x.d.c}"><span class="k">${t.nextUp}</span><b>${fmtDay(x.iso)}</b><span class="code">${esc(x.d.c)}</span><span class="uptext">${esc(x.what)}</span><span class="updue${x.n<=3?" soon":""}">${cdText(x.iso,x.m)}</span></button>${nx.length>1?`<span class="then">${nx.slice(1,3).map(y=>`${fmtDay(y.iso)} · ${esc(y.d.c)}`).join(" · ")}</span>`:""}`)(nx[0]):"";
  box.parentElement.classList.toggle("empty",!!S.noDates);if(S.noDates){box.innerHTML="";return}
  const list=allDates(),shown=datesAll?list:list.slice(0,6),cl=clashes(list);
  box.innerHTML=`<div class="dhead"><h2 class="uptitle">${t.datesT}</h2>${list.length?`<button type="button" class="btn plain icsb" data-ics="1">${SVG_CAL}<span>${t.icsBtn}</span></button>`:""}</div>`
    +(cl.out.length?`<ul class="clashes" role="status" aria-label="${t.clashT}">${cl.out.map(x=>`<li><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:6px"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>${esc(x)}</li>`).join("")}</ul>`:"")
    +(list.length?`<ol class="uplist">${shown.map(x=>`<li><button type="button" class="upitem${x.n<=3?" hot":""}${cl.hit.has(cl.key(x))?" clash":""}" data-goto="${x.d.c}"><span class="dday">${fmtDay(x.iso)}${x.m!=null?` · ${hhmm(x.m)}`:""}</span><span class="code">${esc(x.d.c)}</span><span class="uptext">${esc(x.what)}</span><span class="updue${x.n<=3?" soon":""}">${cdText(x.iso,x.m)}</span></button></li>`).join("")}</ol>`
      +(list.length>6?`<button type="button" class="linkbtn upmore" data-datesmore="1">${datesAll?t.upLess:t.upMore(list.length)}</button>`:""):`<p class="emptyopt">${t.datesEmpty}</p>`)
    +planHtml(list);
}
// the exam period as a timeline of the terms you plan to take. Prep days = whole days free before the exam: from today for
// the first, and after the previous planned exam for the rest (back-to-back days = 0, like the clash warning)
function planHtml(list){
  const t=L(),pl=list.filter(x=>x.plan),lb=[t.regular,t.resit1,t.resit2];
  const none=allCourses().filter(d=>{const r=cs(d.c);if(!d.exam||(r.status!=="enrolled"&&r.status!=="credit"))return false;return planOf(calc(d),r)<3&&!pl.some(x=>x.d.c===d.c)}).map(d=>d.c);
  if(!pl.length&&!none.length)return "";
  return `<h3 class="grouph">${t.planT}</h3>${pl.length?`<ol class="tline">${pl.map((x,i)=>`<li><b>${fmtDay(x.iso)}</b><span class="code">${esc(x.d.c)}</span><span>${esc(x.what.split(" · ").pop())}</span><span class="prep${(i?x.n-pl[i-1].n-1:x.n)<2?" tight":""}">${t.prepD(Math.max(0,i?x.n-pl[i-1].n-1:x.n))}</span></li>`).join("")}</ol>`:""}`
    +(none.length?`<p class="pmut">${esc(t.planNoDate(none.join(", ")))}</p>`:"");
}
// one .ics file with every date ahead as an all-day event; the same course + item keeps its id, so importing
// the file again updates those events in calendars that support it
function exportIcs(){
  const t=L(),list=allDates();if(!list.length)return;
  const p=x=>String(x).padStart(2,"0"),now=new Date();
  const stamp=`${now.getUTCFullYear()}${p(now.getUTCMonth()+1)}${p(now.getUTCDate())}T${p(now.getUTCHours())}${p(now.getUTCMinutes())}${p(now.getUTCSeconds())}Z`;
  const e=v=>String(v).replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");
  const ev=list.map(x=>{const [y,m,d]=x.iso.split("-").map(Number),nx=new Date(y,m-1,d+1);
    const when=x.m!=null?[`DTSTART:${y}${p(m)}${p(d)}T${p(Math.floor(x.m/60))}${p(x.m%60)}00`,`DURATION:PT1H`]:[`DTSTART;VALUE=DATE:${y}${p(m)}${p(d)}`,`DTEND;VALUE=DATE:${nx.getFullYear()}${p(nx.getMonth()+1)}${p(nx.getDate())}`];
    // reminders: a day and an hour before; a date without a time gets 9:00 the day before and 7:00 that morning
    // (an hour before an all-day event would ring at 23:00 the night before)
    const al=(x.m!=null?["-P1D","-PT1H"]:["-PT15H","PT7H"]).flatMap(tr=>["BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${e(x.d.c+" · "+x.what)}`,`TRIGGER:${tr}`,"END:VALARM"]);
    return ["BEGIN:VEVENT",`UID:${x.d.c}-${x.uid}@fsi.hulko.xyz`,`DTSTAMP:${stamp}`,...when,
      `SUMMARY:${e(x.d.c+" · "+x.what)}`,`DESCRIPTION:${e(nm(x.d))}`,...al,"END:VEVENT"].join("\r\n")});
  const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Hulko//EN","CALSCALE:GREGORIAN",`X-WR-CALNAME:${e(t.title)}`,...ev,"END:VCALENDAR",""].join("\r\n");
  saveFile("hulko-dates.ics",ics,"text/calendar").then(()=>toastMsg(t.icsDone(list.length)),()=>{});
}
// progress card: a picture of the whole-study credits bar, drawn here on the device, without points, grades or names
async function shareCard(){
  const t=L(),st=stats(),W=1080,H=1080,cv=document.createElement("canvas");cv.width=W;cv.height=H;const x=cv.getContext("2d");
  const css=getComputedStyle(document.documentElement),v=k=>css.getPropertyValue(k).trim(),ink=v("--ink"),acc=v("--accent"),mut=v("--muted"),fd=v("--f-display"),fb=v("--f-body");
  x.fillStyle=v("--paper");x.fillRect(0,0,W,H);
  // the mark as a picture of its own: no page CSS reaches it, so its colours are written in
  const svg=HMARK().replace("<svg ",`<svg xmlns="http://www.w3.org/2000/svg" fill="${ink}" `).replace(/currentColor/g,ink).replace('class="n"',`class="n" fill="${acc}"`);
  const img=new Image();img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
  try{await img.decode();x.drawImage(img,96,96,120,120)}catch(e){}
  x.fillStyle=ink;x.textBaseline="middle";x.font=`700 76px ${fd}`;x.fillText("Hulko",240,158);
  const bx=96,bw=W-192,bh=44;let by=700;const round=(w,c,a)=>{x.globalAlpha=a;x.fillStyle=c;x.beginPath();x.roundRect(bx,by,w,bh,bh/2);x.fill();x.globalAlpha=1};
  if((S.view||"sem")==="sem"){
    // shared from the semester minimum: that minimum as the Progress window shows it (the 1st semester alone, later the
    // whole year), with its averages and its courses
    const c=cur(),y=c[0],isFirst=c==="1W",target=isFirst?sem1():yearTarget(y),val=(isFirst?st.bySlot[c]:st.byYear[y])||0;
    const inWin=st.list.filter(d=>{const r=cs(d.c);return isFirst?r.taken===c:r.taken[0]===y}),prog=inWin.filter(d=>["enrolled","credit"].includes(cs(d.c).status)).reduce((a,d)=>a+d.cr,0);
    const pS=Math.min(100,val/target*100),tS=Math.max(pS,Math.min(100,onTrack(inWin)/target*100)),av=avgOf(inWin),avS=isFirst?null:avgOf(inWin.filter(d=>cs(d.c).taken===c));
    x.fillStyle=mut;x.font=`400 32px ${fb}`;x.fillText((isFirst?slotName(c):t.yearN(y))+" · FSI VUT",96,300);
    x.fillStyle=ink;x.font=`700 200px ${fd}`;x.fillText(`${val} / ${target}`,90,450);
    x.fillStyle=mut;x.font=`500 30px ${fb}`;x.fillText(isFirst?t.minFirst:t.minYear(y),96,560);
    const avs=[avS&&`Ø ${avgFmt(avS.v)} ${t.avgSem}`,av&&`Ø ${avgFmt(av.v)} ${isFirst?t.avgSem:t.avgYear}`].filter(Boolean).join(" · ");
    if(avs)x.fillText(avs,96,608);
    by=670;round(bw,ink,.09);if(tS>pS)round(bw*tS/100,ink,.3);if(pS)round(Math.max(bh,bw*pS/100),ink,1);
    x.fillStyle=mut;x.font=`500 28px ${fb}`;x.fillText("0",bx,by+bh+44);x.textAlign="right";x.fillText(String(target),bx+bw,by+bh+44);x.textAlign="left";
    if(prog)x.fillText(t.cardProg(prog),96,812);
    // its courses as chips: the grade (or ✓) once passed, ✕ when failed; what doesn't fit in two rows is counted
    x.font=`600 26px ${v("--f-mono")}`;let cx=bx,cy=870;
    for(let k=0;k<inWin.length;k++){const d=inWin[k],r=cs(d.c),m=r.status==="passed"?gradeOf(d)||"✓":r.status==="failed"?"✕":"",s=m?d.c+" "+m:d.c,w=x.measureText(s).width+32;
      if(cx+w>bx+bw){if(cy>870){x.fillStyle=mut;x.fillText("+"+(inWin.length-k),cx,cy);break}cx=bx;cy+=56}
      x.globalAlpha=.08;x.fillStyle=ink;x.beginPath();x.roundRect(cx,cy-22,w,44,10);x.fill();x.globalAlpha=1;
      x.fillStyle=r.status==="passed"?v("--ok"):r.status==="failed"?v("--bad"):mut;x.fillText(s,cx+16,cy);cx+=w+12}
  }else{
    x.fillStyle=mut;x.font=`400 32px ${fb}`;x.fillText(t.cardSub,96,300);
    const TT=total(),pct=Math.min(100,st.passed/TT*100),pp=Math.min(100-pct,st.prog/TT*100);
    x.fillStyle=ink;x.font=`700 200px ${fd}`;x.fillText(Math.round(pct)+" %",90,480);
    x.fillStyle=mut;x.font=`500 40px ${fb}`;x.fillText(t.cardOf(st.passed),96,620);
    round(bw,ink,.09);
    if(pp)round(bw*(pct+pp)/100,acc,.3);
    if(pct)round(Math.max(bh,bw*pct/100),acc,1);
    x.fillStyle=mut;x.font=`500 28px ${fb}`;
    const mk=[[0,"0"],...yearMarks().map((m,i)=>[m,m+" · "+t.yearN(i+1)]),[TT,String(TT)]];mk.forEach(([c,l],i)=>{x.textAlign=i===0?"left":i===mk.length-1?"right":"center";x.fillText(l,bx+bw*c/TT,by+bh+44)});
    x.textAlign="left";if(st.prog){x.fillStyle=mut;x.fillText(t.cardProg(st.prog),96,860)}
  }
  x.fillStyle=mut;x.font=`500 30px ${fb}`;x.textAlign="right";x.fillText("fsi.hulko.xyz",W-96,H-90);
  const blob=await new Promise(ok=>cv.toBlob(ok,"image/png"));if(!blob)return;
  const f=new File([blob],"hulko-progress.png",{type:"image/png"});
  try{if(navigator.canShare&&navigator.canShare({files:[f]}))return await navigator.share({files:[f],title:t.cardBtn});await saveFile(f.name,blob,"image/png")}
  catch(e){if(e&&e.name==="AbortError")return;try{await saveFile(f.name,blob,"image/png")}catch(e2){}}
}
function renderUpNext(){
  const t=L(),box=document.getElementById("upnext"),items=[];
  for(const d of allCourses()){
    const r=cs(d.c);if(r.status!=="enrolled"&&r.status!=="credit")continue;
    const k=calc(d),risk=k.fails>=1||k.zeroRisk;
    const vs=risk?"risk":r.status==="credit"||((d.t==="Cr+Ex")&&k.creditOk&&(k.threshold!=null||d.zeroMax!=null))?"credit":"enrolled";
    const n=nextStep(d,k,r,vs);if(!n)continue;
    const du=nextDue(d,k,r),u=urgency(d,k,r);
    items.push({d,n,du,u,hot:(du&&du.n<=3)||k.fails>=2||(k.zeroRisk&&k.zeros===d.zeroMax),vs});
  }
  items.sort((a,b)=>b.u-a.u);
  box.parentElement.classList.toggle("empty",!items.length);
  if(!items.length){box.hidden=true;box.innerHTML="";return}
  const shown=upAll?items:items.slice(0,4);
  box.hidden=false;
  box.innerHTML=`<h2 class="uptitle">${t.upTitle}</h2><ol class="uplist">${shown.map(x=>`<li><button type="button" class="upitem${x.hot?" hot":""}" data-goto="${x.d.c}" data-vs="${x.vs}">
    <span class="code">${esc(x.d.c)}</span><span class="uptext">${esc(x.n)}</span>${x.du?`<span class="updue${x.du.n<=3?" soon":""}">${x.du.name?esc(x.du.name)+" · ":""}${cdText(x.du.iso,x.du.m)}</span>`:""}</button></li>`).join("")}</ol>
    ${items.length>4?`<button type="button" class="linkbtn upmore" data-upmore="1">${upAll?t.upLess:t.upMore(items.length)}</button>`:""}`;
}
// jump to a course from Up next: its semester, the card opened and briefly highlighted
function goTo(c){
  const r=cs(c);S.current=r.taken;S.open=S.open||{};S.open[c]=1;pickNow=c;render();changed();
  const el=document.getElementById("c-"+c);if(!el)return;
  el.scrollIntoView({behavior:noMotion()?"auto":"smooth",block:"center"});
  el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),1600);
}

/* ---------- Search: / (Ctrl or ⌘ K, or the magnifier) opens a course finder; ↑ ↓ and Enter pick; [ and ] change the semester ---------- */
function openSearch(){
  const app=document.getElementById("app");if(app.hidden||document.getElementById("modal")||!document.getElementById("settings").hidden)return;
  const t=L(),m=document.createElement("div");m.className="modal srch";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp" role="dialog" aria-modal="true" aria-label="${t.srchT}"><input id="sq" type="search" placeholder="${t.srchPh}" aria-label="${t.srchT}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"><ol class="sres" id="sres"></ol><p class="setnote">${t.srchHint}</p></div>`;
  document.body.append(m);
  const q=m.querySelector("#sq"),res=m.querySelector("#sres");let hits=[],on=0;
  const draw=()=>{const w=fold(q.value).split(" ").filter(Boolean),has=h=>w.every(x=>h.includes(x));
    hits=allCourses().filter(d=>has(fold(`${d.c} ${d.en||""} ${d.sk||""} ${d.cs||""}`))&&(w.length||cs(d.c).taken===cur())).slice(0,8);
    // optional courses not added yet, from the catalogue (this semester's offer first): picking one adds it there
    if(w.length&&hits.length<8){const have=new Set(allCourses().map(d=>d.c));
      for(const s of [cur(),...SLOTS])for(const x of catRows(s))if(hits.length<8&&!have.has(x[0])&&has(fold(`${x[0]} ${x[1]} ${x[2]}`))){have.add(x[0]);hits.push({c:x[0],en:x[1],sk:x[2],cs:x[2],add:s})}}
    on=Math.min(on,Math.max(hits.length-1,0));
    res.innerHTML=hits.length?hits.map((d,i)=>`<li><button type="button" data-sc="${esc(d.c)}" class="${i===on?"on":""}"><span class="code">${esc(d.c)}</span><span>${esc(nm(d))}</span><span class="sem">${d.add?"+ "+t.srchAdd(slotName(d.add)):slotName(cs(d.c).taken)}</span></button></li>`).join(""):`<li class="setnote">${t.srchNone}</li>`};
  const pick=d=>{closeModal();
    if(d.add&&addOptional(d.c,d.add)){cs(d.c).status=d.add===cur()?"enrolled":"planned";logIt({c:d.c,f:"addc"});renderHistory()}
    goTo(d.c)};
  q.addEventListener("input",()=>{on=0;draw()});
  q.addEventListener("keydown",e=>{
    if(e.key==="Enter"&&hits[on]){e.preventDefault();pick(hits[on])}
    else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();on=(on+(e.key==="ArrowDown"?1:hits.length-1))%Math.max(hits.length,1);draw()}});
  m.addEventListener("click",e=>{if(e.target===m)return closeModal(true);const b=e.target.closest("[data-sc]");if(b)pick(hits.find(d=>d.c===b.dataset.sc))});
  document.addEventListener("keydown",modalKey);draw();q.focus();
}
document.addEventListener("keydown",e=>{
  if(e.defaultPrevented||e.altKey||document.getElementById("app").hidden)return;
  const el=e.target,typing=el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName),mod=e.metaKey||e.ctrlKey;
  if((mod&&e.key.toLowerCase()==="k")||(!mod&&!typing&&e.key==="/")){e.preventDefault();openSearch();return}
  if(!typing&&!mod&&(e.key==="["||e.key==="]")&&!document.getElementById("modal")&&document.getElementById("settings").hidden)goSlot(e.key==="]"?1:-1);
});

/* ---------- Card order: drag a card (or Alt + ↑ / ↓) to place it where you want within its group ---------- */
// order is kept per semester and group: S.order["1W:C"] = ["IZP","IDM",…]; courses not in the list keep their place after it
function ordered(list,key){
  const o=(S.order&&S.order[key])||[];
  return list.map((d,i)=>[d,o.indexOf(d.c)<0?1e3+i:o.indexOf(d.c)]).sort((a,b)=>a[1]-b[1]).map(x=>x[0]);
}
function groupCodes(key){
  const [slot,g]=key.split(":"),list=allCourses().filter(d=>cs(d.c).taken===slot&&(g==="C"?d.k==="C":d.k!=="C"));
  return ordered(list,key).map(d=>d.c);
}
// put the existing card elements back into the columns in the new order, sliding each from where it was (FLIP)
function regroup(key,codes){
  const box=document.querySelector(`.courses[data-group="${key}"]`);if(!box)return;
  const cards=codes.map(c=>document.getElementById("c-"+c)).filter(Boolean),cols=[...box.children];
  const before=new Map(cards.map(el=>[el,el.getBoundingClientRect()]));
  cards.forEach((el,i)=>cols[i%cols.length].append(el));
  alignRows();
  if(noMotion())return;
  cards.forEach(el=>{
    if(el.classList.contains("drag-src"))return;
    const a=before.get(el),b=el.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
    if(dx||dy)el.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],{duration:220,easing:"cubic-bezier(.2,.8,.2,1)"});
  });
}
function saveOrder(key,codes){S.order=S.order||{};S.order[key]=codes;changed()}
let drag=null,dragEnded=0;
function startDrag(x,y){
  const card=drag.card,r=card.getBoundingClientRect();
  drag.on=true;clearTimeout(drag.timer);drag.start=groupCodes(drag.key).join();
  const g=card.cloneNode(true);g.removeAttribute("id");g.removeAttribute("open");g.querySelectorAll("[id]").forEach(e=>e.removeAttribute("id"));
  g.classList.add("ghost");g.style.width=r.width+"px";g.style.left=r.left+"px";g.style.top=r.top+"px";
  document.body.append(g);drag.g=g;drag.ox=x-r.left;drag.oy=y-r.top;drag.last=null;
  card.classList.add("drag-src");document.body.classList.add("dragging");
  drag.scroll=setInterval(()=>{if(!drag)return;const e=60,y=drag.y;if(y<e)scrollBy({top:-12,behavior:"instant"});else if(y>innerHeight-e)scrollBy({top:12,behavior:"instant"})},16);
}
function moveDrag(x,y){
  drag.y=y;drag.g.style.left=(x-drag.ox)+"px";drag.g.style.top=(y-drag.oy)+"px";
  const over=document.elementFromPoint(x,y),el=over&&over.closest("details.course");
  if(!el||el===drag.card){drag.last=null;return}
  if(el===drag.last)return;
  const box=el.closest(".courses");if(!box||box.dataset.group!==drag.key)return;
  drag.last=el;
  const codes=groupCodes(drag.key),from=codes.indexOf(drag.code),to=codes.indexOf(el.id.slice(2));
  if(from<0||to<0)return;
  codes.splice(from,1);codes.splice(to,0,drag.code);
  S.order=S.order||{};S.order[drag.key]=codes;regroup(drag.key,codes);
}
function endDrag(){
  if(!drag)return;const d=drag;drag=null;clearTimeout(d.timer);clearInterval(d.scroll);
  if(!d.on)return;
  dragEnded=Date.now();document.body.classList.remove("dragging");
  // only a real change is saved; the page then redraws once so the group shows its "reset order" link
  const codes=groupCodes(d.key),moved=codes.join()!==d.start;
  let gone=false;const done=()=>{if(gone)return;gone=true;d.g.remove();d.card.classList.remove("drag-src");if(moved)rerender()};
  if(moved)saveOrder(d.key,codes);
  if(noMotion())done();else{const b=d.card.getBoundingClientRect(),a=d.g.getBoundingClientRect();
    const an=d.g.animate([{transform:"none"},{transform:`translate(${b.left-a.left}px,${b.top-a.top}px)`}],{duration:180,easing:"ease-out",fill:"forwards"});
    an.onfinish=done;setTimeout(done,260)}
}
document.addEventListener("pointerdown",e=>{
  const sm=e.target.closest("details.course>summary");if(!sm||e.button>0||drag)return;
  const card=sm.parentElement,box=card.closest(".courses");if(!box)return;
  drag={card,code:card.id.slice(2),key:box.dataset.group,x0:e.clientX,y0:e.clientY,y:e.clientY,id:e.pointerId,type:e.pointerType,on:false};
  // a mouse starts dragging after a small move; a finger after a short hold, so a normal swipe still scrolls the page
  if(e.pointerType!=="mouse")drag.timer=setTimeout(()=>{if(drag&&!drag.on)startDrag(drag.x0,drag.y0)},380);
});
addEventListener("pointermove",e=>{
  if(!drag||e.pointerId!==drag.id)return;
  if(!drag.on){
    const far=Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0);
    if(drag.type==="mouse"){if(far>6)startDrag(e.clientX,e.clientY);else return}
    else{if(far>10){clearTimeout(drag.timer);drag=null}return}
  }
  moveDrag(e.clientX,e.clientY);
});
addEventListener("pointerup",endDrag);addEventListener("pointercancel",endDrag);
// while a finger drags a card the page must not scroll or open the long-press menu
addEventListener("touchmove",e=>{if(drag&&drag.on)e.preventDefault()},{passive:false});
addEventListener("contextmenu",e=>{if(drag)e.preventDefault()});
// keyboard: Alt + ↑ / ↓ on a card header moves it one place
document.addEventListener("keydown",e=>{
  if(!e.altKey||(e.key!=="ArrowUp"&&e.key!=="ArrowDown"))return;
  const sm=e.target.closest&&e.target.closest("details.course>summary");if(!sm)return;
  const card=sm.parentElement,box=card.closest(".courses");if(!box)return;
  e.preventDefault();
  const key=box.dataset.group,codes=groupCodes(key),c=card.id.slice(2),i=codes.indexOf(c),j=i+(e.key==="ArrowUp"?-1:1);
  if(j<0||j>=codes.length)return;
  codes.splice(i,1);codes.splice(j,0,c);saveOrder(key,codes);regroup(key,codes);sm.focus();
  const h=box.previousElementSibling;if(h&&h.classList.contains("grouph")&&!h.querySelector(".reord"))h.insertAdjacentHTML("beforeend",reorderLink(key));
});

/* ---------- Swipe left / right over the courses to change the semester (phones) ---------- */
function slotsShown(){const y=["1","2","3"];if(allCourses().some(d=>cs(d.c).taken[0]==="4")||cur()[0]==="4")y.push("4");return SLOTS.filter(s=>y.includes(s[0]))}
function goSlot(dir){const list=slotsShown(),n=list[list.indexOf(cur())+dir];if(n)toSlot(n)}
// another semester (a swipe, or the year / semester bar): the courses slide out to one side and the new ones in from the
// other, in the same place on the screen whatever the windows above did (the bar can't be the anchor: stuck at the top it
// never moves). Down in the list, the page then glides up to where the new semester starts, right under the bar; a
// shorter page glides up to its new end instead of jumping
let slotSwap=null,slotT=0;
function toSlot(n){
  const dir=Math.sign(SLOTS.indexOf(n)-SLOTS.indexOf(cur()));if(!dir)return;
  const box=document.getElementById("sems"),pk=document.getElementById("picker"),go=()=>{
    // the course list (not its window: the sticky bar is in it) and the windows below glide to their new heights
    const into=box.getBoundingClientRect().top<pk.getBoundingClientRect().bottom;
    glideWins([box,...winsBelow("courses")],()=>stay("#sems",render),false);changed();
    if(into)requestAnimationFrame(()=>scrollTo({top:winEl("courses").getBoundingClientRect().top+scrollY-parseFloat(getComputedStyle(pk).top),behavior:noMotion()?"auto":"smooth"}))};
  // the bar answers at once (its marker slides), the courses follow when they have slid out
  S.current=n;renderPicker();syncSegs();
  if(noMotion())return go();
  // another switch while the courses are still sliding out: that slide goes on, and only the last semester is drawn
  const sliding=!!slotSwap;
  slotSwap=()=>{slotSwap=null;box.getAnimations().forEach(a=>a.cancel());go();
    box.animate([{transform:`translateX(${dir*40}px)`,opacity:0},{transform:"none",opacity:1}],{duration:220,easing:"cubic-bezier(.2,.8,.2,1)"})};
  if(sliding)return;
  // a switch while the new courses still slide in: they slide out from where they are, not from full view
  const swap=()=>slotSwap&&slotSwap(),c=getComputedStyle(box);
  box.animate([{transform:c.transform,opacity:c.opacity},{transform:`translateX(${-dir*40}px)`,opacity:0}],{duration:140,easing:"ease-in",fill:"forwards"}).onfinish=swap;
  // the fallback of a slide that already ended must not cut this one short
  clearTimeout(slotT);slotT=setTimeout(swap,200);
}
let sw=null;
document.getElementById("sems").addEventListener("touchstart",e=>{
  if(e.touches.length!==1||e.target.closest("input,textarea,select,.addbody,.whatif,.deck"))return sw=null;
  sw={x:e.touches[0].clientX,y:e.touches[0].clientY,t:Date.now()};
},{passive:true});
document.getElementById("sems").addEventListener("touchend",e=>{
  if(!sw||drag)return;const p=e.changedTouches[0],dx=p.clientX-sw.x,dy=p.clientY-sw.y,dt=Date.now()-sw.t;sw=null;
  if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*1.6&&dt<700)goSlot(dx<0?1:-1);
},{passive:true});
