/* ---------- Events ---------- */
let focusId=null,caret=null;
let refreshing=false;
// a redraw started from somewhere on the page (Credits arrows, the semester picker, a card) keeps that place where it
// is on the screen: whatever above it grew or shrank, the page scrolls by the same amount, so nothing jumps
function stay(sel,fn){
  const el=document.querySelector(sel),y=el&&el.getBoundingClientRect().top,ease=roomBelow();fn();
  // the redrawn switches get their markers now, not in a microtask after the measuring (a switch without one is taller)
  syncSegs();
  const el2=document.querySelector(sel);if(el&&el2&&el2.offsetParent){const dy=el2.getBoundingClientRect().top-y;if(Math.abs(dy)>.5)scrollBy({top:dy,behavior:"instant"})}
  ease();
}
// windows redrawn with other content (another view, year or semester) grow or shrink from their old height while the new
// content fades in, so the windows below glide instead of jumping. Only windows at or below the place stay() keeps:
// one above it would move that place. Measured a frame later (still before it is painted): render's own frame work can
// still change a window's height. A glide still running on a window is stopped first: its half-way height is not the new one
// fade=false glides the height only (for content that runs its own fade, or a window whose content only changes a little)
function glideWins(ws,fn,fade=true){
  const h0=new Map(ws.map(w=>[w,w.offsetHeight]));fn();if(noMotion())return;
  requestAnimationFrame(()=>ws.forEach(w=>{if(!w.offsetParent)return;
    w.getAnimations().forEach(a=>{if(fade||a.effect.getKeyframes().some(f=>f.height))a.cancel()});w.style.overflow="";w.style.alignContent="";
    const h=w.offsetHeight;if(!fade&&Math.abs(h-h0.get(w))<1)return;
    // windows and the course list are grids: held taller than their content, their rows would stretch, so they keep to the top
    // clip, not hidden: hidden makes the list a scroll container, so the Deck hand and the Side list (sticky) would stop sticking
    w.style.overflowY="clip";w.style.alignContent="start";
    const k=[{boxSizing:"border-box",height:h0.get(w)+"px"},{boxSizing:"border-box",height:h+"px"}];if(fade){k[0].opacity=.35;k[1].opacity=1}
    w.animate(k,{duration:420,easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish=()=>{w.style.overflow="";w.style.alignContent=""}}));
}
// Credits switched to another view, year or semester: the window glides to its new height, each bar grows from the same
// semester's bar before (or from nothing) and the chart's columns rise from the bottom
function crMorph(fn){
  const key=s=>s.closest(".ptrack").dataset.sl+s.className,was=new Map([...document.querySelectorAll("#planbox .pseg")].map(s=>[key(s),s.style.width]));
  glideWins([winEl("plan")],fn);if(noMotion())return;
  const ease={duration:520,easing:"cubic-bezier(.2,.8,.2,1)"};
  document.querySelectorAll("#planbox .pseg").forEach(s=>s.animate([{width:was.get(key(s))||"0%"},{width:s.style.width}],ease));
  document.querySelectorAll("#planbox .ccstack").forEach(s=>s.animate([{height:"0%"},{height:s.style.height}],ease));
}
// a redraw that makes the page shorter while you are near its end (a semester with fewer courses, say) would make the
// browser jump to the new end in one go; instead the lost height stays as empty room under the page and then shrinks
// away, so the page glides up to its new end. Call it before the redraw and the returned function after it.
function roomBelow(){
  const app=document.getElementById("app");if(app.hidden||noMotion())return ()=>{};
  // room still left from the last change counts too: the page is measured with it, then a plain style holds as much room
  // as the whole page while the redraw happens, so the browser has nothing to jump to (one screen was not enough: going
  // from a tall Deck to the Grid can take away more than a screen)
  const run=app.getAnimations().find(a=>a.id==="room"),h0=document.documentElement.scrollHeight;
  const pb=run?+app.dataset.pb:parseFloat(getComputedStyle(app).paddingBottom);
  app.style.paddingBottom=pb+h0+"px";if(run)run.cancel();
  return ()=>{
    const h1=document.documentElement.scrollHeight-h0,need=Math.round(Math.min(h0-h1,scrollY+innerHeight-h1));
    app.style.paddingBottom="";if(need<=1)return;
    app.dataset.pb=pb;
    app.animate([{paddingBottom:pb+need+"px"},{paddingBottom:pb+"px"}],{duration:Math.min(650,280+need*.5),easing:"cubic-bezier(.33,0,.2,1)"}).id="room";
  };
}
// on a phone a list that gets focus opens its picker again, so a list someone just picked from is not focused again
function keepFocus(fn){
  const a=document.activeElement;focusId=a&&a.id;caret=a&&a.selectionStart;
  refreshing=true;try{fn()}finally{refreshing=false}
  if(focusId){const el=document.getElementById(focusId);if(el&&el!==document.activeElement&&!(TOUCH&&el.tagName==="SELECT")){el.focus({preventScroll:true});try{if(caret!=null)el.setSelectionRange(caret,caret)}catch(e){}}}
}
// course cards glide to their new places when a change adds, removes or moves one (a retake, a semester picked in the
// card, an optional course added or removed, an undo); a card that leaves the semester on screen shrinks away first
function glide(leave){
  if(noMotion())return rerender();
  const run=()=>{
    const cards=()=>[...document.querySelectorAll("#sems details.course")],at=new Map(cards().map(d=>[d.id,d.getBoundingClientRect()]));
    rerender();
    cards().forEach(d=>{const a=at.get(d.id),b=d.getBoundingClientRect();
      if(!a)return d.animate([{opacity:0,transform:"translateY(14px) scale(.97)"},{opacity:1,transform:"none"}],{duration:360,easing:"cubic-bezier(.2,.8,.2,1)"});
      const dx=a.left-b.left,dy=a.top-b.top;
      if(Math.abs(dx)>1||Math.abs(dy)>1)d.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],{duration:420,easing:"cubic-bezier(.2,.8,.2,1)"});
    });
  };
  const d=leave&&document.getElementById("c-"+leave);
  if(!d||!d.offsetParent)return run();
  let done=false;const go=()=>{if(!done){done=true;run()}};
  d.animate([{opacity:1,transform:"none"},{opacity:0,transform:"translateY(-10px) scale(.94)"}],{duration:240,easing:"ease-in",fill:"forwards"}).onfinish=go;
  setTimeout(go,300);
}
function rerender(){
  keepFocus(()=>{
    S.open=S.open||{};document.querySelectorAll(".courses details.course[open]").forEach(d=>S.open[d.id.slice(2)]=1);
    const openX=[...document.querySelectorAll("details.addel[open],details.addt[open]")].map(d=>d.id);
    render();
    openX.forEach(i=>{const d=document.getElementById(i);if(d)d.open=true});
  });
}
// Deck / Side: picking a course. The pane glides to the new course's height while it slides in from where the tiles are
// (up from the deck, in from the side list), the yellow choice fades from the old tile to the new one, and the picked
// tile is brought to the middle of its strip. A course picked while deep in a long one starts at its top
const EASE="cubic-bezier(.16,1,.3,1)";
function pickTo(c,focus){
  if(c===pickNow)return;
  // rerender rebuilds the strip at scroll 0: it gets its scroll back, so pickShow glides on from where it was
  const pv=document.querySelector(".pickv"),dk=pv&&pv.querySelector(".deck"),sc=dk&&[dk.scrollLeft,dk.scrollTop],
    redraw=()=>{pickNow=c;rerender();const d=sc&&document.querySelector(".pickv .deck");if(d)[d.scrollLeft,d.scrollTop]=sc};
  if(!pv||noMotion()){redraw();return pickShow(focus)}
  const st0=pv.querySelector(".stage"),h0=st0.offsetHeight,old=pickNow,bg=e=>getComputedStyle(e||st0).backgroundColor,
    on=bg(pv.querySelector('.tile[aria-pressed="true"]')),from=bg(pv.querySelector(`.tile[data-pick="${c}"]`));
  redraw();
  const pv2=document.querySelector(".pickv"),st=pv2.querySelector(".stage"),h1=st.offsetHeight,deck=pv2.dataset.cv==="deck",
    narrow=!deck&&getComputedStyle(pv2.querySelector(".pickbox")).gridTemplateColumns.split(" ").length<2,
    dx=deck||narrow?0:pv2.dataset.side==="r"?28:-28,dy=deck?28:narrow?-14:0;
  st.style.overflow="hidden";
  const a=st.animate([{height:h0+"px"},{height:h1+"px"}],{duration:380,easing:EASE});a.onfinish=a.oncancel=()=>st.style.overflow="";
  st.firstElementChild.animate([{opacity:0,transform:`translate(${dx}px,${dy}px) scale(.985)`},{opacity:1,transform:"none"}],{duration:340,easing:EASE});
  const nu=pv2.querySelector(`.tile[data-pick="${c}"]`),was=pv2.querySelector(`.tile[data-pick="${old}"]`),lift=deck?"translateY(-12px)":"none";
  // each tile fades from / to its own colour (a planned tile has none, an enrolled one the card's)
  if(nu)nu.animate([{backgroundColor:from,borderColor:"var(--line)",transform:"none"},{backgroundColor:on,borderColor:on,transform:lift}],{duration:260,easing:EASE});
  if(was)was.animate([{backgroundColor:on,transform:lift},{backgroundColor:bg(was),transform:"none"}],{duration:200,easing:"ease-out"});
  pickShow(focus);
}
function pickShow(focus){
  const pv=document.querySelector(".pickv");if(!pv)return;
  const t=pv.querySelector('.tile[aria-pressed="true"]'),deck=t&&t.parentElement,smooth=noMotion()?"instant":"smooth";
  if(!t)return;if(focus)t.focus({preventScroll:true});
  // the strip scrolls on its own axis only, so the page itself never jumps
  const r=t.getBoundingClientRect(),d=deck.getBoundingClientRect();
  if(deck.scrollWidth>deck.clientWidth)deck.scrollBy({left:r.left+r.width/2-(d.left+d.width/2),behavior:smooth});
  else if(deck.scrollHeight>deck.clientHeight)deck.scrollBy({top:r.top+r.height/2-(d.top+d.height/2),behavior:smooth});
  const box=pv.querySelector(".pickbox"),pk=document.getElementById("picker"),top=pk.getBoundingClientRect().bottom;
  if(box.getBoundingClientRect().top<top-8)scrollTo({top:box.getBoundingClientRect().top+scrollY-top-8,behavior:smooth});
}
// Side: the list goes to the other side. Nothing changes height, so the course and the list just glide over to their new
// places and the list keeps its scroll (on a narrow screen the list is on top either way, so nothing moves)
function toSide(){
  const q=s=>document.querySelector(".pickv "+s),sc=q(".deck")?.scrollTop,at=[".stage",".deck"].map(s=>q(s)?.getBoundingClientRect());
  // the switches get their markers now, as in stay(): until then they are taller and the course sits lower than it will
  rerender();syncSegs();
  const dk=q(".deck");if(dk&&sc)dk.scrollTop=sc;if(noMotion())return;
  [".stage",".deck"].forEach((s,i)=>{const e=q(s),a=at[i];if(!e||!a)return;const b=e.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;
    if(Math.abs(dx)>1||Math.abs(dy)>1)e.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:"none"}],{duration:420,easing:EASE})});
}
// arrow keys walk the tiles like the options of a switch
document.addEventListener("keydown",e=>{
  const t=e.target.closest&&e.target.closest(".tile");if(!t||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
  const ts=[...t.parentElement.querySelectorAll(".tile")],n=ts[ts.indexOf(t)+(e.key==="ArrowLeft"||e.key==="ArrowUp"?-1:1)];
  e.preventDefault();if(n)pickTo(n.dataset.pick,true);
});
// typing points changes only one card and the progress box, so redraw just those instead of the whole page
function refreshCard(c){
  const old=document.getElementById("c-"+c),d=allCourses().find(x=>x.c===c);
  if(!old||!d||cs(c).taken!==cur())return rerender();
  keepFocus(()=>{
    S.open=S.open||{};if(old.open&&!old.closest(".stage"))S.open[c]=1;
    const was=noMotion()?null:twSnap(old),tmp=document.createElement("div");tmp.innerHTML=old.closest(".stage")?courseCard(d).replace("<details ","<details open "):courseCard(d);const nu=tmp.firstElementChild;old.replaceWith(nu);if(was)twPlay(nu,was);
    const tl=document.querySelector(`.tile[data-pick="${c}"]`);if(tl)tl.outerHTML=courseTile(d);
    checkMilestones();renderSummary();renderUpNext();renderDates();renderSide();queueMicrotask(syncSegs);alignRows();animateChanges();syncPulses();requestAnimationFrame(syncPulses);
  });
}
// typing points: the totals count to their new value, the bar slides and a new grade pops in, instead of jumping
const twSnap=el=>[...el.querySelectorAll("[data-tw]")].reduce((o,x)=>(o[x.dataset.tw]=x.dataset.tw==="bar"?x.style.width:x.textContent,o),{});
function twPlay(el,was){
  el.querySelectorAll("[data-tw]").forEach(x=>{const k=x.dataset.tw,a=was[k];if(a==null)return;
    if(k==="bar"){if(a!==x.style.width)x.animate([{width:a},{width:x.style.width}],{duration:450,easing:"cubic-bezier(.2,.8,.2,1)"});return}
    if(k==="grade"){if(a!==x.textContent)x.animate([{transform:"scale(1.6)",opacity:0},{transform:"none",opacity:1}],{duration:380,easing:"cubic-bezier(.2,.9,.3,1.2)"});return}
    const re=/\d+(?:\.\d+)?/,txt=x.textContent,m0=a.match(re),m1=txt.match(re);if(!m0||!m1)return;
    const v0=+m0[0],v1=+m1[0],int=v0%1===0&&v1%1===0;if(v0===v1)return;
    const t0=performance.now(),step=now=>{const p=Math.min(1,(now-t0)/400),v=v0+(v1-v0)*(1-(1-p)**3);
      x.textContent=p<1?txt.replace(re,int?Math.round(v):fmt(v)):txt;if(p<1)requestAnimationFrame(step)};
    requestAnimationFrame(step);
    x.animate([{color:v1>v0?"var(--ok)":"var(--bad)"},{}],{duration:700,easing:"ease-out"});
  });
}
document.addEventListener("input",e=>{
  const el=e.target,f=el.dataset.f,c=el.dataset.c;if(!f)return;
  const r=c?cs(c):null;
  if(f==="pt")r.pts[el.dataset.k]=el.value;
  else if(f==="max"){if(el.dataset.k.startsWith("p"))r.maxOv[el.dataset.k]=num(el.value);else{const x=r.extra.find(x=>x.id===el.dataset.k);if(x)x.max=num(el.value)}}
  else if(f==="exam"){r.exam[+el.dataset.k]=el.value;exTyping=c+"|"+el.dataset.k}
  else if(f==="credit")r.credit=num(el.value);
  else if(f==="chk"){r.pts[el.dataset.k]=el.checked?"1":"";logIt({c,f:"pt",k:el.dataset.k,n:partName(c,el.dataset.k),a:el.checked?"":"✓",b:el.checked?"✓":""});renderHistory()}
  // a date is stored as you pick or type it; the card redraws on "change" (below), so typing day / month / year is not interrupted
  else return;
  if(f==="pt"){const x=r.extra.find(x=>x.id===el.dataset.k);if(x)x.val=el.value}
  delete r.keep;
  autoStatus(c,true);
  refreshCard(c);changed();
});
// the fail check runs when you leave a points box (click elsewhere, Tab or Enter), not on every keystroke
document.addEventListener("focusout",e=>{
  const el=e.target,c=el.dataset&&el.dataset.c;
  if(refreshing||!c||!["pt","max","exam","credit"].includes(el.dataset.f))return;
  const pre=PRE[el.id];delete PRE[el.id];
  const ex=el.dataset.f==="exam"&&exTyping===c+"|"+el.dataset.k;if(ex)exTyping=null;
  setTimeout(()=>{const before=cs(c).status;preNow=pre;autoStatus(c);preNow=null;if(ex&&cs(c).status===before){
    // the redraw keeps focus by id only; Tab may have gone to a button without one, so find it again by its place in the card
    const card=document.getElementById("c-"+c),a=document.activeElement,F="a,button,input,select,textarea,[tabindex]",at=card&&!a.id&&card.contains(a)?[...card.querySelectorAll(F)].indexOf(a):-1;
    refreshCard(c);changed();const n=at<0?null:document.getElementById("c-"+c).querySelectorAll(F)[at];if(n)n.focus({preventScroll:true})}else if(cs(c).status!==before){logIt({c,f:"status",a:before,b:cs(c).status,auto:1});refreshCard(c);renderHistory();changed()}},0);
});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.dataset&&["pt","max","exam","credit"].includes(e.target.dataset.f))e.target.blur()});
document.addEventListener("change",e=>{
  const el=e.target,f=el.dataset.f,c=el.dataset.c;if(!f)return;
  // another programme: its own courses; a specialisation it doesn't have goes. The welcome and Settings redraw for its
  // specialisations (focus goes back to the choice just made)
  // a programme or specialisation picked by mistake hides every course of the old one: when any of them was started, the
  // change can be undone (planned courses get their old semesters back too)
  if((f==="prog"||f==="spec")&&allCourses().some(d=>S.courses[d.c]&&S.courses[d.c].status!=="planned")){
    const was={prog:S.prog,spec:S.spec,taken:Object.fromEntries(Object.entries(S.courses).map(([k,r])=>[k,r.taken]))};
    queueMicrotask(()=>undoToast(L().progUndo,()=>{for(const k of ["prog","spec"])if(was[k]==null)delete S[k];else S[k]=was[k];
      for(const [k,v] of Object.entries(was.taken))if(S.courses[k])S.courses[k].taken=v;
      glide();changed();if(!document.getElementById("settings").hidden)renderSettings();if(document.querySelector(".mbox.wel"))welRefresh()}))}
  if(f==="prog"){if(el.value==="STR")delete S.prog;else S.prog=el.value;if(S.spec&&!Object.hasOwn(specsOf(),S.spec))delete S.spec;
    for(const d of allCourses()){const r=S.courses[d.c];if(r&&r.status==="planned"&&r.enroll===1)r.taken=d.s}
    const nm=el.name,id=el.id;queueMicrotask(()=>{if(document.querySelector(".mbox.wel"))welRefresh();if(!document.getElementById("settings").hidden)renderSettings();
      const back=nm?document.querySelector(`input[name="${nm}"]:checked`):document.getElementById(id);if(back)back.focus({preventScroll:true})})}
  else if(f==="spec"){if(el.value)S.spec=el.value;else delete S.spec;
    // a planned course the old specialisation shares with the new one moves to the new one's semester
    for(const d of allCourses())if(d.sp){const r=S.courses[d.c];if(r&&r.status==="planned"&&r.enroll===1)r.taken=d.s}}
  else if(f==="status"){const r=cs(c);logIt({c,f:"status",a:r.status,b:el.value});if(el.value==="failed")r.unfail=PRE[el.id]||preSnap(r);if(el.value==="passed")r.unpass=PRE[el.id]||preSnap(r);delete PRE[el.id];r.status=el.value;delete r.auto;delete r.autoFail}
  else return;
  glide();changed();
});
// re-deal the cards when the window gets wide or narrow enough for a different number of columns,
// otherwise just re-measure the rows, since names wrap differently at another width
if(window.IntersectionObserver)new IntersectionObserver(es=>es.forEach(e=>e.target.classList.toggle("offscreen",!e.isIntersecting))).observe(document.getElementById("summary"));
let semsW=0;
new ResizeObserver(()=>{const w=document.getElementById("sems").clientWidth;if(w===semsW)return;semsW=w;
  if(colsNow&&colCount()!==colsNow)rerender();else alignRows()}).observe(document.getElementById("sems"));
