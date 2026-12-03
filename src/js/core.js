/* ---------- Performance setting: full / balanced (no effects) / low (no effects, no motion), per device ---------- */
const PERF_KEY="fit-perf";
let perf="full";try{perf=localStorage.getItem(PERF_KEY)||"full"}catch(e){}
document.documentElement.setAttribute("data-perf",perf);
const noMotion=()=>perf==="low"||matchMedia("(prefers-reduced-motion: reduce)").matches;
// the page under the open Settings can't be seen: animating it only costs frames (each one lays the whole page out again)
const behindSettings=()=>!document.getElementById("settings").hidden;
// phones and tablets: their date and list pickers are native windows that open when a field gets focus
const TOUCH=matchMedia("(pointer: coarse)").matches;
const IOS=/iP(hone|od|ad)/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const noFx=()=>perf!=="full";
// fun mode (Settings → Appearance, per device): the goofy animations, the funny cursor and, on the beta, the songs; off, Hulko
// keeps a calm, official look and only the motion that explains a change
// each part can be switched off on its own (fit-fun-off: "music cursor anim race"); html[data-fun] carries the animations,
// html[data-duck] the cursor, html[data-race] the reaper and the running student on the deadline bar
// until a part is picked (no fit-fun-off saved) every part is off, so turning fun mode on changes nothing by itself
const FUN_KEY="fit-fun",FUN_OFF="fit-fun-off";
let funOn=false,funOff=[];try{funOn=localStorage.getItem(FUN_KEY)==="1";funOff=(localStorage.getItem(FUN_OFF)??"music cursor anim race").split(" ").filter(Boolean)}catch(e){}
const fun=()=>funOn,funHas=p=>funOn&&!funOff.includes(p),funFx=()=>funHas("anim");
function funAttrs(){const r=document.documentElement;r.toggleAttribute("data-fun",funFx());r.toggleAttribute("data-duck",funHas("cursor"));r.toggleAttribute("data-race",funHas("race"))}
funAttrs();

/* ---------- Curriculum: FSI VUT, B-STR-P Strojírenství (programme 9647), plan for ac. y. 2026/27 ----------
   vut.cz/studenti/programy/program/9647 (the other FSI bachelor programmes are in programmes.js); the 1st year is common, years 2-3 follow the specialisation (obor) picked in
   the welcome or Settings (S.spec): AIŘ 17954, KSB 17955, SSZ 17957, STG 17958 (vut.cz/studenti/programy/obor/<id>) */
