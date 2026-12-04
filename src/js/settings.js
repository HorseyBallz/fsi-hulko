/* ---------- Settings pop-up (gear): language, theme, animations & effects ---------- */
function renderSettings(){
  const t=L(),box=document.getElementById("settings");
  box.querySelectorAll("[data-t]").forEach(el=>el.textContent=t[el.dataset.t]);
  box.querySelectorAll("[data-perf]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.perf===perf));
  document.getElementById("perf-desc").textContent=t.perfDesc[perf];
  const dt=document.getElementById("dt-sw");dt.setAttribute("aria-checked",String(!S.noDates));dt.setAttribute("aria-label",t.dtT);
  const pc=document.getElementById("pc-sw");pc.setAttribute("aria-checked",String(!!S.preciseCd));pc.setAttribute("aria-label",t.pcT);
  const fs=document.getElementById("fun-sw");fs.setAttribute("aria-checked",String(fun()));fs.setAttribute("aria-label",t.funT);
  box.querySelectorAll("[data-funp]").forEach(b=>{b.setAttribute("aria-checked",String(funHas(b.dataset.funp)));b.disabled=!fun();b.setAttribute("aria-label",t[{music:"funMusT",cursor:"funCurT",anim:"funAnimT",race:"funRaceT"}[b.dataset.funp]])});
  box.querySelectorAll("[data-xp]").forEach(b=>{b.setAttribute("aria-checked",String(!xOff.includes(b.dataset.xp)));b.setAttribute("aria-label",t["x"+b.dataset.xp])});
  funSong().then(()=>{const d=document.getElementById("fun-desc");if(d)d.textContent=song?t.funDescSong:t.funDesc;document.getElementById("fun-music-row").hidden=!song});
  const qx=document.getElementById("qx-sw");qx.setAttribute("aria-checked",String(!!S.quickExit));qx.setAttribute("aria-label",t.qxT);
  document.getElementById("tt-desc").textContent=ttDesc();document.getElementById("tt-del").hidden=!S.tt;
  box.querySelectorAll("[data-layp]").forEach(b=>b.textContent=t.layP[b.dataset.layp]);
  box.querySelectorAll("[data-cv]").forEach(b=>{b.textContent=t.cv[b.dataset.cv];b.setAttribute("aria-pressed",b.dataset.cv===(S.cview||"grid"))});
  box.querySelectorAll("[data-gm]").forEach(b=>{b.textContent=t.gm[b.dataset.gm];b.setAttribute("aria-pressed",b.dataset.gm===(S.opener||"tap"))});
  box.querySelectorAll("[data-al]").forEach(b=>{b.textContent=t.al[b.dataset.al];b.setAttribute("aria-pressed",+b.dataset.al===(S.lockMin??15))});
  document.getElementById("bk-undo-row").hidden=!preRestore();
  box.querySelectorAll("[data-cside]").forEach(b=>{b.textContent=t.cvLR[b.dataset.cside];b.setAttribute("aria-pressed",b.dataset.cside===(S.cside||"l"))});
  // shown even when it does not apply (like the fun-mode parts), so choosing a view does not make the Settings jump
  box.querySelectorAll("[data-cside]").forEach(b=>b.disabled=S.cview!=="side");
  presetSync();
  document.getElementById("set-prog").innerHTML=progOpts();
  document.getElementById("set-spec").innerHTML=specOpts();document.getElementById("set-spec-row").hidden=!hasSpecs();
  renderInstall();syncRow();
  document.getElementById("set-close").setAttribute("aria-label",t.close);
  const g=document.getElementById("set-btn");g.setAttribute("aria-label",t.settings);g.title=t.settings;
  const sr=document.getElementById("srch-btn");sr.setAttribute("aria-label",t.srchBtn);sr.title=t.srchBtn+" (/)";
  const x=document.getElementById("exit-btn");x.setAttribute("aria-label",t.exitBtn);x.title=t.exitBtn;
  const hb=document.getElementById("home-btn");hb.setAttribute("aria-label",t.homeBtn);hb.title=t.homeBtn;
}
function setPerf(p){
  perf=p;try{localStorage.setItem(PERF_KEY,p)}catch(e){}
  document.documentElement.setAttribute("data-perf",p);
  renderSettings();syncSegs();
}
function settingsKey(e){if(e.key==="Escape")closeSettings()}
// opens like it closes, only the other way: the backdrop fades in and the box rises into place with a little overshoot
// (the closing animation stays on the box after it hides, so every animation in the pop-up is cleared first)
// opened or closed again half-way, the new animation starts where the box is now instead of jumping to its start
let setT=0;
const setNow=m=>{const w=m.querySelector(".setwrap"),c=getComputedStyle(w);return [{opacity:getComputedStyle(m).opacity},{opacity:c.opacity,transform:c.transform}]};
function openSettings(){
  const m=document.getElementById("settings");if(!m.hidden&&!m.dataset.closing)return;
  const [m0,w0]=m.dataset.closing?setNow(m):[{opacity:0},{opacity:0,transform:"translateY(18px) scale(.95)"}];
  clearTimeout(setT);m.getAnimations({subtree:true}).forEach(a=>a.cancel());delete m.dataset.closing;
  renderSettings();m.hidden=false;syncSegs();
  if(!noMotion()){
    m.animate([m0,{opacity:1}],{duration:220,easing:"ease-out"});
    m.querySelector(".setwrap").animate([w0,{opacity:1,transform:"none"}],{duration:340,easing:"cubic-bezier(.2,.9,.3,1.15)"});
  }
  ["set-btn","set-btn2"].forEach(i=>document.getElementById(i).setAttribute("aria-expanded","true"));
  document.addEventListener("keydown",settingsKey);
  document.getElementById("set-close").focus();spinMark(m.querySelector(".setmark .hlogo"));verSetHint();
}
// fades out like the exit pop-up; instant when animations are off (or when the page locks)
function closeSettings(now){
  const m=document.getElementById("settings");if(m.hidden||m.dataset.closing)return;
  document.removeEventListener("keydown",settingsKey);
  ["set-btn","set-btn2"].forEach(i=>document.getElementById(i).setAttribute("aria-expanded","false"));
  const end=()=>{m.hidden=true;delete m.dataset.closing;m.getAnimations({subtree:true}).forEach(a=>a.cancel())};
  if(now||noMotion())return end();
  m.dataset.closing=1;const [m0,w0]=setNow(m);
  m.animate([m0,{opacity:0}],{duration:220,easing:"ease-out",fill:"forwards"});
  m.querySelector(".setwrap").animate([w0,{opacity:1,transform:"translateY(10px) scale(.96)"}],{duration:220,easing:"ease-out",fill:"forwards"});
  // reopened during the fade: openSettings clears this timer, so a close right after that gets its full fade
  setT=setTimeout(end,240);
}
document.getElementById("settings").addEventListener("click",e=>{if(e.target.id==="settings")closeSettings()});
/* ---------- Install as an app: only on the public site, which has the app files (manifest, offline worker) ---------- */
// Chrome, Edge and Android offer their own install window; Safari has none, so its steps are explained instead
let instEvt=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();instEvt=e;renderInstall()});
addEventListener("appinstalled",()=>{instEvt=null;renderInstall()});
const standalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
function renderInstall(){
  if(!S)return; // Chrome can offer the install before the data has loaded; render() draws the row later
  const t=L(),on=standalone();
  document.getElementById("inst-row").hidden=!document.querySelector('link[rel="manifest"]');
  document.getElementById("inst-desc").textContent=on?t.instOn:t.instDesc;document.getElementById("inst-btn").hidden=on;
}
async function installApp(){
  if(instEvt){const e=instEvt;instEvt=null;try{await e.prompt();await e.userChoice}catch(x){}renderInstall();return}
  const t=L(),ua=navigator.userAgent,mac=!IOS&&/Macintosh/.test(ua)&&!/Chrome|Chromium|Edg|Firefox/.test(ua),steps=IOS?t.instIos:mac?t.instMac:t.instOther;
  closeSettings(true);closeModal();
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">${t.instHowT}</h2>
    <ol class="insteps">${steps.map(s=>`<li>${esc(s)}</li>`).join("")}</ol>${IOS?`<p class="setnote">${esc(t.instIosNote)}</p>`:""}
    <div class="acts"><button class="btn" type="button" id="m-cancel">${t.close}</button></div></div>`;
  document.body.append(m);
  m.addEventListener("click",e=>{if(e.target===m)closeModal(true)});m.querySelector("#m-cancel").onclick=()=>closeModal(true);
  document.addEventListener("keydown",modalKey);m.querySelector("#m-cancel").focus();
}
function openReset(step){
  closeModal();const t=L(),fac=step==="restore"?bkFac(pendingBk):"";
  if(fac==="bad"){pendingBk=null;return toastMsg(t.bkFacBad,4200,true)}
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.step=step;if(["exit","restore","over","overexit","pin","pinback"].includes(step))m.dataset.kind="exit";
  const txt=step==="pin"?[t.pinT(verPick),t.pinB+" "+(verNewer("2.1.0",verPick)?t.pinWayOld:t.pinWay),t.pinYes]:step==="pinback"?[t.pbT(pinBack.v),t.pbB,t.pbRestore,t.pbKeep]:step==="over"?[t.goOverT,t.goOverB,t.goOverYes]:step==="overexit"?[t.goExitT,t.goOverB,t.goOverYes]:step==="exit"?[t.exTitle,t.exBody,t.exYes]:step==="restore"?[t.bkQTitle,t.bkQBody(pendingBk.when)+(fac?" "+t.bkFacOdd:""),t.bkYes]:step===1?[t.r1Title,t.r1Body,t.r1Yes]:[t.r2Title,t.r2Body,t.r2Yes];
  m.innerHTML=`<div class="mbox${step===2?" lvl2":""}" role="alertdialog" aria-modal="true" aria-labelledby="m-title" aria-describedby="m-body">${TRI()}
    <h2 id="m-title">${txt[0]}</h2><p id="m-body">${esc(txt[1])}${syncGet()&&[1,2,"over","overexit"].includes(step)?" "+esc(t.syncResetNote):""}</p>${step===2||step==="over"||step==="overexit"?`<label class="mall"><input type="checkbox" id="m-all"><span>${t.goAll}</span></label>`:""}
    <div class="acts"><button class="btn plain" type="button" id="m-cancel">${txt[3]||t.cancel}</button><button class="btn danger" type="button" id="m-yes">${txt[2]}</button></div></div>`;
  document.body.append(m);
  m.addEventListener("click",e=>{if(e.target===m)closeModal(true)});
  m.querySelector("#m-cancel").onclick=()=>{if(step==="pinback")pinKeep();closeModal(true)};
  const all=()=>{const c=m.querySelector("#m-all");return !!(c&&c.checked)};
  m.querySelector("#m-yes").onclick=()=>step==="pin"?pinTo(verPick):step==="pinback"?pinRestore():step==="over"?(closeModal(),freshFade(()=>resetStudy(false,all()))):step==="overexit"?(()=>{const a=all();closeModal();lockAgain(()=>resetStudy(true,a))})():step==="exit"?(closeModal(),lockAgain()):step==="restore"?restoreBackup():step===1?openReset(2):all()?(closeModal(),lockAgain(()=>resetStudy(true,true))):resetAll();
  document.addEventListener("keydown",modalKey);
  m.querySelector("#m-cancel").focus();spinMark(m.querySelector(".tri"));
}
/* ---------- Backup: download all data as a .json file, or load one back (after a confirmation) ---------- */
let downloads=null,pendingBk=null;
function bkMsg(txt,bad){const p=document.getElementById("bk-msg");p.hidden=!txt;p.textContent=txt||"";p.style.color=bad?"var(--bad)":"var(--ok)"}
// a file for the viewer: through claude.ai's download (it asks first) when the page runs there, otherwise a normal
// browser download (the public site)
async function saveFile(filename,data,type){
  if(downloads)return downloads.save({filename,data});
  const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([data],{type}));a.download=filename;
  document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
}
matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>applyTheme());
/* ---------- Welcome: one window for first-time visitors; its pages slide (the old one out to the side, behind the
   window's edge, the new one in from the other side) while the window itself stays ---------- */
let welStep=0,welBusy=false,welOld=false,welPage=0;
function welPane(i){
  const t=L(),W=t.wel[i],c=cur(),l=lay();let x="";
  const seg=(attr,items,on)=>`<div class="seg slide" data-key="${attr}" role="group">${items.map(([v,txt])=>`<button type="button" ${attr}="${v}" aria-pressed="${v===on}">${txt}</button>`).join("")}</div>`;
  if(i===0)x=`<div class="welrow"><span>${t.setLang}</span>${seg("data-wl",[["en","EN"],["sk","SK"],["cs","CZ"]],S.lang)}</div>
    <div class="welchoice"><button type="button" class="btn" data-wnew="1">${t.welNew}</button><button type="button" class="btn plain" data-wold="1" aria-expanded="${welOld}">${t.welOldB}</button></div>
    ${welOld?`<div class="welrow wold"><span>${t.welOldH}<small>${t.welOldD}</small></span><div class="bkbtns"><button type="button" class="btn plain" data-wbk="1">${t.welBk}</button><button type="button" class="btn plain" data-wcode="1">${t.welCode}</button></div></div>`:""}`;
  if(i===1){let m=null;try{m=localStorage.getItem("fit-theme")}catch(e){}const dark=m?m==="dark":matchMedia("(prefers-color-scheme: dark)").matches;
    x=`<div class="welrow"><span>${t.setTheme}</span>${seg("data-wt",[["light",t.light],["dark",t.dark],["auto",t.thAuto]],m||"auto")}</div><div class="welrow"><span>${t.accT}</span><div class="swatches" role="group" aria-label="${t.accT}">${swHtml(dark)}</div></div>`}
  // the programme (FSI's bachelor programmes, core.js PROGS) and, where it has them, its specialisations: radio rows whose
  // change event goes to the same handler as Settings' pickers (events.js, data-f)
  if(i===2){const pg=prog(),sp=specsOf(),row=(nm,f,v,a,n,on)=>`<label class="specopt${f==="prog"?" progopt":""}"><input type="radio" name="${nm}" value="${v}" data-f="${f}"${on?" checked":""}>${a?`<b>${a}</b><span>${n}</span>`:`<span class="wide">${n}</span>`}</label>`;
    x=`<fieldset class="welspec"><legend>${t.progLbl}</legend>${Object.entries(PROGS).map(([k,o])=>row("wprog","prog",k,o.a,o.n[LI()],k===pg)).join("")}</fieldset>`+
    (Object.keys(sp).length?`<fieldset class="welspec"><legend>${t.specLbl}<small>${t.specD}</small></legend>${(pg==="STR"?[["",0,t.specNoneW]]:[]).concat(Object.entries(sp).map(([k,o])=>[k,o.a,o.n[LI()]])).map(([v,a,n])=>row("wspec","spec",v,a,n,(S.spec||"")===v)).join("")}</fieldset>`:"")}
  if(i===3)x=`<div class="welrow"><span>${t.yearLbl}</span>${seg("data-wy",[["1","1."],["2","2."],["3","3."],...(PG().years>3?[["4","4."]]:[])],c[0])}</div><div class="welrow"><span>${t.semLbl}</span>${seg("data-wh",[["W",t.semCap.W],["S",t.semCap.S]],c[1])}</div>`;
  // every window in its current order: drag by the grip (or Alt + ↑ / ↓) to reorder, switch the optional ones on or off
  if(i===4)x=`<div class="welrow"><span>${t.layPre}<small id="wlp-desc">${t.layPDesc[presetNow()||"own"]}</small></span>${seg("data-wlp",Object.keys(PRESETS).map(p=>[p,t.layP[p]]),presetNow())}</div><ol class="wellay">${l.order.map(w=>`<li class="wlrow" data-w="${w}"><span class="wlgrip" tabindex="0" title="${t.layMove}" aria-label="${esc(t.winT[w])} · ${t.layMove}">⠿</span><span class="wltxt">${t.winT[w]}<small>${t.welWin[w]}</small></span>${WIN_FIXED.includes(w)?`<span class="wfix">${t.layFixed}</span>`:`<button type="button" class="wsw" role="switch" aria-checked="${!l.off[w]}" aria-label="${t.winT[w]}" data-wwin="${w}"><span></span></button>`}</li>`).join("")}</ol>`;
  if(i===5)x=`<div class="welrow"><span>${t.ttT}<small>${ttDesc()}</small></span><button type="button" class="btn plain" data-wtt="1">${t.ttLoad}</button></div>
    <div class="welrow"><span>${t.pcT}<small>${t.pcDesc}</small></span><button type="button" class="wsw" role="switch" aria-checked="${!!S.preciseCd}" aria-label="${t.pcT}" data-wpc="1"><span></span></button></div>`;
  return `<h2 id="m-title">${W[0]}</h2><p>${W[1]}</p>${x}`;
}
function welActs(){const t=L(),last=welStep===t.wel.length-1;
  return `${welStep?`<button class="btn plain" type="button" id="wel-back">${t.welBack}</button>`:`<button class="btn plain" type="button" id="wel-skip">${t.welSkip}</button>`}<button class="btn" type="button" id="wel-next">${last?t.welDone:t.welNext}</button>`}
function welDots(){return L().wel.map((_,i)=>`<i class="${i===welStep?"on":i<welStep?"was":""}"></i>`).join("")}
function openWelcome(){
  closeModal();welStep=0;welOld=false;
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp wel" role="dialog" aria-modal="true" aria-labelledby="m-title"><div class="weldots" aria-hidden="true">${welDots()}</div>
    <div class="welview"><div class="welpane">${welPane(0)}</div></div><div class="acts">${welActs()}</div></div>`;
  document.body.append(m);
  const done=()=>{S.welcomed=1;changed();closeModal(true)};m.escape=done;
  m.addEventListener("click",e=>{
    if(e.target===m)return done();
    const b=e.target.closest("button");if(!b)return;
    if(b.id==="wel-next")return welStep===L().wel.length-1?done():welGo(welStep+1);
    if(b.id==="wel-back")return welGo(welStep-1);
    if(b.id==="wel-skip")return done();
    if(b.dataset.wnew)return welGo(1);
    if(b.dataset.wold){welOld=!welOld;return welOldRoll()}
    if(b.dataset.wbk)return document.getElementById("bk-file").click();
    if(b.dataset.wcode)return openTransfer(false);
    if(b.dataset.wl){S.lang=b.dataset.wl;rerender();changed();return welRefresh()}
    if(b.dataset.wt){setTheme(b.dataset.wt);return welRefresh()}
    // the switch is flipped in place so its marker slides; the page behind redraws once it has slid (a redraw during the
    // slide would freeze it). Each window then grows or shrinks from its old height while its new content fades in, so
    // the windows below glide (year 1's Progress is taller than year 2's, for one) instead of jumping
    if(b.dataset.wy||b.dataset.wh){const c=cur();S.current=(b.dataset.wy||c[0])+(b.dataset.wh||c[1]);if(b.dataset.wy)S.me=+b.dataset.wy;
      b.parentNode.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",String(x===b)));syncSegs();
      clearTimeout(welPage);welPage=setTimeout(()=>glideWins(winsShown(),()=>{render();changed()}),noMotion()?0:330);return}
    if(b.dataset.wwin){const l=lay();l.off[b.dataset.wwin]=!l.off[b.dataset.wwin];S.layout={order:l.order,off:l.off};applyLayoutAnim();changed();b.setAttribute("aria-checked",String(!l.off[b.dataset.wwin]));presetSync();return}
    // a preset flips the switches below it in place, so their knobs slide
    if(b.dataset.wlp){setPreset(b.dataset.wlp);m.querySelectorAll("[data-wwin]").forEach(s=>s.setAttribute("aria-checked",String(!lay().off[s.dataset.wwin])));return}
    if(b.dataset.wpc){S.preciseCd=!S.preciseCd;if(!S.preciseCd)delete S.preciseCd;b.setAttribute("aria-checked",String(!!S.preciseCd));rerender();changed();return}
    if(b.dataset.wtt)return document.getElementById("tt-file").click();
  });
  welDrag(m);
  document.addEventListener("keydown",modalKey);syncSegs();m.querySelector("#wel-next").focus({preventScroll:true});
}
// reordering the windows in the welcome: the row follows the pointer, the others slide out of its way (FLIP);
// the order is saved when it is dropped, and the page behind the window rearranges itself at once
function welDrag(m){
  let dr=null;
  const rows=()=>[...m.querySelectorAll(".wlrow")];
  const save=()=>{const l=lay();S.layout={order:rows().map(r=>r.dataset.w),off:l.off};applyLayout();changed()};
  const place=(row,before)=>{const list=row.parentNode,all=rows().filter(r=>r!==row),top=new Map(all.map(r=>[r,r.getBoundingClientRect().top]));
    list.insertBefore(row,before);
    if(!noMotion())all.forEach(r=>{const dy=top.get(r)-r.getBoundingClientRect().top;if(dy)r.animate([{transform:`translateY(${dy}px)`},{transform:"none"}],{duration:180,easing:"cubic-bezier(.2,.8,.2,1)"})})};
  m.addEventListener("pointerdown",e=>{const g=e.target.closest(".wlgrip");if(!g)return;e.preventDefault();
    const row=g.parentElement;dr={row,y0:e.clientY,off0:row.offsetTop};row.classList.add("lifted");
    addEventListener("pointermove",move);addEventListener("pointerup",drop);addEventListener("pointercancel",drop)});
  // positions come from the layout (offsetTop), not from the screen, so rows that are still sliding don't confuse it
  // the row follows the pointer anywhere on the page until the button is released
  const move=e=>{if(!dr)return;if(!e.buttons)return drop();const row=dr.row,y=e.clientY-row.offsetParent.getBoundingClientRect().top;
    const others=rows().filter(r=>r!==row),i=others.findIndex(r=>r.offsetTop+r.offsetHeight/2>y);
    const before=i<0?null:others[i];if(row.nextElementSibling!==before)place(row,before);
    row.style.transform=`translateY(${e.clientY-dr.y0-(row.offsetTop-dr.off0)}px)`};
  const drop=()=>{if(!dr)return;const row=dr.row;dr=null;row.classList.remove("lifted");
    removeEventListener("pointermove",move);removeEventListener("pointerup",drop);removeEventListener("pointercancel",drop);
    const ty=parseFloat(row.style.transform.slice(11))||0;row.style.transform="";if(ty&&!noMotion())row.animate([{transform:`translateY(${ty}px)`},{transform:"none"}],{duration:160,easing:"ease-out"});save()};
  m.addEventListener("keydown",e=>{const g=e.target.closest&&e.target.closest(".wlgrip");if(!g||!e.altKey||(e.key!=="ArrowUp"&&e.key!=="ArrowDown"))return;
    e.preventDefault();const row=g.parentElement,sib=e.key==="ArrowUp"?row.previousElementSibling:row.nextElementSibling;if(!sib)return;
    place(row,e.key==="ArrowUp"?sib:sib.nextElementSibling);save();g.focus()});
}
// the returning-user row grows open (and rolls shut) like a course card, instead of popping in
function welOldRoll(){
  const old=document.querySelector(".mbox.wel .wold");
  if(noMotion())return welRefresh();
  if(!welOld&&old){if(old.dataset.going)return;old.dataset.going=1;
    const a=old.animate([{height:old.offsetHeight+"px",opacity:1},{height:"0px",opacity:0,paddingTop:"0px",paddingBottom:"0px",marginTop:"0px"}],{duration:260,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
    old.style.overflow="hidden";a.onfinish=welRefresh;return}
  welRefresh();const row=document.querySelector(".mbox.wel .wold");if(!row)return;
  row.style.overflow="hidden";
  row.animate([{height:"0px",opacity:0,paddingTop:"0px",paddingBottom:"0px",marginTop:"0px",clipPath:"inset(0 0 100% 0)"},{height:row.offsetHeight+"px",opacity:1,clipPath:"inset(0 0 0 0)"}],{duration:320,easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish=()=>row.style.overflow="";
}
// the same page again (language, theme or a choice changed): no slide
function welRefresh(){const m=document.querySelector(".mbox.wel");if(!m)return;m.querySelector(".welpane").innerHTML=welPane(welStep);m.querySelector(".acts").innerHTML=welActs();syncSegs()}
function welGo(to){
  const box=document.querySelector(".mbox.wel");if(!box||welBusy||to<0||to>=L().wel.length)return;
  const view=box.querySelector(".welview"),old=view.querySelector(".welpane"),dir=to>welStep?1:-1;welStep=to;
  box.querySelector(".weldots").innerHTML=welDots();box.querySelector(".acts").innerHTML=welActs();
  const nw=document.createElement("div");nw.className="welpane";nw.innerHTML=welPane(to);
  // a page taller than the screen scrolls the window; the next page starts from its top
  box.scrollTo({top:0,behavior:noMotion()?"instant":"smooth"});
  if(noMotion()){old.replaceWith(nw);syncSegs();box.querySelector("#wel-next").focus({preventScroll:true});return}
  welBusy=true;const h0=view.offsetHeight;view.append(nw);syncSegs();nw.style.position="absolute";nw.style.inset="0 20px auto 20px";
  const h1=nw.offsetHeight,E="cubic-bezier(.65,0,.25,1)";
  view.animate([{height:h0+"px"},{height:h1+"px"}],{duration:420,easing:E,fill:"forwards"});
  old.animate([{transform:"none",opacity:1},{transform:`translateX(${-dir*110}%)`,opacity:.2}],{duration:420,easing:E,fill:"forwards"});
  nw.animate([{transform:`translateX(${dir*110}%)`,opacity:.2},{transform:"none",opacity:1}],{duration:420,easing:E,fill:"forwards"});
  setTimeout(()=>{old.remove();nw.style.position="";nw.style.inset="";nw.getAnimations().forEach(a=>a.cancel());view.getAnimations().forEach(a=>a.cancel());welBusy=false;
    const nx=box.querySelector("#wel-next");if(nx)nx.focus({preventScroll:true})},440);
}
/* ---------- Backup reminder: on the public site the data lives in one browser only ---------- */
// shown after 10+ changes and 14+ days without a backup; "Later" hides it for a week
function renderBkRemind(){
  const box=document.getElementById("bkremind"),t=L(),day=864e5,now=Date.now();
  const due=!window.claude&&(S.bkEdits||0)>=10&&now-(S.lastBk||S.since||now)>14*day&&!(S.bkSnooze&&now-S.bkSnooze<7*day);
  box.hidden=!due;if(!due){box.innerHTML="";return}
  const n=Math.floor((now-(S.lastBk||S.since))/day);
  box.innerHTML=`<span>${t.bkrText(n)}</span><span class="bkbtns"><button type="button" class="btn" id="bkr-now">${t.bkrNow}</button><button type="button" class="btn plain" id="bkr-later">${t.bkrLater}</button></span>`;
}
/* ---------- Move to another device: all data as one text code (and a QR code on the public site) ---------- */
// the code is the data, compressed and written in URL-safe base64; "FSI1." = deflate-raw, "FSI0." = plain (older browsers)
let pendingCode=null;const PUBLIC_URL="https://fsi.hulko.xyz/";
const b64u={enc:u8=>{let x="";for(let i=0;i<u8.length;i+=32768)x+=String.fromCharCode(...u8.subarray(i,i+32768));return btoa(x).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")},
  dec:str=>Uint8Array.from(atob(str.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0))};
// only what can't be rebuilt goes in: no history, timetable or view state, and course records without their empty
// default fields (a record nobody touched is left out entirely); unpackState puts the defaults back
const TR_SKIP=["log","tt","open","since","bkEdits","bkSnooze","lastBk","view","crView","cview","cside"];
function slimState(){
  const st={};for(const k in S)if(!TR_SKIP.includes(k))st[k]=S[k];
  st.courses={};
  for(const [c,r0] of Object.entries(S.courses)){const r={...r0},def=allCourses().find(x=>x.c===c);
    if(!Object.keys(r.pts||{}).length)delete r.pts;if(!(r.extra||[]).length)delete r.extra;if(!Object.keys(r.maxOv||{}).length)delete r.maxOv;
    if(!(r.exam||[]).some(v=>v!==""))delete r.exam;if(!(r.examDate||[]).some(Boolean))delete r.examDate;if(!Object.keys(r.due||{}).length)delete r.due;if(!r.plan)delete r.plan;if(!r.reg)delete r.reg;
    if(r.credit==null)delete r.credit;if(r.enroll===1)delete r.enroll;if(!r.note)delete r.note;if(def&&r.taken===def.s)delete r.taken;delete r.unfail;delete r.unpass;
    // an untouched planned course is rebuilt the same way on the other device (only outside the open semester)
    if(Object.keys(r).length===1&&r.status==="planned"&&def&&def.s!==S.current)continue;
    st.courses[c]=r}
  return st;
}
function fullState(st){
  // a course's home semester: from the curriculum, or for an optional course from the code's own list of electives
  const pg=Object.hasOwn(PROGS,st.prog)?st.prog:"STR";
  for(const [c,r] of Object.entries(st.courses||{})){const def=courseDef(c,st.spec,pg)||(st.electives||[]).find(e=>e.c===c)||{};
    st.courses[c]=Object.assign({status:"planned",pts:{},extra:[],maxOv:{},exam:["","",""],enroll:1,taken:def.s||"1W",credit:null},r)}
  st.welcomed=1;return st;
}
async function packState(){
  const raw=new TextEncoder().encode(JSON.stringify({...slimState(),fac:FAC}));
  if(!window.CompressionStream)return "FSI0."+b64u.enc(raw);
  return "FSI1."+b64u.enc(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer()));
}
async function unpackState(code){
  const m=/FSI([01])\.([A-Za-z0-9_-]+)/.exec(code||"");if(!m)return null;
  try{let u8=b64u.dec(m[2]);
    if(m[1]==="1")u8=new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    const st=JSON.parse(new TextDecoder().decode(u8));return st&&typeof st==="object"&&st.courses&&typeof st.courses==="object"?fullState(st):null}
  catch(e){return null}
}
// the QR code holds a link to this page with the code after #, so a phone camera opens the tracker and offers to load it;
// only on the public site (the claude.ai page is private, a link to it would not open for anyone else)
let qrLib=null;
function loadQr(){return qrLib||(qrLib=new Promise((ok,no)=>{const sc=document.createElement("script");sc.src="https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js";sc.integrity="sha512-ZDSPMa/JM1D+7kdg2x3BsruQ6T/JpJo3jWDWkCZsP+5yVyp1KfESqLI+7RqB5k24F7p2cV7i2YHh/890y6P6Sw==";sc.crossOrigin="anonymous";sc.onload=()=>ok(window.qrcode);sc.onerror=()=>{qrLib=null;no()};document.head.append(sc)}))}
async function openTransfer(send){
  closeModal();const t=L();
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">${send?t.trSendT:t.trRecvT}</h2><p>${send?t.trSendHow:t.trRecvHow}</p>
    ${send?`<div class="qrbox" id="tr-qr"><span>${t.trQrWait}</span></div><p class="setnote" id="tr-len"></p>`:""}<textarea id="tr-code" ${send?"readonly hidden":`placeholder="${t.trPh}"`} aria-label="${t.trT}"></textarea><p class="setnote" id="tr-msg" hidden></p>
    <div class="acts"><button class="btn plain" type="button" id="m-cancel">${t.close}</button>${send&&navigator.share?`<button class="btn plain" type="button" id="tr-share">${t.trShare}</button>`:""}<button class="btn" type="button" id="tr-go">${send?t.trCopy:t.trLoad}</button></div></div>`;
  document.body.append(m);
  m.addEventListener("click",e=>{if(e.target===m)closeModal(true)});m.querySelector("#m-cancel").onclick=()=>closeModal(true);
  document.addEventListener("keydown",modalKey);
  const ta=m.querySelector("#tr-code"),msg=m.querySelector("#tr-msg"),say=(x,bad)=>{msg.hidden=!x;msg.textContent=x||"";msg.style.color=bad?"var(--bad)":"var(--ok)"};
  if(!send){
    ta.focus();
    m.querySelector("#tr-go").onclick=async()=>{const st=await unpackState(ta.value);if(!st)return say(t.trBad,true);
      pendingBk={st,when:t.trFrom};closeModal();openReset("restore")};
    return;
  }
  const code=await packState();ta.value=code;
  m.querySelector("#tr-len").textContent=t.trLen(code.length);
  m.querySelector("#tr-go").onclick=async()=>{try{await navigator.clipboard.writeText(code);say(t.trCopied)}catch(e){ta.hidden=false;ta.select();say(t.trCopyHand)}};
  // the QR code opens the public site with the data after # (that part never reaches a server); from claude.ai or a
  // local copy it points to the public site too, since those pages can't be opened on another device
  const base=!window.claude&&location.protocol==="https:"?location.origin+location.pathname:PUBLIC_URL;
  // the share sheet (AirDrop, Messages…) sends the same link as the QR code, for when there is no second screen to scan
  const sh=m.querySelector("#tr-share");if(sh)sh.onclick=async()=>{try{await navigator.share({title:t.shareT,text:t.shareText,url:base+"#import="+code})}catch(e){if(e&&e.name!=="AbortError")say(t.shareFail,true)}};
  try{const qr=await loadQr(),box=m.querySelector("#tr-qr");if(!box)return;
    const q=qr(0,"L");q.addData(base+"#import="+code);q.make();box.innerHTML=q.createSvgTag({cellSize:4,margin:4,scalable:true})+`<span>${t.trQr}</span>`;box.hidden=false}
  catch(e){const box=m.querySelector("#tr-qr");if(box){box.hidden=false;box.innerHTML=`<span>${t.trNoQr}</span>`}}
}
// a code that came in through the QR link: ask before replacing anything
async function takeCode(){
  if(pendingSync){const c=pendingSync;pendingSync=null;if(syncCan()&&!syncGet())return syncJoin(c)}
  if(!pendingCode){if(!S.welcomed)openWelcome();else adventMaybe();return}const code=pendingCode;pendingCode=null;
  const st=await unpackState(code);if(!st)return;
  pendingBk={st,when:L().trFrom};openReset("restore");
}
async function saveBackup(){
  const t=L(),day=isoOf(new Date());
  try{await saveFile(`hulko-backup-${day}.json`,JSON.stringify({app:"hulko",fac:FAC,saved:new Date().toISOString(),state:S},null,2),"application/json");S.lastBk=Date.now();S.bkEdits=0;changed();bkMsg(t.bkSaved)}
  catch(e){if(e&&e.code==="declined")return;bkMsg(e&&(e.code==="unavailable"||e.code==="not_granted")?t.bkNoDl:t.bkFail,true)}
}
function readBackup(file){
  const t=L(),fr=new FileReader();
  fr.onload=()=>{
    let o=null;try{o=JSON.parse(fr.result)}catch(e){}
    const st=o&&(o.state||o);
    if(!st||typeof st!=="object"||!st.courses||typeof st.courses!=="object")return bkMsg(t.bkBad,true);
    const when=o.saved?new Date(o.saved).toLocaleString(LOC(),{day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):file.name;
    pendingBk={st,when,fac:o.fac};closeSettings(true);openReset("restore");
  };
  fr.readAsText(file);
}
// data from another faculty's tracker (they all read the same format): a marked one is refused, an old unmarked one
// that holds none of this tracker's courses gets a warning
function bkFac(p){const f=p.fac||p.st.fac;if(typeof f==="string")return f===FAC?"":"bad";
  const ks=Object.keys(p.st.courses||{}),known=knownCodes();return ks.length&&!ks.some(c=>known.has(c))?"odd":""}
// what was here before the last load (a backup, a code, joining sync): kept on this device until the next load
const PRE_KEY="fit-pre-restore";
// only for a day: a "Bring back" tapped weeks later would throw away everything entered since
function preRestore(){try{const o=JSON.parse(localStorage.getItem(PRE_KEY)||"null");return o&&o.s&&Date.now()-o.at<864e5?o:null}catch(e){return null}}
function restoreBackup(){
  if(!pendingBk)return;closeModal();
  const sy=pendingBk.sync;try{localStorage.setItem(PRE_KEY,JSON.stringify({at:Date.now(),s:S,sync:!!sy}))}catch(e){}
  delete pendingBk.st.fac;load(pendingBk.st);pendingBk=null;migrate();if(sy){syncPut(sy);syncReady=true}loadedQuiet();
  allCourses().forEach(d=>autoStatus(d.c));rerender();changed();
  undoToast(L().bkDone,undoRestore);
}
// back to the data from before the last load. A device that joined sync with that load leaves it first, so the old
// data doesn't go up into the other device's cloud copy
function undoRestore(){
  const o=preRestore();if(!o)return;closeModal();
  if(o.sync)syncOff();
  load(o.s);migrate();loadedQuiet();allCourses().forEach(d=>autoStatus(d.c));rerender();changed();
  try{localStorage.removeItem(PRE_KEY)}catch(e){}
  if(!document.getElementById("settings").hidden)renderSettings();
  toastMsg(L().bkUndone);
}
document.getElementById("bk-file").addEventListener("change",e=>{const f=e.target.files&&e.target.files[0];if(f)readBackup(f);e.target.value=""});

/* ---------- Cloud sync: opt-in, public site only ----------
   The key is made here and stays on the user's devices (in fit-sync, never in S, so it is not in backups or transfer
   codes). The server gets only an id made from the key and the data encrypted with it (AES-GCM), so it can't read
   them. Every saved change is sent; other devices fetch it when they come back to the page and every 30 seconds. */
const SYNC_KEY="fit-sync";let pendingSync=null,syncT=0,syncBusy=false,syncDirty=false,syncQuiet=false,syncReady=false;
// shortcut: fsi.hulko.xyz has no sync database yet (functions/api/sync.js + a D1 binding), so sync stays hidden; drop the
// false && once the FSI Pages project gets one
const syncCan=()=>false&&!window.claude&&window.isSecureContext&&/^https?:$/.test(location.protocol)&&!!(window.crypto&&crypto.subtle);
function syncGet(){try{const o=JSON.parse(localStorage.getItem(SYNC_KEY)||"null");return o&&o.k?o:null}catch(e){return null}}
function syncPut(o){try{o?localStorage.setItem(SYNC_KEY,JSON.stringify(o)):localStorage.removeItem(SYNC_KEY)}catch(e){}}
async function syncKeys(k){const raw=b64u.dec(k),h=new Uint8Array(await crypto.subtle.digest("SHA-256",raw));
  return {id:[...h.slice(0,16)].map(b=>b.toString(16).padStart(2,"0")).join(""),key:await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"])}}
// a request that hangs gives up after 15 s, so a slow first fetch can't keep the sync waiting for good
async function syncApi(k,opt){const {id}=await syncKeys(k);return fetch("api/sync?id="+id,{cache:"no-store",signal:AbortSignal.timeout?AbortSignal.timeout(15000):undefined,...opt})}
async function syncSeal(k){const {key}=await syncKeys(k),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(await packState())));
  const out=new Uint8Array(12+ct.length);out.set(iv);out.set(ct,12);return b64u.enc(out)}
async function syncOpen(k,data){const {key}=await syncKeys(k),u8=b64u.dec(data);
  return unpackState(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:u8.slice(0,12)},key,u8.slice(12))))}
const syncSend=(k,rev,data)=>syncApi(k,{method:"PUT",headers:{"content-type":"application/json"},body:JSON.stringify({rev,data})});
// statuses worked out on load (before the tracker is drawn, msReady) are not sent, so a device that was away for a
// while takes the newer data first instead of overwriting it. Your own change made while the first fetch is still
// running is kept (syncDirty) and sent when that fetch ends
function syncSoon(){if(!syncGet()||syncQuiet||!(syncReady||msReady))return;syncDirty=true;if(!syncReady)return;clearTimeout(syncT);syncT=setTimeout(syncPush,2000)}
async function syncPush(){
  const o=syncGet();if(!o)return;if(syncBusy){clearTimeout(syncT);syncT=setTimeout(syncPush,1000);return}
  syncBusy=true;syncDirty=false;
  try{const data=await syncSeal(o.k);let r=await syncSend(o.k,o.rev,data);
    // shortcut: the last change wins; one made on another device in the same half minute is overwritten. A merge per course would fix that
    if(r.status===409){const j=await r.json();if(!j.rev)return syncOff(true);r=await syncSend(o.k,j.rev,data)}
    if(r.ok){const j=await r.json();if(syncGet())syncPut({k:o.k,rev:j.rev,at:Date.now()})}else syncDirty=true;
  }catch(e){syncDirty=true}
  finally{syncBusy=false;syncRow()}
}
async function syncPull(){
  const o=syncGet();if(!o||!syncCan()){syncReady=true;return}if(syncBusy||document.hidden)return;
  if(syncDirty){syncReady=true;return syncPush()}
  syncBusy=true;
  try{const r=await syncApi(o.k);
    if(r.status===404)return syncOff(true);
    if(!r.ok)return;const j=await r.json();
    if(j.rev<=o.rev){syncPut({...o,at:Date.now()});return}
    const st=await syncOpen(o.k,j.data);
    // changed here while it was fetching: this device's change is sent instead
    if(!st||syncDirty)return;
    syncApply(st);syncPut({k:o.k,rev:j.rev,at:Date.now()});
  }catch(e){}
  finally{syncBusy=false;syncReady=true;syncRow();if(syncDirty){clearTimeout(syncT);syncT=setTimeout(syncPush,2000)}}
}
// data from another device: like a restore, but the language and this device's own things (timetable, history,
// views, the semester on screen) stay, and nothing is sent back. The semester comes back only after the courses are
// rebuilt: the data leaves out untouched courses as they are planned from the sending device's semester
function syncApply(st){
  const keep={lang:S.lang},here=S.current;for(const k of TR_SKIP)if(S[k]!=null)keep[k]=S[k];
  syncQuiet=true;
  try{load(Object.assign(st,keep));migrate();loadedQuiet();allCourses().forEach(d=>autoStatus(d.c));S.current=here;rerender();localSave()}
  finally{syncQuiet=false}
}
function syncOff(remote){
  syncPut(null);syncDirty=false;clearTimeout(syncT);syncRow();
  if(remote)toastMsg(L().syncGone,3200);
}
setInterval(syncPull,30000);document.addEventListener("visibilitychange",()=>{if(!document.hidden)syncPull()});addEventListener("focus",syncPull);
function syncRow(){
  const row=document.getElementById("sync-row");if(!row)return;row.hidden=!syncCan();if(row.hidden)return;
  const t=L(),o=syncGet();
  document.getElementById("sync-desc").textContent=o?t.syncOn(o.at?new Date(o.at).toLocaleTimeString(LOC(),{hour:"2-digit",minute:"2-digit"}):null):t.syncDesc;
  document.getElementById("sync-btn").textContent=o?t.syncManage:t.syncStart;
}
// linking a device: the data in the cloud replaces this device's after the usual confirmation
async function syncJoin(code,say){
  const t=L(),m=/HKS1\.([A-Za-z0-9_-]{43})/.exec(code||"");if(!m)return say&&say(t.trBad,true);
  try{const r=await syncApi(m[1]);if(r.status===404)return say&&say(t.syncNone,true);if(!r.ok)throw 0;
    const j=await r.json(),st=await syncOpen(m[1],j.data);if(!st)throw 0;
    pendingBk={st,when:t.syncFrom,sync:{k:m[1],rev:j.rev,at:Date.now()}};closeModal();openReset("restore")}
  catch(e){say&&say(t.syncFail,true)}
}
async function openSync(){
  closeModal();const t=L(),o=syncGet(),code=o?"HKS1."+o.k:"";
  const m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  m.innerHTML=`<div class="mbox imp" role="dialog" aria-modal="true" aria-labelledby="m-title"><h2 id="m-title">${t.syncT}</h2><p>${o?t.syncOnHow:t.syncHow}</p>
    ${o?`<div class="qrbox" id="tr-qr"><span>${t.trQrWait}</span></div><textarea id="tr-code" readonly aria-label="${t.syncT}">${code}</textarea>
      <label class="mall"><input type="checkbox" id="sy-del"><span>${t.syncDel}</span></label>`
    :`<textarea id="tr-code" placeholder="HKS1.…" aria-label="${t.syncHave}"></textarea>`}<p class="setnote" id="tr-msg" hidden></p>
    <div class="acts"><button class="btn plain" type="button" id="m-cancel">${t.close}</button>${o?`<button class="btn plain" type="button" id="sy-copy">${t.trCopy}</button><button class="btn danger" type="button" id="sy-off">${t.syncStop}</button>`
    :`<button class="btn plain" type="button" id="sy-join">${t.syncJoin}</button><button class="btn" type="button" id="sy-new">${t.syncNew}</button>`}</div></div>`;
  document.body.append(m);
  m.addEventListener("click",e=>{if(e.target===m)closeModal(true)});m.querySelector("#m-cancel").onclick=()=>closeModal(true);
  document.addEventListener("keydown",modalKey);
  const ta=m.querySelector("#tr-code"),msg=m.querySelector("#tr-msg"),say=(x,bad)=>{msg.hidden=!x;msg.textContent=x||"";msg.style.color=bad?"var(--bad)":"var(--ok)"};
  if(!o){
    m.querySelector("#sy-join").onclick=()=>syncJoin(ta.value,say);
    m.querySelector("#sy-new").onclick=async()=>{
      say(t.saving);syncPut({k:b64u.enc(crypto.getRandomValues(new Uint8Array(32))),rev:0});syncReady=true;await syncPush();
      const n=syncGet();if(!n||!n.rev){syncPut(null);syncRow();return say(t.syncFail,true)}openSync()};
    return ta.focus();
  }
  m.querySelector("#sy-copy").onclick=async()=>{try{await navigator.clipboard.writeText(code);say(t.trCopied)}catch(e){ta.select();say(t.trCopyHand)}};
  m.querySelector("#sy-off").onclick=async()=>{const del=m.querySelector("#sy-del").checked;
    if(del)try{await syncApi(o.k,{method:"DELETE"})}catch(e){}
    syncOff();closeModal(true)};
  try{const qr=await loadQr(),box=m.querySelector("#tr-qr");if(!box)return;
    const q=qr(0,"M");q.addData(location.origin+location.pathname+"#sync="+code);q.make();box.innerHTML=q.createSvgTag({cellSize:4,margin:4,scalable:true})+`<span>${t.syncQr}</span>`}
  catch(e){const box=m.querySelector("#tr-qr");if(box)box.innerHTML=`<span>${t.trNoQr}</span>`}
}

// start a new study after game over: points, courses, history and goals go; the setup stays (language, theme,
// layout, date settings, timetable), so the welcome is not shown again; Settings → Replay setup brings it back
const KEEP=["lang","layout","noDates","preciseCd","tt","crView","view","cview","cside","msOpt","upOpt","lay5","quickExit","opener","lockMin"];
// all = the box "also reset my settings" was ticked: only the language stays, theme and animations go back to the
// defaults, fun mode goes off with its parts unpicked (core.js), and the setup guide runs again
function resetStudy(quiet,all){
  const keep={lang:S.lang};if(!all)for(const k of KEEP)if(S[k]!=null)keep[k]=S[k];
  if(all){try{localStorage.removeItem("fit-theme");localStorage.removeItem("fit-accent");localStorage.removeItem(PERF_KEY);localStorage.removeItem(FUN_OFF);localStorage.removeItem(SONG_KEY)}catch(e){}xReset();funOff="music cursor anim race".split(" ");setFun(false);perf="full";document.documentElement.setAttribute("data-perf",perf);document.documentElement.removeAttribute("data-mode")}
  closeModal();S=Object.assign(defaults(),keep,{idm5:1,optV2:1,board1:1,board2:1,welcomed:all?0:1,since:Date.now()});if(all)S.layout=stdLayout();
  metPrev=null;nfPrev=null;snapPrev=null;dtEdit=null;rerender();changed();
  if(all&&!quiet)return setTimeout(openWelcome,300);
  if(quiet)return;
  toastMsg(L().goFresh);
}
function resetAll(){
  const keep={};for(const k of KEEP)if(S[k]!=null)keep[k]=S[k];closeModal();
  S=Object.assign(defaults(),keep,{idm5:1,optV2:1,board1:1,board2:1,welcomed:1});if(!S.layout)S.layout=stdLayout();
  metPrev=null;
  rerender();changed();spinMark(document.querySelector("#app .hlogo"));
  toastMsg(L().resetDone,2800,true);
}

// undo a retake: bring back the first attempt (a retake made before copies were kept goes back as failed, without its points)
function unretake(c,follow){
  const r=cs(c),p=r.prev;if(r.enroll!==2)return;
  if(p){Object.assign(r,p);if(p.auto==null)delete r.auto}else{r.taken=SLOTS[Math.max(0,SLOTS.indexOf(r.taken)-2)];r.status="failed"}
  r.enroll=1;delete r.prev;logIt({c,f:"unretake"});
  if(follow)S.current=r.taken;
  glide();changed();
}
function undoToast(msg,fn){
  document.querySelectorAll(".toast.undo").forEach(x=>x.remove());
  const toast=document.createElement("div");toast.className="toast undo";toast.innerHTML=`<span>${esc(msg)}</span><button type="button">${L().undo}</button>`;
  toast.querySelector("button").onclick=()=>{toast.remove();fn()};
  document.body.append(toast);setTimeout(()=>toast.remove(),7000);
}

// pin every danger pulse to the same clock: an animation whose start time is 0 on the page timeline has the same phase
// as every other one with the same length, however late its ✕ appeared (after a pop-in, a re-render, another card)
function syncPulses(){
  document.querySelectorAll(".strikes[data-heat] .sb.x,.summary.doom").forEach(el=>el.getAnimations().forEach(a=>{
    if((a.animationName==="heat"||a.animationName==="doom")&&a.startTime!==0)a.startTime=0}));
}
// also when a pulse begins later on its own: after a ✕ pops in, or inside a card that was closed until now
document.addEventListener("animationstart",e=>{if(e.animationName==="heat"||e.animationName==="doom")syncPulses()});
document.addEventListener("animationend",e=>{if(e.animationName==="xin")requestAnimationFrame(syncPulses)});

// "Pick specialisation" in years 2 and 3 of Courses: Settings opens on the picker
document.addEventListener("click",e=>{if(!e.target.closest("[data-openspec]"))return;openSettings();setTimeout(()=>{const x=document.getElementById("set-spec");x.scrollIntoView({block:"center",behavior:noMotion()?"instant":"smooth"});x.focus({preventScroll:true})},noMotion()?0:360)});
