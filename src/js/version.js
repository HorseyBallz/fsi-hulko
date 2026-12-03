/* ---------- Versions: use an older Hulko, come back with your data safe, and hear about a newer one ---------- */
// older versions live under /v/X.Y/ (versions/build-archive.sh), listed in v/index.json; the first script in index.html opens
// the one picked here (fit-pin) before this version reads your data. Switching keeps a copy of all fit-* data (fit-pin-snap)
const PIN="fit-pin",SNAP="fit-pin-snap";
let verList=null,verLatest=null,verAt=0,verPick=null,pinBack=null,verSkip=null,verDot=false;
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
  // a check that failed (offline, server error) doesn't count: coming back to the app asks again
  try{const r=await fetch("/api/version",{cache:"no-store"});if(!r.ok)throw r;const j=await r.json();if(!/^\d+\.\d+\.\d+$/.test(j.latest||""))return;verLatest=j.latest}catch(e){verAt=0;return}
  verShow();
}
function verShow(){
  // Cancel on the band hides it for this visit (verSkip); the next start or a newer version brings it back
  const t=L(),nw=verLatest&&verNewer(verLatest,APP_VER)&&verSkip!==verLatest;
  let b=document.getElementById("updband");
  if(nw&&!b){b=document.createElement("div");b.id="updband";b.className="updband";b.setAttribute("role","status");document.body.append(b)}
  // after Cancel the Settings gear keeps a yellow dot until Settings is opened (verSetHint)
  const out=verLatest&&verNewer(verLatest,APP_VER);
  ["set-btn","set-btn2"].forEach(i=>document.getElementById(i)?.classList.toggle("upddot",!!(out&&verDot)));
  if(b){b.hidden=!nw;if(nw)b.innerHTML=`<span>${t.upNew(verLatest)}</span><button type="button" class="btn ghost" id="upd-no">${t.upCancel}</button><button type="button" class="btn" id="upd-go">${t.upBtn}</button>`}
  verChip();
}
// Version history's chip: up to date only once the server said so; nothing while that is unknown (offline)
function verChip(){
  const c=document.getElementById("lg-up"),t=L();if(!c)return;
  const nw=verLatest&&verNewer(verLatest,APP_VER),s=nw?t.logNew(verLatest):t.logUp(APP_VER);
  // a newer one: the chip gives way to an "Update to X" button
  c.hidden=!verLatest||nw;
  c.classList.toggle("uptodate",!nw);document.getElementById("lg-uptxt").textContent=s;c.title=nw?s:t.logUpTip;
  // the way to update stays here and in Settings → About, also after Cancel on the band
  const lb=document.getElementById("lg-updb"),row=document.getElementById("upd-row");
  lb.hidden=row.hidden=!nw;if(!nw)return;
  lb.textContent=t.upTo(verLatest);document.getElementById("upd-rowb").textContent=t.upBtn;
  document.getElementById("upd-rowt").textContent=t.upAvail;document.getElementById("upd-rowd").textContent=t.upNew(verLatest);
}
// under a version's title in Version history: in use, or a button to use it (only versions the site keeps)
function verUse(v){
  const t=L();
  return v===APP_VER?`<p class="veruse"><span class="chip uptodate"><span class="dot"></span>${t.pinIn}</span></p>`
    :verList&&verList.includes(v)?`<p class="veruse"><button type="button" class="btn plain" data-usever="${v}">${t.pinUse}</button></p>`:"";
}
document.addEventListener("click",e=>{
  const u=e.target.closest("[data-usever]");if(u){verPick=u.dataset.usever;openReset("pin");return}
  if(e.target.closest("#upd-go,[data-upd]"))verUpdate();
  if(e.target.closest("#upd-no"))verCancel();
});
// Cancel on the band: it fades out as the green "update any time in Settings" toast fades in where it was; after 3 s the toast
// drifts up into the Settings gear, fading as it goes, and the gear pings and keeps a dot, so you see where Update went.
// No gear on screen (the entry page): the toast just fades out. Reduced motion: no movement, the toast and the dot stay
function verCancel(){
  verSkip=verLatest;
  const b=document.getElementById("updband"),x=document.createElement("div");
  x.className="toast";x.setAttribute("role","status");x.textContent=L().upLater;document.body.append(x);
  const dot=()=>{verDot=true;verShow()},bye=()=>x.remove();
  if(noMotion()){dot();setTimeout(bye,4200);return}
  if(b)b.animate([{opacity:1,transform:"translateX(-50%)"},{opacity:0,transform:"translateX(-50%) scale(.96)"}],{duration:200,easing:"ease-in",fill:"forwards"}).onfinish=a=>{verShow();a.target.cancel()};
  else verShow();
  x.animate([{opacity:0,transform:"translateX(-50%) translateY(8px) scale(.96)"},{opacity:1,transform:"translateX(-50%)"}],{duration:340,delay:120,easing:"cubic-bezier(.2,.8,.2,1)",fill:"backwards"});
  setTimeout(()=>{
    const g=["set-btn","set-btn2"].map(i=>document.getElementById(i)).find(e=>e&&e.offsetParent);
    if(!g){dot();x.animate([{opacity:1},{opacity:0}],{duration:400,easing:"ease-in",fill:"forwards"}).onfinish=bye;return}
    const r=x.getBoundingClientRect(),q=g.getBoundingClientRect(),dx=q.left+q.width/2-(r.left+r.width/2),dy=q.top+q.height/2-(r.top+r.height/2);
    x.animate([{transform:"translateX(-50%)",opacity:1},
      {transform:`translateX(-50%) translate(${dx*.12}px,${dy*.35}px) scale(.6)`,opacity:.8,offset:.45},
      {transform:`translateX(-50%) translate(${dx}px,${dy}px) scale(.05)`,opacity:0}],{duration:760,easing:"cubic-bezier(.5,0,.3,1)",fill:"forwards"}).onfinish=()=>{
      bye();dot();g.classList.remove("updping");void g.offsetWidth;g.classList.add("updping");g.addEventListener("animationend",()=>g.classList.remove("updping"),{once:true});
    };
  },3000);
}
// Settings opened after Cancel: About's update row comes into view and lights up twice; the gear's dot goes
function verSetHint(){
  if(!verDot)return;verDot=false;verShow();
  const row=document.getElementById("upd-row");if(!row||row.hidden)return;
  setTimeout(()=>{
    row.scrollIntoView({block:"center",behavior:noMotion()?"instant":"smooth"});
    if(noMotion())return;row.classList.remove("updflash");void row.offsetWidth;row.classList.add("updflash");
    row.addEventListener("animationend",()=>row.classList.remove("updflash"),{once:true});
  },320);
}
// Update: a screen of its own with a filling bar while the worker fetches the new files, then the new version loads.
// The bar runs to 85 % over 0.9 s (the shortest it shows, so it reads as progress), the rest once the update is done
function verUpdate(){
  if(document.getElementById("updscr"))return;
  const t=L(),s=document.createElement("div");
  s.id="updscr";s.className="updscr";s.setAttribute("role","alertdialog");s.setAttribute("aria-modal","true");s.setAttribute("aria-labelledby","updscr-t");
  s.innerHTML=`<p id="updscr-t">${t.upGoing(verLatest)}</p><span class="updbar" role="progressbar" aria-labelledby="updscr-t"><i></i></span>`;
  document.body.append(s);
  const f=s.querySelector("i"),run=(a,b,ms,ease)=>f.animate([{transform:`scaleX(${a})`},{transform:`scaleX(${b})`}],{duration:ms,easing:ease,fill:"forwards"}).finished.catch(()=>{});
  const sw=(navigator.serviceWorker?navigator.serviceWorker.getRegistration().then(r=>r&&r.update()):Promise.resolve()).catch(()=>{});
  // a stuck update (bad network) still goes on after 8 s; the page is fetched fresh either way
  Promise.race([Promise.all([sw,run(0,.85,900,"cubic-bezier(.2,.7,.3,1)")]),new Promise(r=>setTimeout(r,8000))])
    .then(()=>run(.85,1,160,"ease-out")).then(()=>location.reload());
}
