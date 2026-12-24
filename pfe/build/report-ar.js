// Turns the French report (rapport.html / rapport-docx.html) into the Arabic one (rapport-ar.html / rapport-ar-docx.html).
// Texts come from ar/1..4.txt ("index|arabic", "=" keeps the French/English text), diagrams from img/ar.
// Usage: node report-ar.js [word] [marks]   (marks = invisible markers used to find the page numbers)
"use strict";
const fs = require("fs"), path = require("path");
const WORD = process.argv.includes("word"), MARKS = process.argv.includes("marks");
const src = JSON.parse(fs.readFileSync("ar-src.json", "utf8")), map = new Map(), bad = [];
const tags = s => (s.match(/<\/?(b|i|br)\b/g) || []).sort().join();
for (const n of [1, 2, 3, 4, 5, 6]) for (const l of fs.readFileSync(`ar/${n}.txt`, "utf8").split(/\r?\n/)) {
    if (!l.trim()) continue; const k = l.indexOf("|"), i = +l.slice(0, k); let t = l.slice(k + 1);
    if (t === "=") t = src[i];
    else {
        t = t.replace(/الحقوق/g, "الصلاحيات").replace(/للحقوق/g, "للصلاحيات").replace(/حقوق/g, "صلاحيات").replace(/الشفرة/g, "الشيفرة").replace(/شفرة/g, "شيفرة");
        if (i !== 22 && tags(t) !== tags(src[i])) bad.push(`balises ${i}`);
        const nums = s => (s.replace(/&\w+;/g, "").match(/\d+/g) || []).sort().join();
        if (nums(t) !== nums(src[i])) console.log("chiffres", i, "|", nums(src[i]), "|", nums(t));
    }
    if (map.has(src[i])) bad.push(`double ${i}`); map.set(src[i], t);
}
src.forEach((s, i) => { if (!map.has(s)) bad.push(`absent ${i}`); });
const isAr = s => /[؀-ۿ]/.test(s);
const L = s => `<span dir="ltr"${/^US-\d\d$/.test(s) ? ' style="white-space:nowrap"' : ""}>${s}</span>`;
// keeps numbers, amounts, dates and paths readable inside right-to-left text
const bidi = s => s.replace(/« ([A-Za-z][^»\u0600-\u06ff]*) »/g, (m, x) => `« ${L(x)} »`).replace(/،/g, "،\u200f").split(/(<[^>]+>)/).map(p => p.startsWith("<") ? p : p
    .replace(/(?:au )?22 nov\. 2026|\d{1,3}(?:[  ]\d{3})*,\d+ (?:M )?TND|\d{1,3}(?:[  ]\d{3})+(?: TND)?|\d+(?:,\d+)? %|2D\/3D|US-\d\d|https?:\/\/\S+|(?:(?:GET|POST|PUT|PATCH|DELETE) )?(?<![\w.}])\/(?:app|spa|api)[\w\/{}…]*/g, m => L(m.replace(/ /g, " ")))).join("")
    .replace(/<i>([^<]*)<\/i>/g, (m, x) => isAr(x) ? `<b>${x}</b>` : `<i dir="ltr">${x}</i>`).replace(/<i>(<span dir="ltr">[^<]*<\/span>)<\/i>/g, "$1")
    .replace(/ ([؟!:؛»])/g, " $1").replace(/« /g, "« ");
