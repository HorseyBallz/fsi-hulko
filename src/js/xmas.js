/* ---------- Christmas (5.0, the winter update): a string of lights, light snow and a hat on the logo from 1 December to
   6 January, and an advent calendar that opens once a day (1 - 24 December), the first time the tracker is opened that day.
   Settings → Appearance → Christmas turns each part off ---------- */
// ?day=2026-12-05 pretends it is that day, to look at the season outside December (read as UTC: right in Europe)
const xNow=()=>{const d=new Date(new URLSearchParams(location.search).get("day")||NaN);return isNaN(d)?new Date():d};
const xSeason=()=>{const d=xNow(),m=d.getMonth();return m===11||(m===0&&d.getDate()<=6)};
// the parts switched off (snow, lights, hat, advent), as words in one attribute that look.css reads
const XOFF_KEY="fit-xmas-off";
let xOff=[];try{xOff=(localStorage.getItem(XOFF_KEY)||"").split(" ").filter(Boolean)}catch(e){}
function xApply(){
  const on=xSeason(),r=document.documentElement;
  r.toggleAttribute("data-xmas",on);r.setAttribute("data-xoff",xOff.join(" "));
  document.getElementById("xmas-fold").hidden=!on;
  if(on&&!document.querySelector(".xsnow")){
    // flakes get their place, size and speed here, once; the "Low" animation setting and reduced motion hide them (look.css)
    const f=(a,b)=>(a+Math.random()*(b-a)).toFixed(1);
    document.body.insertAdjacentHTML("beforeend",`<div class="xlights" aria-hidden="true"></div><div class="xsnow" aria-hidden="true">${
      Array.from({length:18},()=>`<i style="left:${f(0,100)}%;width:${f(4,8)}px;animation-duration:${f(11,22)}s;animation-delay:-${f(0,22)}s"></i>`).join("")}</div>`);
  }
}
xApply();
// a reset with the settings (resetStudy) turns every part back on
function xReset(){xOff=[];try{localStorage.removeItem(XOFF_KEY)}catch(e){}xApply()}
// the switches in Settings and the button in the footer
document.addEventListener("click",e=>{
  const b=e.target.closest&&e.target.closest("[data-xp],#adv-btn");if(!b)return;
  if(b.id==="adv-btn")return openAdvent();
  const p=b.dataset.xp,on=xOff.includes(p);
  xOff=xOff.filter(x=>x!==p);if(!on)xOff.push(p);
  try{xOff.length?localStorage.setItem(XOFF_KEY,xOff.join(" ")):localStorage.removeItem(XOFF_KEY)}catch(e){}
  b.setAttribute("aria-checked",String(on));xApply();
});
const advDay=()=>{const d=xNow();return d.getMonth()===11&&d.getDate()<=24?d.getDate():0};
// footer button (drawn by render in app.js): the calendar again, any time during advent
const advBtn=()=>advDay()?`<button type="button" class="footrep advbtn" id="adv-btn"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M12 12.4l.9 1.9 2.1.3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 14.6l2.1-.3z" fill="currentColor"/></svg>${L().advT}</button>`:"";
const ADV_KEY="fit-advent";
// called once the tracker is open and nothing else wants the screen (takeCode); the day is kept, so it shows once a day
function adventMaybe(){
  const day=advDay();if(!day||xOff.includes("advent")||document.getElementById("modal"))return;
  const key=xNow().getFullYear()+"-"+day;
  try{if(localStorage.getItem(ADV_KEY)===key)return;localStorage.setItem(ADV_KEY,key)}catch(e){return}
  openAdvent();
}
function openAdvent(){
  const day=advDay();if(!day)return;
  closeModal();
  const t=L(),m=document.createElement("div");m.className="modal";m.id="modal";m.dataset.kind="exit";
  // on the 24th the wish comes in letter by letter; a screen reader gets it as one sentence
  const wish=day===24?`<p class="advwish" role="img" aria-label="${t.advXmas}">${[...t.advXmas].map((c,i)=>`<span aria-hidden="true" style="animation-delay:${(i*.06).toFixed(2)}s,${(1+i*.12).toFixed(2)}s">${c}</span>`).join("")}</p>`:"";
  const d=xNow(),loc=o=>d.toLocaleDateString(LOC(),o);
  m.innerHTML=`<div class="mbox imp adv" role="dialog" aria-modal="true" aria-label="${t.advT}">
    <div class="advhead"><div class="advleaf" aria-hidden="true"><b>${loc({month:"short"})}</b><span>${day}</span></div>
      <div><h2 class="advdate">${loc({weekday:"long",day:"numeric",month:"long"})}</h2>${day<24?`<p>${t.advLeft(24-day)}</p>`:""}</div></div>${wish}
    <ol class="advgrid">${Array.from({length:24},(_,i)=>`<li style="animation-delay:${i*18}ms"${i+1<day?' class="was"':i+1===day?' class="now" aria-current="date"':""}>${i+1}</li>`).join("")}</ol>
    <div class="acts"><button class="btn" type="button" id="adv-ok">${t.close}</button></div></div>`;
  document.body.append(m);
  m.addEventListener("click",e=>{if(e.target===m||e.target.id==="adv-ok")closeModal(true)});
  document.addEventListener("keydown",modalKey);m.querySelector("#adv-ok").focus({preventScroll:true});
}
