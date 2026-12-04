/* ---------- Entry screen ---------- */
// a slide-to-open door: it says the tracker is unofficial and hides your points again after Exit or the idle time set in Settings (15 minutes by default)
const GATE="fit-unlocked-v1";
// fade/zoom between the secret screen and the tracker
function swap(from,to,after){
  const a=document.getElementById(from),b=document.getElementById(to);
  if(a.hidden||a.dataset.busy)return;
  if(noMotion()){a.hidden=true;b.hidden=false;scrollTo({top:0,behavior:"instant"});after&&after();snapSoon();return}
  a.dataset.busy=1;let done=false;
  const out=a.animate([{opacity:1,transform:"none",filter:"blur(0)"},{opacity:0,transform:"scale(.97)",filter:"blur(6px)"}],{duration:260,easing:"ease-in",fill:"forwards"});
  const finish=()=>{if(done)return;done=true;out.cancel();
    delete a.dataset.busy;a.hidden=true;b.hidden=false;scrollTo({top:0,behavior:"instant"});after&&after();
    b.animate([{opacity:0,transform:"scale(1.03)",filter:"blur(6px)"},{opacity:1,transform:"none",filter:"blur(0)"}],{duration:360,easing:"cubic-bezier(.2,.8,.2,1)"});snapSoon();
  };
  out.onfinish=finish;setTimeout(finish,320);
}
// start over: the old study blurs away and the fresh one comes in, the same look as opening the tracker
function freshFade(fn){
  const a=document.getElementById("app");
  if(noMotion()||a.hidden){fn();return}
  a.animate([{opacity:1,transform:"none",filter:"blur(0)"},{opacity:0,transform:"scale(.97)",filter:"blur(6px)"}],{duration:300,easing:"ease-in",fill:"forwards"}).onfinish=e=>{
    fn();scrollTo({top:0,behavior:"instant"});e.target.cancel();
    a.animate([{opacity:0,transform:"scale(1.03)",filter:"blur(6px)"},{opacity:1,transform:"none",filter:"blur(0)"}],{duration:420,easing:"cubic-bezier(.2,.8,.2,1)"});snapSoon()};
}
function unlock(){
  try{localStorage.setItem(GATE,"1")}catch(e){}
  lastAct=Date.now();
  const i=document.getElementById("g-input");i.blur();
  swap("gate","app",()=>setTimeout(takeCode,250));
}
function lockAgain(then){
  exitEdit(true);leaveLogNow();
  try{localStorage.removeItem(GATE)}catch(e){}
  const i=document.getElementById("g-input");gSet(0);i.classList.remove("nope","open");
  // Exit button and auto-exit share one look: the tracker shrinks into the secret box
  // a reset (then) can change how the gate opens, so the gate is drawn again after it
  hideMark();renderGate();morphToGate(()=>{if(then){then();renderGate()}i.focus({focusVisible:false});spinMark(document.querySelector(".gbrand .hlogo"))});
}
/* ---------- Auto-exit after 15 minutes without activity ---------- */
// Settings → Auto-lock: 15 minutes (the default), an hour, or never
const LAST="fit-last-active",idleMs=()=>{const m=S&&S.lockMin;return m===0?Infinity:(m||15)*60000};
let lastAct=Date.now(),lastStored=0,locking=false;
// browsers pause or slow timers while the page is in the background, so the first movement after coming back
// must check the idle time before it counts as new activity; otherwise it would reset the 15 minutes
function touchAct(){
  // mouse moves fire many times a second; within a second of the last one there is nothing new to record
  if(Date.now()-lastAct<1000)return;
  if(checkIdle())return;
  lastAct=Date.now();if(lastAct-lastStored>20000){lastStored=lastAct;try{localStorage.setItem(LAST,lastAct)}catch(e){}}
}
["pointerdown","pointermove","keydown","wheel","touchstart","scroll"].forEach(ev=>addEventListener(ev,touchAct,{passive:true,capture:true}));
function checkIdle(){
  if(locking)return true;
  if((document.getElementById("app").hidden&&document.getElementById("logview").hidden)||Date.now()-lastAct<idleMs())return false;
  try{localStorage.removeItem(GATE)}catch(e){}
  // time ran out while the tab is in the background: the page is locked now, but the shrink animation waits
  // until you come back (visibilitychange runs this again), so you actually see it instead of a finished lock screen
  if(document.hidden)return true;
  locking=true;setTimeout(()=>locking=false,1200);
  // the game-over screen closes the way its own button does, so the tracker is visible again behind the lock
  closeModal();closeSettings(true);document.querySelector(".gameover #go-stay")?.click();lockAgain();
  return true;
}
setInterval(checkIdle,15000);
document.addEventListener("visibilitychange",checkIdle);addEventListener("focus",checkIdle);addEventListener("pageshow",checkIdle);
// auto-exit: the whole tracker shrinks into the shape of the secret box, then the lock screen takes over
function morphToGate(after){
  const a=document.getElementById("app"),b=document.getElementById("gate");
  if(noMotion()){a.hidden=true;b.hidden=false;after&&after();return}
  const W=a.offsetWidth,H=a.offsetHeight,vy=scrollY,vh=innerHeight,bw=Math.min(320,W-32),bh=52,top=vy+vh/2-bh/2,left=(W-bw)/2;
  const from=`inset(${vy}px 0px ${Math.max(0,H-vy-vh)}px 0px round 0px)`,to=`inset(${top}px ${left}px ${Math.max(0,H-top-bh)}px ${left}px round 12px)`;
  const anim=a.animate([{clipPath:from,filter:"blur(0)",opacity:1},{clipPath:to,filter:"blur(3px)",opacity:1,offset:.75},{clipPath:to,filter:"blur(3px)",opacity:0}],
    {duration:800,easing:"cubic-bezier(.65,0,.3,1)",fill:"forwards"});
  let done=false;const finish=()=>{if(done)return;done=true;anim.cancel();a.hidden=true;b.hidden=false;scrollTo({top:0,behavior:"instant"});after&&after();
    document.getElementById("g-input").animate([{transform:"scale(.94)",boxShadow:"0 0 0 10px var(--blue-soft)"},{transform:"none",boxShadow:"0 0 0 0 transparent"}],{duration:450,easing:"cubic-bezier(.2,.8,.2,1)"});
  };
  anim.onfinish=finish;setTimeout(finish,860);
}

