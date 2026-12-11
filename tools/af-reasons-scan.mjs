import fs from "node:fs";
const txt = fs.readFileSync("af_corpus.txt","utf8");
const canon = new Set(["rkl-koord stelling","∠e op reguit lyn","binne ∠e Δ","raaklyn ⊥ radius","raaklyn ⊥ middellyn","omgek. raaklyn ⊥ radius","omgek. rkl-koord stelling","∠e in semi ⊙","omgek. ∠e in semi ⊙","raaklyne vanaf dieselfde punt","∠e in dieselfde segment","∠e teenoor gelyke sye","sye teenoor gelyke ∠e","Mdpt∠ = 2 × Omtreks∠","lyn vanuit mdpt ⊥ op koord","lyn vanuit mdpt na mdpt van koord","teenoorst. ∠e van kvh","buite ∠ van kvh","omgek. teenoorst. ∠e van kvh","omgek. buite ∠ van kvh","omgek. ∠e in dieselfde segment","gelyke koorde; gelyke ∠e","gelyke sirkels; gelyke koorde; gelyke ∠e","middelloodlyn van koord","Pythagoras","verw. ∠e ; lyne ∥","ko-binne ∠e ; lyne ∥","ooreenk. ∠e ; lyne ∥","Konstruksie","gegee","radii","gemeen","RSS","≡ Δe","buite ∠ van Δ","∠e om 'n punt","regoorst. ∠e","aangr. ∠e suppl.","SSS","SHS","HHS","som van ∠e in vierhoek"]);
const tok = /∠e|∠ |rkl|raaklyn ⊥|kvh|Δ|mdpt|Mdpt|semi|segment|koorde;|teenoor|regoorst|aangr|suppl|radii|gegee|gemeen|Konstruksie|konstruksie|Pythagoras|SSS|SHS|HHS|RSS|≡|binne|buite|omgek/;
const count = new Map(); let file = "";
const add = (s, where) => { s = s.trim(); if (!s || canon.has(s)) return; const k = s; if (!count.has(k)) count.set(k, {n:0, where:new Set()}); const o = count.get(k); o.n++; o.where.add(where); };
for (const line of txt.split("\n")) {
  if (line.startsWith("### ")) { file = line.slice(4).replace("js/rounds/","").replace("js/",""); continue; }
  const i = line.indexOf("\t"); if (i < 0) continue; const s = line.slice(i+1);
  if (file.startsWith("dynamic")) continue;
  if (s.length <= 70 && tok.test(s) && !/[.?!]$/.test(s.replace(/suppl\.$/,"")) ) add(s, file);
  for (const m of s.matchAll(/<i>([^<]{3,70})<\/i>/g)) if (tok.test(m[1])) add("<i> " + m[1], file);
  for (const m of s.matchAll(/\(([^()]{3,60})\)/g)) if (tok.test(m[1]) && s.length > 70) add("( ) " + m[1], file);
  for (const m of s.matchAll(/[“"\\]"?([^“”"]{3,60})[”"]/g)) if (tok.test(m[1]) && s.length > 70) add("“ ” " + m[1], file);
}
const rows = [...count.entries()].sort((a,b)=>a[0].localeCompare(b[0]));
for (const [k,o] of rows) console.log(`${String(o.n).padStart(3)}  ${k}   [${[...o.where].slice(0,4).join(", ")}${o.where.size>4?", +"+(o.where.size-4):""}]`);
console.log("unique non-canon:", rows.length);
