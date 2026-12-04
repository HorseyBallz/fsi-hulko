/* ---------- State ---------- */
const LS="fit-index-state-v1";
// which tracker this is: backups and transfer codes carry it, since every faculty's tracker reads the same format
const FAC="fsi";
let S=null, artifact=null, canPublish=true, dirty=false, timer=null;
const cur=()=>S.current||"1W";
function defaults(){
  return {v:1,lang:"en",current:"1W",courses:{},electives:[]};
}
function cs(code){ // per-course record
  if(!S.courses[code]){
    const def=allCourses().find(x=>x.c===code);
    S.courses[code]={status:def&&def.s===cur()?"enrolled":"planned",pts:{},extra:[],maxOv:{},exam:["","",""],enroll:1,taken:def?def.s:"1W",credit:null};
  }
  return S.courses[code];
}
function allCourses(){
  const list=COURSES.filter(d=>d.pg===prog()&&(!d.sp||d.sp===S.spec));
  for(const e of S.electives){const rich=RICH[e.c]||{};
    list.push({c:e.c,en:e.en||e.n,sk:e.sk||e.n,cs:e.sk||e.n,cr:e.cr,t:e.t,k:e.g||"E",s:e.s,id:e.id||null,parts:rich.parts||[],credit:rich.credit,creditUnknown:rich.creditUnknown,
      exam:e.t==="Cr+Ex"||e.t==="Ex"?EX(100):null,custom:!e.id,free:!rich.parts,opt:true})}
  return list;
}
/* Everything from outside (this device's copy, a backup file, a transfer code, cloud sync) passes clean() before it
   becomes S: a value that is printed into the page or used as a key must have the shape the tracker itself writes.
   What doesn't is dropped; an optional course's code is cut down to letters, digits, - and _ so its points survive */
const CODE=/^[\p{L}\p{N}][\p{L}\p{N}_-]{0,11}$/u,isObj=o=>!!o&&typeof o==="object"&&!Array.isArray(o);
// a "__proto__" key in the data would hand its fields to the record unchecked
const plain=s=>JSON.parse(s,(k,v)=>k==="__proto__"?undefined:v);
// one course record, or a part of one (r.prev, r.unfail, r.unpass): only the fields that are there are checked
function cleanRec(r){
  if(!isObj(r))return null;
  const date=v=>typeof v==="string"&&dtOk(v),val=v=>typeof v==="string"||typeof v==="number";
  if("status" in r&&!["planned","enrolled","credit","passed","failed"].includes(r.status))delete r.status;
  if("taken" in r&&!SLOTS.includes(r.taken))delete r.taken;
  if("enroll" in r)r.enroll=r.enroll===2?2:1;
  for(const k of ["pts","maxOv","due"])if(k in r&&!isObj(r[k]))delete r[k];
  for(const k in r.due||{})if(!date(r.due[k]))delete r.due[k];
  if("extra" in r)r.extra=Array.isArray(r.extra)?r.extra.filter(x=>isObj(x)&&/^\w{1,24}$/.test(x.id)&&!(x.id in {})&&typeof x.n==="string"):[];
  for(const k of ["exam","examDate"])if(k in r)r[k]=[0,1,2].map(i=>{const v=(Array.isArray(r[k])?r[k]:[])[i];return (k==="exam"?val(v):date(v))?v:""});
  if("reg" in r&&!date(r.reg))delete r.reg;
  if("plan" in r&&![0,1,2,3].includes(r.plan))delete r.plan;
  if("note" in r&&typeof r.note!=="string")delete r.note;
  if("credit" in r&&!val(r.credit))r.credit=null;
  for(const k of ["unfail","unpass"])if(k in r){try{const u=cleanRec(plain(r[k]));if(u)r[k]=JSON.stringify(u);else delete r[k]}catch(e){delete r[k]}}
  if("prev" in r&&!cleanRec(r.prev))delete r.prev;
  return r;
}
// a history entry the History window can print: a date field holds a date (or nothing), a retake its new semester
function logOk(e){
  const v=x=>x==null||typeof x==="string"||typeof x==="number",d=x=>x==null||x===""||(typeof x==="string"&&dtOk(x));
  return isObj(e)&&typeof e.t==="number"&&typeof e.f==="string"&&typeof e.c==="string"&&CODE.test(e.c)&&!(e.c in {})&&v(e.a)&&v(e.b)&&v(e.k)&&v(e.n)
    &&(!["edate","due","reg"].includes(e.f)||(d(e.a)&&d(e.b)))&&(e.f!=="retake"||SLOTS.includes(e.b));
}
function clean(json){
  if(!isObj(json))return {};
  const st=plain(JSON.stringify(json)),ren={},seen=new Set();
  if(!["sk","cs"].includes(st.lang))st.lang="en";
  if(!SLOTS.includes(st.current))delete st.current;
  if("prog" in st&&!Object.hasOwn(PROGS,st.prog))delete st.prog;
  if("spec" in st&&!Object.hasOwn(specsOf(st.prog&&PROGS[st.prog]?st.prog:"STR"),st.spec))delete st.spec;
  for(const k of ["view","crView"])if(k in st&&!["sem","year","all"].includes(st[k]))delete st[k];
  if("cview" in st&&!["deck","side"].includes(st.cview))delete st.cview;
  if("cside" in st&&st.cside!=="r")delete st.cside;
  for(const k of ["open","order","layout","ms"])if(k in st&&!isObj(st[k]))delete st[k];
  for(const k in st.order||{})if(!Array.isArray(st.order[k]))delete st.order[k];
  if(st.layout){if(!Array.isArray(st.layout.order))delete st.layout.order;if(!isObj(st.layout.off))delete st.layout.off}
  if("log" in st)st.log=Array.isArray(st.log)?st.log.filter(logOk).slice(-300):[];
  if("tt" in st){if(isObj(st.tt)&&Array.isArray(st.tt.ev))st.tt.ev=st.tt.ev.filter(e=>isObj(e)&&typeof e.c==="string"&&typeof e.d==="string"&&dtOk(e.d)&&typeof e.s==="number");else delete st.tt}
  if("avgGoal" in st&&typeof st.avgGoal!=="number")delete st.avgGoal;
  if("lockMin" in st&&![0,60].includes(st.lockMin))delete st.lockMin;
  st.electives=(Array.isArray(st.electives)?st.electives:[]).filter(e=>{
    if(!isObj(e)||typeof e.c!=="string")return false;
    const c=e.c.replace(/[^\p{L}\p{N}_-]/gu,"").slice(0,12);
    if(!CODE.test(c)||c in {}||seen.has(c))return false;
    seen.add(c);if(c!==e.c)ren[e.c]=c;e.c=c;
    if(!SLOTS.includes(e.s))e.s="1W";e.cr=num(e.cr)||0;if(!TYPE.en[e.t])e.t="Cr";if(e.g&&!["A","T","E"].includes(e.g))e.g="E";if(!Number.isInteger(e.id))delete e.id;
    return true});
  const old=isObj(st.courses)?st.courses:{};st.courses={};
  for(const [k,r] of Object.entries(old)){const c=Object.hasOwn(ren,k)?ren[k]:k;
    if(!CODE.test(c)||c in {}||!cleanRec(r))continue;
    const def=courseDef(c,st.spec,st.prog||"STR")||st.electives.find(e=>e.c===c)||{};
    st.courses[c]=Object.assign({status:"planned",pts:{},extra:[],maxOv:{},exam:["","",""],enroll:1,taken:def.s||"1W",credit:null},r)}
  return st;
}
function load(json){
  S=Object.assign(defaults(),clean(json));
}
function localSave(){try{localStorage.setItem(LS,JSON.stringify({at:Date.now(),s:S}))}catch(e){}}
// another tab (or the installed app next to a browser tab) saved: take its data, so this tab's next save doesn't undo it.
// Nothing is saved or sent from here (that tab already did); the semester on screen stays
addEventListener("storage",e=>{
  if(e.key!==LS||!S||e.storageArea!==localStorage)return;
  let r=null;try{r=JSON.parse(e.newValue||"null")}catch(x){}
  const keep={lang:S.lang},here=S.current;
  load(Object.assign((r&&r.s)||{},keep));migrate();loadedQuiet();allCourses().forEach(d=>autoStatus(d.c));if(here)S.current=here;
  rerender();renderHistory();
});
function localLoad(){try{const r=JSON.parse(localStorage.getItem(LS)||"null");return r}catch(e){return null}}

/* ---------- Saving: publish data/state.json through the artifact capability, plus a device copy ---------- */
// restart the class each time so "saved" plays its ring-to-dot animation again even when it was already saved
function setChip(kind,txt){const c=document.getElementById("savechip");c.className="chip";void c.offsetWidth;c.className="chip "+kind;document.getElementById("savetxt").textContent=txt}
function changed(){
  localSave();syncSoon();
  if(!artifact||!canPublish){setChip("saved",L()[canPublish?"local":"readonly"]);return}
  dirty=true;setChip("pending",L().unsaved);
  clearTimeout(timer);timer=setTimeout(publishNow,3000);
}
async function publishNow(){
  if(!dirty||!artifact)return;dirty=false;setChip("pending",L().saving);
  try{await artifact.publish({"data/state.json":JSON.stringify(S)});setChip("saved",L().saved)}
  catch(e){
    const code=e&&e.code;
    if(["not_writer","not_granted","capability_disabled","consent_required","not_declared","capability_removed"].includes(code)){canPublish=false;setChip("saved",L().readonly)}
    else setChip("err",L().saveErr);
  }
}

/* ---------- Calculations ---------- */
const num=v=>{const n=parseFloat(String(v).replace(",","."));return isFinite(n)?n:null};
const fmt=n=>Math.round(n*10)/10;
const L=()=>T[S.lang];
const nm=o=>o[S.lang]||o.en;
// the browser locale for dates and numbers, and which of a text's [en, sk, cs] forms to show
const LOC=()=>({sk:"sk-SK",cs:"cs-CZ"})[S.lang]||"en-GB",LI=()=>Math.max(0,["en","sk","cs"].indexOf(S.lang));
function grade(p){return p>=90?"A":p>=80?"B":p>=70?"C":p>=60?"D":p>=50?"E":"F"}
// the grade scale in the footer: each mark in its colour, filled in with a count once a finished course got it
const GRANGE={A:"90–100",B:"80–89",C:"70–79",D:"60–69",E:"50–59",F:"&lt;50"};
function gradeChips(){
  const n={};for(const d of allCourses()){const g=gradeOf(d);if(g)n[g]=(n[g]||0)+1}
  return Object.keys(GRANGE).map(g=>`<span class="gw" style="--gc:var(--g-${g})"${n[g]?` title="${L().gotN(n[g])}"`:""}><span class="gm${n[g]?" got":""}">${g} ${GRANGE[g]}</span>${n[g]?`<span class="gn">×${n[g]}</span>`:""}</span>`).join("");
}
// BUT weighted average (Studijní a zkušební řád čl. 14–15): Σ credits × grade value ÷ Σ credits, over courses that end
// with an exam or a graded course credit; A 1, B 1.5, C 2, D 2.5, E 3, F 4. Course-credit-only courses have no grade.
const GV={A:1,B:1.5,C:2,D:2.5,E:3,F:4};
function gradeOf(d){
  if(d.t==="Cr")return null;
  const r=cs(d.c),k=calc(d);
  if(r.status==="passed"){if(d.exam&&k.lastExam!=null&&k.examOk)return grade(k.total);if(d.t==="ClCr"&&k.anyPts)return grade(k.semPts);return null}
  if(r.status==="failed"&&((d.exam&&k.used>0)||(d.t==="ClCr"&&k.anyPts)))return "F";
  return null;
}
function avgOf(list){let s=0,c=0;for(const d of list){const g=gradeOf(d);if(g){s+=GV[g]*d.cr;c+=d.cr}}return c?{v:s/c,cr:c}:null}
const avgFmt=v=>{const x=avgCut(v).toFixed(2);return S.lang==="en"?x:x.replace(".",",")};
function partsOf(d){
  const r=cs(d.c);
  const base=(d.parts||[]).map((p,i)=>({key:"p"+i,n:nm(p),max:r.maxOv["p"+i]!=null?r.maxOv["p"+i]:p.max,min:p.min,bonus:p.bonus,check:p.check,val:p.check?null:r.pts["p"+i],done:p.check&&num(r.pts["p"+i])>0}));
  const extra=r.extra.map(x=>({key:x.id,n:x.n,max:x.max,val:x.val,custom:true}));
  return [...base,...extra];
}
let exTyping=null;
function calc(d){
  const r=cs(d.c), parts=partsOf(d);
  const semPts=parts.reduce((a,p)=>a+(num(p.val)||0),0);
  const anyPts=parts.some(p=>num(p.val)!=null);
  const threshold=d.credit!=null?d.credit:(r.credit!=null?r.credit:null);
  const partFails=parts.filter(p=>p.check?!p.done:p.min&&(num(p.val)||0)<p.min);
  const hasCreditStep=d.t==="Cr+Ex"||d.t==="Cr";
  let creditOk=hasCreditStep && (threshold==null?partFails.length===0&&!d.creditUnknown:semPts>=threshold&&partFails.length===0);
  // zeroMax (ILG, IDM): course credit needs the threshold from the tests alone (bonus rows are no tests), at most N tests
  // with 0 points and the board minimum. It is given as soon as it can't be lost: a test not written yet counts as a zero
  let zeros=0,missing=0,credPts=semPts;
  if(d.zeroMax!=null){const base=parts.filter(p=>!p.custom&&!p.bonus);zeros=base.filter(p=>num(p.val)===0).length;missing=base.filter(p=>num(p.val)==null).length;
    credPts=base.reduce((a,p)=>a+(num(p.val)||0),0);creditOk=zeros+missing<=d.zeroMax&&(threshold==null||credPts>=threshold)&&!partFails.length}
  // course credit out of reach: every regular part is filled in and even the full points of the parts still open
  // (bonus or own extra parts) would not reach the threshold; with zeroMax only the tests count, so once all are written
  const open=parts.filter(p=>num(p.val)==null);
  const creditLost=hasCreditStep&&threshold!=null&&parts.length>0&&(d.zeroMax!=null?!missing&&credPts<threshold
    :!open.some(p=>!p.bonus&&!p.custom)&&semPts+open.reduce((a,p)=>a+(num(p.max)||0),0)<threshold);
  const exMin=d.exam&&d.exam.min||0;
  // the exam box you are typing in: a score that would fail (the "4" of a "45") counts only once you leave the box
  const tries=r.exam.map((x,i)=>{const v=num(x);return v!=null&&exTyping===d.c+"|"+i&&!(v>=exMin&&semPts+v>=50)?null:v});
  const used=tries.filter(x=>x!=null).length;
  const lastExam=[...tries].reverse().find(x=>x!=null);
  const examOk=lastExam!=null&&lastExam>=exMin;
  const total=semPts+(d.exam&&examOk?lastExam:0);
  // did the course pass on points? (decides when the "add credits" button appears)
  let passedPts=false;
  if(d.exam) passedPts=examOk&&total>=50&&(d.t!=="Cr+Ex"||creditOk||(threshold==null&&!d.zeroMax&&!d.creditUnknown&&!partFails.length));
  else if(d.t==="ClCr") passedPts=anyPts&&semPts>=50&&!partFails.length;
  else if(d.t==="Cr"&&parts.length) passedPts=creditOk&&threshold!=null;
  // one box per exam term: X = failed attempt, ✓ = passed
  const marks=tries.map(x=>x==null?"":(x>=exMin&&semPts+x>=50?"ok":"x"));
  const fails=marks.filter(m=>m==="x").length;
    // the last allowed zero puts the course at risk only while a test is still to be written
  const zeroRisk=d.zeroMax!=null&&zeros>0&&(zeros>d.zeroMax||zeros===d.zeroMax&&missing>0);
  return {r,parts,semPts,zeroRisk,credPts,anyPts,threshold,partFails,creditOk,creditLost,tries,used,lastExam,exMin,examOk,total,zeros,missing,passedPts,marks,fails};
}
function stats(){
  const list=allCourses();let passed=0,prog=0,comp=0,elec=0;
  const byYear={},bySlot={};
  for(const d of list){
    const r=cs(d.c);
    if(r.status==="passed"){passed+=d.cr;if(d.k==="C")comp+=d.cr;if(d.k==="E")elec+=d.cr;
      byYear[r.taken[0]]=(byYear[r.taken[0]]||0)+d.cr;bySlot[r.taken]=(bySlot[r.taken]||0)+d.cr}
    else if(r.status==="enrolled"||r.status==="credit")prog+=d.cr;
  }
  return {passed,prog,comp,elec,byYear,bySlot,list};
}