if(document.fonts)document.fonts.ready.then(alignRows);
// the year / semester bar gets its glass only while it is stuck to the top
{let q=false;const stick=()=>{q=false;const p=document.getElementById("picker");if(!p||!p.offsetParent)return;
  p.classList.toggle("stuck",scrollY>0&&p.getBoundingClientRect().top<=parseFloat(getComputedStyle(p).top)+.5)};
  addEventListener("scroll",()=>{if(!q){q=true;requestAnimationFrame(stick)}},{passive:true});addEventListener("resize",stick)}
document.addEventListener("toggle",e=>{if(e.target.classList&&e.target.classList.contains("setfold")&&e.target.open)syncSegs()},true);
// a settings fold and a Version history group slide open and shut (its height grows and shrinks) instead of jumping
document.addEventListener("click",e=>{
  const sm=e.target.closest(".setfold>summary,.loggrp>summary");if(!sm||noMotion())return;
  const d=sm.parentNode;e.preventDefault();if(d.dataset.anim)return;
  const h0=d.offsetHeight,closing=d.open;if(!closing)d.open=true;
  const h1=closing?sm.offsetHeight+d.offsetHeight-d.clientHeight:d.offsetHeight;
  d.dataset.anim=1;d.style.overflow="hidden";d.classList.toggle("shut",closing);
  const a=d.animate([{height:h0+"px"},{height:h1+"px"}],{duration:320,easing:"cubic-bezier(.2,.8,.2,1)"});
  a.onfinish=a.oncancel=()=>{if(closing)d.open=false;d.style.overflow="";d.classList.remove("shut");delete d.dataset.anim};
});
document.addEventListener("toggle",e=>{
  const d=e.target;if(!d.classList||!d.classList.contains("course")||d.closest(".stage"))return;
  // a redraw fires this too, with nothing changed: saving then would bounce between two open tabs (app.js "storage")
  S.open=S.open||{};const k=d.id.slice(2);if(!!S.open[k]!==d.open){if(d.open)S.open[k]=1;else delete S.open[k];localSave()}
  if(d.open)requestAnimationFrame(syncPulses);
},true);
// undo a fail (the card's button, the game-over screen, the red band): back to how the course was before the change that
// failed it; without that record (older data) only the status goes back, and the automatic check leaves it alone until
// the points are changed again
function unfail(c){
  const r=cs(c);
  if(r.unfail){Object.assign(r,JSON.parse(r.unfail));if(r.auto===undefined)delete r.auto;if(r.status==="failed")r.status="enrolled"}
  else{r.status="enrolled";delete r.auto;r.keep=1}
  delete r.unfail;autoStatus(c);if(r.status==="failed"){r.status="enrolled";r.keep=1;delete r.unfail}
  logIt({c,f:"status",a:"failed",b:r.status});
  const d=document.getElementById("c-"+c);if(d&&!noMotion()){const bd=d.querySelector(".cbody");bd.animate([{opacity:1},{opacity:0}],{duration:160,fill:"forwards"}).onfinish=()=>{rerender();const nb=document.querySelector("#c-"+c+" .cbody");if(nb)nb.animate([{opacity:0,transform:"translateY(-6px)"},{opacity:1,transform:"none"}],{duration:300,easing:"cubic-bezier(.2,.8,.2,1)"})}}
  else rerender();
  renderHistory();changed();
}
document.addEventListener("click",e=>{
  // the Hulko mark in the header goes back to the start: out of the version history, and to the top of the page
  if(e.target.closest("[data-home]")){e.preventDefault();
    if(document.getElementById("logview").hidden)scrollTo({top:0,behavior:noMotion()?"instant":"smooth"});else{logBackY=0;closeLog()}
    return}
  if(Date.now()-dragEnded<400&&e.target.closest("details.course>summary")){e.preventDefault();return}
  const sm=e.target.closest("details.course > summary, details.addel > summary, details.addt > summary");
  if(sm){const d=sm.parentElement;
    // the picked course in the Deck / Side pane stays open
    if(d.classList.contains("off")||d.closest(".stage")){e.preventDefault();return}
    if(!d.open){d.classList.remove("closing");d.classList.add("anim");d.addEventListener("animationend",()=>d.classList.remove("anim"),{once:true});
      // opening: grow the card's height smoothly, the mirror of the roll-up below
      if(!noMotion()){
        e.preventDefault();const from=d.offsetHeight;d.open=true;const to=d.offsetHeight;
        d.style.overflow="hidden";
        const ga=d.animate([{height:from+"px"},{height:to+"px"}],{duration:320,easing:"cubic-bezier(.2,.8,.2,1)"});
        const done=()=>{if(!d.classList.contains("closing"))d.style.overflow=""};
        ga.onfinish=done;setTimeout(done,480);
      }
    }
    // closing: play the roll backwards first, then really close
    else if(!noMotion()&&!d.classList.contains("closing")){
      // shut while it still rolls open: the content fades out from where it got to instead of showing in full first
      const bd=d.querySelector(".cbody,.addbody"),op=d.classList.contains("anim")&&bd?+getComputedStyle(bd).opacity:1;
      e.preventDefault();d.classList.remove("anim");const full=d.offsetHeight;d.classList.add("closing");
      const fo=op<1?bd.animate([{opacity:op},{opacity:0}],{duration:300,easing:"cubic-bezier(.4,0,.6,1)",fill:"forwards"}):null;
      // shrink the card's height smoothly too, so the page gets shorter gradually instead of jumping
      const target=sm.offsetHeight+(d.offsetHeight-d.clientHeight);
      d.style.overflow="hidden";
      const ha=d.animate([{height:full+"px"},{height:target+"px"}],{duration:300,easing:"cubic-bezier(.4,0,.2,1)",fill:"forwards"});
      // the roll-out is ended while the card is still open: a shut card's content gets no new styles, so it would keep
      // the roll and the next opening's roll would not start again (the content then shows at once)
      const done=()=>{if(d.classList.contains("closing")){d.classList.remove("closing");bd&&getComputedStyle(bd).animationName;d.open=false;ha.cancel();fo&&fo.cancel();d.style.overflow=""}};
      ha.onfinish=done;setTimeout(done,450);
    }else if(d.classList.contains("closing"))e.preventDefault();
  }
  const b=e.target.closest("button");if(!b)return;
  if(/^g-(en|sk|cs)$/.test(b.id)){S.lang=b.id.slice(2);render();renderGate();localSave();return}
  if(/^lang-(en|sk|cs)$/.test(b.id)){S.lang=b.id.slice(5);rerender();if(!document.getElementById("logview").hidden)renderLog();changed();return}
  if(b.dataset.goto){goTo(b.dataset.goto);return}
  if(b.id==="share-card"){shareCard();return}
  if(b.id==="sync-btn"){closeSettings(true);openSync();return}
  if(b.dataset.jump){const j=b.dataset.jump;if(j==="settings")return openSettings();
    const el=document.getElementById(j),off=j==="sems"?document.getElementById("picker").offsetHeight+12:12;
    scrollTo({top:el.getBoundingClientRect().top+scrollY-off,behavior:noMotion()?"auto":"smooth"});return}
  if(b.dataset.histmore){histN+=50;renderHistory();return}
  // the entry of a course that is failed now stays: the game-over band's "undo the last fail" finds the course by it
  if(b.dataset.histclear){const old=S.log||[];S.log=old.filter(x=>x.f==="status"&&x.b==="failed"&&cs(x.c).status==="failed").slice(-1);renderHistory();changed();
    undoToast(L().histCleared,()=>{S.log=old;renderHistory();changed()});return}
  if(b.dataset.upmore){upAll=!upAll;renderUpNext();return}
  if(b.dataset.crv){S.crView=b.dataset.crv;crMorph(()=>stay("#planbox",renderSide));changed();return}
  if(b.dataset.crstep){const d=+b.dataset.crstep,c=cur(),v=S.crView||"year",ys=slotsShown();
    const i=ys.indexOf(c),j=v==="sem"?i+d:i+2*d;if(j<0||j>=ys.length)return;const kb=document.activeElement===b;S.current=ys[j];crMorph(()=>stay("#planbox",render));changed();
    if(kb){const nb=[...document.querySelectorAll("#planbox [data-crstep]")];(nb.find(x=>x.dataset.crstep===String(d)&&!x.disabled)||nb.find(x=>!x.disabled))?.focus({preventScroll:true})}return}
  if(b.dataset.datesmore){datesAll=!datesAll;renderDates();return}
  if(b.dataset.ics){exportIcs();return}
  if(b.dataset.plan){const [c,i]=b.dataset.plan.split("|"),r=cs(c);if(+i)r.plan=+i;else delete r.plan;rerender();changed();return}
  if(b.dataset.dtedit){if(dtEdit!==b.dataset.dtedit)dtOpen(b.dataset.dtedit);return}
  if(b.dataset.reorder){const key=b.dataset.reorder;delete S.order[key];glide();changed();return}
  if(b.id==="reset-btn"){closeSettings(true);openReset(1);return}
  if(b.id==="exit-btn"){if(S.quickExit)return lockAgain();openReset(fails().over?"overexit":"exit");return}
  if(b.id==="go-band-undo"){const c=lastFailed();if(c)unfail(c);return}
  if(b.id==="go-band-over"){openReset("over");return}
  if(b.id==="wel-replay"){closeSettings(true);openWelcome();return}
  if(b.id==="srch-btn"){openSearch();return}
  if(b.id==="set-btn"){openSettings();return}
  if(b.id==="set-close"){closeSettings();return}
  if(b.id==="bk-save"){saveBackup();return}
  if(b.id==="bk-undo"){undoRestore();return}
  if(b.id==="tr-send"){closeSettings(true);openTransfer(true);return}
  if(b.id==="tr-recv"){closeSettings(true);openTransfer(false);return}
  if(b.id==="bkr-now"){saveBackup().then(renderBkRemind);return}
  if(b.id==="bkr-later"){S.bkSnooze=Date.now();changed();renderBkRemind();return}
  if(b.id==="lay-edit"){enterEdit();return}
  if(b.dataset.layp){setPreset(b.dataset.layp);return}
  if(b.id==="inst-btn"){installApp();return}
  if(b.id==="log-open"){openLog();return}
  if(b.id==="log-back"){closeLog();return}
  if(b.id==="set-btn2"){openSettings();return}
  if(b.dataset.logv!=null){logSel=+b.dataset.logv;renderLog(true);if(innerWidth<760)document.getElementById("logmain").scrollIntoView({behavior:noMotion()?"auto":"smooth",block:"start"});return}
  if(b.id==="ed-done"){exitEdit();return}
  if(b.id==="ed-reset"){S.layout=stdLayout();applyLayout();drawBars();changed();return}
  if(b.dataset.wsw){toggleWin(b.dataset.wsw,b);return}
  if(b.id==="bk-load"){bkMsg("");document.getElementById("bk-file").click();return}
  if(b.dataset.perf){setPerf(b.dataset.perf);return}
  if(b.id==="qx-sw"){S.quickExit=!S.quickExit;if(!S.quickExit)delete S.quickExit;b.setAttribute("aria-checked",String(!!S.quickExit));changed();return}
  if(b.dataset.al){const v=+b.dataset.al;if(v===15)delete S.lockMin;else S.lockMin=v;renderSettings();syncSegs();changed();return}
  if(b.dataset.gm){if(b.dataset.gm==="tap")delete S.opener;else S.opener=b.dataset.gm;renderSettings();syncSegs();changed();return}
  if(b.id==="pc-sw"){S.preciseCd=!S.preciseCd;if(!S.preciseCd)delete S.preciseCd;b.setAttribute("aria-checked",String(!!S.preciseCd));rerender();changed();return}
  if(b.id==="tt-load"){document.getElementById("tt-file").click();return}
  if(b.id==="tt-del"){delete S.tt;renderSettings();rerender();changed();return}
  if(b.id==="dt-sw"){S.noDates=!S.noDates;if(!S.noDates)delete S.noDates;b.setAttribute("aria-checked",String(!S.noDates));rerender();changed();return}
  if(b.dataset.acc){setAcc(b.dataset.acc);return}
  if(b.id==="th-light"||b.id==="th-dark"||b.id==="th-auto"){setTheme(b.id.slice(3));return}
  if(b.dataset.view){S.view=b.dataset.view;glideWins([winEl("summary")],()=>stay("#summary",render));changed();return}
  // another course view: the courses fade in at their new height (the windows below just follow) and the page stays put;
  // in Deck / Side the picked tile comes into view, and from deep in a long Grid the page glides up to the new view
  if(b.dataset.cv){if(b.dataset.cv===(S.cview||"grid"))return;if(b.dataset.cv==="grid")delete S.cview;else S.cview=b.dataset.cv;
    glideWins([document.getElementById("sems")],()=>stay("#sems",rerender));pickShow();changed();return}
  if(b.dataset.cside){if(b.dataset.cside===(S.cside||"l"))return;if(b.dataset.cside==="r")S.cside="r";else delete S.cside;toSide();changed();return}
  if(b.dataset.pick){pickTo(b.dataset.pick,document.activeElement===b);return}
  if(b.dataset.year||b.dataset.half){const c=cur();toSlot((b.dataset.year||c[0])+(b.dataset.half||c[1]));return}
  // retake keeps a copy of the first attempt, so "Undo" (toast now, or the button on the moved card later) can put it back
  if(b.dataset.retake){const c=b.dataset.retake,r=cs(c);r.prev={taken:r.taken,status:r.status,auto:r.auto,pts:r.pts,extra:r.extra,exam:r.exam,examDate:r.examDate,due:r.due,plan:r.plan,reg:r.reg};
    logIt({c,f:"retake",b:SLOTS[SLOTS.indexOf(r.taken)+2]});
    r.taken=SLOTS[SLOTS.indexOf(r.taken)+2];r.enroll=2;r.status="planned";r.exam=["","",""];r.examDate=["","",""];r.pts={};r.extra=[];r.due={};delete r.auto;delete r.plan;delete r.reg;glide(c);changed();
    undoToast(L().movedTo(c,slotName(r.taken)),()=>unretake(c,false));return}
  if(b.dataset.unretake){unretake(b.dataset.unretake,true);return}
  if(b.dataset.isimp){openImport(b.dataset.isimp);return}
  if(b.dataset.add){const c=b.dataset.add,n=document.getElementById("an-"+c).value.trim(),m=num(document.getElementById("am-"+c).value);if(!n)return document.getElementById("an-"+c).focus();
    cs(c).extra.push({id:"x"+Date.now().toString(36),n,max:m==null?"":m,val:""});logIt({c,f:"additem",n});rerender();changed();return}
  if(b.dataset.del){const r=cs(b.dataset.del),x=r.extra.find(x=>x.id===b.dataset.k);if(x)logIt({c:b.dataset.del,f:"delitem",n:x.n});r.extra=r.extra.filter(x=>x.id!==b.dataset.k);rerender();changed();return}
  if(b.dataset.addopt){const s=b.dataset.addopt,v=b.dataset.c;if(!v)return;
    if(addOptional(v,s)){const r=cs(v);r.status=s===cur()?"enrolled":"planned";S.open=S.open||{};S.open[v]=1;logIt({c:v,f:"addc"})}glide();changed();return}
  if(b.dataset.addel){const s=b.dataset.addel,g=id=>document.getElementById(id);
    const c=g("el-c-"+s).value.trim().toUpperCase(),n=g("el-n-"+s).value.trim(),cr=parseInt(g("el-cr-"+s).value,10),t=g("el-t-"+s).value;
    if(!CODE.test(c)||c in {}||allCourses().some(x=>x.c===c))return g("el-c-"+s).focus(); if(!(cr>0))return g("el-cr-"+s).focus();
    S.electives.push({c,en:n||c,sk:n||c,cr,t,s,g:"E"});logIt({c,f:"addc"});const r=cs(c);r.taken=s;r.status=s===cur()?"enrolled":"planned";S.open=S.open||{};S.open[c]=1;rerender();changed();return}
  if(b.dataset.unfail){unfail(b.dataset.unfail);return}
  // undo a pass: back to how the course was before; if the points still pass it, it stays open until they change
  if(b.dataset.unpass){const c=b.dataset.unpass,r=cs(c);
    if(r.unpass){Object.assign(r,JSON.parse(r.unpass));if(r.auto===undefined)delete r.auto}
    if(r.status==="passed")r.status="enrolled";
    delete r.unpass;autoStatus(c);if(r.status==="passed"){r.status="enrolled";delete r.auto;r.keep=1}
    logIt({c,f:"status",a:"passed",b:r.status});
    const d=document.getElementById("c-"+c);if(d&&!noMotion()){const bd=d.querySelector(".cbody");bd.animate([{opacity:1},{opacity:0}],{duration:160,fill:"forwards"}).onfinish=()=>{rerender();const nb=document.querySelector("#c-"+c+" .cbody");if(nb)nb.animate([{opacity:0,transform:"translateY(-6px)"},{opacity:1,transform:"none"}],{duration:300,easing:"cubic-bezier(.2,.8,.2,1)"})}}
    else rerender();
    renderHistory();changed();return}
  if(b.dataset.rmel){const c=b.dataset.rmel;logIt({c,f:"rmc"});S.electives=S.electives.filter(x=>x.c!==c);delete S.courses[c];glide(c);changed();return}
});

