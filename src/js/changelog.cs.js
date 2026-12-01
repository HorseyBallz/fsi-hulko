/* ---------- Czech changelog: the third text of every [en, sk] pair in changelog.js, kept here so that file and the
   release scripts that stamp it stay as they are. Same versions, same order of items; a version or item missing here shows in Slovak ---------- */
const CODENAMES_CS={1:"Pojmenovaná podle Viktora Kaplana, který v Brně v roce 1912 vynalezl Kaplanovu turbínu a jehož jméno nese Odbor fluidního inženýrství na FSI, protože verze 1 je místo, kde se tracker pro FSI roztáčí."};
// the FSI log is written in all three languages in changelog.js
const CHANGELOG_CS={};
// put the Czech text in as the third form of each pair
for(const k in CODENAMES_CS)if(CODENAMES[k])CODENAMES[k].why[2]=CODENAMES_CS[k];
for(const e of CHANGELOG){const c=CHANGELOG_CS[e.v];if(!c)continue;
  e.t[2]=c.t;if(e.link&&c.link)e.link[1][2]=c.link;
  for(const s of ["n","i","f"])(e[s]||[]).forEach((x,i)=>{if(c[s]&&c[s][i])x[2]=c[s][i]})}