const tr = raw => {
    const s = raw.trim(); let pre = "", t = s, m;
    if ((m = /^(\d+(?:\.\d+)+) /.exec(t))) { pre = L(m[1]) + " "; t = t.slice(m[0].length); }
    else if ((m = /^(Figure|Tableau) (\d+\.\d+) : /.exec(t))) { pre = `${m[1] === "Figure" ? "الشكل" : "الجدول"} ${m[2]}: `; t = t.slice(m[0].length); }
    else if ((m = /^Chapitre (\d+) : /.exec(t))) { pre = `الفصل ${m[1]}: `; t = t.slice(m[0].length); }
    const refs = []; t = t.replace(/(Figure|Tableau) (\d+\.\d+)/g, (x, a, b) => { refs.push(b); return `${a} #`; });
    if (!/[a-zà-ÿ]{2}/i.test(t)) return /[≥≤]/.test(s) ? L(s) : s;
    if (!map.has(t)) { bad.push("inconnu : " + t.slice(0, 80)); return s; }
    let r = map.get(t); refs.forEach(n => { r = r.replace("#", n); });
    if (isAr(r)) r = bidi(r); else if (pre && !isAr(pre) || !pre && r.length < 130) r = L(r);
    return pre + r;
};
let h = fs.readFileSync(WORD ? "rapport-docx.html" : "rapport.html", "utf8"); const cut = h.indexOf("<body>") + 6; let css = h.slice(0, cut); h = h.slice(cut);
h = h.replace('<p><p class="sign">Hedi</p></p>', '<p class="sign">هادي</p>').replace(/<p class="codetitle">([\s\S]*?) \(extrait\)<\/p>/g, (m, f) => `<p class="codetitle" dir="ltr">${f} (مقتطف)</p>`);
// 1. texts (code left out)
const keep = []; h = h.replace(/<pre>[\s\S]*?<\/pre>|<p class="codetitle"[\s\S]*?<\/p>/g, m => { keep.push(m.replace("<pre>", '<pre dir="ltr">')); return `@@${keep.length - 1}@@`; });
h = h.replace(/<(p|li|td|th|h1|h2|h3)\b([^>]*)>([\s\S]*?)<\/\1>/g, (m, tag, at, x) => {
    if (/<(img|table)/.test(x) || x === "&nbsp;" || x.includes("[[")) return m;
    const t = tr(x); const en = !isAr(t) && t.length > 130; // the English abstract stays left to right
    const st = tag === "li" && t.includes("http") ? ' style="text-align:right"' : en ? ' style="text-align:left;font-size:12pt;line-height:145%"' : "";
    return `<${tag}${at}${st} dir="${en ? "ltr" : "rtl"}">${en ? t.replace(/^<span dir="ltr">|<\/span>$/g, "") : t}</${tag}>`;
});
h = h.replace(/<(ul|ol|table)\b/g, '<$1 dir="rtl"').replace(/@@(\d+)@@/g, (m, i) => keep[+i]);
h = h.replace(/(created_date<[\s\S]{0,300}?)تاريخ التأسيس/, "$1تاريخ الإنشاء").replace(/(<td[^>]*>)الرزنامة \(Calendrier\)/g, "$1الرزنامة").replace('<h1 class="nonum"', '<h1 class="nonum" style="text-align:left"')
    .replace(/<table[^>]*class="t[ "][\s\S]*?<\/table>/g, t => (t.match(/<tr/g) || []).length <= 10 ? t.replace("<table", '<table style="break-inside:avoid"') : t.replace("</tr>", "</tr>"));