// older saved data is brought up to date: run on start and after loading a backup
function migrate(){
  // optional courses now live in S.electives: move ISM, the old English / technical picks and own electives there
  if(!S.optV2){
    if(!S.electives.some(e=>e.c==="ISM")){const had=S.courses.ISM;addOptional("ISM",had?had.taken:"1W");if(!had)cs("ISM").status="enrolled"}
    for(const k of ["pva","pvt"])if(S[k]){const r=S.courses[S[k]];addOptional(S[k],r?r.taken:cur())}
    S.pva=S.pvt="";
    S.electives.forEach(e=>{if(!e.en){e.en=e.sk=e.n;e.g=e.g||"E"}});
    S.optV2=1;
  }
  // IDM changed from one 20-point row to 5 tests: drop the old total, move self-added "Test N" rows into the new slots
  if(!S.idm5&&S.courses.IDM){const r=S.courses.IDM;
    if(num(r.pts.p0)>4)delete r.pts.p0;
    r.extra=r.extra.filter(x=>{const m=/^(test|písomka)\s*([1-5])$/i.exec(x.n.trim());if(!m)return true;r.pts["p"+(m[2]-1)]=x.val;delete r.pts[x.id];return false});
  }
  S.idm5=1;
  // a course passed on its points keeps that status when its credit starts needing a board point (ILG and IDM in 4.8,
  // no longer since 5.0; ISM since 5.0), otherwise autoStatus would set it back to enrolled
  if(!S.board1){for(const c of ["ILG","IDM"])if(S.courses[c]&&S.courses[c].status==="passed")delete S.courses[c].auto;S.board1=1}
  if(!S.board2){const r=S.courses.ISM;if(r&&r.status==="passed")delete r.auto;S.board2=1}
  // Milestones became an opt-in window: switch it off once for everyone, after that it stays as the user sets it
  if(!S.msOpt){if(S.layout&&S.layout.off)delete S.layout.off.ms;S.msOpt=1}
  // Up next became opt-in once Dates arrived (both listed the same deadlines): off once for everyone, then as the user sets it
  if(!S.upOpt){if(S.layout&&S.layout.off)delete S.layout.off.upnext;S.upOpt=1}
  // 5.0 puts Courses first: once, for a layout still in the old default order (one arranged by hand stays as it is)
  if(!S.lay5){const o=S.layout&&S.layout.order;if(o&&o.join()===WINS_OLD.filter(w=>o.includes(w)).join())S.layout.order=WINS.slice();S.lay5=1}
}

