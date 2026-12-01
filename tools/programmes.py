# Builds src/js/programmes.js from VUT's programme pages (run tools/programmes.sh, which downloads them); 2026/27
import re,html,json,sys,collections
V=sys.argv[1]; OUT=sys.argv[2]
# shortcut: kolokvium (4 courses of B-FIN) is tracked as course credit; give it its own type if students ask
UK={"zá":"Cr","zk":"Ex","zá,zk":"Cr+Ex","kl":"ClCr","kol":"Cr"}
SLOT={"zimní":"W","letní":"S"}
def tables(path):
    s=open(path,encoding='utf-8').read(); out=[]
    for cap,body in re.findall(r'<table><caption>(.*?)</caption>(.*?)</table>',s,re.S):
        m=re.match(r'(\d)\. ročník, (zimní|letní) semestr',html.unescape(cap.strip()))
        if not m: raise SystemExit('caption? '+cap)
        slot=m.group(1)+SLOT[m.group(2)]
        for tr in re.findall(r'<tr>(.*?)</tr>',body,re.S):
            tds=re.findall(r'<td[^>]*>(.*?)</td>',tr,re.S)
            if len(tds)<9: continue
            t=[html.unescape(re.sub(r'<[^>]+>','',x)).strip() for x in tds]
            i=re.search(r'predmety/detail/(\d+)',tr)
            g=re.match(r'(?:Skupina č\. )?(\d+) typu ([AB])',t[8])
            if t[6] not in UK: raise SystemExit('uk? %r in %s'%(t[6],path))
            out.append(dict(slot=slot,c=t[0],cs=t[1],id=int(i.group(1)),cr=int(t[3]),pov=t[4],t=UK[t[6]],g=int(g.group(1)) if g else None))
    # what each group needs ("Všechny skupiny volitelných předmětů"): a number of courses, or of credits
    j=s.find('Všechny skupiny volitelných předmětů'); need={}
    if j>0:
        part=s[j:s.find('</table>',j)]
        heads=[html.unescape(x) for x in re.findall(r'<th[^>]*>(.*?)</th>',part,re.S)]
        for tr in re.findall(r'<tr>\s*<td>(.*?)</tr>',part,re.S):
            tds=[html.unescape(re.sub(r'<[^>]+>','',x)).strip() for x in re.split(r'</td>\s*<td[^>]*>',tr)]
            g=re.match(r'(?:Skupina č\. )?(\d+) typu [AB]',tds[0]); row=dict(zip(heads,tds))
            kr=re.match(r'(\d+) kr',row.get('Počet kreditů','')); n=re.match(r'(\d+)$',row.get('Počet předm.',''))
            if not g or not (kr or n): raise SystemExit('group row? %r in %s'%(tds,path))
            need[int(g.group(1))]={"kr":int(kr.group(1))} if kr else {"c":int(n.group(1))}
    if j>0 and not need: raise SystemExit('no group counts in '+path)
    return out,need
def years(path):
    s=html.unescape(re.sub(r'<[^>]+>',' ',open(path,encoding='utf-8').read()))
    return int(re.search(r'Standardní doba studia\s+(\d) rok',s).group(1))
def ennames(path):
    s=open(path,encoding='utf-8').read();d={}
    for tr in re.findall(r'<tr>(.*?)</tr>',s,re.S):
        i=re.search(r'detail/(\d+)">(.*?)</a>',tr)
        if i:d[int(i.group(1))]=html.unescape(re.sub(r'<[^>]+>','',i.group(2))).strip()
    return d
# key, programme id, abbreviation, [en, sk, cs], 1st-winter minimum (FSI directive 1/2026 art. 9(3)-(4)), specialisations
P=[("ENE",9639,"B-ENE",["Energy","Energetika","Energetika"],12,None),
   ("FIN",9640,"B-FIN",["Physical Engineering and Nanotechnology","Fyzikálne inžinierstvo a nanotechnológie","Fyzikální inženýrství a nanotechnologie"],17,None),
   ("KSI",9641,"B-KSI",["Mechanical Engineering Design","Konštrukčné inžinierstvo","Konstrukční inženýrství"],17,None),
   ("MAI",9642,"B-MAI",["Mathematical Engineering","Matematické inžinierstvo","Matematické inženýrství"],17,None),
   ("MET",9643,"B-MET",["Mechatronics","Mechatronika","Mechatronika"],17,None),
   ("PDS",9644,"B-PDS",["Industrial Design","Priemyselný dizajn v strojárstve","Průmyslový design ve strojírenství"],12,None),
   ("PRP",9645,"B-PRP",["Professional Pilot","Profesionálny pilot","Profesionální pilot"],12,None),
   ("STI",9646,"B-STI-A",["Fundamentals of Mechanical Engineering (in English)","Fundamentals of Mechanical Engineering (v angličtine)","Fundamentals of Mechanical Engineering (v angličtině)"],17,None),
   ("VKP",9648,"B-VKP",["Visual Communication in the Creative Industries","Vizuálna komunikácia v kreatívnych odvetviach","Vizuální komunikace v kreativních průmyslech"],12,None),
   ("ZSI",9650,"B-ZSI",["Fundamentals of Mechanical Engineering","Základy strojného inžinierstva","Základy strojního inženýrství"],17,
     [("ZSI",17961,"ZSI",["Fundamentals of Mechanical Engineering","Základy strojného inžinierstva","Základy strojního inženýrství"]),
      ("MTI",17962,"MTI",["Materials Engineering","Materiálové inžinierstvo","Materiálové inženýrství"])])]