const SLOTS=["1W","1S","2W","2S","3W","3S","4W","4S"];
const P=(en,sk,cs,max,min)=>({en,sk,cs,max,min});
const EX=(max,min)=>({max,min});
// a condition from the course page that gives no points of its own: a tick box that course credit needs ticked
const CHK=(en,sk,cs)=>({...P(en,sk,cs,0,1),bonus:1,check:1});
const GENP=[P("Credit test","Zápočtový test","Zápočtový test",40,24),{...P("Activities (bonus)","Aktivity (bonus)","Aktivity (bonus)",4),bonus:1}];
// course names are FSI's own (Czech, also shown in Slovak); point layouts from each course's page (vut.cz/studenti/predmety/detail/<id>)
const Y1=(c,id,en,cs,cr,t,s,x)=>({c,id,en,sk:cs,cs,cr,t,k:"C",s,parts:[],exam:t==="Ex"||t==="Cr+Ex"?EX(100):null,...x});
const COURSES=[
 // 1st year, winter
 Y1("1M",300516,"Mathematics I","Matematika I",9,"Cr+Ex","1W",{parts:[CHK("Control test 1: 6+ of 12","Kontrolná písomka 1: 6+ z 12","Kontrolní test 1: 6+ z 12"),CHK("Control test 2: 6+ of 12","Kontrolná písomka 2: 6+ z 12","Kontrolní test 2: 6+ z 12")]}),
 Y1("1KD",300514,"Constructive Geometry","Konstruktivní geometrie",5,"Cr+Ex","1W",{parts:[CHK("Semester works + control test: 10+ points","Semestrálne práce + kontrolná písomka: 10+ bodov","Semestrální práce + kontrolní test: 10+ bodů"),CHK("Control test: 5+ of 10","Kontrolná písomka: 5+ z 10","Kontrolní test: 5+ z 10")]}),
 Y1("1K",300512,"Engineering Drawing Fundamentals","Základy konstruování",5,"Cr+Ex","1W",{parts:[CHK("Graphic works: 20+ points","Grafické práce: 20+ bodov","Grafické práce: 20+ bodů"),CHK("Tests: 30+ points","Testy: 30+ bodov","Testy: 30+ bodů"),CHK("50+ of 100 points in the semester","50+ zo 100 bodov v semestri","50+ ze 100 bodů v semestru")]}),
 Y1("1IN",300510,"Computer Science","Informatika",5,"ClCr","1W",{parts:[P("Continuous tests (3)","Priebežné testy (3)","Průběžné testy (3)",50),P("Final test","Záverečný test","Závěrečný test",50,25)]}),
 Y1("1SI",300519,"Introduction to Mechanical Engineering","Úvod do strojního inženýrství",3,"ClCr","1W"),
 Y1("3CD",300538,"CAD","CAD",2,"Cr","1W",{parts:[CHK("All assigned tasks handed in","Všetky zadané úlohy odovzdané","Všechny zadané úlohy odevzdané"),CHK("Credit test passed","Zápočtový test splnený","Zápočtový test splněn")]}),
 Y1("GEN1",299606,"English for University Study I","English for University Study I",0,"Cr","1W",{credit:24,parts:GENP}),
 // 1st year, summer
 Y1("BF",299505,"Physics","Fyzika",7,"Cr+Ex","1S",{parts:[CHK("Theory exercises: 50%+ of points","Teoretické cvičenia: 50 %+ bodov","Teoretická cvičení: 50 %+ bodů"),CHK("Labs: 50%+ of points","Laboratóriá: 50 %+ bodov","Laboratoře: 50 %+ bodů")]}),
 Y1("BM",299507,"Mathematics II-B","Matematika II-B",7,"Cr+Ex","1S",{parts:[CHK("Control test 1: half the points or more","Kontrolná písomka 1: aspoň polovica bodov","Kontrolní test 1: aspoň polovina bodů"),CHK("Control test 2: half the points or more","Kontrolná písomka 2: aspoň polovica bodov","Kontrolní test 2: aspoň polovina bodů")]}),
 Y1("BUM",299509,"Introduction to Material Science and Engineering","Úvod do materiálových věd a inženýrství",6,"Cr+Ex","1S",{parts:[P("Exercises","Cvičenia","Cvičení",20),CHK("Every exercise with its protocol","Všetky cvičenia s protokolom","Všechna cvičení s protokolem"),CHK("Both credit tests passed","Obe zápočtové písomky splnené","Oba zápočtové testy splněny")],exam:EX(80)}),
 // shortcut: the exam's first part (40) needs 20 to go on, one exam box can't hold that; split the box if students ask
 Y1("3ST",300545,"Statics","Statika",5,"Cr+Ex","1S",{credit:10,parts:[P("Control tests (3)","Kontrolné písomky (3)","Kontrolní testy (3)",20)],exam:EX(80)}),
 Y1("2K",300528,"Engineering Drawing","Konstruování",4,"ClCr","1S"),
 Y1("GEN3",299608,"English Exam for University Study","English Exam for University Study",2,"Ex","1S"),
 Y1("GEN2",299607,"English for University Study II","English for University Study II",0,"Cr","1S",{credit:24,parts:GENP}),
];
// years 2-3: [course id, credits, ends with, Czech name, English name]; their point layouts differ by teacher, so they
// start empty (add your own rows, or paste them from Studis) with the exam out of 100
const NAMES={VDR:[300236,4,"Cr+Ex","Diferenciální a diferenční rovnice v teorii řízení","Differential and Difference Equations in Control Theory"],VOB:[300243,3,"ClCr","Objektově orientované programování","Object-Oriented Programming"],
 "4PP":[300557,7,"Cr+Ex","Pružnost a pevnost I","Strength of Materials I"],CS1:[299518,5,"Cr+Ex","Statistika a pravděpodobnost","Statistics and Probability"],TEN1:[300149,0,"Cr","Technical English I","Technical English I"],
 VZR:[300267,5,"Cr+Ex","Teorie automatického řízení","Theory of Automatic Control"],"BPC-ARS":[304033,6,"Cr+Ex","Architektura sítí","Network Architecture"],VPR:[300251,5,"Cr+Ex","Automatizační prostředky","Automatic Control Equipment"],
 "6EE":[300592,6,"Cr+Ex","Elektrotechnika a elektronika","Electrical Engineering and Electronics"],VCP:[300234,3,"ClCr","Programování pro strojní inženýrství","Programming for Mechanical Engineering"],
 TEN3:[300151,4,"Ex","Technical English Exam","Technical English Exam"],TEN2:[300150,0,"Cr","Technical English II","Technical English II"],DTM:[299539,6,"Cr+Ex","Technická mechanika","Engineering Mechanics"],
 DTB:[299537,6,"Cr+Ex","Technologie obrábění","Machining Technology"],VDC:[300235,6,"Cr+Ex","Databáze pro řízení procesů","Databases for Process Control"],VHT:[307013,4,"ClCr","Hardware a mikroprocesorová technika","Hardware and Microprocessor Technique"],
 VPG:[300246,5,"ClCr","Počítačové zpracování a vizualizace dat","Computer Data Processing and Visualization"],FSI:[299592,5,"Cr+Ex","Simulace dynamických systémů","Simulation of Dynamic Systems"],
 VTM:[300260,7,"Cr+Ex","Technická měření","Technical Measurement"],VAM:[300231,5,"ClCr","Základy programovatelných automatů","Introduction to Programmable Logic Controllers"],FDI:[299566,6,"Cr","Bakalářský projekt (B-AIŘ)","Bachelor Project (B-AIR)"],
 VI4:[300240,5,"ClCr","Digitalizace v průmyslu","Digitalization in Industry"],"VOU-A":[300244,7,"Cr+Ex","Počítačové řešení optimalizačních úloh","Computing Methods in Optimization Problems"],"VP0-A":[300254,4,"Cr+Ex","Programování v Pythonu","Programming in Python"],
 FEI:[299573,2,"Cr","Seminář k bakalářské práci (B-AIŘ)","Bachelor Seminar (B-AIR)"],"6SR":[300612,4,"ClCr","Stavba výrobních strojů a robotů","Construction of Production Machines and Robots"],
 DPM:[299531,5,"Cr+Ex","Průmyslová metrologie","Industrial Metrology"],ERS:[299555,5,"Cr+Ex","Řízení strojů a pohonů","Control of Machines and Drives"],"3SV":[300547,5,"Cr+Ex","Struktura a vlastnosti materiálů","Structure and Properties of Materials"],
 "2VT":[300535,4,"Cr+Ex","Výrobní technologie I","Manufacturing Technology I"],"4KC":[300550,4,"ClCr","Konstruování a CAD","Design and CAD"],GAS:[299600,5,"Cr+Ex","Prvky automatického řízení strojů","Automatic Control of Machines"],
 "5HY":[300567,6,"Cr+Ex","Hydromechanika","Hydromechanics"],"6KP":[300599,4,"Cr+Ex","Řešení základních úloh mechaniky těles pomocí MKP","Solution of Basic Problems of Solids Mechanics by FEM"],
 BMK:[299508,5,"Cr+Ex","Základy managementu kvality a životního prostředí","Fundamentals of Quality Management and Environment"],"6BR":[300587,5,"Cr","Bakalářský projekt (ÚVSSR)","Bachelor Project (UVSSR)"],
 "6BS":[300588,2,"Cr","Seminář k bakalářské práci (B-KSB)","Bachelor Seminar (B-KSB)"],"6TT":[300614,6,"Cr+Ex","Termomechanika","Thermomechanics"],DMR:[299529,5,"Cr+Ex","Základy managementu rizik","Risk Management Fundamentals"],
 EDO:[299545,5,"Cr+Ex","Dopravní a manipulační zařízení","Transport and Handling Equipment"],EPS:[299553,4,"Cr+Ex","Provoz, údržba a spolehlivost strojů","Operation, Maintenance and Reliability of Machines"],
 DLD:[299523,4,"Cr+Ex","Logistika dopravy a manipulace","Logistics of Transport and Handling Systems"],FHM:[299580,4,"Cr+Ex","Hydraulické a mechanické převody","Hydraulic and Mechanical Gears"],FAU:[299563,4,"ClCr","Automobily","Motor Vehicles"],
 FDS:[299570,5,"ClCr","Bakalářský projekt (B-SSZ)","Bachelor Project (B-SSZ)"],ESM:[299557,4,"Cr+Ex","Pohonné jednotky","Powertrains"],FES:[299578,2,"ClCr","Seminář k bakalářské práci (B-SSZ)","Bachelor Seminar (B-SSZ)"],
 CME:[299516,5,"Cr+Ex","Metalurgie","Metallurgy"],ETM:[299559,5,"Cr+Ex","Technologické projekty a manipulace s materiálem","Technological Projects and Materials Handling"],"6SM":[300610,4,"Cr+Ex","Strojírenská metrologie I","Engineering Metrology I"],
 CTT:[299520,5,"Cr+Ex","Technologie tváření","Technology of Forming"],DPP:[299532,4,"ClCr","Počítačová podpora technologie","Computer Aided Technology"],HNA:[299677,6,"Cr+Ex","Procesy, přípravky a nástroje ve tváření","Processes, Jigs and Tools in Forming Technology"],
 DR3:[299535,3,"ClCr","Ročníkový projekt II - obrábění","Year Project II - Machining"],DR2:[299534,3,"ClCr","Ročníkový projekt I - tváření, svařování","Year Project I - Metal Forming, Welding"],
 ESV:[299558,6,"Cr+Ex","Speciální technologie výroby","Special Technology of Production"],ETV:[299560,5,"Cr+Ex","Technologie svařování","Technology of Welding"],FDT:[299571,6,"Cr","Bakalářský projekt (B-STG)","Bachelor Project (B-STG)"],
 EMM:[299551,6,"Cr+Ex","Mechanizace a automatizace","Mechanisation and Automation"],HNP:[299680,6,"Cr+Ex","Procesy, přípravky a nástroje v obrábění","Processes, Jigs and Tools in Machining Technology"]};
