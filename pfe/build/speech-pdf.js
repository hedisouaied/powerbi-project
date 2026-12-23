// Prints speech.json (what to say, slide by slide) to pfe/Discours_PFE_Mission_Control.pdf,
// or speech-ar.json to Discours_PFE_Mission_Control_arabe.pdf (right to left). Usage: node speech-pdf.js [ar]
"use strict";
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const AR = process.argv[2] === "ar";
const speech = require(AR ? "./speech-ar.json" : "./speech.json"), src = fs.readFileSync(path.join(__dirname, "slides.js"), "utf8");
const titles = [...src.matchAll(/^(?:s = slide\("[^"]*", |annex\()"([^"]+)"/gm)].map(m => m[1]);
const sections = AR ? { 1: "الافتتاح", 3: "السياق والإشكالية", 6: "التحليل والتصميم", 10: "الإنجاز", 15: "المنصة والموقع العمومي", 19: "الجودة والنشر", 21: "العرض المباشر والحصيلة", 24: "الملاحق: فقط إذا طلبتها اللجنة" } : { 1: "Ouverture", 3: "Contexte et problématique", 6: "Analyse et conception", 10: "Réalisation", 15: "Plateforme et site public", 19: "Qualité et mise en ligne", 21: "Démonstration et bilan", 24: "Annexes : seulement si le jury le demande" };
if (titles.length !== Object.keys(speech).length) { throw new Error(`${titles.length} titles, ${Object.keys(speech).length} speeches`); }
const titlesAr = ["Mission Control", "مخطط العرض", "بيانات مشتتة، بلا مراقبة ولا أثر", "لا توجد أداة تجمع المتابعة والتدخل والصلاحيات", "الحل: المتابعة والتدخل والمراقبة معا", "سبع مراحل Scrum، مدة كل واحدة أسبوعان", "كل دور يرث صلاحيات الدور السابق", "البنية: React وLaravel وMySQL", "قاعدة البيانات: 32 جدولا", "مركز القيادة", "وحدات التحليل", "التدخل مباشرة من الصفحات", "ثلاث مراقبات قبل كل حفظ", "حاسوب ولوحة رقمية وهاتف", "لكل مؤسسة فضاؤها الخاص", "موقع عمومي يقدم المنتج ويبيع الاشتراك", "اشترك، ادفع، وفضاؤك جاهز", "واجهة الإدارة تسير المنصة", "219 اختبارا آليا للتحقق من التطبيق", "النشر دون فقدان البيانات", "العرض المباشر", "الحصيلة والآفاق", "شكرا", "مخطط حالات الاستعمال", "مخطط الأصناف", "ملحق: الاشتراك والدفع", "مخطط التسلسل"];
const esc = t => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\[[^\]]+\]/g, "<mark>$&</mark>").replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
const body = titles.map((t, i) => {
    const n = i + 1, ps = speech[n].map(p => { const d = /^(À dire pendant|ما يقال)/.test(p), li = /^(\d)\. ([^:]+) : (.*)$/.exec(p); return d ? `<p class="dir">${esc(p)}</p>` : li ? `<p class="li"><b>${li[1]}. ${li[2]}</b><br>${esc(li[3])}</p>` : `<p>${esc(p)}</p>`; }).join("");
    return `${sections[n] ? `<h2>${sections[n]}</h2>` : ""}<section><h3><span>${n}</span>${AR ? `<bdi dir="rtl">${titlesAr[i]}</bdi><small dir="ltr">${esc(t)}</small>` : esc(t)}</h3>${ps}</section>`;
}).join("\n");
const html = `<!DOCTYPE html><html lang="${AR ? "ar" : "fr"}" dir="${AR ? "rtl" : "ltr"}"><meta charset="utf-8"><title>Discours de soutenance : Mission Control</title><style>
@page { size: A4; margin: 18mm 20mm 18mm; @bottom-right { content: counter(page) " / " counter(pages); font: 9pt Arial; color: #55625f; } @bottom-left { content: "Mission Control · Discours de soutenance"; font: 9pt Arial; color: #55625f; } }
body { font: 13pt/1.55 Arial, sans-serif; color: #121b1a; margin: 0; }
h1 { font-size: 24pt; margin: 0 0 4pt; } .sub { color: #55625f; margin: 0 0 10pt; }
h2 { font-size: 16pt; margin: 22pt 0 8pt; break-after: avoid; } h3 { font-size: 13pt; margin: 0 0 6pt; display: flex; align-items: center; gap: 9pt; break-after: avoid; }
h3 span { flex: none; width: 23pt; height: 23pt; line-height: 23pt; text-align: center; border-radius: 50%; background: #d9a036; font-size: 11pt; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
section { margin: 0 0 16pt; break-inside: avoid; } p { margin: 0 0 7pt 32pt; } .sub { margin-left: 0; } .dir { color: #55625f; font-style: italic; }
${AR ? `body { font-size: 14pt; line-height: 1.75; } p { margin: 0 32pt 7pt 0; } p.sub { margin-right: 0; } h3 { flex-wrap: nowrap; font-size: 14pt; } h3 small { font-weight: 400; font-size: 9pt; color: #55625f; margin-right: auto; max-width: 45%; text-align: left; line-height: 1.3; }` : ""}
mark { background: #fbe9c4; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
</style>${AR ? `<h1>خطاب مناقشة مشروع التخرج</h1><p class="sub">Mission Control · المعهد العالي للدراسات التكنولوجية بسوسة<br>حوالي 12 دقيقة من الكلام، و4 إلى 5 دقائق للعرض المباشر</p>` : `<h1>Discours de soutenance</h1><p class="sub">Mission Control · Hedi Souaied · ISET de Sousse<br>Environ 12 minutes de parole, plus 4 à 5 minutes de démonstration</p>`}${body}</html>`;
const tmp = path.join(__dirname, "discours.html"), out = path.join(__dirname, "..", AR ? "Discours_PFE_Mission_Control_arabe.pdf" : "Discours_PFE_Mission_Control.pdf"); fs.writeFileSync(tmp, html);
execFileSync("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--user-data-dir=${path.join(__dirname, "chrome-print")}`, "--no-pdf-header-footer", `--print-to-pdf=${out}`, "file:///" + tmp.replace(/\\/g, "/")], { stdio: "ignore" });
console.log(out, fs.statSync(out).size);
