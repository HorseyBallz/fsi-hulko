/* ---------- Fun mode: goofy animations, a rubber-duck cursor and, where the site has them (the beta), songs ("Claude's Plan",
   "Pirate Token") with their lyrics on the sides and the page moving to the beat ---------- */
// fun/songs.json (made by media/make-songs.js) and the mp3s are copied in by beta-deploy.sh only; elsewhere the request 404s
// and fun mode stays silent. The song picked last (⏭) is kept per device
const SONG_KEY="fit-song";
let songs=[],song=null,songTry=null,audio=null,funRaf=0,beatI=0,dropI=0,lineI=-1,lyrSide=0,lyrP=null,wordI=-1,rainOn=false;
const funSong=()=>songTry||(songTry=fetch("fun/songs.json").then(r=>r.ok?r.json():null).then(j=>{
  songs=(Array.isArray(j)?j:[]).filter(s=>s&&typeof s.src==="string"&&Array.isArray(s.beats)&&Array.isArray(s.lines));
  let k=-1;try{k=songs.findIndex(s=>s.id===localStorage.getItem(SONG_KEY))}catch(e){}
  song=songs[Math.max(k,0)]||null}).catch(()=>null));
function setFun(on){
  funOn=on;try{on?localStorage.setItem(FUN_KEY,"1"):localStorage.removeItem(FUN_KEY)}catch(e){}
  funAttrs();
  if(funHas("music"))funStart(true);else funStop();
  rerender();
}
// one part on or off (Settings → Fun mode): music (the song, its lyrics and terminal), cursor, anim, race
function setFunPart(p,on){
  funOff=funOff.filter(x=>x!==p);if(!on)funOff.push(p);
  // kept even when empty (every part on): a missing key means none picked yet, all off (core.js)
  try{localStorage.setItem(FUN_OFF,funOff.join(" "))}catch(e){}
  funAttrs();
  if(p==="music")funHas("music")?funStart(true):funStop();
  if(p==="anim"||p==="race")rerender();
}
// the player: a small chip with play / pause; turning fun mode on is a click, so the song may start right away; after a
// reload the browser wants a click first, so it waits on the chip
async function funStart(play){
  await funSong();if(!funHas("music")||!song)return;
  document.documentElement.setAttribute("data-song",song.id||"");
  // a song that ends hands over to the next one (or starts again when there is only one)
  if(!audio){audio=new Audio(song.src);audio.preload="auto";audio.addEventListener("ended",funNext)}
  let p=document.getElementById("funplay");
  if(!p){p=document.createElement("div");p.id="funplay";p.className="funplay";
    p.innerHTML=`<button type="button" id="fun-pp" class="funpp" aria-label="Play"></button><span class="funt"><b>${esc(song.title)}</b><i><u id="fun-pos"></u></i></span>${songs.length>1?
      `<button type="button" id="fun-nx" class="funnx"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 5.5v13l9.5-6.5zM16.5 5.5h2.5v13h-2.5z" fill="currentColor"/></svg></button>`:""}`;
    document.body.append(p);funTok();
    for(const s of ["l","r","b"]){const d=document.createElement("div");d.className="lyr "+s;d.setAttribute("aria-hidden","true");document.body.append(d)}
    const sh=document.createElement("div");sh.className="funsh";sh.setAttribute("aria-hidden","true");document.body.append(sh);
    audio.addEventListener("play",funPaint);audio.addEventListener("pause",funPaint);
  }
  funPaint();
  if(play)audio.play().catch(()=>{});
  cancelAnimationFrame(funRaf);funRaf=requestAnimationFrame(funTick);
}
function funStop(){
  cancelAnimationFrame(funRaf);if(audio)audio.pause();const r=document.documentElement;r.removeAttribute("data-song");r.removeAttribute("data-rain");rainOn=false;
  document.querySelectorAll("#funplay,.lyr,.funsh,.funtok,.funrain").forEach(x=>x.remove());
}
function funPaint(){
  const b=document.getElementById("fun-pp");if(!b||!audio)return;const t=S?L():T.en,on=!audio.paused;
  b.classList.toggle("on",on);b.setAttribute("aria-label",on?t.funPause:t.funPlay);b.title=on?t.funPause:t.funPlay;
  const n=document.getElementById("fun-nx");if(n){n.setAttribute("aria-label",t.funNext);n.title=t.funNext}
}
// ⏭ or a song's end: the next song starts at once (both come from a click or a song that was playing)
function funNext(){
  song=songs[(songs.indexOf(song)+1)%songs.length];try{localStorage.setItem(SONG_KEY,song.id)}catch(e){}
  audio.src=song.src;beatI=dropI=0;lineI=wordI=-1;lyrP=null;
  document.documentElement.setAttribute("data-song",song.id||"");
  const b=document.querySelector("#funplay .funt b");if(b)b.textContent=song.title;
  document.querySelectorAll(".lyr p").forEach(p=>p.remove());const sh=document.querySelector(".funsh");if(sh)sh.classList.remove("in");
  funTok();audio.play().catch(()=>{});
}
// a song with a token (Pirate Token): the coin in the bottom-right corner with six small ones circling it, and the coins
// that rain down through its choruses (data-rain); without motion only the still coin stays (fun.css)
function funTok(){
  document.querySelectorAll(".funtok,.funrain").forEach(x=>x.remove());document.documentElement.removeAttribute("data-rain");rainOn=false;
  if(!song||!song.token)return;const src=esc(song.token),f=(a,b)=>(a+Math.random()*(b-a)).toFixed(1);
  document.body.insertAdjacentHTML("beforeend",`<div class="funtok" aria-hidden="true"><img class="main" src="${src}" alt=""><span class="orbs">${
    Array.from({length:6},(_,k)=>`<img src="${src}" alt="" style="animation-delay:-${k}s">`).join("")}</span></div><div class="funrain" aria-hidden="true">${
    Array.from({length:16},()=>`<img src="${src}" alt="" style="left:${f(0,96)}%;width:${f(20,40)}px;animation-duration:${f(3,6)}s;animation-delay:-${f(0,6)}s">`).join("")}</div>`);
}
// a gold ring from the coin (every other beat; two big ones when it spins)
function funRing(big){
  const k=document.querySelector(".funtok");if(!k)return;const i=document.createElement("i");i.className="ring";k.append(i);
  i.animate([{transform:"scale(.7)",opacity:.9},{transform:`scale(${big?2.6:1.7})`,opacity:0}],{duration:big?700:520,easing:"cubic-bezier(.2,.8,.2,1)"}).onfinish=()=>i.remove();
}
// every "Pirate token": the coin pops and makes a full turn
function funSpin(){
  const m=document.querySelector(".funtok .main");if(!m||noMotion())return;
  m.animate([{transform:"none"},{transform:"rotate(200deg) scale(1.4)",offset:.45},{transform:"rotate(360deg)"}],{duration:800,easing:"cubic-bezier(.2,.8,.2,1)"});
  funRing(true);setTimeout(()=>funRing(true),130);
}
// every frame while fun mode is on: the beat bob (every other beat, the song's half-time feel), the drops, the lyric lines
function funTick(){
  funRaf=requestAnimationFrame(funTick);if(!audio||!song)return;
  const t=audio.currentTime,pos=document.getElementById("fun-pos");if(pos)pos.style.width=(t/(song.dur||audio.duration||1)*100)+"%";
  const rain=!audio.paused&&(song.rain||[]).some(([a,b])=>t>=a&&t<b);if(rain!==rainOn){rainOn=rain;document.documentElement.toggleAttribute("data-rain",rain)}
  if(audio.paused)return;
  const B=song.beats;if(beatI>0&&B[beatI-1]>t+.3)beatI=0,dropI=0,lineI=-1;
  // beats skipped by a jump ahead (or a tab in the background) are passed over, not played all at once
  while(beatI<B.length&&B[beatI]<=t){if(beatI%2===0&&t-B[beatI]<.3)funBeat();beatI++}
  const D=song.drops||[];while(dropI<D.length&&D[dropI]<=t){if(t-D[dropI]<.3)funDrop();dropI++}
  const Ls=song.lines;let i=lineI;while(i+1<Ls.length&&Ls[i+1].t<=t)i++;
  if(i!==lineI){lineI=i;if(i>=0&&t<Ls[i].e)funLine(Ls[i])}
  if(lineI>=0&&t>=Ls[lineI].e)document.querySelectorAll(".lyr p:not(.out)").forEach(p=>p.classList.add("out"));
  // a line with its own word times lights the word being sung
  else if(lyrP&&lyrP.classList.contains("w")){const w=Ls[lineI].w;let k=0;while(k+1<w.length&&w[k+1]<=t)k++;
    if(k!==wordI){wordI=k;[...lyrP.children].forEach((s,j)=>s.classList.toggle("on",j===k))}}
}
function funBeat(){
  if(noMotion())return;const r=document.documentElement;r.classList.remove("bt");void r.offsetWidth;r.classList.add("bt");
  const k=document.querySelector(".funtok");if(k){k.animate([{transform:"scale(1.12)"},{transform:"none"}],{duration:280,easing:"cubic-bezier(.2,.8,.2,1)"});funRing()}
}
function funDrop(){
  if(noMotion()||!funFx())return;
  // the page on screen, not body: a transform on body would move everything fixed (player, lyrics, toasts, dialogs) with the scroll
  (document.querySelector("#app:not([hidden]),#logview:not([hidden]),#gate:not([hidden])")||document.body).animate([{transform:"none"},{transform:"translate(-6px,3px) rotate(-.4deg)"},{transform:"translate(5px,-4px) rotate(.4deg)"},{transform:"translate(-3px,2px)"},{transform:"none"}],{duration:420,easing:"ease-out"});
  const s=document.getElementById("summary");if(s)burst(s);
}
// a lyric line: on wide screens it takes the next side (left, right, left …), on narrow ones the band at the bottom; its
// words pop in one after another across the time the line is sung
function funLine(l){
  const wide=innerWidth>=1240,box=document.querySelector(".lyr."+(wide?(lyrSide++%2?"r":"l"):"b"));if(!box)return;
  box.querySelectorAll("p").forEach(p=>p.classList.add("out"));setTimeout(()=>box.querySelectorAll("p.out").forEach(p=>p.remove()),500);
  const ws=l.x.split(" "),step=Math.min(.32,Math.max(.08,(l.e-l.t)*.6/ws.length)),p=document.createElement("p");
  // with word times (Pirate Token) each word comes in when it is sung, in one of four ways (fly, slam, drop, spin)
  const wt=Array.isArray(l.w)&&l.w.length===ws.length?l.w:null;p.classList.toggle("w",!!wt);p.classList.toggle("big",!!l.big);
  p.innerHTML=ws.map((w,i)=>`<span${wt?` class="k${(i+lineI)%4}"`:""} style="animation-delay:${(wt?Math.max(0,wt[i]-l.t):i*step).toFixed(2)}s">${esc(w)}</span>`).join(" ");box.append(p);
  lyrP=p;wordI=-1;
  if(l.big)funSpin();
  if(l.sh)funShell(l.sh);
}
// a coding line gets a tiny terminal that types the joke out
function funShell([cmd,ans]){
  const sh=document.querySelector(".funsh");if(!sh)return;
  sh.innerHTML=`<p><b>$</b> <span class="cmd"></span><i class="cur"></i></p><p class="ans"></p>`;sh.classList.add("in");
  const c=sh.querySelector(".cmd"),a=sh.querySelector(".ans");let k=0;
  const type=()=>{if(!sh.isConnected)return;c.textContent=cmd.slice(0,++k);if(k<cmd.length)setTimeout(type,noMotion()?0:38);else setTimeout(()=>{a.textContent=ans;a.classList.add("ok",ans.startsWith("✗")?"no":"yes")},250)};
  type();clearTimeout(sh._t);sh._t=setTimeout(()=>sh.classList.remove("in"),4200);
}
document.addEventListener("click",e=>{
  if(e.target.closest("#fun-pp")&&audio){audio.paused?audio.play().catch(()=>{}):audio.pause();return}
  if(e.target.closest("#fun-nx")&&audio){funNext();return}
  if(e.target.closest("#fun-sw")){setFun(!fun());renderSettings()}
  const ps=e.target.closest("[data-funp]");if(ps&&fun()){setFunPart(ps.dataset.funp,!funHas(ps.dataset.funp));renderSettings()}
});
// the beta's song waits for a click after a reload (browsers don't start sound on their own)
if(funHas("music"))funStart(false);