// the specialisations: name [en (vut.cz/en/students/programmes/branch/<id>), sk, cs] and the compulsory courses of each semester (vut.cz/studenti/programy/obor/<id>)
const SPECS={
 AIR:{a:"AIŘ",id:17954,n:["Applied Computer Science and Control","Aplikovaná informatika a riadenie","Aplikovaná informatika a řízení"],
  "2W":"VDR VOB 4PP CS1 TEN1 VZR","2S":"BPC-ARS VPR 6EE VCP TEN3 TEN2 DTM DTB","3W":"VDC VHT VPG FSI VTM VAM","3S":"FDI VI4 VOU-A VP0-A FEI 6SR"},
 KSB:{a:"KSB",id:17955,n:["Quality, Reliability and Safety","Kvalita, spoľahlivosť a bezpečnosť","Kvalita, spolehlivost a bezpečnost"],
  "2W":"DPM 4PP ERS CS1 3SV TEN1 2VT","2S":"6EE 4KC GAS 6SR TEN3 TEN2 DTM","3W":"5HY 6KP BMK","3S":"6BR 6BS DTB 6TT DMR"},
 SSZ:{a:"SSZ",id:17957,n:["Machine and Equipment Construction","Stavba strojov a zariadení","Stavba strojů a zařízení"],
  "2W":"EDO EPS 4PP CS1 3SV TEN1 2VT","2S":"6EE 4KC DLD TEN3 TEN2 DTM 6TT","3W":"FHM 5HY DPM 6KP ERS","3S":"FAU FDS ESM GAS FES 6SR DTB"},
 STG:{a:"STG",id:17958,n:["Manufacturing Technology","Strojárska technológia","Strojírenská technologie"],
  "2W":"CME EPS 4PP CS1 TEN1 ETM 2VT","2S":"6SM TEN3 TEN2 DTM DTB CTT","3W":"DPP HNA DR3 DR2 ESV ETV","3S":"FDT 6EE EMM HNP"}};
