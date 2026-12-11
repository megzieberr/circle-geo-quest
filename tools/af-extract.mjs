// Pull every Afrikaans string literal (af: "..."/'...'/`...`) out of the app's JS.
import fs from "node:fs"; import path from "node:path";
const root = process.argv[2]; const out = process.argv[3];
const files = [];
(function walk(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p = path.join(d,e.name); if (e.isDirectory()) walk(p); else if (p.endsWith(".js")) files.push(p); } })(path.join(root,"js"));
const re = /\baf\s*:\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\]|\\.)*)`)/gs;
let total = 0, n = 0; const lines = []; const per = [];
for (const f of files.sort()) {
  const src = fs.readFileSync(f,"utf8"); let m, c = 0, k = 0; const rel = path.relative(root,f).replace(/\\/g,"/");
  const block = [];
  while ((m = re.exec(src))) { const s = (m[1] ?? m[2] ?? m[3]); const ln = src.slice(0,m.index).split("\n").length; block.push(`${ln}\t${s}`); c += s.length; k++; }
  if (k) { lines.push(`\n### ${rel}`); lines.push(...block); per.push([rel,k,c]); total += c; n += k; }
}
fs.writeFileSync(out, lines.join("\n"), "utf8");
for (const [r,k,c] of per) console.log(String(c).padStart(7), String(k).padStart(5), r);
console.log("TOTAL chars", total, "strings", n);
