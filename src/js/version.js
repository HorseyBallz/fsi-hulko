/* ---------- Versions: use an older Hulko, come back with your data safe, and hear about a newer one ---------- */
// older versions live under /v/X.Y/ (versions/build-archive.sh), listed in v/index.json; the first script in index.html opens
// the one picked here (fit-pin) before this version reads your data. Switching keeps a copy of all fit-* data (fit-pin-snap)
const PIN="fit-pin",SNAP="fit-pin-snap";
let verList=null,verLatest=null,verAt=0,verPick=null,pinBack=null;
fetch("v/index.json").then(r=>r.ok?r.json():[]).then(l=>{verList=Array.isArray(l)?l:[];if(!document.getElementById("logview").hidden)renderLog()}).catch(()=>{verList=[]});
const verNewer=(a,b)=>{const x=String(a).split(".").map(Number),p=String(b).split(".").map(Number);for(let i=0;i<3;i++)if((x[i]||0)!==(p[i]||0))return (x[i]||0)>(p[i]||0);return false};
function pinTo(v){
  localSave();const keys={};
  for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith("fit-")&&k!==PIN&&k!==SNAP)keys[k]=localStorage.getItem(k)}
  try{localStorage.setItem(SNAP,JSON.stringify({v,keys}));localStorage.setItem(PIN,v)}catch(e){return}
  // fade to the page colour first, so the old version (shim.js fades it in) never shows half-built
  const go=()=>location.replace("/v/"+v+"/");
  if(noMotion())return go();
  document.body.animate([{opacity:1},{opacity:0}],{duration:220,easing:"ease-in",fill:"forwards"}).onfinish=go;setTimeout(go,400);
}
// back from an older version: it may have dropped what it doesn't know, so that is put back while what you changed there stays
// (and Czech, shown as Slovak there); when anything did change, you're asked whether to keep it or restore the copy
(function(){
  let sn=null;try{sn=JSON.parse(localStorage.getItem(SNAP)||"null")}catch(e){}
  if(!sn||localStorage.getItem(PIN))return;
  let was=null,now=null;try{was=JSON.parse(sn.keys[LS]||"null");now=JSON.parse(localStorage.getItem(LS)||"null")}catch(e){}
  if(!was||!was.s||!now||!now.s){localStorage.removeItem(SNAP);return}
  const wc=was.s.courses||{},nc=now.s.courses||{},m={...was.s,...now.s,lang:was.s.lang,courses:{}};
  for(const c of new Set([...Object.keys(wc),...Object.keys(nc)]))m.courses[c]=nc[c]?{...wc[c],...nc[c]}:wc[c];
  const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==="object"&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort()):v);
  try{localStorage.setItem(LS,JSON.stringify({at:Date.now(),s:m}))}catch(e){}
  if(canon([m.courses,m.electives])===canon([wc,was.s.electives]))localStorage.removeItem(SNAP);else pinBack=sn;
})();
function pinRestore(){
  const sn=pinBack;if(!sn)return;
  for(const [k,v] of Object.entries(sn.keys))try{localStorage.setItem(k,v)}catch(e){}
  localStorage.removeItem(SNAP);location.reload();
}
function pinKeep(){localStorage.removeItem(SNAP);pinBack=null}
// the picked version couldn't open (offline and never kept, or no longer on the site): this one opened instead
const pinFailed=location.search==="?offline-pin"?localStorage.getItem(PIN):null;
if(pinFailed){try{history.replaceState(null,"",location.pathname+location.hash)}catch(e){}if(navigator.onLine)localStorage.removeItem(PIN)}
// called at the end of boot, once your data is loaded
function verBoot(){
  setTimeout(()=>{
    if(pinFailed)toastMsg(L().pinOff(pinFailed),4200);
    if(pinBack)openReset("pinback");
  },700);
  checkVersion();document.addEventListener("visibilitychange",()=>{if(!document.hidden)checkVersion()});
}
// what the server says is newest (functions/api/version.js); asked on start and when the app comes back, at most once an hour
async function checkVersion(){
  if(Date.now()-verAt<36e5)return;verAt=Date.now();
  try{const r=await fetch("/api/version",{cache:"no-store"});if(!r.ok)return;const j=await r.json();if(!/^\d+\.\d+\.\d+$/.test(j.latest||""))return;verLatest=j.latest}catch(e){return}
  verShow();
}
function verShow(){
  const t=L(),nw=verLatest&&verNewer(verLatest,APP_VER);
  let b=document.getElementById("updband");
  if(nw&&!b){b=document.createElement("div");b.id="updband";b.className="updband";b.setAttribute("role","status");document.body.append(b)}
  if(b){b.hidden=!nw;if(nw)b.innerHTML=`<span>${t.upNew(verLatest)}</span><button type="button" class="btn" id="upd-go">${t.upBtn}</button>`}
  verChip();
}
// Version history's chip: up to date only once the server said so; nothing while that is unknown (offline)
function verChip(){
  const c=document.getElementById("lg-up"),t=L();if(!c)return;
  c.hidden=!verLatest;if(!verLatest)return;
  const nw=verNewer(verLatest,APP_VER),s=nw?t.logNew(verLatest):t.logUp(APP_VER);
  c.classList.toggle("uptodate",!nw);document.getElementById("lg-uptxt").textContent=s;c.title=nw?s:t.logUpTip;
}
// under a version's title in Version history: in use, or a button to use it (only versions the site keeps)
function verUse(v){
  const t=L();
  return v===APP_VER?`<p class="veruse"><span class="chip uptodate"><span class="dot"></span>${t.pinIn}</span></p>`
    :verList&&verList.includes(v)?`<p class="veruse"><button type="button" class="btn plain" data-usever="${v}">${t.pinUse}</button></p>`:"";
}
document.addEventListener("click",e=>{
  const u=e.target.closest("[data-usever]");if(u){verPick=u.dataset.usever;openReset("pin");return}
  if(e.target.closest("#upd-go"))navigator.serviceWorker?.getRegistration().then(r=>r&&r.update()).catch(()=>{}).finally(()=>location.reload())||location.reload();
});