names={}; progs={}; report=[]
def add(r,en):
    names.setdefault(r['c'],[r['id'],r['cr'],r['t'],r['cs'],en.get(r['id'],r['cs'])])
for key,pid,a,n,sem1,specs in P:
    srcs=[(None,'p%d.html'%pid,'e%d.html'%pid)] if not specs else [(sk,'o%d.html'%oid,'eo%d.html'%oid) for sk,oid,_,_ in specs]
    per={}  # spec -> rows
    needs={}
    for sk,cp,ep in srcs:
        rows,need=tables(V+'/'+cp); en=ennames(V+'/'+ep); per[sk]=(rows,en); needs[sk]=need
    y=years(V+"/p%d.html"%pid)
    o={"a":a,"id":pid,"n":n,"sem1":sem1,"years":y,"total":60*y,"C":{},"cat":{}}
    o["groups"]={(sk or "")+"|"+str(g):v for sk in needs for g,v in needs[sk].items()}
    if specs: o["specs"]={sk:{"a":sa,"id":oid,"n":sn} for sk,oid,sa,sn in specs}
    spk=list(per)
    # compulsory: per slot, a code list; with specialisations, courses every one of them has in that slot are common
    for sk,(rows,en) in per.items():
        for r in rows:
            add(r,en)
            if r['pov']=="Povinný": o["C"].setdefault(r['slot'],{}).setdefault(r['c'],set()).add(sk)
            else:
                kind="T" if r['pov']=="Povinně volitelný" else "E"
                if r['pov'] not in("Povinně volitelný","Volitelný"): raise SystemExit('pov? '+r['pov'])
                o["cat"].setdefault(r['slot'],{}).setdefault((r['c'],kind,r['g']),set()).add(sk)
    C={}
    for s,cs in o["C"].items():
        C[s]=[[c,"" if (len(sp)==len(spk) or None in sp) else " ".join(sorted(sp))] for c,sp in cs.items()]
    o["C"]=C
    cat={}
    for s,rs in o["cat"].items():
        cat[s]=[[c,k,g,"" if (len(sp)==len(spk) or None in sp) else " ".join(sorted(sp))] for (c,k,g),sp in rs.items()]
    o["cat"]=cat
    progs[key]=o
    # check: compulsory + one course per PV group, per specialisation
    for sk in spk:
        comp=sum(names[c][1] for s in C for c,sp in C[s] if not sp or sk in sp.split())
        grp=collections.defaultdict(list)
        for s in cat:
            for c,k,g,sp in cat[s]:
                if k=="T" and (not sp or sk in sp.split()): grp[(s,g)].append(names[c][1])
        nd=lambda g:o["groups"][(sk or "")+"|"+str(g)]
        pv=sum(nd(g)["kr"] if "kr" in nd(g) else sum(sorted(v)[:nd(g)["c"]]) for (s,g),v in grp.items())
        report.append(("%s%s: total %d, "%(key,"/"+sk if sk else "",o["total"]))+"compulsory %d + PV %d (%d groups, min credits each) = %d"%(comp,pv,len(grp),comp+pv))
js="// generated by tools/programmes.sh from vut.cz/studenti/programy/program/<id> (cs, en) for 2026/27; do not edit by hand\n"
js+="// PROG_NAMES: code -> [course id, credits, ends with, Czech name, English name]\n"
js+="const PROG_NAMES="+json.dumps(names,ensure_ascii=False,separators=(",",":"))+";\n"
js+="// PROGS: key -> {a, id, n [en, sk, cs], sem1, specs?, C: slot -> [[code, specialisations or \"\"]], cat: slot -> [[code, T|E, PV group, specialisations]]}\n"
js+="const PROGS_X="+json.dumps(progs,ensure_ascii=False,separators=(",",":"))+";\n"
open(OUT,'w').write(js)
print("\n".join(report)); print(len(names),"courses,",len(js),"bytes")
