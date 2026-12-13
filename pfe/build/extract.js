// lists every distinct French text of the report (one per line, numbered)
const fs=require("fs");let h=fs.readFileSync("rapport.html","utf8");h=h.slice(h.indexOf("<body>"));
h=h.replace(/<pre>[\s\S]*?<\/pre>/g,"").replace(/<p class="codetitle">[\s\S]*?<\/p>/g,"").replace(/<table class="tocl">[\s\S]*?<\/table>/g,"");
const seen=new Map();const norm=s=>s.trim().replace(/^(\d+(\.\d+)+) /,"").replace(/^(Figure|Tableau) \d+\.\d+ : /,"").replace(/^Chapitre \d+ : /,"").replace(/(Figure|Tableau) \d+\.\d+/g,"$1 #");
for(const m of h.matchAll(/<(p|li|td|th|h1|h2|h3)\b[^>]*>([\s\S]*?)<\/\1>/g)){if(/<(img|table)/.test(m[2]))continue;const t=norm(m[2]);if(!t||!/[a-zà-ÿ]{2}/i.test(t))continue;if(!seen.has(t))seen.set(t,m[1])}
const a=[...seen.keys()];fs.writeFileSync("ar-src.json",JSON.stringify(a));console.log(a.length,a.join(" ").length);