function renderGate(){
  const t=L(),i=document.getElementById("g-input"),m=S.opener||"tap",go=m==="tap"?t.gateTap:t.gateGo;
  // Settings → Open the tracker: a plain button with a lock (default), slide right or slide left
  i.classList.toggle("rtl",m==="l");i.classList.toggle("tap",m==="tap");i.setAttribute("role",m==="tap"?"button":"slider");
  for(const [k,v] of [["aria-valuemin",0],["aria-valuemax",100],["aria-valuenow",0]])m==="tap"?i.removeAttribute(k):i.setAttribute(k,v);
  document.getElementById("g-txt").textContent=go;i.setAttribute("aria-label",go);document.getElementById("g-note").textContent=t.gateNote;document.getElementById("g-hometxt").textContent=t.homeBtn;
  // the first page says which version you are using (an older one says it in its own banner, versions/shim.js)
  document.getElementById("g-ver").textContent=`Hulko ${APP_VER}`+(CODENAMES[parseInt(APP_VER,10)]?` · ${CODENAMES[parseInt(APP_VER,10)].n}`:"");
  {const g=document.getElementById("logo3");setLogo(g);g.alt=t.logoAlt;snapSoon()}
  for(const l of ["en","sk","cs"])document.getElementById("g-"+l).setAttribute("aria-pressed",S.lang===l);
  syncSegs();
}
// big background mark: red X for a wrong word, green check for the right one; X morphs into the check
const MARK={x:[[18,18,82,82],[82,18,18,82]],ok:[[18,52,40,74],[40,74,84,28]]};
let markTimer=null,markType=null,markRun=0;
function setLines(c){document.querySelectorAll("#bigx line").forEach((l,i)=>["x1","y1","x2","y2"].forEach((k,j)=>l.setAttribute(k,c[i][j])))}
function hideMark(){const el=document.getElementById("bigx");clearTimeout(markTimer);el.hidden=true;el.classList.remove("out","pop","morph");markType=null}
function showMark(type,life){
  if(!funFx())return;
  const el=document.getElementById("bigx"),still=noMotion();
  clearTimeout(markTimer);el.classList.remove("out");
  const run=++markRun,to=MARK[type];
  if(!el.hidden&&markType&&markType!==type&&!still){
    const from=[...document.querySelectorAll("#bigx line")].map(l=>["x1","y1","x2","y2"].map(k=>+l.getAttribute(k)));
    el.classList.remove("morph","pop");void el.offsetWidth;el.classList.add("morph");
    const t0=performance.now(),D=380,ease=t=>1-Math.pow(1-t,3);
    const step=now=>{if(run!==markRun)return;const t=Math.min(1,(now-t0)/D),e=ease(t);
      setLines(from.map((r,i)=>r.map((v,j)=>v+(to[i][j]-v)*e)));if(t<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);setTimeout(()=>{if(run===markRun)setLines(to)},D+60);
  }else{
    setLines(to);el.hidden=false;el.classList.remove("pop","morph");void el.offsetWidth;el.classList.add("pop");
  }
  el.classList.toggle("ok",type==="ok");markType=type;
  if(life)markTimer=setTimeout(()=>{el.classList.add("out");markTimer=setTimeout(hideMark,350)},life);
}
function showGate(){
  let ok=false,last=0;try{ok=localStorage.getItem(GATE)==="1";last=+localStorage.getItem(LAST)||0}catch(e){}
  // coming back after more than 15 idle minutes: start locked
  if(ok&&last&&Date.now()-last>idleMs()){ok=false;try{localStorage.removeItem(GATE)}catch(e){};}
  document.getElementById("gate").hidden=ok;document.getElementById("app").hidden=!ok;
  if(!ok){renderGate();document.getElementById("g-input").focus({focusVisible:false})}else setTimeout(takeCode,300);
}
/* ---------- Entry slider: drag the knob to the end to open; let go too early and gravity pulls it back ---------- */
let unlocking=false;
const gs={x:0,max:0,drag:false,from:0,moved:false,raf:0,busy:false},gEl=()=>document.getElementById("g-input");
function gSet(x){const el=gEl(),p=gs.max?x/gs.max:0;gs.x=x;el.style.setProperty("--x",x+"px");el.style.setProperty("--p",p.toFixed(3));if((S.opener||"tap")!=="tap")el.setAttribute("aria-valuenow",Math.round(p*100))}
// gs.x is always the distance travelled; sliding left only flips the pointer's direction (the CSS mirrors the look)
const gDir=()=>S.opener==="l"?-1:1;
const gMax=()=>gEl().clientWidth-document.getElementById("g-knob").offsetWidth-8;
function gOpen(){
  if(unlocking)return;cancelAnimationFrame(gs.raf);gs.busy=true;unlocking=true;gs.max=gMax();
  gEl().classList.remove("nope");const from=gs.x,t0=performance.now(),D=noMotion()?0:180;
  const run=now=>{const k=D?Math.min(1,(now-t0)/D):1;gSet(from+(gs.max-from)*(1-Math.pow(1-k,3)));if(k<1)gs.raf=requestAnimationFrame(run);else done()};
  const done=()=>{if(noMotion()){unlock();unlocking=false;gs.busy=false;gSet(0);return}
    showMark("ok");setTimeout(()=>{unlock();setTimeout(()=>{hideMark();unlocking=false;gs.busy=false;gSet(0)},700)},450)};
  gs.raf=requestAnimationFrame(run);
}
// button mode: the shackle springs open, the check shows, and the tracker opens as after a slide
function gTap(){
  if(unlocking)return;unlocking=true;
  if(noMotion()){unlock();unlocking=false;return}
  const el=gEl();el.classList.add("open");setTimeout(()=>showMark("ok"),200);
  setTimeout(()=>{unlock();setTimeout(()=>{hideMark();el.classList.remove("open");unlocking=false},700)},520);
}
// gravity: the knob speeds up on its way back, bounces off the start twice and settles; then the ✕ (not after a plain tap)
function gFall(cross){
  cancelAnimationFrame(gs.raf);gs.busy=true;
  const end=()=>{gSet(0);gs.busy=false;if(cross&&funFx()){const el=gEl();el.classList.remove("nope");void el.offsetWidth;el.classList.add("nope");showMark("x",900)}};
  if(noMotion())return end();
  // the official look: the knob eases back, no bounce; fun mode drops it with gravity and two hops
  if(!funFx()){const x0=gs.x,t0=performance.now();const back=now=>{const k=Math.min(1,(now-t0)/280);gSet(x0*Math.pow(1-k,3));if(k<1)gs.raf=requestAnimationFrame(back);else end()};gs.raf=requestAnimationFrame(back);return}
  let v=0,last=performance.now(),hops=0;
  const step=now=>{const dt=Math.min(.032,(now-last)/1000);last=now;v-=5200*dt;let x=gs.x+v*dt;
    if(x<=0){x=0;if(hops<2&&v<-260){v=-v*.34;hops++}else return end()}
    gSet(x);gs.raf=requestAnimationFrame(step)};
  gs.raf=requestAnimationFrame(step);
}
gEl().addEventListener("pointerdown",e=>{
  if((S.opener||"tap")==="tap"||unlocking||(gs.busy&&!gs.x))return;cancelAnimationFrame(gs.raf);gs.busy=false;
  gs.max=gMax();gs.drag=true;gs.moved=false;gs.from=e.clientX-gDir()*gs.x;try{gEl().setPointerCapture(e.pointerId)}catch(err){}gEl().classList.add("drag");gEl().classList.remove("nope");hideMark();
});
// the knob follows the pointer anywhere on the page (not only over the box); reaching the end opens at once, so it can
// never stay stuck to the cursor past the box, and a button that was released outside the page counts as letting go
addEventListener("pointermove",e=>{if(!gs.drag)return;if(!e.buttons)return gUp();
  const x=Math.max(0,Math.min(gs.max,gDir()*(e.clientX-gs.from)));if(Math.abs(x-gs.x)>2)gs.moved=true;gSet(x);
  if(x>=gs.max-1){gs.drag=false;gEl().classList.remove("drag");gOpen()}});
const gUp=()=>{if(!gs.drag)return;gs.drag=false;gEl().classList.remove("drag");
  if(gs.x>=gs.max*.9)return gOpen();
  // a tap without dragging: a small hop that shows the knob moves, no ✕
  if(!gs.moved&&gs.x<6){gSet(Math.min(46,gs.max*.2));return gFall(false)}
  gFall(true)};
addEventListener("pointerup",gUp);addEventListener("pointercancel",gUp);gEl().addEventListener("lostpointercapture",gUp);
document.documentElement.addEventListener("mouseleave",gUp);addEventListener("blur",gUp);
// keyboard: Enter, Space or the arrow the way it slides (← when it slides left) opens it; a click opens the button
gEl().addEventListener("keydown",e=>{const m=S.opener||"tap";if(["Enter"," "].includes(e.key)||(m==="r"&&["ArrowRight","End"].includes(e.key))||(m==="l"&&["ArrowLeft","Home"].includes(e.key))){e.preventDefault();m==="tap"?gTap():gOpen()}});
gEl().addEventListener("click",()=>{if((S.opener||"tap")==="tap")gTap()});
document.getElementById("gate-form").addEventListener("submit",e=>e.preventDefault());

/* ---------- Reset all data (two confirmations) ---------- */
// the Hulko mark, FSI's: a flat tile in the theme colour (.n) with a white Kaplan runner seen from above, the turbine
// Viktor Kaplan invented in Brno (FSI 1.0's codename): five swept blades (.rn) round a hub, and the ends of the drawing's
// centre lines at its four sides. Ink and white are written in, so the mark also works as a picture of its own (favicon,
// share card), where no page CSS reaches it; the tile stays the only .n, the bore is a hole
const SPARK=`<path class="n" d="M26 0H114L140 26V114L114 140H26L0 114V26Z"/><path d="M68.5 6h3v6h-3ZM68.5 128h3v6h-3ZM6 68.5h6v3H6ZM128 68.5h6v3h-6Z" style="fill:var(--on-wmark,#fff)" opacity=".55"/><g class="rn"><path d="M60.1 42.7Q56.4 28.2 70.0 14.0A56 56 0 0 1 112.9 34.0Q97.1 35.3 80.9 43.1ZM92.9 52.1Q105.6 44.1 123.3 52.7A56 56 0 0 1 117.5 99.7Q111.3 85.0 98.9 72.0ZM94.0 86.2Q105.6 95.9 102.9 115.3A56 56 0 0 1 56.5 124.3Q68.5 114.0 77.0 98.1ZM62.0 97.9Q56.4 111.8 37.1 115.3A56 56 0 0 1 14.1 73.9Q27.7 82.1 45.4 85.4ZM41.0 71.0Q26.0 70.0 16.7 52.7A56 56 0 0 1 49.0 18.1Q45.4 33.5 47.8 51.4Z" style="fill:var(--on-wmark,#fff)"/><path d="M46 70a24 24 0 1 0 48 0a24 24 0 1 0-48 0ZM63 70a7 7 0 1 1 14 0a7 7 0 1 1-14 0Z" fill-rule="evenodd" style="fill:var(--on-wmark,#fff)"/></g>`;
const HMARK=(cls="hlogo")=>`<svg class="${cls}" viewBox="0 0 140 140" aria-hidden="true">${SPARK}</svg>`;
document.querySelectorAll("svg[data-hm]").forEach(e=>e.outerHTML=HMARK());
// the 5.0 wordmark: the mark, then the name in Hulko's angular lettering from before 5.0 (as on vynor.hulko.xyz), as tall
// as the tile, its H's crossbar in the wordmark yellow; drawn as paths, so no letter can be clipped at the edge
const WMARK=()=>`<svg class="wm" viewBox="0 0 546 140" fill="currentColor" aria-hidden="true">${SPARK}<g transform="translate(166 0) scale(.3704) translate(-175 -105)"><path d="M175 108 250 175 250 483 175 416Z M325 105 400 172 400 483 325 416Z"/><path class="hx" d="M250 291 325 222 325 298 250 367Z"/><path transform="translate(25 0)" d="M480 298 480 402 500 422 542 422 542 360 603 298 603 483 483 483 420 420 420 360Z"/><path transform="translate(43 0)" d="M630 190 680 140 700 140 700 483 630 420Z"/><path transform="translate(43 0)" d="M745 170 805 112 805 290 865 230 908 230 845 335 905 362 905 432 852 483 850 437 805 395 805 483 745 437Z"/><path transform="translate(13 0)" fill-rule="evenodd" d="M1055 285 1112 285 1182 345 1182 415 1120 478 1055 478 983 415 983 350Z M1050 345 1118 345 1118 418 1050 418Z"/></g></svg>`;
document.querySelectorAll("svg[data-wm]").forEach(e=>e.outerHTML=WMARK());
// fun mode only: the mark turns round and comes back to where it started
function spinMark(svg,D=1400,turns=1){
  if(!svg||noMotion()||!funFx()||svg.dataset.spin)return;svg.dataset.spin=1;
  const a=svg.animate([{rotate:`${-360*turns}deg`},{rotate:"0deg"}],{duration:D,easing:"cubic-bezier(.2,.8,.2,1)"});a.onfinish=a.oncancel=()=>delete svg.dataset.spin;
}
document.addEventListener("pointerover",e=>{const s=e.target.closest&&e.target.closest(".hlogo,.tri");if(s)spinMark(s,1800,3)});
const TRI=()=>HMARK("tri");
function closeModal(fall){
  const m=document.getElementById("modal");document.removeEventListener("keydown",modalKey);if(!m)return;
  if(!fall||noMotion()){m.remove();return}
  if(m.dataset.closing)return;m.dataset.closing=1;m.id="";
  if(m.dataset.kind==="exit"||!funFx()){fadeOut(m);return}
  slurp(m);
}
// exit pop-up: a plain fade
function fadeOut(m){
  const box=m.querySelector(".mbox");
  m.animate([{opacity:1},{opacity:0}],{duration:240,easing:"ease-out",fill:"forwards"});
  box.animate([{transform:"none"},{transform:"scale(.95)"}],{duration:240,easing:"ease-out",fill:"forwards"});
  setTimeout(()=>m.remove(),260);
}
// cancel a reset warning: the box squashes, then is sucked up into the mark with a twist while the needle whirls
// twice, and the mark pops away. About half a second
function slurp(m){
  const box=m.querySelector(".mbox"),mk=box.querySelector(".tri"),r=mk.getBoundingClientRect(),b=box.getBoundingClientRect();
  // a copy of the mark lifted out of the box, so it can stay whole while the box shrinks
  const mark=mk.cloneNode(true),cs0=getComputedStyle(mk);
  for(const k of ["background","border","borderRadius","padding","boxSizing","color","fill","filter"])mark.style[k]=cs0[k];
  Object.assign(mark.style,{position:"fixed",left:r.left+"px",top:r.top+"px",width:r.width+"px",height:r.height+"px",margin:"0",transform:"none",zIndex:"62"});
  document.body.append(mark);mk.style.visibility="hidden";
  box.style.transformOrigin=`50% ${r.top+r.height/2-b.top}px`;
  box.animate([{transform:"none"},{transform:"scale(1.06,.9)",offset:.2},{transform:"scale(0) rotate(160deg)",opacity:.4}],{duration:360,easing:"cubic-bezier(.5,0,.75,0)",fill:"forwards"});
  spinMark(mark,520,2);
  mark.animate([{transform:"none"},{transform:"scale(1.25)",offset:.7},{transform:"scale(0)",opacity:0}],{duration:520,easing:"ease-in",fill:"forwards"});
  m.animate([{opacity:1},{opacity:0}],{duration:300,delay:200,fill:"forwards"});
  setTimeout(()=>{mark.remove();m.remove()},540);
}
// a pop-up can say what Escape does (the welcome: the same as Skip); otherwise it just closes
function modalKey(e){if(e.key!=="Escape")return;const m=document.getElementById("modal");m&&m.escape?m.escape():closeModal(true)}