// the page behind a pop-up stays put: <html> gets .locked while settings, a dialog or the game-over screen is open
{const lockNow=()=>document.documentElement.classList.toggle("locked",!document.getElementById("settings").hidden||!!document.querySelector("#modal,.gameover"));
  new MutationObserver(lockNow).observe(document.body,{childList:true});
  new MutationObserver(lockNow).observe(document.getElementById("settings"),{attributes:true,attributeFilter:["hidden"]})}
// the public site counts each browser once: it makes a random id, keeps it with its own settings (a reset keeps it)
// and sends only that id to /api/users, which answers how many there are; the footer then says "Used by N students".
// Inside Claude, from a file, or if the request fails, nothing is sent and nothing is shown
let userCount=0;const UID_KEY="fit-uid";
async function countUsers(){
  if(window.claude||!/^https?:$/.test(location.protocol))return;
  let id=null;
  try{id=localStorage.getItem(UID_KEY);if(!id&&crypto.randomUUID){id=crypto.randomUUID();localStorage.setItem(UID_KEY,id)}}catch(e){id=null}
  try{
    const r=await fetch("api/users",id?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({id})}:{cache:"no-store"});
    const n=r.ok&&r.headers.get("content-type")?.includes("json")?(await r.json()).count:0;
    // only the footer line is drawn (render does the same later), so focus and a half-typed entry stay
    if(Number.isInteger(n)&&n>0){userCount=n;document.querySelector("#foot-txt .appver")?.insertAdjacentHTML("beforebegin",`<p class="users" id="users">${L().usersL(n)}</p>`)}
  }catch(e){}
}
/* ---------- Boot ---------- */
// the test site marks itself, so its tab and pages can't be mistaken for hulko.xyz
if(location.hostname.startsWith("beta.")){document.title="Hulko Beta";
  document.querySelectorAll("h1").forEach(h=>{if(h.textContent.trim()==="Hulko")h.insertAdjacentHTML("afterend",'<span class="betatag">BETA</span>')})}
