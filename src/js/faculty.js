/* ---------- FSI: the texts that differ from the FIT tracker (loaded after strings.js and strings.cs.js) ----------
   Rules and numbers come from core.js; FSI directive 1/2026 art. 8(6): 2 second resits a year, unused ones carry over.
   Rules and numbers come from core.js (sem1(), total(), YEAR_MIN, YEAR_MAX, the PV groups); keep the two in step.
   Texts that name the programme or its numbers are getters at the end, so they follow the programme picked */
Object.assign(T.en,{
  gateNote:"Unofficial student tool. Not made or run by VUT or FSI.",
  logoAlt:"Brno University of Technology, Faculty of Mechanical Engineering",
  noteY:`Every year needs ${YEAR_MIN} credits, ${YEAR_MIN-10} of them from compulsory or PV courses. Winter and summer count together.`,
  rCompS:a=>`all of ${a} must be passed`,rCompNo:"pick your specialisation in Settings",rCompAll:"all must be passed",
  rPv:"PV groups",rPvS:l=>`one course of each: ${l}`,
  pvG:n=>`PV group ${n}`,pvNeed:l=>`pick one of ${l}`,pvNeedKr:(n,l)=>`${n} credits from ${l}`,
  progLbl:"Programme",progD:"Your bachelor's programme at FSI.",rOptNeed:(n,p)=>`${n} credits needed beyond compulsory and PV courses${p?` · ${p} in your plan`:""}`,
  grpT:"Compulsory electives (PV) · one course of each group",kind:{E:"optional",A:"English",T:"PV"},
  specLbl:"Specialisation",specNone:"Not picked yet",specNoneW:"Not yet: I'm in the 1st year",specNote:y=>`Year ${y}'s compulsory courses depend on your specialisation.`,specPickB:"Pick specialisation",
  goBand:"A compulsory course failed on its repeated enrolment. This is your final data; exit or start over to begin a new study.",
  goBody:"A compulsory course failed on its repeated enrolment: it can be enrolled again only once, so under the VUT rules your studies end here. If it was a mistake, undo it.",
  crOver:"<b>Repeated course failed:</b> under the VUT rules you can't continue your studies.",
  budget:(n,c)=>`<b>Resit budget:</b> ${n} exam term${n===1?"":"s"} left in ${c} course${c===1?"":"s"} · FSI allows 2 second resits a year (unused ones carry over)`,
  crSemNote:y=>`This semester counts toward year ${y}'s minimum of ${YEAR_MIN} credits.`,
  cr65:n=>`<b>${n} credits enrolled:</b> FSI allows at most ${YEAR_MAX} a year.`,
  endH:"Before the state exam",endFrom:"FSI announces the thesis and state exam dates in Studis.",
  y65:(y,n)=>`Year ${y}: ${n}/${YEAR_MAX} credits`,over65:`over ${YEAR_MAX}`,
});
T.en.wel=[["Welcome to Hulko","A tracker for FSI bachelor's students: your points, course credits, exams and credits in one place. Is this your first time here?"],T.en.wel[1],["Your programme","Pick your bachelor's programme and, if it has them, your specialisation. You can change both any time in Settings."],...T.en.wel.slice(2)];
Object.assign(T.sk,{
  gateNote:"Neoficiálny študentský nástroj. Nevytvorilo ani neprevádzkuje VUT ani FSI.",
  logoAlt:"Vysoké učení technické v Brně, Fakulta strojního inženýrství",
  noteY:`Každý ročník potrebuje ${YEAR_MIN} kreditov, z toho ${YEAR_MIN-10} z povinných alebo PV predmetov. Zimný a letný semester sa sčítavajú.`,
  rCompS:a=>`treba splniť všetky predmety ${a}`,rCompNo:"vyber si špecializáciu v Nastaveniach",rCompAll:"treba splniť všetky",
  rPv:"PV skupiny",rPvS:l=>`jeden predmet z každej: ${l}`,
  pvG:n=>`PV skupina ${n}`,pvNeed:l=>`vyber jeden z ${l}`,pvNeedKr:(n,l)=>`${n} kreditov z ${l}`,
  progLbl:"Študijný program",progD:"Tvoj bakalársky program na FSI.",rOptNeed:(n,p)=>`treba ${n} kreditov nad povinné a PV predmety${p?` · ${p} v pláne`:""}`,
  grpT:"Povinne voliteľné (PV) · jeden predmet z každej skupiny",kind:{E:"voliteľný",A:"angličtina",T:"PV"},
  specLbl:"Špecializácia",specNone:"Ešte nevybraná",specNoneW:"Ešte nie: som v 1. ročníku",specNote:y=>`Povinné predmety ${y}. ročníka závisia od tvojej špecializácie.`,specPickB:"Vybrať špecializáciu",
  goBand:"Povinný predmet neúspešný pri opakovanom zápise. Toto sú tvoje konečné údaje; odíď alebo začni odznova a začneš nové štúdium.",
  goBody:"Povinný predmet neúspešný pri opakovanom zápise: znova sa dá zapísať len raz, takže podľa pravidiel VUT sa tu tvoje štúdium končí. Ak to bol omyl, vráť to.",
  crOver:"<b>Opakovaný predmet neúspešný:</b> podľa pravidiel VUT v štúdiu nemôžeš pokračovať.",
  budget:(n,c)=>`<b>Rezerva termínov:</b> zostávajúce termíny skúšok: ${n} (predmety: ${c}) · FSI dovoľuje 2 druhé opravné termíny za rok (nevyužité sa prenášajú)`,
  crSemNote:y=>`Tento semester sa počíta do minima ${YEAR_MIN} kreditov za ${y}. ročník.`,
  cr65:n=>`<b>${n} zapísaných kreditov:</b> FSI dovoľuje najviac ${YEAR_MAX} za rok.`,
  endH:"Pred štátnicou",endFrom:"Termíny bakalárky a štátnice FSI oznamuje v Studise.",
  y65:(y,n)=>`${y}. ročník: ${n}/${YEAR_MAX} kreditov`,over65:`nad ${YEAR_MAX}`,
});
T.sk.wel=[["Vitaj v Hulkovi","Tracker pre bakalárskych študentov FSI: body, zápočty, skúšky a kredity na jednom mieste. Si tu prvýkrát?"],T.sk.wel[1],["Tvoj program","Vyber si bakalársky program a, ak ich má, špecializáciu. Oboje zmeníš kedykoľvek v Nastaveniach."],...T.sk.wel.slice(2)];
Object.assign(T.cs,{
  gateNote:"Neoficiální studentský nástroj. Nevytvořilo ani neprovozuje VUT ani FSI.",
  logoAlt:"Vysoké učení technické v Brně, Fakulta strojního inženýrství",
  noteY:`Každý ročník potřebuje ${YEAR_MIN} kreditů, z toho ${YEAR_MIN-10} z povinných nebo PV předmětů. Zimní a letní semestr se sčítají.`,
  rCompS:a=>`je třeba splnit všechny předměty ${a}`,rCompNo:"vyber si specializaci v Nastavení",rCompAll:"je třeba splnit všechny",
  rPv:"PV skupiny",rPvS:l=>`jeden předmět z každé: ${l}`,
  pvG:n=>`PV skupina ${n}`,pvNeed:l=>`vyber jeden z ${l}`,pvNeedKr:(n,l)=>`${n} kreditů z ${l}`,
  progLbl:"Studijní program",progD:"Tvůj bakalářský program na FSI.",rOptNeed:(n,p)=>`je třeba ${n} kreditů nad povinné a PV předměty${p?` · ${p} v plánu`:""}`,
  grpT:"Povinně volitelné (PV) · jeden předmět z každé skupiny",kind:{E:"volitelný",A:"angličtina",T:"PV"},
  specLbl:"Specializace",specNone:"Ještě nevybraná",specNoneW:"Ještě ne: jsem v 1. ročníku",specNote:y=>`Povinné předměty ${y}. ročníku závisí na tvé specializaci.`,specPickB:"Vybrat specializaci",
  goBand:"Povinný předmět neúspěšný při opakovaném zápisu. Tohle jsou tvoje konečné údaje; odejdi nebo začni znovu a začneš nové studium.",
  goBody:"Povinný předmět neúspěšný při opakovaném zápisu: znovu se dá zapsat jen jednou, takže podle pravidel VUT tady tvoje studium končí. Pokud to byl omyl, vrať to.",
  crOver:"<b>Opakovaný předmět neúspěšný:</b> podle pravidel VUT ve studiu nemůžeš pokračovat.",
  budget:(n,c)=>`<b>Rezerva termínů:</b> zbývající termíny zkoušek: ${n} (předměty: ${c}) · FSI dovoluje 2 druhé opravné termíny za rok (nevyužité se přenášejí)`,
  crSemNote:y=>`Tento semestr se počítá do minima ${YEAR_MIN} kreditů za ${y}. ročník.`,
  cr65:n=>`<b>${n} zapsaných kreditů:</b> FSI dovoluje nejvýše ${YEAR_MAX} za rok.`,
  endH:"Před státnicí",endFrom:"Termíny bakalářky a státnice FSI oznamuje ve Studisu.",
  y65:(y,n)=>`${y}. ročník: ${n}/${YEAR_MAX} kreditů`,over65:`nad ${YEAR_MAX}`,
});
T.cs.wel=[["Vítej v Hulkovi","Tracker pro bakalářské studenty FSI: body, zápočty, zkoušky a kredity na jednom místě. Jsi tu poprvé?"],T.cs.wel[1],["Tvůj program","Vyber si bakalářský program a, pokud je má, specializaci. Obojí změníš kdykoli v Nastavení."],...T.cs.wel.slice(2)];
/* ---------- texts that follow the programme picked (core.js PROGS): getters, read each time they are shown ---------- */
{
  const PN=()=>PG().n[LI()],A=()=>PG().a,TT=()=>total(),H=()=>total()/2;
  // Slovak "zo 180" / "z 240", Czech "ze 180" / "z 240": the long form before a number read with sto…
  const zo=(l,n)=>String(n).length===3&&String(n)[0]==="1"?{sk:"zo",cs:"ze"}[l]:"z";
  const get=(o,k,f)=>Object.defineProperty(o,k,{get:f,configurable:true,enumerable:true});
  const X={
    en:{sub:()=>`Study index · ${PN()} · ${A()}`,cardSub:()=>`${PN()} · bachelor's · FSI VUT`,ttNone:()=>`No lessons of ${A()} courses found in that file.`,
      note1S:()=>`Year 1 needs ${YEAR_MIN} credits in total, ${YEAR_MIN-10} of them from compulsory courses. The winter semester alone needs ${sem1()}.`,
      specD:()=>prog()==="STR"?"Years 2 and 3 follow it. The 1st year is the same for everyone.":"Your courses follow it.",
      of:()=>`of ${TT()} credits`},
    sk:{sub:()=>`Študijný index · ${PN()} · ${A()}`,cardSub:()=>`${PN()} · bakalárske štúdium · FSI VUT`,ttNone:()=>`V súbore sa nenašli hodiny predmetov ${A()}.`,
      note1S:()=>`V 1. ročníku treba spolu ${YEAR_MIN} kreditov, z toho ${YEAR_MIN-10} z povinných predmetov. Samotný zimný semester potrebuje ${sem1()}.`,
      specD:()=>prog()==="STR"?"Riadi sa ňou 2. a 3. ročník. 1. ročník je pre všetkých rovnaký.":"Riadia sa ňou tvoje predmety.",
      of:()=>`${zo("sk",TT())} ${TT()} kreditov`},
    cs:{sub:()=>`Studijní index · ${PN()} · ${A()}`,cardSub:()=>`${PN()} · bakalářské studium · FSI VUT`,ttNone:()=>`V souboru se nenašly hodiny předmětů ${A()}.`,
      note1S:()=>`V 1. ročníku je třeba celkem ${YEAR_MIN} kreditů, z toho ${YEAR_MIN-10} z povinných předmětů. Samotný zimní semestr potřebuje ${sem1()}.`,
      specD:()=>prog()==="STR"?"Řídí se jí 2. a 3. ročník. 1. ročník je pro všechny stejný.":"Řídí se jí tvoje předměty.",
      of:()=>`${zo("cs",TT())} ${TT()} kreditů`}};
  X.en.rPvNone=()=>hasSpecs()?"none in your specialisation":"none in your programme";
  X.sk.rPvNone=()=>hasSpecs()?"tvoja špecializácia žiadne nemá":"tvoj program žiadne nemá";
  X.cs.rPvNone=()=>hasSpecs()?"tvoje specializace žádné nemá":"tvůj program žádné nemá";
  for(const l in X)for(const k in X[l])get(T[l],k,X[l][k]);
  Object.assign(T.en,{crAll:(p,n)=>`${p} / ${TT()} credits passed · ${n} in your plan`,cardOf:n=>`${n} of ${TT()} credits`,rdCr:n=>`Credits ${n}/${TT()}`,
    rOptS:n=>`not needed: compulsory and PV courses make ${TT()}${n?` · ${n} in your plan`:""}`});
  Object.assign(T.sk,{crAll:(p,n)=>`${p} / ${TT()} kreditov získaných · ${n} v pláne`,cardOf:n=>`${n} ${zo("sk",TT())} ${TT()} kreditov`,rdCr:n=>`Kredity ${n}/${TT()}`,
    rOptS:n=>`netreba: povinné a PV predmety dajú ${TT()}${n?` · ${n} v pláne`:""}`});
  Object.assign(T.cs,{crAll:(p,n)=>`${p} / ${TT()} kreditů získáno · ${n} v plánu`,cardOf:n=>`${n} ${zo("cs",TT())} ${TT()} kreditů`,rdCr:n=>`Kredity ${n}/${TT()}`,
    rOptS:n=>`netřeba: povinné a PV předměty dají ${TT()}${n?` · ${n} v plánu`:""}`});
  // the badges for half and all of the credits; each language gets its own copy (T.cs started as a copy of T.sk)
  const MS={en:[h=>`Halfway · ${h} credits`,a=>`All ${a} credits`,h=>`Pass ${h} credits`,a=>`Pass ${a} credits`],
    sk:[h=>`Polovica · ${h} kreditov`,a=>`Všetkých ${a} kreditov`,h=>`Získaj ${h} kreditov`,a=>`Získaj ${a} kreditov`],
    cs:[h=>`Polovina · ${h} kreditů`,a=>`Všech ${a} kreditů`,h=>`Získej ${h} kreditů`,a=>`Získej ${a} kreditů`]};
  for(const l in MS){const [mh,ma,dh,da]=MS[l];T[l].ms={...T[l].ms};T[l].msD={...T[l].msD};
    get(T[l].ms,"half",()=>mh(H()));get(T[l].ms,"all",()=>ma(TT()));get(T[l].msD,"half",()=>dh(H()));get(T[l].msD,"all",()=>da(TT()))}
}