// the same course can sit in another semester in another specialisation, so there is one entry per specialisation (sp)
for(const [sp,o] of Object.entries(SPECS))for(const s of ["2W","2S","3W","3S"])for(const c of o[s].split(" ")){const [id,cr,t,cs,en]=NAMES[c];
  COURSES.push({c,id,en,sk:cs,cs,cr,t,k:"C",s,sp,parts:[],free:1,exam:t==="Ex"||t==="Cr+Ex"?EX(100):null})}
for(const d of COURSES)d.pg="STR";
// the programmes: B-STR above (its own point layouts), the others from programmes.js (VUT's plans, tools/programmes.sh);
// sem1 = credits needed after the 1st winter semester (FSI directive 1/2026 art. 9(3): 12, art. 9(4): 17)
const PROGS={STR:{a:"B-STR",id:9647,n:["Engineering","Strojárstvo","Strojírenství"],sem1:12,years:3,total:180,specs:SPECS,groups:{}},...PROGS_X};
// a course B-STR has with a point layout keeps it in every programme that teaches it (same course id)
const RICH_BY_ID={};for(const d of COURSES)if(!d.sp)RICH_BY_ID[d.id]=d;
for(const [pg,p] of Object.entries(PROGS_X))for(const [s,rows] of Object.entries(p.C))for(const [c,sps] of rows){
  const [id,cr,t,cs,en]=PROG_NAMES[c],base=RICH_BY_ID[id]&&RICH_BY_ID[id].cr===cr&&RICH_BY_ID[id].t===t?RICH_BY_ID[id]:null;
  for(const sp of sps?sps.split(" "):[undefined])
    COURSES.push(base?{...base,s,pg,...(sp?{sp}:{})}:{c,id,en,sk:cs,cs,cr,t,k:"C",s,pg,...(sp?{sp}:{}),parts:[],free:1,exam:t==="Ex"||t==="Cr+Ex"?EX(100):null})}