/* ---------- Rendering ---------- */
const esc=s=>String(s==null?"":s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function slotName(s){return L().semTitle(s[0],L().sem[s[1]])}
// pictograms for the progress bar: student on the move, student celebrating, finish flag, graduation cap
const SVG_RUN=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="rl far" d="M11 14l1.6 4-.8 4.3"/><path class="ra far" d="M12.9 9.4l.9 3.4 2.6.6"/><circle cx="14.6" cy="3.8" r="2.4" fill="currentColor" stroke="none"/><path d="M13.6 7.8 11 14"/><path class="rl" d="M11 14l1.6 4-.8 4.3"/><path class="ra" d="M12.9 9.4l.9 3.4 2.6.6"/></svg>`;
const SVG_YAY=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="3.8" r="2.4" fill="currentColor" stroke="none"/><path d="M12 8v7M12 15l-3 7M12 15l3 7M12 9.5 7.5 5M12 9.5 16.5 5"/></svg>`;
const GOAL_FLAG=`<span class="goal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 22V3" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M6 3.5h12l-3 4 3 4H6z" fill="currentColor"/></svg></span>`;
const GOAL_CAP=`<span class="goal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4 1.5 9 12 14l10.5-5z" fill="currentColor"/><path d="M6 11.5V16c0 2 12 2 12 0v-4.5M21 9.5V15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span>`;
const rider=(met,left)=>`<span class="rider" aria-hidden="true" style="left:${left}">${met?SVG_YAY:SVG_RUN}</span>`;
// how far a course is on its way to being passed (0..1), from the points entered so far; passed = 1, failed / planned = 0
function courseShare(d){
  const r=cs(d.c);if(r.status==="passed")return 1;if(r.status!=="enrolled"&&r.status!=="credit")return 0;
  const k=calc(d);
  if(d.exam||d.t==="ClCr")return Math.min(.95,(d.exam?k.semPts+(k.examOk?k.lastExam:0):k.semPts)/50);
  if(d.t==="Cr"&&k.parts.length&&k.threshold)return Math.min(.95,k.semPts/k.threshold);
  return 0;
}
// credits you are on track for: passed credits plus each running course weighted by its share
const onTrack=list=>list.reduce((a,d)=>a+d.cr*courseShare(d),0);
// VUT calendar 2026/27 (vut.cz/studenti/predpisy): winter teaching starts 14 Sep 2026, summer teaching 8 Feb 2027; SZŘ art. 4:
// 13 weeks of teaching, then about 5 weeks of exams. FSI doesn't publish its exam periods on the web, so winter exams are
// taken as 4 Jan - 5 Feb 2027 and summer exams as 10 May - 11 Jun 2027 (approximate). Later years reuse the same weekdays 364 days later.
const CAL0={ws:"2026-09-14",wx:"2027-01-04",we:"2027-02-05",ss:"2027-02-08",sx:"2027-05-10",se:"2027-06-11"};
// your year in 2026/27: the one picked in setup (S.me) or the latest with a compulsory course you have started, whichever
// is later; 0 when neither says. Study year N then falls N - that many years from 2026/27 (before it for years behind you)
const myYear=()=>Math.max(S.me||0,...allCourses().filter(d=>d.k==="C").map(d=>S.courses[d.c]).filter(r=>r&&r.status!=="planned").map(r=>+r.taken[0]));
function calOf(y){const o={},me=myYear()||1;for(const k in CAL0)o[k]=Date.parse(CAL0[k]+"T00:00:00")+(y-me)*364*864e5;return o}
// the window the reaper walks: the 1st semester alone, one study year (the minimum is per year), or the whole bachelor's study
function deadlineWindow(view,slot){
  const Y=PG().years;if(view==="all")return {a:calOf(1).ws,x:calOf(Y).sx,b:calOf(Y).se+864e5};
  const c=calOf(+slot[0]);
  return slot==="1W"?{a:c.ws,x:c.wx,b:c.we+864e5}:{a:c.ws,x:c.sx,b:c.se+864e5};
}
const SVG_REAPER=`<svg viewBox="0 0 24 24"><g class="rpr"><path d="M7.5 22.5c0-6.5.6-11 3.2-14 1.7-2 4.4-1.6 5 .9.6 2.6-.6 7 .2 13.1z" fill="currentColor"/><path d="M14.6 13.2l4.4-1.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></g><g class="rps"><path d="M17.3 22.5 20.2 3.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M20.4 3.4c-4.6-2.4-9.4-1.2-11.8 2.4 3.6-1.6 7.6-1.5 11.6-.6z" fill="currentColor"/></g></svg>`;
function reaperBits(view,slot,studentPct,met,track,target){
  const t=L(),w=deadlineWindow(view,slot),now=Date.now(),day=864e5,today=new Date().setHours(0,0,0,0);
  const share=Math.min(1,Math.max(0,(now-w.a)/(w.b-w.a))),tp=share*100;
  // caught = the reaper (time) is clearly ahead of the student (credits you are on track for); 8 points of slack for the first weeks
  const caught=!met&&now>w.a&&now<w.b&&tp-studentPct>8;
  // danger 0..1: how far the reaper leads the student (full strength at 25 points ahead); drives the red aura around the bar
  const danger=!met&&now>w.a&&now<w.b&&tp>studentPct?Math.min(1,(tp-studentPct)/25):0;
  // a calm breath rather than a flash: the glow only dips to about 65% of its peak, and one cycle takes 4.4 s to 3.2 s
  const hi=.3+.5*danger;
  let cap;
  const tr=t.dlTrack(fmt(Math.min(track,target)),target);
  if(view==="all")cap=(caught&&fun()?t.dlCaught:t.dlStudy(Math.round(tp)))+" · "+tr;
  else if(now<w.a)cap=t.dlBefore(Math.round((w.a-today)/day));
  else if(now>=w.b)cap=t.dlOver;
  else cap=(fun()&&caught?t.dlCaught:fun()&&danger?t.dlClose:t.dlLeft(Math.round((w.b-today)/day)))+" · "+tr;
  // the student stands at the passed credits (the callers fall back to the credits on track for while nothing is passed),
  // and stays short of the flag until the minimum is really met
  // keep the two figures from standing on each other: when they are close, the one in front keeps a 28px lead
  // (in the first half of the bar), or the one behind waits 28px back (in the second half, so nobody runs off the end)
  const G=28,sp=met?100:studentPct,at=Math.min(met?100:90,sp),lead=Math.max(at,tp),back=Math.min(at,tp);
  let rL=tp+"%",sL=at+"%";
  const fwd=`max(${lead}%, calc(${back}% + ${G}px))`,bwd=`min(${back}%, calc(${lead}% - ${G}px))`;
  if(at>=tp){if(lead<50)sL=fwd;else rL=bwd}else{if(lead<50)rL=fwd;else sL=bwd}
  // the fill's colour tells how the race stands: red → orange → yellow while the reaper leads (25 points behind is full red,
  // level is yellow), then yellow → green as the student, now ahead, closes in on the minimum
  const heat=tp>sp?2-2*Math.min(1,(tp-sp)/25):2+(tp<100?(sp-tp)/(100-tp):1);
  const C=["var(--bad)","var(--c-org)","var(--c-yel)","var(--ok)"],i=Math.min(2,Math.floor(heat));
  const fill=`color-mix(in oklch,${C[i]} ${Math.round((1+i-heat)*100)}%,${C[i+1]})`;
  // goes into the bar's class attribute: closes it and adds the style with the fill (and the aura's strength)
  const aura=`${danger?" danger":""}" style="--fill:${fill}${danger?`;--hi:${hi.toFixed(2)};--lo:${(hi*.65).toFixed(2)};--spd:${(4.4-1.2*danger).toFixed(2)}s`:""}`;
  // outside the semester (not started yet, or already over) the reaper only waits, faded and still
  const idle=now<w.a||now>=w.b;
  return {caught,aura,sLeft:sL,html:`<span class="reaper${idle?" idle":""}" aria-hidden="true" data-l="${t.dueIn(0)}" style="left:${rL}">${SVG_REAPER}</span>`,cap:`<p class="dlcap${caught?" caught":""}"><span class="dl">Dead<b>line</b></span> · ${cap}</p>`};
}
let metPrev=null,barPrev=null;
// the bar glides from the one shown before (before a change, in the other view or another semester; from 0 on first
// view) to the new one: its widths, both figures and the fill's colour
function animateBars(){
  const bar=document.querySelector("#summary .bar");if(!bar)return;
  const done=bar.querySelector(".done"),prog=bar.querySelector(".prog"),rp=bar.querySelector(".reaper"),rd=bar.querySelector(".rider");
  const to={d:done.style.width,p:prog.style.width,r:rp?rp.style.left:"",s:rd?rd.style.left:"",f:bar.style.getPropertyValue("--fill")},from=barPrev||{d:"0%",p:"0%",r:"0%",s:"0%",f:to.f};
  barPrev=to;
  if(noMotion()||(from.d===to.d&&from.p===to.p&&from.r===to.r&&from.s===to.s&&from.f===to.f))return;
  done.style.width=from.d;prog.style.width=from.p;if(rp)rp.style.left=from.r;if(rd)rd.style.left=from.s;bar.style.setProperty("--fill",from.f);
  getComputedStyle(done).width;getComputedStyle(prog).width;if(rp)getComputedStyle(rp).left;if(rd)getComputedStyle(rd).left;getComputedStyle(bar).getPropertyValue("--fill");
  done.style.width=to.d;prog.style.width=to.p;if(rp)rp.style.left=to.r;if(rd)rd.style.left=to.s;bar.style.setProperty("--fill",to.f);
}
// a short message at the bottom of the screen; bad = in the warning colour
function toastMsg(text,ms=2800,bad){
  const x=document.createElement("div");x.className="toast";if(bad)x.style.background="var(--bad)";x.textContent=text;document.body.append(x);setTimeout(()=>x.remove(),ms);
}
function celebrate(msg){
  toastMsg(msg,3200);
  const bar=document.querySelector("#summary .bar");if(bar){bar.classList.add("pulse")}
  if(noMotion()||noFx()||!funFx())return;
  const W=innerWidth,H=innerHeight,css=getComputedStyle(document.documentElement),cols=["--ok","--accent","--blue","--warn"].map(v=>css.getPropertyValue(v).trim());
  confetti(Array.from({length:160},()=>({x:W/2+(Math.random()-.5)*W*.3,y:H*.35,vx:(Math.random()-.5)*14,vy:-Math.random()*14-4,r:Math.random()*Math.PI,vr:(Math.random()-.5)*.3,w:6+Math.random()*6,h:4+Math.random()*4,c:cols[Math.floor(Math.random()*cols.length)]})),.35,.99,2800);
}
// pieces fall on a full-screen canvas for life ms. They move by the time passed, not per frame, so a 120 Hz screen
// doesn't throw them twice as fast; a frame after a pause (a tab in the background) counts as at most 3
function confetti(ps,g,damp,life){
  const cv=document.createElement("canvas");cv.className="confetti";document.body.append(cv);
  const ctx=cv.getContext("2d"),dpr=devicePixelRatio||1,W=innerWidth,H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;ctx.scale(dpr,dpr);
  const t0=performance.now();let last=t0,done=false;const end=()=>{if(!done){done=true;cv.remove()}};
  (function frame(now){if(done)return;const el=now-t0,k=Math.max(0,Math.min(3,(now-last)/16.67));last=now;ctx.clearRect(0,0,W,H);
    for(const p of ps){p.vy+=g*k;p.vx*=Math.pow(damp,k);p.x+=p.vx*k;p.y+=p.vy*k;p.r+=p.vr*k;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.r);ctx.globalAlpha=Math.max(0,1-el/life);ctx.fillStyle=p.c;ctx.fillRect(-p.w/2,-p.h/2,p.w,p.h);ctx.restore()}
    if(el<life)requestAnimationFrame(frame);else end()})(t0);
  setTimeout(end,life+200);
}
/* ---------- Game over: a failed course past the retake limits (fails()) ---------- */
// when the study ends while you use the tracker (not on load), the reaper's scythe cuts the page
// in two, the halves fall away and the game-over screen stays behind; you can undo the change that caused it
let overPrev=null,goBusy=false;
function checkGameOver(over){
  const was=overPrev;overPrev=over;
  if(was==null||was||!over||goBusy)return;
  // the failed card shows its ✕ first, then the cut comes
  // (still true by then? an undo or a fresh start in the meantime cancels it)
  goBusy=true;setTimeout(()=>{if(fails().over)gameOver(lastFailed());else goBusy=false},funFx()?1900:900);
}
// while the study is over the tracker is a look back: a red band says so and offers undo or a fresh start
function renderGoBand(over){
  const b=document.getElementById("goband"),t=L(),c=over?lastFailed():null;b.hidden=!over;
  b.innerHTML=!over?"":`<span><b>${fun()?t.goT:t.goTOff}</b> · ${t.goBand(t.overWhy(...over))}</span><span class="bkbtns">${c?`<button type="button" class="btn plain" id="go-band-undo">${t.goUndo(esc(c))}</button>`:""}<button type="button" class="btn" id="go-band-over">${t.goReset}</button></span>`;
}
function lastFailed(){const e=(S.log||[]).slice().reverse().find(x=>x.f==="status"&&x.b==="failed");return e&&cs(e.c).status==="failed"?e.c:null}
function gameOver(c){
  const t=L(),app=document.getElementById("app");
  const scr=document.createElement("div");scr.className="gameover";scr.setAttribute("role","alertdialog");scr.setAttribute("aria-modal","true");scr.setAttribute("aria-labelledby","go-t");
  scr.innerHTML=`<div class="gobox"><div class="goreap" aria-hidden="true">${SVG_REAPER}</div><h2 id="go-t">${fun()?t.goT:t.goTOff}</h2><p>${t.goBody(t.overWhy(...(fails().over||["total"])))}</p>
    <div class="goacts">${c?`<button type="button" class="btn" id="go-undo">${t.goUndo(esc(c))}</button>`:""}<button type="button" class="btn plain" id="go-stay">${t.goStay}</button></div>
    <button type="button" class="linkbtn" id="go-reset">${t.goReset}</button></div>`;
  document.body.append(scr);
  const close=then=>{scr.classList.remove("in");app.style.visibility="";setTimeout(()=>{scr.remove();goBusy=false;then&&then()},noMotion()?0:380)};
  scr.querySelector("#go-stay").onclick=()=>close();
  scr.querySelector("#go-reset").onclick=()=>close(()=>openReset("over"));
  const un=scr.querySelector("#go-undo");
  if(un)un.onclick=()=>close(()=>unfail(c));
  scr.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  const show=()=>{scr.classList.add("in");(un||scr.querySelector("#go-stay")).focus()};
  if(noMotion()||app.hidden||!funFx()){app.style.visibility="hidden";show();return}
  // the cut: a copy of the page in two halves along a slanted line, over the real (now hidden) page
  const W=innerWidth,H=innerHeight,y1=H*.34,y2=H*.66,r=app.getBoundingClientRect();
  const half=poly=>{const d=document.createElement("div");d.className="gohalf";d.setAttribute("aria-hidden","true");d.style.clipPath=`polygon(${poly})`;
    const cl=app.cloneNode(true);cl.removeAttribute("id");cl.querySelectorAll("[id]").forEach(x=>x.removeAttribute("id"));
    Object.assign(cl.style,{position:"absolute",top:r.top+"px",left:r.left+"px",width:r.width+"px",margin:"0"});d.append(cl);document.body.append(d);return d};
  const top=half(`0 0,${W}px 0,${W}px ${y2}px,0 ${y1}px`),bot=half(`0 ${y1}px,${W}px ${y2}px,${W}px ${H}px,0 ${H}px`);
  app.style.visibility="hidden";
  const slash=document.createElementNS("http://www.w3.org/2000/svg","svg");slash.setAttribute("class","goslash");slash.setAttribute("viewBox",`0 0 ${W} ${H}`);
  slash.innerHTML=`<line x1="-20" y1="${y1-20*(y2-y1)/W}" x2="${W+20}" y2="${y2+20*(y2-y1)/W}"/>`;document.body.append(slash);
  const len=Math.hypot(W+40,y2-y1)+10,ln=slash.querySelector("line");ln.style.strokeDasharray=len;
  ln.animate([{strokeDashoffset:len},{strokeDashoffset:0}],{duration:240,easing:"cubic-bezier(.6,0,.2,1)",fill:"forwards"});
  slash.animate([{opacity:1},{opacity:1,offset:.55},{opacity:0}],{duration:620,fill:"forwards"});
  // gravity: the lower half drops away, the upper one tips back and slides off
  top.animate([{transform:"none"},{transform:"translate(-2%,-1.5%) rotate(-1.5deg)",offset:.25},{transform:`translate(-6%,-${H*.6}px) rotate(-6deg)`,opacity:.4}],{duration:1100,delay:260,easing:"cubic-bezier(.55,0,.85,.35)",fill:"forwards"});
  bot.animate([{transform:"none"},{transform:"translate(1%,1%) rotate(1deg)",offset:.2},{transform:`translate(4%,${H*1.1}px) rotate(9deg)`,opacity:.6}],{duration:1150,delay:300,easing:"cubic-bezier(.55,0,.9,.3)",fill:"forwards"});
  setTimeout(show,700);
  setTimeout(()=>{top.remove();bot.remove();slash.remove()},1600);
}
// failed-course counter: every failed course (now or before its retake) adds one ✕, in the year it failed; a failed
// optional (E) course does not, since the BUT rules (čl. 10 odst. 2) only make compulsory courses be retaken
function fails(){
  const t=L(),fl=[];allCourses().forEach(d=>{if(d.k==="E")return;const r=cs(d.c);
    if(r.enroll===2)fl.push({tip:t.tipRetake(d.c),y:((r.prev&&r.prev.taken)||SLOTS[SLOTS.indexOf(r.taken)-2]||r.taken)[0]});
    if(r.status!=="passed"&&(r.status==="failed"||(d.exam&&!r.keep&&calc(d).fails>=3)))fl.push({tip:t.tipFailC(d.c),y:r.taken[0],again:r.enroll===2})});
  return failRule(fl);
}
// this faculty's rule (core.js): a failed compulsory course is enrolled once more and failing that retake ends the study;
// there is no cap on how many courses can be retaken. over = why the study ended ([kind, year]) or null
function failRule(fl){const again=fl.find(x=>x.again);return {fl,over:again?["again",again.y]:null}}
function renderSummary(){
  const t=L(),st=stats();
  const TT=total(),pct=Math.min(100,st.passed/TT*100), pp=Math.min(100-pct,st.prog/TT*100);
  const y=+cur()[0];
  const first=st.bySlot["1W"]||0, yr=st.byYear[String(y)]||0;
  const req=(cls,k,v,s)=>`<div class="req ${cls}"><span class="k">${k}</span><span class="v">${v}</span><span class="s">${s}</span></div>`;
  const mode=S.view||"sem";
  let h=`<div class="sumhead"><h2 class="sumtitle">${t.viewLbl}</h2><div class="seg slide" data-key="view" role="group" aria-label="${t.viewLbl}"><button type="button" data-view="sem" aria-pressed="${mode==="sem"}">${t.viewSem}</button><button type="button" data-view="all" aria-pressed="${mode==="all"}">${t.viewAll}</button></div><button type="button" class="btn plain" id="share-card">${t.cardBtn}</button></div>`;
  // a ✕ per course failed in the year in view (Whole study: all of them), one empty box while there is none;
  // no cap on retakes here (failRule), so no boxes for retakes left
  const fs=fails(),cy=cur()[0],wide=mode==="all",fl=wide?fs.fl:fs.fl.filter(x=>x.y===cy),nf=fl.length;
  checkGameOver(!!fs.over);renderGoBand(fs.over);
  document.getElementById("summary").classList.toggle("doom",!!fs.over);
  h+=`<div class="failrow"><span class="sr-only">${t.failLbl}</span><span class="strikes big3" data-x="sum-${wide?"all":cy}"${nf?` data-heat="${fs.over?3:1}"`:""}>${Array.from({length:Math.max(1,nf)},(_,i)=>i<nf?`<i class="sb x"${tip(fl[i].tip)}>${SBMARK.x}</i>`:`<i class="sb"></i>`).join("")}</span>${fs.over?`<span class="note"><b style="color:var(--bad)">${t.fail3(t.overWhy(...fs.over))}</b></span>`:""}</div>`;
  if(mode==="sem"){
    // Study rule (core.js): at least SEM1 credits in the 1st semester, at least YEAR_MIN in every year
    const c=cur(), isFirst=c==="1W", target=isFirst?sem1():yearTarget(c[0]), val=isFirst?first:yr;
    const inWin=st.list.filter(d=>{const r=cs(d.c);return isFirst?r.taken===c:r.taken[0]===c[0]});
    const track=onTrack(inWin),pS=Math.min(100,val/target*100),tS=Math.max(pS,Math.min(100,track/target*100)),left=Math.max(0,target-val);
    const met=left===0;
    // the average of the open semester, and from the 2nd semester on also of the whole year
    const av=avgOf(inWin),avS=isFirst?null:avgOf(inWin.filter(d=>cs(d.c).taken===c));
    h+=`<div class="big${met?" met":""}"><span class="pct mono">${val}<small> / ${target}</small></span><span class="of">${isFirst?t.minFirst:t.minYear(c[0])}</span>${avS?`<span class="avg" title="${t.avgTip}">Ø <b class="mono">${avgFmt(avS.v)}</b> ${t.avgSem}</span>`:""}${av?`<span class="avg" title="${t.avgTip}">Ø <b class="mono">${avgFmt(av.v)}</b> ${isFirst?t.avgSem:t.avgYear}</span>`:""}</div>
    ${(()=>{const R=reaperBits("sem",c,pS||tS,met,track,target);return `<div class="track"><div class="bar${met?" met":""}${R.caught?" caught":""}${R.aura}" role="img" aria-label="${val} / ${target}"><div class="prog" style="width:${tS}%"></div>${GOAL_FLAG}${R.html}<div class="done" style="width:${pS}%"></div>${rider(met,R.sLeft)}</div>${R.cap}</div>`})()}    ${isFirst?"":`<p class="note">${c==="1S"?t.note1S:t.noteY}</p>`}${met?`<p class="metmsg">${t.minOkShort}</p>`:""}`;
    // redrawn on its own (a fail, an undo) too, so the switch must get its sliding marker back right away
    document.getElementById("summary").innerHTML=h;queueMicrotask(syncSegs);
    // celebrate only when the minimum is crossed while looking at the same semester, not on load
    if(metPrev&&metPrev.key===c&&!metPrev.met&&met)celebrate(t.minOkToast);
    metPrev={key:c,met};
    animateBars();
    return;
  }
  const trackAll=onTrack(st.list),tA=Math.max(pct,Math.min(100,trackAll/TT*100));
  const RA=reaperBits("all","",pct||tA,st.passed>=TT,trackAll,TT);
  h+=`<div class="big"><span class="pct mono">${fmt(pct)}%</span><span class="of">${t.done} · <b class="mono">${st.passed}</b> ${t.of}</span><span class="of">· <b class="mono">${st.prog}</b> ${t.credits} ${t.inprog}</span></div>
  <div class="track"><div class="bar${st.passed>=TT?" met":""}${RA.caught?" caught":""}${RA.aura}" role="img" aria-label="${st.passed} / ${TT}"><div class="prog" style="width:${tA}%"></div>${GOAL_CAP}${RA.html}<div class="done" style="width:${pct}%"></div>${rider(st.passed>=TT,RA.sLeft)}${yearMarks().map(x=>`<div class="tick" style="left:${x/TT*100}%"></div>`).join("")}</div>
  <div class="scale mono"><span style="left:0">0</span>${yearMarks().map((x,i)=>`<span style="left:${x/TT*100}%">${x} · ${t.yearN(i+1)}</span>`).join("")}<span style="left:100%">${TT}</span></div>${RA.cap}</div>
  <div class="reqs">`;
  // the total = the compulsory courses + the PV groups (+ optional credits where the plan leaves some, optNeed);
  // in a programme with specialisations, without one picked only what they share is known
  const cm=compCr(),gs=pvGroups(),gd=gs.filter(g=>pvState(g).k==="ok").length,known=!hasSpecs()||S.spec;
  h+=req(known&&st.comp>=cm?"ok":"",t.rComp,`${st.comp} / ${cm}`,!hasSpecs()?t.rCompAll:S.spec?t.rCompS(specsOf()[S.spec].a):t.rCompNo);
  h+=req(gs.length&&gd===gs.length?"ok":"",t.rPv,gs.length?`${gd} / ${gs.length}`:"–",gs.length?t.rPvS(gs.map(g=>g.codes.join("/")).join(", ")):known?t.rPvNone:t.rCompNo);
  const avAll=avgOf(st.list);
  h+=req("",t.rAvg,avAll?avgFmt(avAll.v):"–",t.rAvgS(avAll?avAll.cr:0)).replace('<div class="req ','<div title="'+t.avgTip+'" class="req ');
  const optP=st.list.filter(d=>d.k==="E"&&cs(d.c).status==="passed").reduce((a,d)=>a+d.cr,0),optPl=st.list.filter(d=>d.k==="E"&&cs(d.c).status!=="passed"&&cs(d.c).status!=="failed").reduce((a,d)=>a+d.cr,0);
  const on=optNeed();h+=req(on&&optP>=on?"ok":"",t.rOpt,on?`${optP} / ${on}`:`${optP}`,on?t.rOptNeed(on,optPl):t.rOptS(optPl));
  h+=`</div><div class="avgoal"><label for="avg-goal">${t.goalL}</label><input type="text" inputmode="decimal" id="avg-goal" value="${S.avgGoal!=null?esc(avgFmt(S.avgGoal)):""}" placeholder="1.5" aria-describedby="avg-goal-r"><span id="avg-goal-r">${goalText()}</span></div>`;
  document.getElementById("summary").innerHTML=h;queueMicrotask(syncSegs);
  animateBars();
}
// average goal: what average the courses still ahead need for the whole study to end at or below the goal
// (only the courses in the tracker count: compulsory ones and the optional ones you added)
function goalText(){
  const t=L(),g=S.avgGoal;if(g==null)return t.goalNone;
  let sum=0,done=0,left=0;
  for(const d of allCourses()){if(d.t==="Cr")continue;const gr=gradeOf(d);if(gr){sum+=GV[gr]*d.cr;done+=d.cr}else if(cs(d.c).status!=="passed")left+=d.cr}
  if(!left)return done?t.goalDone(avgFmt(sum/done),sum/done<=g+1e-9):t.goalNone;
  const need=(g*(done+left)-sum)/left;
  if(need<1-1e-9)return t.goalOut(avgFmt((sum+left)/(done+left)));
  if(need>=3)return t.goalEasy(left);
  // the grades around the needed average: "B" when it sits on a grade, "A–B" when it falls between two
  const lo=["E","D","C","B","A"].find(x=>GV[x]<=need+1e-9),hi=["A","B","C","D","E"].find(x=>GV[x]>need+1e-9);
  return t.goalNeed(avgFmt(Math.floor(need*100)/100),left,need-GV[lo]<.1||!hi?lo:`${lo}–${hi}`);
}
// the specialisation picker's options (Settings); the welcome lists them as radio rows (settings.js)
const specOpts=()=>`<option value=""${S.spec?"":" selected"}>${L().specNone}</option>${Object.entries(specsOf()).map(([k,o])=>`<option value="${k}"${S.spec===k?" selected":""}>${o.a} · ${o.n[LI()]}</option>`).join("")}`;
// the programme picker's options (Settings), B-STR first
const progOpts=()=>Object.entries(PROGS).map(([k,o])=>`<option value="${k}"${prog()===k?" selected":""}>${o.a} · ${o.n[LI()]}</option>`).join("");
function renderPicker(){
  const st=stats(),t=L(),c=cur();
  const years=["1","2","3"]; if(PG().years>3||st.list.some(d=>cs(d.c).taken[0]==="4")||c[0]==="4") years.push("4");
  const inSlot=st.list.filter(d=>cs(d.c).taken===c);
  const tot=inSlot.reduce((a,d)=>a+d.cr,0), got=inSlot.filter(d=>cs(d.c).status==="passed").reduce((a,d)=>a+d.cr,0);
  document.getElementById("picker").innerHTML=
   `<div class="grp"><span class="lab">${t.yearLbl}</span><div class="seg slide" data-key="year" role="group" aria-label="${t.yearLbl}">${years.map(y=>`<button type="button" data-year="${y}" aria-pressed="${c[0]===y}">${y}.</button>`).join("")}</div></div>
    <div class="grp"><span class="lab">${t.semLbl}</span><div class="seg slide" data-key="half" role="group" aria-label="${t.semLbl}">${["W","S"].map(s=>`<button type="button" data-half="${s}" aria-pressed="${c[1]===s}">${t.semCap[s]}</button>`).join("")}</div></div>`;
}
// one short line for a closed card: the next thing to do in this course
function nextStep(d,k,r,vs){
  const t=L().ns,cc=d.t==="ClCr";
  if(vs==="planned")return "";
  if(vs==="failed")return d.k==="E"?t.optFail:r.enroll===2?t.last:t.retake;
  if(vs==="passed"){
    const g=d.exam&&k.lastExam!=null&&k.examOk?grade(k.total):cc&&k.anyPts?grade(k.semPts):"";
    return t.done(g);
  }
  const needsCredit=d.t==="Cr+Ex"||(d.t==="Cr"&&k.parts.length);
  if(needsCredit&&!k.creditOk){
    if(k.threshold==null&&d.creditUnknown)return t.setThr;
    const miss=k.threshold!=null?k.threshold-k.credPts:0;
    if(miss>0)return d.zeroMax!=null?t.creditT(fmt(miss)):t.credit(fmt(miss));
    if(d.zeroMax!=null&&k.zeros+k.missing>d.zeroMax)return t.zeros(k.missing,k.zeros,d.zeroMax);
    const pf=k.partFails[0];if(pf)return pf.check?t.tick(pf.n):t.part(pf.n,fmt(pf.min-(num(pf.val)||0)));
  }
  if(d.exam){
    const passedNow=k.lastExam!=null&&k.examOk&&k.total>=50;if(passedNow)return t.done(grade(k.total));
    const need=fmt(Math.min(d.exam.max,Math.max(k.exMin,50-k.semPts))),left=3-planOf(k,k.r);
    if(left<=0)return t.retake;
    return left===3?t.exam(need):left===1?t.lastTry(need):t.resits(need,left);
  }
  if(cc&&k.parts.length){const n=50-k.semPts;return n>0?t.toPass(fmt(n)):t.done(grade(k.semPts))}
  if(d.t==="Cr")return k.parts.length&&k.creditOk?t.done(""):t.waitCr;
  return "";
}
function courseCard(d){
  const t=L(),k=calc(d),r=k.r,id=d.c;
  // a failed or passed course is locked; right after the change the locked body is drawn once and at once folds into a small
  // panel with just the next steps (retake / undo; a passed one only has undo), where the ✕ / ✓ draws itself in.
  // Fun mode waits 1s first, so its stamp lands on the locked card instead of sliding up with the fold
  const lock=r.status==="failed"||r.status==="passed",dis=lock?" disabled":"";
  if(lock&&lastSt[id]&&lastSt[id]!==r.status&&!noMotion()&&!failHold[id]){failHold[id]=1;setTimeout(()=>failMorph(id),funFx()?1000:0)}
  lastSt[id]=r.status;
  const failView=lock&&!failHold[id];
  const crOnly=d.t==="Cr"; const cc=d.t==="ClCr";
  const stOpts=(crOnly||cc?["planned","enrolled","passed","failed"]:d.t==="Ex"?["planned","enrolled","passed","failed"]:["planned","enrolled","credit","passed","failed"]);
  const kindLbl=d.k&&d.k!=="C"?t.kind[d.k]:"";
  // what the card shows: the saved status, refined for courses in progress (at risk / course credit reached)
  const risk=k.fails>=1||k.zeroRisk;
  const creditShown=(d.t==="Cr+Ex")&&k.creditOk&&(k.threshold!=null||d.zeroMax!=null);
  const vs=r.status!=="enrolled"?r.status:risk?"risk":creditShown?"credit":"enrolled";
  const maxP=k.parts.reduce((a,p)=>a+(num(p.max)||0),0)+(d.exam?d.exam.max:0);
  const got=d.exam?k.total:k.semPts;
  const ticks=[k.threshold!=null&&d.zeroMax==null?k.threshold:null,(d.exam||cc)&&maxP>=50?50:null].filter(v=>v!=null&&v<maxP);
  const bar=maxP>0&&r.status!=="planned"?`<span class="cbar" aria-hidden="true"><b data-tw="bar" style="width:${Math.min(100,got/maxP*100)}%"></b>${ticks.map(v=>`<i style="left:${v/maxP*100}%"></i>`).join("")}</span>`:"";
  let h=`<details class="course" data-st="${esc(r.status)}" data-vs="${vs}" id="c-${id}" ${S.open&&S.open[id]?"open":""}><summary title="${t.dragTip}">
   <span class="code">${esc(d.c)}</span><span class="cname">${esc(nm(d))}</span>${r.status!=="planned"&&k.parts.some(p=>!p.check)?`<span class="cpts mono" data-tw="pts">${fmt(k.semPts)}${d.exam?"":" / "+fmt(k.parts.reduce((a,p)=>a+(num(p.max)||0),0))} ${t.ptU}</span>`:""}
   <span class="cmeta"><span class="pill ${vs}">${t.st[vs]}</span><span class="mono">${d.cr} ${t.cr}</span><span>${TYPE[S.lang][d.t]||d.t}</span>${kindLbl?`<span>${kindLbl}</span>`:""}${r.enroll===2?`<span style="color:var(--warn)">${t.e2}</span>`:""}${r.note&&r.note.trim()?`<span class="hasnote" title="${esc(r.note.trim())}">✎ ${t.noteLbl}</span>`:""}</span>${bar}${(()=>{const n=nextStep(d,k,r,vs),du=nextDue(d,k,r);return n?`<span class="next">${du?`<b class="due${du.n<=3?" soon":""}">${du.name?esc(du.name)+" · ":""}${cdText(du.iso,du.m)}</b> · `:""}${esc(n)}</span>`:""})()}
  </summary><div class="cbody">`;
  if(failView)return h+(r.status==="passed"?passPanel(d,k):failPanel(d,k,r))+`</div></details>`;
  h+=`<div class="row strow">
   <label>${t.status}<select id="st-${id}" data-f="status" data-c="${id}">${stOpts.map(o=>`<option value="${o}" ${o===r.status?"selected":""}>${t.st[o]}</option>`).join("")}</select></label>
   ${r.status==="failed"&&d.k!=="E"&&r.enroll===1&&SLOTS.indexOf(r.taken)+2<SLOTS.length?`<button class="btn" type="button" data-retake="${id}">${t.retake}</button>`:""}
  </div>`;
  if(r.enroll===2&&r.status!=="passed") h+=`<div class="verdict warn">${t.repeatWarn}</div>`;
  if(r.enroll===2) h+=`<button class="linkbtn" type="button" data-unretake="${id}" style="justify-self:start">↶ ${t.undoRetake}</button>`;
  const hasPts=k.parts.length>0||!crOnly||d.creditUnknown;
  if(k.parts.length||!d.free){
    h+=`<div><table class="pts"><tbody>`;
    for(const p of k.parts){
      h+=`<tr><td><div class="pnm"><span>${esc(p.n)}${p.min&&!p.check?` <span class="minnote">${t.min} ${p.min}</span>`:""}</span>${S.noDates||p.done||!(num(p.val)==null||(r.due||{})[p.key])?"":dtField("du|"+id+"|"+p.key,p.n,lock)}</div></td><td class="n">${p.check?`<input type="checkbox" class="pchk" id="v-${id}-${p.key}" data-f="chk" data-c="${id}" data-k="${p.key}"${p.done?" checked":""}${dis} aria-label="${esc(p.n)}">`:`<input type="text" inputmode="decimal" id="v-${id}-${p.key}" data-f="pt" data-c="${id}" data-k="${p.key}" value="${esc(p.val)}"${dis} aria-label="${esc(p.n)}"> / <input type="text" inputmode="decimal" id="m-${id}-${p.key}" data-f="max" data-c="${id}" data-k="${p.key}" value="${esc(p.max)}"${dis} aria-label="${t.max}" style="width:44px;background:transparent;border-color:transparent">`}</td><td>${p.custom?`<button class="x" type="button" data-del="${id}" data-k="${p.key}" aria-label="×"${dis}>×</button>`:""}</td></tr>`;
    }
    if(k.parts.length) h+=`<tr class="sum"><td>${t.sem_total}</td><td class="n mono" data-tw="sem" style="color:var(--ink)">${fmt(k.semPts)} / ${fmt(k.parts.reduce((a,p)=>a+(num(p.max)||0),0))}</td><td></td></tr>`;
    h+=`</tbody></table></div>`;
  }
  if(!lock&&(k.parts.length||d.exam))h+=`<button class="linkbtn isbtn" type="button" data-isimp="${id}">${SVG_PASTE}${t.isBtn}</button>`;
  h+=`<details class="addt${lock?" off":""}" id="ad-${id}"><summary class="addbtn"${lock?' tabindex="-1" aria-disabled="true"':""}>${SVG_PLUS}${t.addItem}</summary><div class="addbody"><div class="addrow"><input type="text" id="an-${id}" placeholder="${t.itemName}" aria-label="${t.itemName}"><input type="text" class="sm" inputmode="decimal" id="am-${id}" placeholder="${t.max}" aria-label="${t.max}"><button class="btn" type="button" data-add="${id}">${t.add}</button></div></div></details>`;
  // zápočet
  if(d.t==="Cr+Ex"||(crOnly&&k.parts.length)){
    const thr=k.threshold;
    if(d.zeroMax!=null){
      // one box per allowed zero + one more: a second ✕ means the course credit is lost
      h+=`<div class="failrow"><span class="k">${t.zeroLbl}</span><span class="strikes" data-x="zero-${id}"${k.zeros?` data-heat="${k.zeros>d.zeroMax?3:k.zeroRisk?2:1}"`:""}>${(()=>{const zs=k.parts.filter(p=>!p.custom&&!p.bonus&&num(p.val)===0);return Array.from({length:d.zeroMax+1},(_,i)=>`<i class="sb ${i<k.zeros?"x":""}"${i<k.zeros&&zs[i]?tip(t.tipZero(zs[i].n)):""}>${i<k.zeros?SBMARK.x:""}</i>`).join("")})()}</span></div>`;
      h+= k.zeros>d.zeroMax?`<div class="verdict bad">${t.zeroBad(k.zeros,d.zeroMax)}</div>`
        : k.creditOk?`<div class="verdict ok">${t.zeroOk}</div>`:"";
    }
    else if(thr==null&&d.creditUnknown){
      h+=`<div class="verdict info">${t.creditUnknown}<label class="row" style="color:inherit">${t.creditSet} <input type="text" inputmode="decimal" id="cr-${id}" data-f="credit" data-c="${id}" value="${esc(r.credit==null?"":r.credit)}"${dis} style="width:60px"></label></div>`;
    }
    if(thr!=null&&d.zeroMax==null){
      const miss=Math.max(0,thr-k.semPts);
      h+= k.creditOk?`<div class="verdict ok">${t.creditOk(thr)}</div>`:`<div class="verdict warn">${miss>0?t.needCredit(fmt(miss),thr):""}${k.partFails.map(p=>`<span>${p.check?t.ns.tick(esc(p.n)):t.partMin(esc(p.n),p.min)}</span>`).join("")}</div>`;
    } else{
      // here a threshold only comes with zeroMax (ILG, IDM): the points still missing from the tests
      const miss=thr!=null&&k.zeros<=d.zeroMax?Math.max(0,thr-k.credPts):0;
      if(miss||k.partFails.length)h+=`<div class="verdict warn">${miss?t.needCrT(fmt(miss),thr):""}${k.partFails.map(p=>`<span>${p.check?t.ns.tick(esc(p.n)):t.partMin(esc(p.n),p.min)}</span>`).join("")}</div>`;
    }
  }
  if(crOnly&&!k.parts.length) h+=`<div class="src">${t.crOnly}</div>`;
  if(cc) h+=`<div class="src">${t.ccNote}</div>`;
  // exam
  if(d.exam){
    const lbls=[t.regular,t.resit1,t.resit2],fl=r.status==="failed";
    h+=`<div><div class="row" style="justify-content:space-between"><b style="font-size:13px">${t.exam} <span class="mono" style="color:var(--muted);font-weight:400">/ ${d.exam.max}${d.exam.min?` · ${t.min} ${d.exam.min}`:""}</span></b><span class="strikes" data-x="exam-${id}"${fl||k.fails?` data-heat="${fl?3:Math.min(3,k.fails)}"`:""} role="img" aria-label="${t.examAttempts}: ${k.fails} ✕">${lock||r.status==="passed"?"":`<span class="attleft">${t.termsLeft(Math.max(0,3-planOf(k,r)))}</span>`}${(fl?["x","x","x"]:k.marks).map((m,i)=>`<i class="sb ${m}"${tip((k.tries[i]!=null?t.tipTaken(lbls[i],fmt(k.tries[i]),m==="ok"):lock?t.tipLocked:t.tipOpen(lbls[i]))+((r.examDate||[])[i]?" · "+fmtDate(r.examDate[i]):""))}>${m==="x"?SBMARK.x:m==="ok"?SBMARK.ok:""}</i>`).join("")}</span></div>
    <div class="attempts${S.noDates?" nodate":""}"><div class="att atth" aria-hidden="true"><span></span><span>${t.attPts}</span>${S.noDates?"":`<span>${t.edate}</span><span></span>`}</div>${lbls.map((l,i)=>{const iso=(r.examDate||[])[i]||"",ed=!lock&&dtEdit==="ex|"+id+"|"+i;return `<div class="att">${lock||r.status==="passed"?`<label class="attl" for="ex-${id}-${i}">${l}</label>`:`<button type="button" class="attl pl" data-plan="${id}|${i}" aria-pressed="${planOf(k,r)===i}" title="${t.planTip}"${i<nextTerm(k)?" disabled":""}>${l}</button>`}<input type="text" inputmode="decimal" id="ex-${id}-${i}" data-f="exam" data-c="${id}" data-k="${i}" value="${esc(r.exam[i])}"${dis} aria-label="${l}">${S.noDates?"":`<span class="edc${ed?" wide":""}">${dtField("ex|"+id+"|"+i,l,lock)}</span>${ed?"":iso&&!lock?`<a class="gcal" href="${gcalUrl(d,l,iso)}" target="_blank" rel="noopener" title="${t.gcal}" aria-label="${t.gcal}">${SVG_GCAL}</a>`:"<span></span>"}`}</div>`}).join("")}${S.noDates||lock?"":`<div class="att"><span class="attl">${t.regL}</span><span></span><span class="edc${dtEdit==="rg|"+id+"|0"?" wide":""}">${dtField("rg|"+id+"|0",t.regL,lock)}</span>${dtEdit==="rg|"+id+"|0"?"":"<span></span>"}</div>`}</div></div>`;
    const need=Math.max(k.exMin,50-k.semPts);
    if(k.lastExam==null){ if(r.status!=="failed"&&(!d.free||k.anyPts)) h+=`<div class="verdict info">${t.needExam(fmt(Math.min(need,d.exam.max)),k.exMin)}</div>`; }
    else{
      const g=grade(k.total);
      const okAll=k.examOk&&k.total>=50;
      if(!k.examOk) h+=`<div class="verdict bad">${t.examBelowMin(k.exMin)}</div>`;
      h+=`<div class="totline"><span>${t.totalLbl}: <b class="mono" data-tw="tot">${fmt(k.total)}</b> / 100</span><span>${t.gradeLbl} <span class="grade" data-tw="grade" style="color:var(--g-${okAll?g:"F"})">${okAll?g:"F"}</span></span></div>`;
      if(!okAll) h+= k.used>=3?`<div class="verdict bad">${r.enroll===2?t.noTriesLeft2:t.noTriesLeft1}</div>`:`<div class="verdict warn">${k.used===2?t.lastTry+" ":""}${t.needExam(fmt(Math.min(need,d.exam.max)),k.exMin)}</div>`;
    }
    if(!lock&&r.status!=="passed"&&!(k.lastExam!=null&&k.examOk&&k.total>=50))h+=whatIf(d,k);
  } else if(cc && k.anyPts){
    const g=grade(k.semPts);
    h+=`<div class="totline"><span>${t.totalLbl}: <b class="mono" data-tw="tot">${fmt(k.semPts)}</b> / 100</span><span>${t.gradeLbl} <span class="grade" data-tw="grade" style="color:var(--g-${g})">${g}</span></span></div>`;
  }
  h+=`<label class="notef"><span>${t.noteLbl}</span><textarea id="nt-${id}" data-note="${id}" rows="2" placeholder="${t.notePh}">${esc(r.note||"")}</textarea></label><p class="notelinks" role="group" id="nl-${id}" aria-label="${t.noteLinks}">${noteLinks(r.note)}</p>`;
  h+=`<div class="row" style="justify-content:space-between">`;
  if(d.id) h+=`<span class="src">${t.src} <a href="https://www.vut.cz/${S.lang==="en"?"en/students/courses":"studenti/predmety"}/detail/${d.id}" target="_blank" rel="noopener">${t.fitPage}</a></span>`;
  if(d.opt) h+=`<button class="linkbtn" type="button" data-rmel="${id}" style="color:var(--bad)">${t.remove}</button>`;
  h+=`</div></div></details>`;
  return h;
}
// the panel a failed course shows: why it failed, and the two ways forward. Only a free elective (E) needs no retake;
// a compulsory elective counts in fails() like a compulsory course, so it gets the Retake button too
function failPanel(d,k,r){
  const t=L(),id=d.c,canRetake=d.k!=="E"&&r.enroll===1&&SLOTS.indexOf(r.taken)+2<SLOTS.length;
  const why=d.zeroMax!=null&&k.zeros>d.zeroMax?t.fvZero:d.exam&&k.fails>=3?t.fvExam:k.creditLost?t.fvCredit:t.fvManual;
  const next=d.k==="E"?t.fvOpt:r.enroll===2?t.fvLast:!canRetake?t.fvEnd:"";
  return `<div class="failview"><span class="fx" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg></span><b>${t.fvT}</b><p>${why}${next?`<br>${next}`:""}</p>
    <div class="fbtns">${canRetake?`<button class="btn" type="button" data-retake="${id}">${t.retake}</button>`:d.opt?`<button class="btn plain" type="button" data-rmel="${id}">${t.remove}</button>`:""}
    <button class="btn plain" type="button" data-unfail="${id}">↶ ${t.fvUndo}</button></div></div>`;
}
// a passed course: the grade and credits, and one button for a misclick, so a stray tap can't start anything else
function passPanel(d,k){
  const t=L(),g=gradeOf(d),p=d.exam&&k.lastExam!=null?k.total:d.t==="ClCr"&&k.anyPts?k.semPts:null;
  return `<div class="failview passview"><span class="fx" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.75l4.75 4.75L19 7"/></svg></span><b>${t.ppT}</b><p>${t.pvG(g,p==null?null:fmt(p),d.cr)}</p>
    <div class="fbtns"><button class="btn plain" type="button" data-unpass="${d.c}">↶ ${t.fvUndo}</button></div></div>`;
}
const lastSt={},failHold={};
// other data was loaded (a backup, a transfer code, a sync pull): nothing in it is a change made just now, so no
// celebration, no game over and no failed / passed card holding its old body
function loadedQuiet(){metPrev=null;nfPrev=null;snapPrev=null;for(const k in lastSt)delete lastSt[k]}
// the locked card fades out, the panel fades in, the card's height glides between the two and the ✕ / ✓ draws itself;
// only here: a card drawn again later shows its mark finished, so it never replays
function failMorph(id){
  delete failHold[id];
  const old=document.getElementById("c-"+id),d=allCourses().find(x=>x.c===id);
  if(!old||!d||!["failed","passed"].includes(cs(id).status))return;
  if(!old.open||noMotion()||document.hidden)return refreshCard(id);
  // a card in view stays in view: stop the scroll a Tab just began toward a field the fold removes, and bring the card's
  // top, where the panel lands, out from under the year / semester bar
  const pk=document.getElementById("picker"),pt=pk&&pk.offsetParent?Math.max(0,pk.getBoundingClientRect().bottom):0,r=old.getBoundingClientRect();
  if(r.bottom>pt&&r.top<innerHeight){scrollTo({top:scrollY,behavior:"instant"});if(r.top<pt-8)scrollTo({top:r.top+scrollY-pt-8,behavior:"smooth"})}
  const body=old.querySelector(".cbody"),h0=old.offsetHeight;
  const out=body.animate([{opacity:1},{opacity:0}],{duration:210,easing:"ease-in",fill:"forwards"});
  let done=false;const swapIn=()=>{if(done)return;done=true;
    const tmp=document.createElement("div");tmp.innerHTML=courseCard(d);const nb=tmp.firstElementChild.querySelector(".cbody");
    body.replaceWith(nb);const h1=old.offsetHeight;old.style.overflow="hidden";
    const a=old.animate([{height:h0+"px"},{height:h1+"px"}],{duration:480,easing:EASE});
    let ended=0;const fin=()=>{if(!ended++){old.style.overflow="";alignRows()}};a.onfinish=fin;setTimeout(fin,580);
    nb.querySelector(".failview").animate([{opacity:0,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:360,easing:EASE,fill:"backwards"});
    // the disc lands, then the strokes draw one after the other (a ✕ is two, a ✓ one); each stroke stays hidden until it
    // moves, or its round cap would leave a dot. Web Animations, not a CSS class: those would replay when the card reopens
    const fx=nb.querySelector(".fx"),ps=fx.querySelectorAll("path");
    fx.animate([{opacity:0,transform:"scale(.5)"},{opacity:1,transform:"none"}],{duration:420,easing:EASE,fill:"backwards"});
    ps.forEach((p,i)=>{const n=p.getTotalLength();p.animate([{strokeDasharray:n,strokeDashoffset:n,opacity:0},{strokeDasharray:n,opacity:1,offset:.1},{strokeDasharray:n,strokeDashoffset:0}],{duration:ps.length>1?280:420,delay:170+i*140,easing:"cubic-bezier(.65,0,.35,1)",fill:"backwards"})});
    // Progress is drawn again here, while its new ✕ may still be drawing itself into the box: drawMarks carries it on
    renderSummary();renderUpNext();renderDates();drawMarks();
  };
  out.onfinish=swapIn;setTimeout(swapIn,420);
}
// what a course looked like when you started changing a field, so a fail caused by that change can be undone;
// kept per field until you leave it (the card redraws while you type and focuses the box again, which must not overwrite it)
const PRE={};let preNow=null;
const preSnap=r=>JSON.stringify({status:r.status,auto:r.auto,pts:r.pts,extra:r.extra,maxOv:r.maxOv,exam:r.exam,credit:r.credit});
document.addEventListener("focusin",e=>{const el=e.target,c=el.dataset&&el.dataset.c;if(c&&el.dataset.f&&el.id&&!(el.id in PRE)&&S.courses[c]&&S.courses[c].status!=="failed")PRE[el.id]=preSnap(S.courses[c])});
// the nearest open date of a course: the next exam term, or the deadline of a points row that has no points yet
function nextDue(d,k,r){
  const ex=dueOf(d,k,r),exIso=ex!=null?r.examDate[planOf(k,r)]:null;let best=ex!=null?{n:ex,name:"",iso:exIso,m:ttTime(d.c,exIso,true)}:null;
  if(S.noDates||r.status==="failed"||r.status==="passed")return best;
  for(const p of k.parts){const iso=(r.due||{})[p.key];if(!iso||num(p.val)!=null)continue;const n=daysTo(iso);if(n>=0&&(!best||n<best.n))best={n,name:p.n,iso,m:ttTime(d.c,iso,false)}}
  return best;
}
// exam dates: one optional date per term; the next term without a score that has a date drives the countdown
function daysTo(iso){const [y,m,d]=iso.split("-").map(Number);const a=new Date(y,m-1,d),n=new Date();n.setHours(0,0,0,0);return Math.round((a-n)/864e5)}
const fmtDate=iso=>{const [y,m,d]=iso.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString(LOC(),{day:"numeric",month:"short"})};
// the exam term you plan to take (0 regular, 1-2 resits): your pick while it is still open, else the next open term
// (one past the last term with points, so a skipped term stays gone).
// shortcut: a skipped term counts as used in the budget, but autoStatus still fails a course only on 3 failed terms; count skips there if that matters
const nextTerm=k=>k.tries.reduce((a,x,i)=>x!=null?i+1:a,0);
const planOf=(k,r)=>Math.max(nextTerm(k),r.plan||0);
function dueOf(d,k,r){
  if(!d.exam||r.status==="failed"||r.status==="passed"||planOf(k,r)>2)return null;
  const iso=!S.noDates&&(r.examDate||[])[planOf(k,r)];if(!iso)return null;
  const n=daysTo(iso);return n>=0?n:null;
}
function gcalUrl(d,lbl,iso){
  const [y,m,dd]=iso.split("-").map(Number),nx=new Date(y,m-1,dd+1),p=x=>String(x).padStart(2,"0");
  const a=`${y}${p(m)}${p(dd)}`,b=`${nx.getFullYear()}${p(nx.getMonth()+1)}${p(nx.getDate())}`;
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent(`${d.c} ${L().examWord} · ${lbl}`)+"&dates="+a+"/"+b+"&details="+encodeURIComponent(nm(d));
}
/* ---------- Date fields: a deadline of a points row ("du|course|row") or an exam term's date ("ex|course|term") ----------
   no date: a calendar icon · click it: a date input takes its place · a full date entered (Enter, or click / Tab away):
   the date shows as a chip · click the chip to change it · empty the field to remove the date (the icon comes back) ·
   click away without a date (or press Esc) and nothing changes */
let dtEdit=null;
const dtId=key=>"dt-"+key.replace(/\|/g,"-");
const dtOk=v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&+v.slice(0,4)>=2000&&+v.slice(0,4)<=2100;
function dtGet(key){const [k,c,x]=key.split("|"),r=cs(c);return k==="du"?((r.due||{})[x]||""):k==="rg"?(r.reg||""):((r.examDate||[])[+x]||"")}
function dtSet(key,v){
  const [k,c,x]=key.split("|"),r=cs(c),old=dtGet(key);if(old===v)return;
  if(k==="du"){r.due=r.due||{};if(v)r.due[x]=v;else delete r.due[x];logIt({c,f:"due",k:x,n:partName(c,x),a:old,b:v})}
  else if(k==="rg"){if(v)r.reg=v;else delete r.reg;logIt({c,f:"reg",a:old,b:v})}
  else{r.examDate=r.examDate||["","",""];r.examDate[+x]=v;logIt({c,f:"edate",k:+x,a:old,b:v})}
  changed();
}
function dtField(key,lbl,dis){
  const v=dtGet(key),t=L();
  if(dtEdit===key&&!dis)return `<input type="date" class="dtin" id="${dtId(key)}" data-dt="${key}" value="${esc(v)}" aria-label="${esc(lbl)} · ${t.edate}">`;
  if(v)return `<button type="button" class="dtchip" data-dtedit="${key}"${dis?" disabled":""} title="${t.dtChange}" aria-label="${esc(lbl)} · ${fmtDay(v)} · ${t.dtChange}">${SVG_CAL}<span>${fmtDay(v)}</span></button>`;
  return dis?"":`<button type="button" class="pdueb" data-dtedit="${key}" title="${t.edAdd}" aria-label="${esc(lbl)} · ${t.edAdd}">${SVG_CAL}</button>`;
}
const dtBtn=key=>document.querySelector(`[data-dtedit="${key}"]`);
// the field grows out of the icon (or the date chip) it replaces; the picker opens once it has its full size
function dtOpen(key){
  if(dtEdit&&dtEdit!==key)dtClose(true);
  const b=dtBtn(key),w=b&&b.offsetParent?b.getBoundingClientRect().width:0,h=b&&b.closest(".pnm")?b.closest(".pnm").offsetHeight:0;
  dtEdit=key;dtStart=dtGet(key);dtPicked=false;refreshCard(key.split("|")[1]);
  const el=document.getElementById(dtId(key));if(!el)return;el.focus({preventScroll:true});dtFit();
  // the row keeps its height while the field is open, so nothing under it moves
  if(h)el.closest(".pnm").style.minHeight=h+"px";
  // iOS opens its picker as soon as the field gets focus from the tap; asking again would stack a second one on top
  let shown=false;const pick=()=>{if(shown)return;shown=true;if(document.activeElement===el&&!IOS)try{el.showPicker()}catch(e){}};
  if(!w||noMotion())return pick();
  el.animate([{width:w+"px",marginRight:"0px",flexGrow:0,opacity:.3},{width:el.getBoundingClientRect().width+"px",marginRight:el.style.marginRight||"0px",flexGrow:0,opacity:1}],{duration:220,easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish=pick;
  setTimeout(pick,300);
}
// a points row too narrow for the name (at least 110px of it) and the open field side by side: the field moves right,
// over that row's points boxes, so it never runs into the name or drops under it
function dtFit(){
  const el=dtEdit&&document.getElementById(dtId(dtEdit)),box=el&&el.closest(".pnm");if(!box)return;
  el.style.marginRight=el.style.width="";const b=box.getBoundingClientRect(),room=box.closest("tr").getBoundingClientRect().right-b.right;
  const w=el.getBoundingClientRect().width;if(w+8+110>b.width)el.style.marginRight=-room+"px";
  if(w>b.width+room)el.style.width=b.width+room+"px";
}
addEventListener("resize",dtFit);
// closing: a copy of the field shrinks into the chip or icon that takes its place and fades out, while that one fades in
function dtGhost(el,key){
  if(!el||!el.offsetParent||noMotion())return;
  const r=el.getBoundingClientRect(),g=el.cloneNode(false);g.removeAttribute("id");g.removeAttribute("data-dt");
  g.value=el.value;g.tabIndex=-1;g.inert=true;g.setAttribute("aria-hidden","true");
  Object.assign(g.style,{position:"fixed",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",margin:0,zIndex:5,pointerEvents:"none"});
  document.body.append(g);
  return ()=>{
    const n=dtBtn(key),q=n&&n.offsetParent&&n.getBoundingClientRect();
    const to=q?{left:q.left+"px",top:q.top+"px",width:q.width+"px",height:q.height+"px"}:{transform:"scale(.9)"};
    g.animate([{opacity:1},Object.assign(to,{opacity:0})],{duration:220,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"}).onfinish=()=>g.remove();
    setTimeout(()=>g.remove(),320);
    if(q)n.animate([{opacity:0},{opacity:1}],{duration:180,delay:70,easing:"ease-out",fill:"backwards"});
  };
}
// commit = keep what was typed if it is a full date, or remove the date if the field was emptied; otherwise nothing changes
function dtClose(commit){
  if(!dtEdit)return;const key=dtEdit,el=document.getElementById(dtId(key)),after=dtGhost(el,key);dtEdit=null;
  if(commit&&el&&!dtAuto(el)&&(el.value===""?dtGet(key)!=="":dtOk(el.value)))dtSet(key,el.value);
  refreshCard(key.split("|")[1]);if(after)after();
}
// iPhone and iPad write today's date into an empty date field the moment its picker opens, so that date alone is not
// a choice: tapping away then cancels, as everywhere else
let dtStart="",dtPicked=false;
const dtAuto=el=>IOS&&dtStart===""&&!dtPicked&&el.value===isoOf(new Date());
// on a phone or tablet the date is only ever picked, never typed: a picked date (or the picker's Reset / Clear, which
// empties the field and so removes the date) is taken at once, and the chip or the calendar icon takes the field's place
document.addEventListener("change",e=>{
  const el=e.target;if(!TOUCH||!el.classList||!el.classList.contains("dtin")||dtEdit!==el.dataset.dt||dtAuto(el))return;
  dtPicked=true;const key=el.dataset.dt;el.blur();
  setTimeout(()=>{if(dtEdit===key)dtClose(true)},60);
});
// a press anywhere else ends the editing first (and may open another date field in the same go)
document.addEventListener("pointerdown",e=>{
  if(!dtEdit||e.target.closest(".dtin"))return;const b=e.target.closest("[data-dtedit]");
  dtClose(true);if(b){e.preventDefault();dtOpen(b.dataset.dtedit)}
},true);
document.addEventListener("keydown",e=>{
  if(!e.target.classList||!e.target.classList.contains("dtin"))return;
  const key=e.target.dataset.dt,back=()=>{const b=dtBtn(key);if(b)b.focus({preventScroll:true})};
  if(e.key==="Enter"){e.preventDefault();dtClose(true);back()}else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();dtClose(false);back()}
},true);
document.addEventListener("focusout",e=>{
  const el=e.target;if(refreshing||!el.classList||!el.classList.contains("dtin"))return;
  setTimeout(()=>{if(dtEdit===el.dataset.dt&&document.activeElement!==document.getElementById(dtId(el.dataset.dt)))dtClose(true)},0);
});
// "add to Google Calendar": a calendar with an arrow, so it reads differently from the date toggle next to it
const SVG_GCAL=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4M9 15.5h6M12.5 13l2.5 2.5-2.5 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const SVG_PLUS=`<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>`;
const SVG_CAL=`<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3v4M16 3v4M12 13v5M9.5 15.5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
// a ✕ / ✓ box with a small explanation on hover, on keyboard focus, or on a tap (touch focuses it)
const tip=s=>` data-tip="${esc(s)}" tabindex="0"`;
// the ✕ / ✓ in a box is drawn in the failed / passed panel's stroke, so it can draw itself in; the hidden text is what a
// screen reader read before
const SBMARK={x:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12"/><path d="M18 6L6 18"/></svg><span class="sr-only">✕</span>`,
  ok:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.75l4.75 4.75L19 7"/></svg><span class="sr-only">✓</span>`,
  no:`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5L5 19"/></svg>`};
// "what if" slider: drag an exam score and see the total and grade; ticks show where each grade starts
const WI={};
function wiRead(d,k,v){const t=L(),tot=fmt(k.semPts+v),g=v<k.exMin?"F":grade(k.semPts+v);return {txt:t.wiOut(v,tot,g),g}}
function whatIf(d,k){
  const t=L(),id=d.c,max=d.exam.max,need=Math.min(max,Math.max(k.exMin,Math.ceil(50-k.semPts)));
  const v=WI[id]!=null?Math.min(WI[id],max):Math.max(0,need),o=wiRead(d,k,v);
  const pos=x=>`calc(8px + (100% - 16px) * ${x/max})`;
  const all=[["E",50],["D",60],["C",70],["B",80],["A",90]].map(([g,p])=>[g,Math.max(k.exMin,Math.ceil(p-k.semPts))]);
  const ticks=all.filter(([,x],i,a)=>x>=0&&x<=max&&!(a[i+1]&&a[i+1][1]===x)),gone=all.filter(([,x])=>x>max).map(([g])=>g);
  // grades that start below the exam minimum all land on it; only the best of them is shown there
  // the readout is as wide as its longest text, so it stays on the same line wherever the slider goes
  const wide=Math.max(...Array.from({length:max+1},(_,x)=>wiRead(d,k,x).txt.length));
  return `<div class="whatif"><div class="wihead"><span>${t.wiLbl}</span><b class="wiout g-${o.g}" id="wo-${id}" style="min-width:min(${wide}ch,100%)">${o.txt}</b></div>
    <div class="wiscale"><input type="range" class="g-${o.g}" min="0" max="${max}" step="1" value="${v}" id="wi-${id}" data-wi="${id}" aria-label="${t.wiLbl}">
    <div class="witicks">${ticks.map(([g,x])=>`<button type="button" data-g="${g}" data-wit="${id}" data-v="${x}" class="${g===o.g?"on":""}" style="left:${pos(x)};--gc:var(--g-${g})" aria-label="${t.wiNeed(g,x)}" title="${t.wiNeed(g,x)}"><i></i>${g}</button>`).join("")}</div></div>
    ${gone.length?`<p class="wigone">${t.wiGone(gone.reverse().join(", "))}</p>`:""}</div>`;
}
// the optional-course list filters as you type (code or name, without accents); empty groups hide
document.addEventListener("input",e=>{
  const s=e.target.dataset&&e.target.dataset.optq;if(!s)return;const q=fold(e.target.value);let any=false;
  document.querySelectorAll(`#optlist-${s} .optg`).forEach(g=>{let n=0;g.querySelectorAll(".optrow").forEach(r=>{const on=!q||r.dataset.q.includes(q);r.hidden=!on;if(on)n++});g.hidden=!n;if(n)any=true});
  document.getElementById("optnone-"+s).hidden=any;
});
// the average goal is saved as you type; only its answer line changes, so the box keeps focus
document.addEventListener("input",e=>{
  if(e.target.id!=="avg-goal")return;const v=num(e.target.value);
  if(v==null||v<1||v>4)delete S.avgGoal;else S.avgGoal=v;
  document.getElementById("avg-goal-r").textContent=goalText();changed();
});
// notes are saved as you type, without redrawing the card
document.addEventListener("input",e=>{
  const c=e.target.dataset&&e.target.dataset.note;if(!c)return;
  cs(c).note=e.target.value;changed();
  const nl=document.getElementById("nl-"+c);if(nl)nl.innerHTML=noteLinks(e.target.value);
});
// notes come from backups and cloud sync too, so only http(s) links and e-mail addresses become links, escaped
// an address starts at a word's start (also after š, á …) and ends in a letter domain (so wrangler@4.156.0 is no address; the
// lookbehind also keeps a huge pasted token linear); quotes „“”‘’«» end a link; a ")" stays when the link opened a "("
function noteLinks(s){
  return (String(s||"").match(/https?:\/\/[^\s<>"'„“”‘’«»]+|(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}(?![\p{L}\p{N}])/gu)||[]).map(m=>{
    m=m.replace(/[.,;:!?\]]+$/,"");while(m.endsWith(")")&&m.split(")").length>m.split("(").length)m=m.slice(0,-1).replace(/[.,;:!?]+$/,"");return m}).map(m=>{
    const web=/^https?:/.test(m);return `<a href="${esc(web?m:"mailto:"+m)}"${web?' target="_blank" rel="noopener"':""}>${esc(web?m.replace(/^https?:\/\/(www\.)?/,""):m)}</a>`}).join("");
}
document.addEventListener("input",e=>{
  const id=e.target.dataset&&e.target.dataset.wi;if(!id)return;
  const d=allCourses().find(x=>x.c===id);if(!d)return;
  const v=+e.target.value;WI[id]=v;const o=wiRead(d,calc(d),v),out=document.getElementById("wo-"+id);
  out.textContent=o.txt;out.className="wiout g-"+o.g;e.target.className="g-"+o.g;
  e.target.parentNode.querySelectorAll(".witicks button").forEach(s=>s.classList.toggle("on",s.dataset.g===o.g));
});
// easter egg: in November, tapping "Made by" in a footer shows a No Nut November countdown
document.addEventListener("click",e=>{
  const now=new Date();if(!fun()||now.getMonth()!==10||!(e.target.closest&&e.target.closest(".madeby"))||document.querySelector(".toast.nnn"))return;
  const end=new Date(now.getFullYear(),11,1),toast=document.createElement("div");toast.className="toast nnn";toast.setAttribute("role","status");document.body.append(toast);
  const tick=()=>{const s=Math.max(0,Math.floor((end-Date.now())/1000)),d=Math.floor(s/86400),hms=[s/3600%24,s/60%60,s%60].map(x=>String(Math.floor(x)).padStart(2,"0")).join(":");
    toast.textContent=[`🥜 No Nut November: hold on for ${d}d ${hms}`,`🥜 No Nut November: vydrž ešte ${d} d ${hms}`,`🥜 No Nut November: vydrž ještě ${d} d ${hms}`][LI()]};
  tick();const iv=setInterval(tick,1000);setTimeout(()=>{clearInterval(iv);toast.classList.add("out");setTimeout(()=>toast.remove(),600)},5000);
});
// a grade under the slider is the exam score that grade needs: tapping it moves the slider there
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-wit]");if(!b)return;
  const r=document.getElementById("wi-"+b.dataset.wit);if(!r)return;r.value=b.dataset.v;r.dispatchEvent(new Event("input",{bubbles:true}));
});

// calm mode: a new ✕ / ✓ draws itself into its box: the box fills with a small press, then the strokes draw one after the
// other, each hidden until it moves (a round cap would leave a dot). A redraw of its row mid-draw (the fold refreshes
// Progress, a card is redrawn on Tab) makes a new box, which carries on from the same start time, as syncPulses does
const markT={};
function drawMarks(){
  const now=document.timeline.currentTime;
  for(const k in markT){const m=markT[k];if(now-m.t>450){delete markT[k];continue}
    const b=document.querySelectorAll(`[data-x="${m.key}"] .sb`)[m.i];
    if(!b||!b.querySelector("svg")||b.getAnimations().some(a=>a.id==="mk"))continue;
    b.animate([{offset:0,easing:"ease-out",borderColor:getComputedStyle(b).getPropertyValue("--line"),backgroundColor:"transparent",transform:"none"},
      {offset:.3,easing:"cubic-bezier(.2,.8,.2,1)",transform:"scale(.9)"},{offset:1,transform:"none"}],{id:"mk",duration:300}).startTime=m.t;
    const ps=b.querySelectorAll("path");
    ps.forEach((p,j)=>{const n=p.getTotalLength();p.animate([{strokeDasharray:n,strokeDashoffset:n,opacity:0},{strokeDasharray:n,opacity:1,offset:.1},{strokeDasharray:n,strokeDashoffset:0}],
      {duration:ps.length>1?200:300,delay:90+j*130,easing:"cubic-bezier(.65,0,.35,1)",fill:"backwards"}).startTime=m.t});
  }
}
// compare with the previous render: every new ✕ / ✓ draws itself in (fun mode: pops in), and a course that just failed
// gets a "failed" stamp (fun mode)
let snapPrev=null;
function animateChanges(){
  const snap={x:{},st:{}};
  document.querySelectorAll("[data-x]").forEach(el=>snap.x[el.dataset.x]=[...el.querySelectorAll(".sb")].map(b=>b.classList.contains("x")?"x":b.classList.contains("ok")?"ok":""));
  document.querySelectorAll("details.course").forEach(d=>snap.st[d.id]=d.dataset.st);
  const prev=snapPrev;snapPrev=snap;
  if(!prev||noMotion())return;
  for(const key in snap.x){const was=prev.x[key];if(!was)continue;
    const boxes=document.querySelectorAll(`[data-x="${key}"] .sb`);
    snap.x[key].forEach((m,i)=>{if(m&&m!==was[i]){if(!funFx()){markT[key+"|"+i]={key,i,t:document.timeline.currentTime};return}
      const c=m==="x"?"newx":"newok";boxes[i].classList.add(c);boxes[i].addEventListener("animationend",()=>boxes[i].classList.remove(c),{once:true})}});
  }
  drawMarks();
  for(const id in snap.st){
    const now=snap.st[id],was=prev.st[id];if(!was||now===was||(now!=="failed"&&now!=="passed"))continue;
    if(!funFx())continue;
    const pass=now==="passed",d=document.getElementById(id),sm=d.querySelector("summary");
    const stamp=document.createElement("span");stamp.className=pass?"failstamp passstamp":"failstamp";stamp.setAttribute("aria-hidden","true");stamp.textContent=pass?"✓":"✕";
    sm.append(stamp);d.classList.add(pass?"justpassed":"justfailed");
    if(pass)burst(d);
    setTimeout(()=>{stamp.remove();d.classList.remove("justfailed","justpassed")},1300);
  }
}
// small confetti burst out of one course card when it is passed
function burst(el){
  if(noFx()||!funFx())return;
  const r=el.getBoundingClientRect(),css=getComputedStyle(document.documentElement),cols=["--ok","--ok","--blue","--warn","--accent"].map(v=>css.getPropertyValue(v).trim());
  const ox=r.left+r.width/2,oy=r.top+Math.min(r.height,80)/2;
  confetti(Array.from({length:60},()=>{const a=Math.random()*Math.PI*2,v=3+Math.random()*7;return{x:ox,y:oy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-4,r:Math.random()*3,vr:(Math.random()-.5)*.4,w:4+Math.random()*5,h:3+Math.random()*3,c:cols[Math.floor(Math.random()*cols.length)]}}),.3,.98,1400);
}
// how many 330px+ card columns fit; cards are dealt left to right so the reading order stays the same as before
let colsNow=0;
function colCount(){const w=document.getElementById("sems").clientWidth||Math.min(1080,innerWidth)-32;return Math.max(1,Math.floor((w+12)/342))}
function cardCols(ds,key){const cols=Array.from({length:colsNow},()=>[]);ordered(ds,key).forEach((d,i)=>cols[i%colsNow].push(courseCard(d)));return `<div class="courses" data-group="${key}">${cols.map(c=>`<div class="ccol">${c.join("")}</div>`).join("")}</div>`}
// Deck / Side views (templates to compare with the grid): a strip of course tiles to pick from and the picked course
// opened in one pane. A tile is the closed card's face (its summary holds no ids), so the two never drift apart
let pickNow=null;
function courseTile(d){const h=courseCard(d),vs=h.match(/data-vs="(\w+)"/)[1],face=h.match(/<summary[^>]*>([\s\S]*?)<\/summary>/)[1];
  return `<button type="button" class="tile" data-pick="${esc(d.c)}" data-vs="${vs}" aria-pressed="${d.c===pickNow}">${face}</button>`}
function pickView(comp,opt,s){
  const all=[...ordered(comp,s+":C"),...ordered(opt,s+":O")];if(!all.length)return "";
  if(!all.some(d=>d.c===pickNow))pickNow=all[0].c;
  const sel=all.find(d=>d.c===pickNow);
  return `<div class="pickbox"><div class="stage">${courseCard(sel).replace("<details ","<details open ")}</div>
    <div class="deck" role="group" aria-label="${L().cvLbl}">${all.map(courseTile).join("")}</div></div>`;
}
// Credits: one window for a semester, a year or the whole study. A semester or a year shows bars of passed, in-progress,
// planned and failed credits and one verdict that only counts what is really passed (FSI: SEM1 in the 1st semester,
// YEAR_MIN a year, at most YEAR_MAX enrolled a year, core.js); the whole study shows credits per semester as columns
function slotSum(sl){
  const ds=allCourses().filter(d=>cs(d.c).taken===sl),s=f=>ds.filter(d=>f(cs(d.c).status)).reduce((a,d)=>a+d.cr,0);
  return {sl,p:s(x=>x==="passed"),g:s(x=>x==="enrolled"||x==="credit"),n:s(x=>x==="planned"),f:s(x=>x==="failed")};
}
const chev=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d<0?"M15.5 5 8.5 12l7 7":"M8.5 5l7 7-7 7"}"/></svg>`;
function creditsHtml(){
  const t=L(),v=S.crView||"year",c=cur(),y=c[0];
  const seg=`<div class="seg slide" data-key="crview" role="group" aria-label="${t.crT}">${["sem","year","all"].map(k=>`<button type="button" data-crv="${k}" aria-pressed="${v===k}">${t.crV[k]}</button>`).join("")}</div>`;
  let h=`<div class="plan credits"><div class="phead"><h3 class="grouph">${t.crT}</h3>${seg}</div>`;
  if(v==="all"){
    const tot=allCourses().filter(d=>cs(d.c).status!=="failed").reduce((a,d)=>a+d.cr,0),pass=stats().passed;
    return h+chartHtml()+`<span class="pmut">${t.crAll(pass,tot)}</span>${failNote()}</div>`;
  }
  const rows=v==="sem"?[slotSum(c)]:[slotSum(y+"W"),slotSum(y+"S")];
  const P=rows.reduce((a,x)=>a+x.p,0),G=rows.reduce((a,x)=>a+x.g,0),N=rows.reduce((a,x)=>a+x.n,0),F=rows.reduce((a,x)=>a+x.f,0);
  const max=Math.max(30,...rows.map(x=>x.p+x.g+x.n+x.f)),pc=x=>x/max*100,anyF=F>0;
  const ys=slotsShown(),i=ys.indexOf(c),step=v==="sem"?1:2;
  const dots=[...new Set(ys.map(s=>s[0]))].map(yy=>`<span>${(v==="sem"?ys.filter(s=>s[0]===yy):[yy]).map(s=>`<i${s===(v==="sem"?c:y)?' class="on"':""}></i>`).join("")}</span>`).join("");
  h+=`<div class="crnav" role="group" aria-label="${t.crT}"><button type="button" class="crstep" data-crstep="-1" aria-label="${t.crPrev}"${i-step<0?" disabled":""}>${chev(-1)}</button><span class="crcur"><b aria-live="polite">${v==="sem"?slotName(c):t.yearN(y)}</b><span class="crdots" aria-hidden="true">${dots}</span></span><button type="button" class="crstep" data-crstep="1" aria-label="${t.crNext}"${i+step>=ys.length?" disabled":""}>${chev(1)}</button></div>`;
  h+=rows.map(x=>`<div class="prow"><span class="plbl">${t.semCap[x.sl[1]]}</span><div class="ptrack" data-sl="${x.sl}" role="img" aria-label="${slotName(x.sl)}: ${x.p} ${t.ccPass}, ${x.g} ${t.ccProg}, ${x.n} ${t.planPlan}${x.f?`, ${x.f} ${t.ccFail}`:""}">
      ${x.p?`<b class="pseg pass" style="width:${pc(x.p)}%"></b>`:""}${x.g?`<b class="pseg prog" style="width:${pc(x.g)}%"></b>`:""}${x.n?`<b class="pseg pln" style="width:${pc(x.n)}%"></b>`:""}${x.f?`<b class="pseg fail" style="width:${pc(x.f)}%" title="${t.planLost(x.f)}"></b>`:""}</div>
      <span class="pval mono"><b>${x.p}</b> ${t.crPassed}${x.f?`<span class="pf">✕ ${x.f}</span>`:""}</span></div>`).join("");
  h+=`<div class="plegend"><span><i class="sw pass"></i>${t.ccPass}</span><span><i class="sw prog"></i>${t.ccProg}</span><span><i class="sw pln"></i>${t.planPlan}</span>${anyF?`<span><i class="sw fail"></i>${t.ccFail}</span>`:""}</div>`;
  // one verdict: the minimum only counts passed credits; "can't reach" when even everything still open would not be enough
  const tgt=v==="sem"?(c==="1W"?sem1():null):yearTarget(y),fs=fails(),fl=!!fs.over;
  let vd;
  if(fl)vd=["bad",t.crOver(t.overWhy(...fs.over))];
  else if(tgt==null)vd=["info",t.crSemNote(y)];
  else if(P>=tgt)vd=["ok",t.crMet(tgt)];
  else if(P+G+N<tgt)vd=["bad",t.crCant(tgt,P+G+N)];
  else vd=["warn",t.crNeed(tgt-P,G+N)];
  h+=`<div class="verdict ${vd[0]}">${vd[1]}</div>`;
  // am I safe: the credits you could still lose and reach the minimum; a compulsory course on its repeated enrolment
  // can't be failed (fails), so only optional courses and first enrolments are safe to fail
  const sl=rows.map(x=>x.sl),open=allCourses().filter(d=>{const r=cs(d.c);return sl.includes(r.taken)&&["enrolled","credit","planned"].includes(r.status)});
  const yr=tgt==null?[slotSum(y+"W"),slotSum(y+"S")]:rows,st=tgt??yearTarget(y),sum=f=>yr.reduce((a,x)=>a+f(x),0),sP=sum(x=>x.p),sO=sum(x=>x.g+x.n);
  if(!fl&&sP<st&&sP+sO>=st){const s=sP+sO-st,ok=allCourses().filter(d=>{const r=cs(d.c);return yr.some(x=>x.sl===r.taken)&&["enrolled","credit","planned"].includes(r.status)&&d.cr<=s&&(d.k==="E"||r.enroll===1)}).map(d=>d.c);
    h+=`<p class="pmut">${ok.length?t.safeYes(s,st,ok.join(", ")):t.safeNo(st)}</p>`}
  // resit budget: exam terms still open from the planned one on, in the courses running now
  const ex=open.filter(d=>d.exam&&cs(d.c).status!=="planned").map(d=>3-planOf(calc(d),cs(d.c))).filter(n=>n>0);
  if(!fl&&ex.length)h+=`<p class="pmut">${t.budget(ex.reduce((a,n)=>a+n,0),ex.length)}</p>`;
  if(v==="year"&&P+G+N+F>YEAR_MAX)h+=`<div class="verdict bad">${t.cr65(P+G+N+F)}</div>`;
  if(v==="year"&&y===thesisYear())h+=endHtml();
  return h+`</div>`;
}
// averages are cut, not rounded, after the 2nd decimal (as VUT's Studis shows them)
const avgCut=v=>Math.floor(v*100+1e-9)/100;
// the compulsory credits of the plan: the common 1st year plus the picked specialisation's courses
const compCr=()=>allCourses().filter(d=>d.k==="C").reduce((a,d)=>a+d.cr,0);
// the least the PV groups can give (the cheapest courses of each, or its credits) and what that leaves for optional courses
const pvMin=()=>pvGroups().reduce((a,g)=>{const cr=allCourses().filter(d=>g.codes.includes(d.c)).map(d=>d.cr),k=catRows(g.slot).filter(r=>g.codes.includes(r[0])).map(r=>r[3]);
  return a+(g.need.kr||[...cr,...k].sort((x,y)=>x-y).slice(0,g.need.c).reduce((b,x)=>b+x,0))},0);
const optNeed=()=>hasSpecs()&&!S.spec?0:Math.max(0,total()-compCr()-pvMin());
// the credits at the end of each year but the last, for the ticks on the whole-study bar
const yearMarks=()=>Array.from({length:PG().years-1},(_,i)=>60*(i+1));
// Year 3 in Credits: what the state exam needs (FSI doesn't publish its 2026/27 thesis and state exam dates on the web,
// so there is no date list; vut.cz/studenti/programy/program/9647: the state exam is the thesis defence and a discussion)
const thesisYear=()=>String(PG().years);
function endHtml(){
  const t=L(),st=stats(),cm=compCr(),gs=pvGroups();
  const chip=(ok,s)=>`<span class="pvchip${ok?" ok":""}">${ok?"✓ ":""}${s}</span>`;
  return `<h4 class="endh">${t.endH}</h4><div class="pvreq">${chip((!hasSpecs()||S.spec)&&st.comp>=cm,t.rdComp(st.comp,cm))}${gs.length?chip(gs.every(g=>pvState(g).k==="ok"),t.rPv):""}${chip(st.passed>=total(),t.rdCr(st.passed))}</div><p class="pmut">${t.endFrom}</p>`;
}
// the whole-study view only adds the game-over line; the year and semester verdicts already say it
function failNote(){const o=fails().over,t=L();return o?`<div class="verdict bad">${t.crOver(t.overWhy(...o))}</div>`:""}
// the beta portal button sits under the version list too, so it stays reachable once 4.9.0 is no longer the newest log entry
const betaBtn=()=>{const e=CHANGELOG.find(x=>x.link),k=LI();if(!e)return"";const l=esc(e.link[1][k]||e.link[1][1]);return`<a class="btn plain logbeta" href="${e.link[0]}" target="_blank" rel="noopener" title="${l}" aria-label="${l}"><span class="betalogo">${HMARK()}<b>Hulko</b><i>BETA</i></span></a>`};
const reorderLink=key=>S.order&&S.order[key]?` <button type="button" class="linkbtn reord" data-reorder="${key}">↺ ${L().resetOrder}</button>`:"";
// each row takes the height of its tallest closed card; an open card is measured with its next-step line showing, as it looks closed
function alignRows(){
  document.querySelectorAll("#sems .courses").forEach(g=>{
    const cols=[...g.children].map(c=>[...c.children]);
    cols.flat().forEach(d=>{d.style.removeProperty("--rowh");d.classList.add("measure")});
    for(let i=0;i<Math.max(...cols.map(c=>c.length));i++){
      const row=cols.map(c=>c[i]).filter(Boolean),h=Math.max(...row.map(d=>d.querySelector(":scope>summary").offsetHeight));
      row.forEach(d=>d.style.setProperty("--rowh",h+"px"));
    }
    cols.flat().forEach(d=>d.classList.remove("measure"));
  });
}
// FSI's official logo (vut.cz's own SVG): sharp at every pixel density, English or Czech
function setLogo(img){
  const src=`img/logo-${S.lang==="en"?"en":"cz"}.svg`;if(img.getAttribute("src")!==src)img.src=src;
}
// a centred page can leave the logo half a pixel off the screen's grid, and some browsers (Firefox, Zen) then smear
// it over two pixels; it is nudged onto whole pixels. A measure taken while something around the logo moves (the
// intro, edit mode, page swaps) is wrong once it stops, so snapSoon first waits for every animation of an element
// that holds the logo (CSS or element.animate(), which fires no end event) and only then measures
function snapLogos(){
  document.querySelectorAll(".logo").forEach(img=>{img.style.translate="";if(!img.offsetParent)return;
    const r=img.getBoundingClientRect(),d=devicePixelRatio||1,fx=r.left*d-Math.round(r.left*d),fy=r.top*d-Math.round(r.top*d);
    if(fx||fy)img.style.translate=`${-fx/d}px ${-fy/d}px`});
}
const holdsLogo=el=>el instanceof Element&&[...document.querySelectorAll(".logo")].some(i=>el.contains(i));
let snapQ=0;
function snapSoon(){
  if(snapQ)return;snapQ=1;
  requestAnimationFrame(()=>{
    const moving=document.getAnimations().filter(a=>a.playState==="running"&&holdsLogo(a.effect&&a.effect.target)&&isFinite(a.effect.getComputedTiming().endTime));
    if(!moving.length){snapQ=0;snapLogos();return}
    Promise.allSettled(moving.map(a=>a.finished)).then(()=>{snapQ=0;snapSoon()});
  });
}
const snapAfter=e=>{if(holdsLogo(e.target))snapSoon()};
addEventListener("resize",snapSoon);if(document.fonts)document.fonts.ready.then(snapSoon);
addEventListener("animationend",snapAfter,true);addEventListener("transitionend",snapAfter,true);
// moving the window to a screen with another pixel density changes the grid without always firing resize
(function watchDpr(){matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change",()=>{snapSoon();watchDpr()},{once:true})})();
function render(){
  colsNow=colCount();renderBkRemind();
  const t=L();
  // the "new version" band is drawn outside the page, so only a language switch redraws it
  if(document.documentElement.lang!==S.lang){document.documentElement.lang=S.lang;verShow()}
  document.getElementById("t-title").textContent=t.title;
  document.getElementById("t-sub").textContent=t.sub;
  for(const l of ["en","sk","cs"])document.getElementById("lang-"+l).setAttribute("aria-pressed",S.lang===l);
  document.getElementById("th-light").textContent=t.light;
  document.getElementById("th-dark").textContent=t.dark;
  document.getElementById("th-auto").textContent=t.thAuto;
  applyTheme();
  const lg=document.getElementById("logo");setLogo(lg);lg.alt=t.logoAlt;snapSoon();
  renderSettings();
  document.querySelectorAll("[data-bb]").forEach(el=>el.textContent=t[el.dataset.bb]);
  applyLayout();
  checkMilestones();renderSummary();renderUpNext();renderDates();renderSide();renderPicker();queueMicrotask(syncSegs);
  const list=allCourses();
  let h="";
  for(const s of [cur()]){
    const inSlot=list.filter(d=>cs(d.c).taken===s);
    const tot=inSlot.reduce((a,d)=>a+d.cr,0);
    const comp=inSlot.filter(d=>d.k==="C"),opt=inSlot.filter(d=>d.k!=="C");
    const have=new Set(list.map(d=>d.c)),avail=catRows(s).filter(x=>!have.has(x[0])),yc=yearCr(s[0]);
    const row=x=>{const b1=x[5]==="T"?`<i class="ob ok">${t.pvG(x[8])}</i>`:"";
      return `<li class="optrow" data-q="${esc(fold(x[0]+" "+x[1]+" "+x[2]))}"><span class="code">${esc(x[0])}</span><span class="optn">${esc(S.lang==="en"?x[1]:x[2])}<small>${x[3]} ${t.cr} · ${TYPE[S.lang][x[4]]||x[4]}${b1?" ":""}${b1}${yc+x[3]>YEAR_MAX?` <i class="ob">${t.over65}</i>`:""}</small></span><button class="btn plain" type="button" data-addopt="${s}" data-c="${esc(x[0])}">${t.add}</button></li>`};
    const grp=(g,lbl)=>{const xs=avail.filter(x=>x[5]===g);return xs.length?`<li class="optg"><h4>${lbl}</h4><ol>${xs.map(row).join("")}</ol></li>`:""};
    // the PV groups offered in this semester (one course of each is required) and the year's 85-credit limit
    const chip=(g,p)=>`<span class="pvchip ${p.k==="ok"?"ok":""}">${t.pvG(g.n)}: ${p.k==="ok"?`✓ ${p.c}`:p.k==="on"?`${p.c} · ${t.st[p.s]}`:(g.need.kr?t.pvNeedKr(g.need.kr,g.codes.join(", ")):t.pvNeed(g.codes.join(", ")))}</span>`;
    const pv=`<div class="pvreq">${pvGroups().filter(g=>g.slot===s).map(g=>chip(g,pvState(g))).join("")}<span class="pvchip${yc>YEAR_MAX?" warn":""}">${t.y65(s[0],yc)}</span></div>`;
    // years 2 and 3 follow the specialisation, picked in Settings: without one their compulsory courses are unknown
    const nospec=hasSpecs()&&!S.spec&&(prog()!=="STR"||s[0]!=="1")?`<p class="specnote">${t.specNote(s[0])}<button type="button" class="btn plain" data-openspec="1">${t.specPickB}</button></p>`:"";
    h+=S.cview?`<section class="sem pickv" data-cv="${S.cview}" data-side="${S.cside||"l"}" id="sem-${s}">${nospec}${pickView(comp,opt,s)}<h3 class="grouph">${t.optH}</h3>${pv}`
     :`<section class="sem" id="sem-${s}"><h3 class="grouph">${t.compH}${reorderLink(s+":C")}</h3>${nospec}${cardCols(comp,s+":C")}
      <h3 class="grouph">${t.optH}${opt.length?reorderLink(s+":O"):""}</h3>${pv}
      ${opt.length?cardCols(opt,s+":O"):`<p class="emptyopt">${t.optEmpty}</p>`}`;
    h+=`
      <details class="addel" id="more-${s}"><summary class="addbtn">${SVG_PLUS}${t.addOpt}</summary><div class="cbody addbody">
      ${avail.length?`<input type="search" class="optq" data-optq="${s}" placeholder="${t.optFind}" aria-label="${t.optFind}"><ol class="optlist" id="optlist-${s}">${grp("A",t.grpA)}${grp("T",t.grpT)}${grp("E",t.grpE)}</ol><p class="emptyopt" id="optnone-${s}" hidden>${t.optNone}</p>`:""}
      <h3>${t.ownH}</h3><div class="addrow"><input type="text" id="el-c-${s}" placeholder="${t.elCode}" class="sm" style="flex-basis:76px" aria-label="${t.elCode}"><input type="text" id="el-n-${s}" placeholder="${t.elName}" aria-label="${t.elName}"><input type="text" inputmode="numeric" id="el-cr-${s}" placeholder="${t.elCr}" class="sm" style="flex-basis:48px" aria-label="${t.elCr}"><select id="el-t-${s}" aria-label="${t.elType}">${Object.keys(TYPE.en).map(k=>`<option value="${k}">${TYPE[S.lang][k]}</option>`).join("")}</select><button class="btn" type="button" data-addel="${s}">${t.add}</button></div></div></details>`;
    h+=`</section>`;
  }
  document.getElementById("sems").innerHTML=h;
  alignRows();syncPulses();requestAnimationFrame(syncPulses);
  renderHistory();
  document.getElementById("foot-txt").innerHTML=`<h3>${t.gradesH}</h3><div class="grades">${gradeChips()}</div>${advBtn()}<div class="tblock"><p class="tbname">Hulko FSI<span>${PG().a} · VUT Brno</span></p><p class="madeby">Made by Filipko &amp; Claude</p><p class="unoff">${t.gateNote}</p>${userCount?`<p class="users" id="users">${t.usersL(userCount)}</p>`:""}<p class="appver mono" title="${t.verTip}">${t.verLbl(APP_VER,new Date(APP_DATE+"T12:00:00").toLocaleDateString(LOC(),{day:"numeric",month:"short",year:"numeric"}))}</p><a class="footrep" href="https://github.com/HorseyBallz/fsi-hulko/issues/new" target="_blank" rel="noopener" title="${t.repDesc}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>${t.repT}</a></div>`;
  animateChanges();
}

// Light / Dark choice is kept per device; with no choice the page follows the system
// every .seg.slide gets a marker that slides from the previous choice to the new one, also after a re-render
const segPrev={};
function syncSegs(){
  const still=noMotion();
  document.querySelectorAll(".seg.slide").forEach(el=>{
    let th=el.querySelector(".thumb");if(!th){th=document.createElement("span");th.className="thumb";th.setAttribute("aria-hidden","true");el.prepend(th)}
    const bs=[...el.querySelectorAll("button")],on=bs.findIndex(b=>b.getAttribute("aria-pressed")==="true"),idx=Math.max(0,on);
    const key=el.dataset.key||el.getAttribute("aria-label"),prev=segPrev[key];
    el.style.setProperty("--n",bs.length);
    // nothing chosen (a layout that matches no preset): the marker fades out where it was
    el.classList.toggle("none",on<0);if(on<0)return;
    // a hidden switch (Settings closed) jumps: a slide started under display:none can leave the marker stuck when it shows
    // the slide is an explicit animation from the previous choice: a redrawn switch has a brand-new marker, and a CSS
    // transition on it would start from the first option (3 → 2 slid in from 1). A slide still running continues from
    // where the marker is now
    if(prev!=null&&prev!==idx&&!still&&el.offsetParent){const w=th.offsetWidth,run=th.getAnimations();
      const from=run.length?new DOMMatrix(getComputedStyle(th).transform).m41:prev*w;run.forEach(a=>a.cancel());
      el.style.setProperty("--pos",idx);
      th.animate([{transform:`translateX(${from}px)`},{transform:`translateX(${idx*w}px)`}],{duration:320,easing:"cubic-bezier(.3,.7,.25,1.15)"})}
    else el.style.setProperty("--pos",idx);
    segPrev[key]=idx;
  });
}
// colour themes: primary (red, yellow, blue) and secondary (green, orange, purple) colours for the buttons, the sliding
// pill and the logo's sand; [light page, dark page]. "mono" is the original look and sets nothing
const ACC={red:["#d0102b","#ff4d64"],yellow:["#f2b705","#f5c542"],blue:["#1f5fbf","#6fa8f5"],green:["#1d7a4a","#4cc585"],orange:["#c2540a","#ff9040"],purple:["#7a3fc0","#b58cf0"]};
function accNow(){let a=null;try{a=localStorage.getItem("fit-accent")}catch(e){}return ACC[a]?a:"mono"}
function swHtml(dark){const t=L(),on=accNow();
  return ["mono",...Object.keys(ACC)].map(k=>`<button type="button" class="sw" data-acc="${k}" style="--sw:${ACC[k]?ACC[k][dark?1:0]:"transparent"}" aria-pressed="${k===on}" aria-label="${t.acc[k]}" title="${t.acc[k]}"></button>`).join("")}
function setAcc(a){try{if(a==="mono")localStorage.removeItem("fit-accent");else localStorage.setItem("fit-accent",a)}catch(e){}applyTheme()}
// the browser tab icon wears the theme's colour too (the logo's red in the default look); it follows the browser's light or
// dark, like the favicon.svg it replaces. Only on pages that have one (the public site)
function setFavicon(a){
  const l=document.querySelector('link[rel="icon"][type="image/svg+xml"]');if(!l)return;
  const [c0,c1]=ACC[a]||["#004b6c","#0a6a94"];
  const svg=HMARK().replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" fill="currentColor" ').replace(' class="hlogo"',"")
    .replace("<path",`<style>svg{color:#15171c}.n{fill:${c0}}@media (prefers-color-scheme:dark){svg{color:#eceef2}.n{fill:${c1}}}</style><path`);
  l.href="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
}
// light / dark is kept per device; auto forgets the choice, so the page follows the system again
function setTheme(m){try{m==="auto"?localStorage.removeItem("fit-theme"):localStorage.setItem("fit-theme",m)}catch(e){}applyTheme()}
function applyTheme(){
  let m=null;try{m=localStorage.getItem("fit-theme")}catch(e){}
  // no saved choice (Auto): the page follows the system's light or dark mode
  if(m)document.documentElement.setAttribute("data-mode",m);else document.documentElement.removeAttribute("data-mode");
  const dark=m?m==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
  // the browser's own bars (the public site's theme-color) wear the page colour of the theme in use
  document.querySelectorAll('meta[name="theme-color"]').forEach(x=>x.content=(m?dark:/dark/.test(x.media))?"#0a1317":"#e9eef1");
  const a=accNow(),st=document.documentElement.style;
  if(a==="mono")["--pri","--on-pri","--accent","--accent-soft","--wmark","--on-wmark"].forEach(k=>st.removeProperty(k));
  else{const c=ACC[a][dark?1:0];st.setProperty("--pri",c);st.setProperty("--accent",c);st.setProperty("--wmark",c);st.setProperty("--on-pri",dark?"#0c0c0c":a==="yellow"?"#1a1300":"#fff");st.setProperty("--on-wmark",dark?"#0c0c0c":a==="yellow"?"#1a1300":"#fff");
    st.setProperty("--accent-soft",`color-mix(in srgb,${c} 14%,var(--card))`)}
  setFavicon(a);
  document.querySelectorAll(".swatches").forEach(e=>{e.innerHTML=swHtml(dark);e.setAttribute("aria-label",L().accT)});
  document.getElementById("th-light").setAttribute("aria-pressed",m==="light");
  document.getElementById("th-dark").setAttribute("aria-pressed",m==="dark");
  document.getElementById("th-auto").setAttribute("aria-pressed",!m);
  syncSegs();
}

// Status follows the points: Passed when the points pass the course, Failed on a second 0-point test (IDM, ILG)
// or 3 failed exam terms. Only a status set this way is undone when points change back; one picked by hand stays.
function autoStatus(code,soft){
  const d=allCourses().find(x=>x.c===code);if(!d)return;
  const r=cs(code),k=calc(d);
  if(r.autoFail){r.auto=1;delete r.autoFail}
  const fail=(d.zeroMax!=null&&k.zeros>d.zeroMax)||(d.exam&&k.fails>=3&&!k.passedPts)||k.creditLost;
  // soft = while you are still typing: a half-typed number must not fail the course yet
  if(fail){if(!soft&&r.status!=="failed"&&!r.keep){if(preNow)r.unfail=preNow;r.status="failed";r.auto=1}}
  else if(k.passedPts){if(r.status!=="passed"&&!r.keep){if(preNow)r.unpass=preNow;r.status="passed";r.auto=1}}
  else if(r.auto){r.status="enrolled";delete r.auto}
}