(async function boot(){
  let server=null;
  // the saved data inside Claude (the artifact's data/state.json); the public site has no such file, so it doesn't wait for one
  if(window.claude)try{const r=await fetch("data/state.json",{cache:"no-store"});if(r.ok)server=await r.json()}catch(e){}
  const local=localLoad();
  const serverHasData=server&&server.courses&&Object.keys(server.courses).length;
  load(serverHasData?server:(local&&local.s)||server||null);
  // a brand-new user starts with no optional courses (ISM is only added when moving old saves)
  const isNew=!serverHasData&&!(local&&local.s);
  if(isNew){S.optV2=1;S.layout=stdLayout()}
  // the welcome cards are for first-time visitors; anyone who already has data has seen the tracker
  if(S.welcomed==null)S.welcomed=isNew?0:1;
  migrate();
  if(!S.since)S.since=Date.now();
  // data from another device, opened from its QR code (#import=…): the part after # never reaches a server
  const hm=/^#import=(FSI[01]\.[A-Za-z0-9_-]+)$/.exec(location.hash);
  if(hm){pendingCode=hm[1];try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
  const hs=/^#sync=(HKS1\.[A-Za-z0-9_-]{43})$/.exec(location.hash);
  if(hs){pendingSync=hs[1];try{history.replaceState(null,"",location.pathname+location.search)}catch(e){}}
  showGate();
  allCourses().forEach(d=>autoStatus(d.c));
  render();msReady=true;countUsers();syncPull();verBoot();
  setChip("saved",L().local);
  try{
    if(window.claude&&window.claude.use){
      artifact=await window.claude.use("artifact");
      if(artifact){setChip("saved",L().saved)}
      downloads=await window.claude.use("downloads");
    }
    renderBkRemind();
  }catch(e){artifact=null}
})();