// the picked programme (B-STR until one is picked, as before programmes came) and its specialisations
const prog=()=>typeof S!=="undefined"&&S&&PROGS[S.prog]?S.prog:"STR",PG=()=>PROGS[prog()];
const specsOf=(pg=prog())=>PROGS[pg].specs||{},hasSpecs=()=>Object.keys(specsOf()).length>0;
const sem1=()=>PG().sem1,total=()=>PG().total;
// a course's definition in the picked programme for the picked specialisation (or one every specialisation has)
// pg: data from elsewhere (a transfer code, a backup) names its own programme, which may not be the one picked on this device
const courseDef=(c,sp,pg=prog())=>COURSES.find(d=>d.c===c&&d.pg===pg&&(!d.sp||d.sp===sp));
// Optional courses per semester: [code, English name, Czech name, credits, ends with, group, course id, specialisations
// ("" = all), PV group]. Group T = povinně volitelné: one course of each numbered group (Skupina typu B) is required;
// E = volitelné. The Czech names of AIŘ's optional courses (0MI, 0PP, 0MR, 0ZC) were not on the page, so they are left out
const CAT={"1W":[["0ZK","Selected Chapters from Fundamentals of Design","Vybrané kapitoly ze základů konstruování",2,"Cr","E",300504,""],["0KD","Selected Chapters from Constructive Geometry","Vybrané kapitoly z konstruktivní geometrie",2,"Cr","E",300446,""],["0KM","Selected Chapters from Mathematics","Vybrané kapitoly z matematiky",2,"Cr","E",300448,""]],
 "1S":[["2IV","Information Knowledge - Information Literacy","Informační výchova - informační gramotnost",1,"Cr","E",300527,""],["0ST","Statics - Selected Topics","Vybrané kapitoly ze statiky",2,"Cr","E",301202,""],["0FB","Selected Topics in Physics B","Vybrané kapitoly z fyziky B",2,"Cr","E",300432,""],["0UM","Materials Engineering - Selected Topics","Vybrané kapitoly z materiálového inženýrství",2,"Cr","E",300500,""],["0ZT","Fundamentals of Manufacturing Technologies","Základy strojírenských technologií",3,"ClCr","E",300507,"STG"]],
 "2W":[["0SV","Engineering Materials - Selected Topics","Vybrané kapitoly ze strojírenských materiálů",2,"Cr","E",300494,"KSB SSZ"]],
 "2S":[["DST","Power Machines","Energetické stroje",5,"Cr+Ex","T",299536,"STG",1],["DZM","Testing of Materials and Products","Zkoušení materiálů a výrobků",5,"Cr+Ex","T",299542,"STG",1],["0AT","Seminar of Applied Thermomechanics","Seminář aplikované termomechaniky",2,"Cr","E",300420,"SSZ"]],
 "3W":[["ENR","Design of Robotic Workplaces","Návrh robotizovaných pracovišť",5,"Cr+Ex","T",299552,"KSB",1],["CPB","Industrial Safety","Průmyslová bezpečnost",5,"Cr+Ex","T",299517,"KSB",1],
  ["EES","Pneumatic and Hydraulic Systems","Pneumatické a hydraulické systémy",4,"Cr+Ex","T",299546,"KSB",2],["EPS","Operation, Maintenance and Reliability of Machines","Provoz, údržba a spolehlivost strojů",4,"Cr+Ex","T",299553,"KSB",2],
  ["5ES","Electromechanical Machine Systems","Elektromechanické strojní soustavy",6,"Cr+Ex","T",300563,"KSB",3],["5KS","Machine Design - Machine Elements","Konstruování strojů - strojní součásti",6,"Cr+Ex","T",300570,"KSB",3],
  ["5ES","Electromechanical Machine Systems","Elektromechanické strojní soustavy",6,"Cr+Ex","T",300563,"SSZ",1],["5KS","Machine Design - Machine Elements","Konstruování strojů - strojní součásti",6,"Cr+Ex","T",300570,"SSZ",1],
  ["EAC","CAD Application in Technologies","Aplikace CAD v technologiích",4,"Cr+Ex","T",299543,"STG",2],["ESL","Advanced Foundry Technology","Moderní slévárenská technologie",4,"Cr+Ex","T",299556,"STG",2],
  ["0KS","Selected Chapters from Machine Design - Machine Elements","Vybrané kapitoly z konstruování strojů",2,"Cr","E",300449,"KSB SSZ"]],
 "3S":[["CTD","Technical Diagnostic Fundamentals","Základy technické diagnostiky",6,"Cr+Ex","T",299519,"KSB",4],["FRO","Commissioning of Robotic Workplaces","Zprovozňování robotizovaných pracovišť",6,"Cr+Ex","T",299590,"KSB",4],
  ["FAC","CAM Application in Technologies","Aplikace CAM v technologiích",3,"ClCr","T",299562,"STG",3],["FPA","Plastics in Mechanical Engineering","Plasty ve strojírenství",3,"ClCr","T",299588,"STG",3],
  ["FEO","Bachelor Seminar (B-STG, Machining)","Seminář k bakalářské práci (B-STG, obrábění)",2,"Cr","T",299577,"STG",4],["FET","Bachelor Seminar (B-STG, Forming, Welding, Casting)","Seminář k bakalářské práci (B-STG, tváření, svařování, slévárenství)",2,"Cr","T",299579,"STG",4],
  ["0AT","Seminar of Applied Thermomechanics","Seminář aplikované termomechaniky",2,"Cr","E",300420,"KSB"]]};