// 2. diagrams in Arabic, fitted into the place of the French ones
h = h.replace(/<img src="img\/(d-[^"]+)" width="(\d+)" height="(\d+)">/g, (m, f, w, hh) => {
    const p = `img/ar/${f}`; if (!fs.existsSync(p)) { bad.push("image " + f); return m; }
    const b = fs.readFileSync(p), cw = b.readUInt32BE(16) / 2, ch = b.readUInt32BE(20) / 2, k = Math.min(1, Math.max(+w, f.includes("act-") ? 460 : 600) / cw, Math.max(+hh, 400) / ch);
    return `<img src="${p}" width="${Math.round(cw * k)}" height="${Math.round(ch * k)}">`;
});
// 3. page numbers
const entries = JSON.parse(fs.readFileSync("entries.json", "utf8")), count = { toc: 0, lof: 0, lot: 0 };
if (MARKS) h = h.replace(/<(h[123]|p class="t?cap")([^>]*)>/g, (m, t, a) => { if (a.includes("nonum")) return m; const k = t[0] === "h" ? "toc" : t.includes("tcap") ? "lot" : "lof"; return `${m}<span style="position:absolute;font:3pt Arial;color:#fff">QZ${k}${count[k]++}QZ</span>`; });
const pages = !MARKS && fs.existsSync("pages-ar.json") ? JSON.parse(fs.readFileSync("pages-ar.json", "utf8")) : {}; const at = {};
let ti = 0; h = h.replace(/<table[^>]*class="tocl"[^>]*>[\s\S]*?<\/table>/g, tb => { const k = ["toc", "lof", "lot"][ti++]; let i = 0; return tb.replace(/<td class="pn"([^>]*)>[^<]*<\/td>/g, () => `<td class="pn">${pages[k + i++] ?? "00"}</td>`); });
if (MARKS) for (const k in count) { const n = entries.filter(e => e.k === k).length; if (count[k] !== n) bad.push(`${k} : ${count[k]} titres, ${n} entrées`); }
if (WORD) { // Word knows neither double classes nor cells without paragraph spacing
    h = h.replace(/<table[^>]*class="t gantt"[\s\S]*?<\/table>/g, t => t.replace(/<(t[hd])\b/g, '<$1 style="font-size:8pt;padding:2pt 1pt"')).replace(/class="t (?:gantt|abbr)"/g, 'class="t"');
    h = h.replace(/(<td\b[^>]*>)((?:(?!<\/?t[dr]\b)[\s\S])*)<\/td>/g, '$1<p dir="rtl" style="margin:0;line-height:normal;text-align:right">$2</p></td>');
    h = h.replace(/(<th\b[^>]*>)([\s\S]*?)<\/th>/g, '$1<p dir="rtl" style="margin:0;line-height:normal;text-align:right;color:#ffffff"><b>$2</b></p></th>').replace(/US-(\d\d)/g, "US\u2011$1");
    css = css.replace("</style>", "p.MsoNormal, li.MsoNormal, div.MsoNormal { margin: 0; } </style>");
}
css = css.replace('<html lang="fr">', '<html lang="ar" dir="rtl">').replace(/<title>[^<]*/, "<title>تقرير مشروع ختم الدروس — Mission Control").replace(/'Cambria', serif/g, "Arial, sans-serif")
    .replace("</style>", `
body { font-size: 14pt; line-height: 165%; direction: rtl; } h1, p.fronth { font-size: 24pt; line-height: 140%; } h2 { font-size: 17pt; line-height: 150%; } h3 { font-size: 14.5pt; line-height: 150%; }
h1, h2, h3, p.fronth, p.chapnum, table.t th, table.t td, table.tocl td, table.c-who td, table.gantt td.gl, table.gantt th.gl { text-align: right; }
table.gantt th, table.gantt td { text-align: center; } table.tocl td.pn { text-align: left; } p.fronth { font-weight: bold; } p.sign { text-align: left; font-style: normal; } p.c-sub { font-style: normal; }
p.cap, p.tcap { font-style: normal; font-size: 12pt; line-height: 150%; } table.t { font-size: 12pt; line-height: 145%; } table.gantt th, table.gantt td { font-size: 9.5pt; } table.tocl { font-size: 12.5pt; line-height: 150%; }
tr.tl2 td:first-child { padding-left: 0; padding-right: 18pt; } tr.tl3 td:first-child { padding-left: 0; padding-right: 36pt; font-size: 12pt; }
p.codetitle { text-align: left; } p.c-kind { letter-spacing: 0; } .cover p.c-top, p.c-deg { font-size: 13pt; } tr { break-inside: avoid; } ul, ol { padding-left: 0; padding-right: 26pt; }
</style>`);
if (bad.length) { console.error("ERREURS", bad.length, bad.slice(0, 30)); process.exit(1); }
const out = WORD ? "rapport-ar-docx.html" : "rapport-ar.html"; fs.writeFileSync(out, css + h); console.log(out, h.length);