// every programme's catalogue in CAT's form: [code, English name, Czech name, credits, ends with, T|E, course id, specialisations, PV group]
const PCAT={STR:CAT};
for(const [pg,p] of Object.entries(PROGS_X)){PCAT[pg]={};for(const [s,rows] of Object.entries(p.cat))
  PCAT[pg][s]=rows.map(([c,k,g,sp])=>{const [id,cr,t,cs,en]=PROG_NAMES[c];return [c,en,cs,cr,t,k,id,sp,g]})}
// the catalogue rows of a semester for the picked programme and specialisation
const catRows=s=>(PCAT[prog()][s]||[]).filter(r=>!r[7]||(S.spec&&r[7].split(" ").includes(S.spec)));
// FSI dean's directive 1/2026 (Směrnice děkana č. 1/2026), art. 3 and 9: at most 85 credits enrolled in a year; after the
// 1st winter semester of B-STR at least 12 credits; every year at least 40 credits (30 of them compulsory or PV); a failed
// compulsory or PV course must be enrolled again the next time it is taught, and only once (VUT SZŘ art. 10(2)), so failing
// it the second time ends the study
// END_AT: how many such courses end the study (failList in app.js)
// (the 1st-semester minimum and the total are the programme's: sem1(), total())
const YEAR_MIN=40,YEAR_MAX=85,END_AT=1;
function yearTarget(){return YEAR_MIN}
const yearCr=y=>allCourses().filter(d=>cs(d.c).taken[0]===String(y)).reduce((a,d)=>a+d.cr,0);
// the PV groups of the picked specialisation: {key "2S1", n, slot, codes, cr}; a group is done once one of its courses passed
function pvGroups(){
  // what a group needs: {c: courses} or {kr: credits} (VUT's "Všechny skupiny volitelných předmětů"); B-STR's: one course
  const g={},need=n=>PG().groups[(hasSpecs()?S.spec||"":"")+"|"+n]||{c:1};
  for(const s of SLOTS)for(const r of catRows(s))if(r[5]==="T"){const k=s+r[8];(g[k]=g[k]||{key:k,n:r[8],slot:s,codes:[],cr:r[3],need:need(r[8])}).codes.push(r[0])}
  return Object.values(g);
}
function pvState(grp){
  const ds=allCourses().filter(d=>grp.codes.includes(d.c)),st=d=>cs(d.c).status,nd=grp.need||{c:1};
  const pass=ds.filter(d=>st(d)==="passed"),got=nd.kr?pass.reduce((a,d)=>a+d.cr,0):pass.length;
  if(got>=(nd.kr||nd.c))return {k:"ok",c:pass.map(d=>d.c).join(", ")};
  const on=ds.find(d=>st(d)!=="failed"&&st(d)!=="passed")||pass[0];if(on)return {k:"on",c:on.c,s:st(on)};
  return {k:"open"};
}
// optional courses that have a known point layout (none at FSI yet)
const RICH={};
function catFind(code,slot){
  for(const s of [slot,...SLOTS]){const x=catRows(s).find(r=>r[0]===code);if(x)return x}
  return null;
}
function addOptional(code,slot){
  const x=catFind(code,slot);if(!x||S.electives.some(e=>e.c===code))return false;
  S.electives.push({c:x[0],en:x[1],sk:x[2],cr:x[3],t:x[4],g:x[5],id:x[6],s:slot});
  const r=cs(code);r.taken=slot;return true;
}
