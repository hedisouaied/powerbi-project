// Builds the defence slides (pfe/Presentation_PFE_Mission_Control.pptx). Needs pptxgenjs on NODE_PATH.
// Usage: NODE_PATH=<node_modules> node slides.js out.pptx <apply_theme.js>
"use strict";
const path = require("path"), fs = require("fs"), pptxgen = require("pptxgenjs");
const OUT = process.argv[2], { applyTheme } = require(process.argv[3]);
const IMG = f => path.join(__dirname, "img", process.env.AR === "1" && f.startsWith("d-") ? "ar" : "", f + ".png");
const dim = f => { const b = fs.readFileSync(IMG(f)); return b.readUInt32BE(16) / b.readUInt32BE(20); };
const THEME = { name: "Mission Control", headFontFace: "Arial", bodyFontFace: "Arial", colors: { dk1: "121B1A", lt1: "FFFFFF", dk2: "0F1716", lt2: "EEF2F1",
    accent1: "D9A036", accent2: "1F7A55", accent3: "2A62B8", accent4: "B3262E", accent5: "55625F", accent6: "C9D3D0", hlink: "2A62B8", folHlink: "55625F" } };
// AR=1: Arabic deck. Texts come from ar/slides.txt, the layout is mirrored, paragraphs run right to left.
const AR = process.env.AR === "1", missing = new Set(), dict = new Map();
const TITLES = ["Mission Control", "مخطط العرض", "بيانات مشتتة، بلا مراقبة ولا أثر", "لا توجد أداة تجمع المتابعة والتدخل والصلاحيات", "الحل: المتابعة والتدخل والمراقبة معا", "ثماني مراحل Scrum، مدة كل واحدة أسبوعان", "كل دور يرث صلاحيات الدور السابق", "البنية: React وLaravel وMySQL", "قاعدة البيانات: 32 جدولا", "مركز القيادة يعرض حالة المؤسسة", "وحدات التحليل تفسر الأرقام وتتوقع", "التدخل مباشرة من الصفحات", "ثلاث مراقبات قبل كل حفظ", "تطبيق واحد للحاسوب واللوحة الرقمية والهاتف", "لكل مؤسسة فضاؤها الخاص", "موقع عمومي يقدم المنتج ويبيع الاشتراك", "اشترك، ادفع، وفضاؤك جاهز", "واجهة الإدارة تسير المنصة", "كل رقم يفسر، والمال يتابع", "استيراد ملف Excel، وحصر حساب، والتذكير بالبريد الإلكتروني", "247 اختبارا آليا للتحقق من التطبيق", "النشر دون فقدان بيانات المستخدمين", "العرض المباشر", "الحصيلة والآفاق", "شكرا", "ملحق: مخطط حالات الاستعمال", "ملحق: مخطط الأصناف", "ملحق: الاشتراك والدفع", "ملحق: مخطط التسلسل"];
if (AR) { for (const l of fs.readFileSync(path.join(__dirname, "ar", "slides.txt"), "utf8").split(/\r?\n/).filter(Boolean)) { const k = l.indexOf("=>"), a = l.slice(0, k).replace(/\\n/g, "\n"), b = l.slice(k + 2).replace(/\\n/g, "\n"); dict.set(a, b === "=" ? a : b); } }
const tr = t => { if (!AR || typeof t !== "string" || !/[a-zà-ÿ]{2}/i.test(t) || /[\u0600-\u06ff]/.test(t)) { return t; } if (dict.has(t)) { return dict.get(t); } if (!/^(web-production|UML|Mission Control$)/.test(t)) { missing.add(t); } return t; };
const nb = t => typeof t === "string" ? t.replace(/(\d) (?=\d{3})/g, "$1\u00a0").replace(/: $/, ":\u00a0") : t;
const way = t => /[a-z]/i.test(t) && !/[\u0600-\u06ff]/.test(t) ? { rtlMode: false, lang: "fr-FR" } : { rtlMode: true, lang: "ar-SA" }; // Latin-only text stays left to right
const flip = a => a === "left" || a === undefined ? "right" : a === "right" ? "left" : a;
const pres = new pptxgen(); pres.layout = "LAYOUT_WIDE"; pres.theme = { headFontFace: "Arial", bodyFontFace: "Arial" };
pres.title = tr("Mission Control : soutenance de PFE"); pres.author = "Hedi Souaied"; if (AR) { pres.rtlMode = true; }
const C = pres.SchemeColor, S = pres.ShapeType, W = 13.33, M = 0.6;

// ------------------------------------------------------------------ layouts
const ph = (name, type, o) => ({ placeholder: { options: { name, type, margin: 0, ...o, ...(AR ? { x: W - o.x - o.w, align: flip(o.align), rtlMode: true, lang: "ar-SA" } : {}) }, text: "" } });
const foot = color => ({ text: { text: tr("Mission Control · Soutenance de PFE · Hedi Souaied"), options: { ...(AR ? { align: "right", rtlMode: true } : {}), x: AR ? W - M - 8 : M, y: 7.0, w: 8, h: 0.3, fontSize: 10, color, margin: 0, valign: "middle", isTextBox: true } } });
const num = color => ({ x: AR ? M : W - M - 0.8, y: 7.0, w: 0.8, h: 0.3, fontSize: 10, color, align: AR ? "left" : "right", valign: "middle", margin: 0 });
const head = color => ph("title", "title", { x: M, y: 0.45, w: W - 2 * M, h: 1.05, fontSize: 30, bold: true, color, align: "left", valign: "top" });
pres.defineSlideMaster({ title: "Contenu", background: { color: C.background1 }, slideNumber: num(C.accent5), objects: [foot(C.accent5), head(C.text1)] });
pres.defineSlideMaster({ title: "Sombre", background: { color: C.text2 }, slideNumber: num(C.accent6), objects: [foot(C.accent6), head(C.background1)] });
pres.defineSlideMaster({ title: "Couverture", background: { color: C.text2 }, objects: [
    ph("title", "title", { x: M, y: 1.75, w: 7.4, h: 1.0, fontSize: 48, bold: true, color: C.background1, align: "left", valign: "top" }),
    ph("body", "body", { x: M, y: 2.85, w: 6.9, h: 1.2, fontSize: 20, color: C.accent6, align: "left", valign: "top" })] });

// ------------------------------------------------------------------ helpers
const SPEECH = JSON.parse(fs.readFileSync(path.join(__dirname, AR ? "speech-ar.json" : "speech.json"), "utf8")); // what to say, slide by slide
let cur, n = 0, page = 0;
const section = x => { const t = tr(x); cur = t; pres.addSection({ title: t }); };
// every object placed from the left is placed from the right instead, its text translated and set right to left
const mirror = s => {
    const mx = o => { if (o.x !== undefined && o.w !== undefined) { o.x = W - o.x - o.w; } return o; }, alt = o => { for (const k of ["altText", "objectName"]) { if (o[k] && !/ \d+$|^Pastille/.test(o[k])) { o[k] = tr(o[k]); } } return o; };
    const text = s.addText.bind(s), image = s.addImage.bind(s), shape = s.addShape.bind(s), table = s.addTable.bind(s), chart = s.addChart.bind(s);
    const run = t => typeof t === "string" ? nb(tr(t)) : { ...t, text: nb(tr(t.text)), options: { ...t.options, ...way(tr(t.text)) } };
    s.addText = (t, o) => text(Array.isArray(t) ? t.map(run) : run(t), o.placeholder ? { ...o, rtlMode: true, align: "right", fontFace: "Arial" } : mx({ ...o, align: flip(o.align), ...way(Array.isArray(t) ? t.map(u => tr(u.text ?? u)).join("") : tr(String(t))) }));
    s.addImage = o => image(alt(mx({ ...o })));
    s.addShape = (k, o) => { const p = mx({ ...o }); if (k === S.line && o.w > 0 && o.h === 0 && o.line.endArrowType) { p.flipH = !o.flipH; } return shape(k, p); };
    s.addTable = (rows, o) => table(rows.map(r => r.map(c => ({ text: tr(c.text ?? c), options: { ...(c.options || {}), align: "right", rtlMode: true, lang: "ar-SA" } })).reverse()), { ...alt(mx({ ...o })), colW: [...o.colW].reverse() });
    s.addChart = (t, data, o) => chart(t, data.map(d => ({ ...d, name: tr(d.name), labels: d.labels.map(tr) })), alt(mx({ ...o, title: tr(o.title), valAxisOrientation: "maxMin", catAxisLabelPos: "low" })));
};
const slide = (layout, title) => { const s = pres.addSlide({ masterName: layout, sectionTitle: cur }); if (AR) { mirror(s); title = TITLES[page]; } s.addText(title, { placeholder: "title" }); s.addNotes(SPEECH[++page].join("\n\n")); n = 0; return s; };
const T = (s, text, x, y, w, h, o = {}) => s.addText(text, { x, y, w, h, fontSize: 16, color: C.text1, margin: 0, valign: "top", align: "left", isTextBox: true, objectName: `Texte ${++n}`, ...o });
const box = (s, x, y, w, h, color = C.background2) => s.addShape(S.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color }, line: { color, width: 0 }, objectName: `Cadre ${++n}` });
const img = (s, f, x, y, w, alt) => { const h = w / dim(f); s.addImage({ path: IMG(f), x, y, w, h, altText: alt, objectName: alt });
    s.addShape(S.rect, { x, y, w, h, fill: { color: C.background1, transparency: 100 }, line: { color: C.accent6, width: 1 }, objectName: `Bordure ${++n}` }); return h; };
const arrow = (s, x1, y1, x2, y2) => s.addShape(S.line, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), flipH: x2 < x1, line: { color: C.accent5, width: 1.75, endArrowType: "triangle" }, objectName: `Flèche ${++n}` });
const seg = (s, x1, y1, x2, y2) => s.addShape(S.line, { x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1), line: { color: C.accent5, width: 1.5 }, objectName: `Relation ${++n}` });
const badge = (s, t, x, y, d = 0.5, fill = C.accent1, color = C.text2) => s.addText(t, { shape: S.ellipse, x, y, w: d, h: d, fill: { color: fill }, color, bold: true, fontSize: 16, align: "center", valign: "middle", margin: 0, objectName: `Pastille ${t}` });
const bullets = (l, after = 6) => l.map((t, j) => ({ text: t, options: { bullet: { indent: 14 }, breakLine: j < l.length - 1, paraSpaceAfter: after } }));
// the application's dial: an open ring and a needle
const dial = (s, x, y, d) => {
    if (AR) { s.addShape = (k, o) => pres.ShapeType && Object.getPrototypeOf(s).addShape.call(s, k, { ...o, x: o.x - x + (W - x - d) }); }
    s.addShape(S.blockArc, { x, y, w: d, h: d, angleRange: [345, 290], arcThicknessRatio: 0.045, fill: { color: C.accent5 }, line: { color: C.accent5, width: 0 }, objectName: "Cadran" });
    const c = d / 2, l = d * 0.36, k = d * 0.11;
    s.addShape(S.line, { x: x + c, y: y + c - l, w: l, h: l, flipV: true, line: { color: C.accent1, width: 14 }, objectName: "Aiguille" });
    s.addShape(S.ellipse, { x: x + c + l - k / 2, y: y + c - l - k / 2, w: k, h: k, fill: { color: C.accent1 }, line: { color: C.accent1, width: 0 }, objectName: "Repère" });
};
let s;

// ------------------------------------------------------------------ 1. cover
section("Ouverture");
s = slide("Couverture", "Mission Control");
s.addText("Conception et réalisation d'une plateforme web de pilotage et de gestion d'entreprise", { placeholder: "body" });
T(s, "ISET de Sousse · Technologies de l'Informatique\nLicence Appliquée, parcours Développement des Systèmes d'Information", M, 0.6, 7.6, 0.7, { fontSize: 14, color: C.accent6 });
[["Réalisé par", "Hedi Souaied"], ["Encadrant universitaire", "[Nom et prénom]"], ["Encadrant professionnel", "[Nom et prénom], [Entreprise d'accueil]"]].forEach(([a, b], i) => {
    T(s, a, M, 4.75 + i * 0.45, 2.6, 0.35, { color: C.accent6 }); T(s, b, M + 2.7, 4.75 + i * 0.45, 4.9, 0.35, { color: C.background1, bold: true });
});
T(s, "Année universitaire 2026 – 2027", M, 6.6, 6, 0.35, { fontSize: 14, color: C.accent6 });
dial(s, 8.35, 1.55, 4.3);

// ------------------------------------------------------------------ 2. plan
s = slide("Contenu", "Plan de la présentation");
[["Contexte et problématique", "Le besoin, l'existant et la solution proposée"], ["Analyse et conception", "Méthode Scrum, rôles, architecture et modèle de données"], ["Réalisation", "Tableau de bord, opérations, données et sécurité"],
    ["Plateforme et site public", "Plusieurs entreprises, abonnement en ligne, back office et retours de l'encadrant"], ["Qualité et mise en ligne", "Tests automatisés et déploiement"], ["Démonstration et bilan", "L'application en direct, les acquis et la suite"]].forEach(([a, b], i) => {
    const y = 1.65 + i * 0.86; badge(s, String(i + 1), M, y, 0.62); T(s, a, M + 1.0, y - 0.02, 10, 0.36, { fontSize: 20, bold: true }); T(s, b, M + 1.0, y + 0.36, 10, 0.32, { color: C.accent5 });
});

// ------------------------------------------------------------------ 3. problem
section("Contexte et problématique");
s = slide("Contenu", "Des données dispersées, sans contrôle ni trace");
[["Dispersion", "Un même chiffre existe en plusieurs versions"], ["Pas de droits", "Tout le monde peut modifier un document, ou personne"], ["Saisie libre", "« En cours » ou « encours » : les calculs sont faussés"],
    ["Calculs manuels", "Les indicateurs arrivent en retard, avec un risque d'erreur"], ["Aucune trace", "On ne sait ni qui a modifié une donnée, ni quand"], ["Pas de mobilité", "Rien n'est confortable sur téléphone ou tablette"]].forEach(([a, b], i) => {
    const x = M + (i % 3) * 4.11, y = 1.7 + Math.floor(i / 3) * 1.75; box(s, x, y, 3.91, 1.55); T(s, a, x + 0.25, y + 0.2, 3.4, 0.35, { fontSize: 20, bold: true }); T(s, b, x + 0.25, y + 0.66, 3.45, 0.75);
});
box(s, M, 5.35, W - 2 * M, 1.3, C.text2);
T(s, "Comment offrir aux équipes un outil unique, accessible partout, qui calcule les indicateurs et gère les données en toute sécurité, selon le rôle de chacun ?", M + 0.35, 5.35, W - 2 * M - 0.7, 1.3, { fontSize: 20, color: C.background1, bold: true, valign: "middle" });

// ------------------------------------------------------------------ 4. existing tools
s = slide("Contenu", "Aucun outil étudié ne réunit suivi, action et droits par rôle");
{
    const hd = t => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.text2 } } }), b = t => ({ text: t, options: { bold: true } });
    s.addTable([[hd("Solution"), hd("Points forts"), hd("Limites pour notre besoin")],
        [b("Tableurs partagés\n(Excel, Google Sheets)"), "Simples et connus de tous", "Pas de rôle par donnée, plusieurs versions, aucune validation"],
        [b("Reporting en lecture seule"), "Graphiques riches, calculs avancés", "On observe sans pouvoir agir ; licences souvent payantes"],
        [b("ERP\n(Odoo, SAP Business One)"), "Couverture fonctionnelle très large", "Coût, intégration et personnalisation lourds pour ce besoin"],
        [b("Gestion de projets\n(Trello, Jira)"), "Suivi des tâches efficace", "Ni ventes, ni finances, ni risques ; pas d'indicateurs transverses"]],
    { x: M, y: 1.7, w: W - 2 * M, colW: [3.5, 3.6, 5.03], rowH: [0.5, 1.0, 1.0, 1.0, 1.0], fontSize: 16, color: C.text1, valign: "middle", margin: [0.05, 0.15, 0.05, 0.15], border: { type: "solid", pt: 0.75, color: THEME.colors.accent6 }, objectName: "Comparaison des solutions" });
}

// ------------------------------------------------------------------ 5. solution
s = slide("Contenu", "Mission Control réunit le suivi, l'action et le contrôle");
img(s, "p-command", M, 1.7, 8.3, "Centre de commande de Mission Control");
[["35", "modules d'analyse"], ["32", "tables reliées par 61 relations"], ["3", "rôles, du plus simple au plus large"], ["67", "colonnes à valeurs contrôlées"]].forEach(([a, b], i) => {
    const y = 1.7 + i * 1.27; T(s, a, 9.3, y, 1.25, 0.9, { fontSize: 44, bold: true, valign: "middle" }); T(s, b, 10.65, y, 2.08, 0.9, { valign: "middle" });
});

// ------------------------------------------------------------------ 6. scrum
section("Analyse et conception");
s = slide("Contenu", "Huit sprints Scrum de deux semaines, chacun livré et testé");
s.addShape(S.line, { x: M + 0.8, y: 2.2, w: 10.53, h: 0, line: { color: C.accent6, width: 2 }, objectName: "Ligne de temps" });
[["Comptes", "Inscription, connexion, préférences"], ["Données et API", "Schéma, relations, flux en cache"], ["Tableau de bord", "Filtres, recherche, modules"], ["Opérations", "Tâches, calendrier, approbations"], ["Données et rôles", "Gestion des tables, droits, comptes"], ["Qualité", "Mobile, français, tests, mise en ligne"], ["Plateforme", "Entreprises, abonnements, site public"], ["Retours", "Trésorerie, équipe, import, rappels"]].forEach(([a, b], i) => {
    const x = M + i * 1.535; badge(s, String(i + 1), x + 0.38, 1.87, 0.66); box(s, x, 2.85, 1.42, 2.0); T(s, a, x + 0.1, 3.0, 1.24, 0.6, { fontSize: 14, bold: true }); T(s, b, x + 0.1, 3.62, 1.24, 1.15, { fontSize: 14, color: C.accent5 });
});
[["46", "récits utilisateur dans le backlog"], ["8", "revues de sprint avec démonstration"], ["UML", "cas d'utilisation, classes, séquences, activités"]].forEach(([a, b], i) => {
    const x = M + i * 4.11; const w = [0.8, 0.5, 1.25][i]; T(s, a, x, 5.4, w, 0.9, { fontSize: 32, bold: true, valign: "middle" }); T(s, b, x + w + 0.05, 5.4, 2.6, 0.9, { valign: "middle" });
});

// ------------------------------------------------------------------ 7. roles
s = slide("Contenu", "Chaque rôle reprend les droits du précédent et en ajoute");
[["Analyste", "Gère les opérations", ["Consulter et filtrer les modules", "Tâches, calendrier, décisions", "Traiter les approbations", "Incidents et alertes"]],
    ["Responsable", "Ajoute les données métier", ["Clients, commandes, paiements", "Projets, missions, objectifs", "Produits, fournisseurs, risques", "Supprimer une décision ou une demande"]],
    ["Administrateur", "Ajoute l'organisation", ["Employés et départements", "Comptes utilisateurs", "Attribution des rôles"]]].forEach(([a, b, l], i) => {
    const x = M + i * 4.11, y = 1.7 + (2 - i) * 0.6, dark = i === 2, col = dark ? C.background1 : C.text1; box(s, x, y, 3.91, 6.15 - y, dark ? C.text2 : C.background2);
    T(s, a, x + 0.3, y + 0.25, 3.3, 0.4, { fontSize: 24, bold: true, color: col }); T(s, b, x + 0.3, y + 0.74, 3.3, 0.35, { color: dark ? C.accent1 : C.accent5 }); T(s, bullets(l), x + 0.3, y + 1.28, 3.4, 1.85, { color: col });
});
T(s, "Un commentaire appartient à son auteur ; le journal d'activité ne peut être ni modifié ni effacé.", M, 6.42, 12, 0.35, { color: C.accent5 });

// ------------------------------------------------------------------ 8. architecture
s = slide("Contenu", "Une interface React, une API Laravel et une base MySQL");
[["Présentation", "React · TypeScript · Vite", ["38 pages et formulaires", "Calcul des indicateurs", "Thème clair ou sombre", "Ordinateur, tablette, mobile"]],
    ["Métier", "Laravel 13 · PHP 8.5", ["API REST et jetons Sanctum", "Droits par rôle et par table", "Validation de chaque champ", "Journal d'activité"]],
    ["Données", "MySQL 8", ["32 tables, clés étrangères", "67 colonnes ENUM", "Flux mis en cache", "61 relations"]]].forEach(([a, b, l], i) => {
    const x = M + i * 4.465; box(s, x, 1.75, 3.2, 3.75); T(s, a, x + 0.25, 1.95, 2.7, 0.42, { fontSize: 24, bold: true }); T(s, b, x + 0.25, 2.45, 2.8, 0.35, { fontSize: 14, color: C.accent5 }); T(s, bullets(l, 8), x + 0.25, 3.0, 2.85, 2.35);
    if (i < 2) {
        arrow(s, x + 3.3, 3.45, x + 4.365, 3.45); arrow(s, x + 4.365, 3.75, x + 3.3, 3.75);
        T(s, ["JSON + jeton", "Requêtes SQL"][i], x + 3.2, 2.95, 1.265, 0.4, { fontSize: 12, align: "center", valign: "bottom", color: C.accent5 }); T(s, ["Réponse", "Lignes"][i], x + 3.2, 3.87, 1.265, 0.3, { fontSize: 12, align: "center", color: C.accent5 });
    }
});
box(s, M, 5.85, W - 2 * M, 0.8, C.text2);
T(s, [{ text: "Hébergement : ", options: { color: C.accent1, bold: true } }, { text: "image Docker et base MySQL sur la plateforme cloud Railway", options: { color: C.background1 } }], M + 0.3, 5.85, 11.5, 0.8, { color: C.background1, valign: "middle" });

// ------------------------------------------------------------------ 9. data model
s = slide("Contenu", "32 tables, dont le cœur relie clients, commandes et projets");
{
    const e = {}, ew = 2.45, eh = 0.95, gx = 3.226;
    const ent = (k, t, sub, cx, y, dark) => { const x = M + cx * gx; e[k] = { l: x, r: x + ew, t: y, b: y + eh, mx: x + ew / 2, my: y + eh / 2 }; box(s, x, y, ew, eh, dark ? C.text2 : C.background2);
        T(s, t, x + 0.05, y + 0.15, ew - 0.1, 0.33, { bold: true, align: "center", color: dark ? C.background1 : C.text1 }); T(s, sub, x + 0.05, y + 0.52, ew - 0.1, 0.3, { fontSize: 14, align: "center", color: dark ? C.accent6 : C.accent5 }); };
    ent("c", "Client", "75", 0, 1.9); ent("o", "Commande", "450", 1, 1.9, true); ent("l", "Ligne de commande", "872", 2, 1.9); ent("p", "Produit", "13", 3, 1.9);
    ent("r", "Projet", "8", 2, 3.6, true); ent("y", "Paiement", "450", 3, 3.6);
    ent("d", "Département", "8", 0, 5.3); ent("e", "Employé", "20", 1, 5.3); ent("t", "Tâche", "100", 2, 5.3);
    const lab = (t, x, y, w, align = "center") => T(s, t, x, y, w, 0.26, { fontSize: 12, color: C.accent5, align });
    const hz = (a, b, t) => { seg(s, e[a].r, e[a].my, e[b].l, e[b].my); lab(t, e[a].r, e[a].my - 0.3, e[b].l - e[a].r); };
    hz("c", "o", "passe"); hz("o", "l", "contient"); hz("l", "p", "concerne"); hz("d", "e", "emploie"); hz("e", "t", "réalise");
    seg(s, e.r.mx, e.r.b, e.t.mx, e.t.t); lab("contient", e.r.mx + 0.12, 4.79, 1, "left");
    seg(s, e.o.mx, e.o.b, e.e.mx, e.e.t); lab("suivie par", e.o.mx + 0.12, 3.5, 1, "left");
    seg(s, e.d.mx, e.d.t, e.d.mx, 4.35); seg(s, e.d.mx, 4.35, e.r.l, 4.35); lab("porte", e.d.mx + 0.12, 4.05, 1, "left");
    const px = e.o.r - 0.4; seg(s, px, e.o.b, px, 3.22); seg(s, px, 3.22, e.y.mx, 3.22); seg(s, e.y.mx, 3.22, e.y.mx, e.y.t); lab("reçoit", px + 0.12, 2.94, 1, "left");
}
T(s, "Sous chaque nom : le nombre de lignes. La base en compte 4 384 au total.", M + 3 * 3.226, 5.4, 2.45, 0.9, { fontSize: 14, color: C.accent5 });

// ------------------------------------------------------------------ 10. command centre
section("Réalisation");
s = slide("Sombre", "Le Centre de commande montre l'état de l'entreprise");
img(s, "f-theme-sombre", M, 1.6, 8.7, "Centre de commande en thème sombre");
[["Bandeau permanent", "Santé, alertes, incidents et chiffre d'affaires"], ["Filtres globaux", "La période et le département recalculent tout"], ["Recherche Ctrl+K", "Un module, un client, une commande, un projet"], ["Personnalisable", "Indicateurs, disposition, thème, taille du texte"]].forEach(([a, b], i) => {
    const y = 1.65 + i * 1.3; T(s, a, 9.7, y, 3.03, 0.35, { bold: true, color: C.accent1, fontSize: 18 }); T(s, b, 9.7, y + 0.4, 3.03, 0.6, { color: C.background1 });
});

// ------------------------------------------------------------------ 11. analysis
s = slide("Contenu", "Les modules d'analyse expliquent les chiffres et anticipent");
[["p-terminal", "Terminal financier", "Suivre chaque indicateur dans le temps"], ["p-risk", "Radar des risques", "Classer les risques par score"], ["p-forecast", "Prévisions", "Comparer trois méthodes statistiques"]].forEach(([f, a, b], i) => {
    const x = M + i * 4.11, h = img(s, f, x, 1.75, 3.91, a); T(s, a, x, 1.95 + h, 3.9, 0.35, { fontSize: 18, bold: true }); T(s, b, x, 2.35 + h, 3.9, 0.35, { color: C.accent5 });
});
box(s, M, 5.4, W - 2 * M, 1.25);
T(s, [{ text: "Sept groupes : ", options: { bold: true } }, { text: "Pilotage, Opérations, Intelligence, Simulation, Monde, Données et Système. Les totaux sont vérifiés par des valeurs de référence, par exemple 13 936 612,92 TND de chiffre d'affaires net." }], M + 0.3, 5.4, W - 2 * M - 0.6, 1.25, { valign: "middle" });

// ------------------------------------------------------------------ 12. operations
s = slide("Contenu", "Les équipes agissent directement depuis leurs pages");
[["p-projects", "Projets", "Gantt, budget, avancement et retards"], ["p-tasks", "Tâches", "Tableau Kanban par glisser-déposer"]].forEach(([f, a, b], i) => {
    const x = M + i * 6.18, h = img(s, f, x, 1.65, 5.95, a); T(s, [{ text: a + "   ", options: { bold: true, fontSize: 18 } }, { text: b, options: { color: C.accent5 } }], x, 1.85 + h, 5.9, 0.35);
});
T(s, [{ text: "Aussi : ", options: { bold: true } }, { text: "calendrier, missions, approbations, décisions, commentaires, incidents et journal d'audit." }], M, 6.2, 12, 0.4);

// ------------------------------------------------------------------ 13. security
s = slide("Contenu", "Chaque écriture passe trois contrôles côté serveur");
[["1", "Le rôle", "Rôle insuffisant : refus 403"], ["2", "La valeur", "Hors de la liste : refus 422"], ["3", "Les liens", "Ligne utilisée ailleurs : refus 422"], ["✓", "Enregistrement", "MySQL, puis journal d'activité"]].forEach(([k, a, b], i) => {
    const y = 1.75 + i * 1.22, ok = i === 3; box(s, M, y, 4.75, 1.0, ok ? C.text2 : C.background2); badge(s, k, M + 0.22, y + 0.24, 0.52, ok ? C.accent2 : C.accent1, ok ? C.background1 : C.text2);
    T(s, a, M + 1.0, y + 0.16, 3.6, 0.35, { fontSize: 18, bold: true, color: ok ? C.background1 : C.text1 }); T(s, b, M + 1.0, y + 0.54, 3.65, 0.32, { fontSize: 14, color: ok ? C.accent6 : C.accent5 });
});
{ const h = img(s, "f-datamgmt-edit", 5.75, 1.75, 6.98, "Formulaire de modification d'un client"); T(s, "Le formulaire est généré à partir de la description de la table ; les statuts sont des listes fermées.", 5.75, 1.9 + h, 6.98, 0.5, { fontSize: 14, color: C.accent5 }); }

// ------------------------------------------------------------------ 14. responsive
s = slide("Contenu", "La même application sur ordinateur, tablette et téléphone");
{ const H = 5.0; let x = 4.44; for (const [f, a] of [["tablet-01-dashboard", "Tablette"], ["phone-01-dashboard", "Téléphone : tableau de bord"], ["phone-03-tasks", "Téléphone : tâches"]]) { const w = H * dim(f); img(s, f, x, 1.65, w, a); x += w + 0.1; } }
[["1 application", "un seul code pour tous les écrans"], ["38 pages", "contrôlées sur petit écran"], ["1 adresse par page", "à actualiser ou à partager"], ["En français", "interface, messages et données"]].forEach(([a, b], i) => {
    const y = 1.7 + i * 1.27; T(s, a, M, y, 3.7, 0.4, { fontSize: 22, bold: true }); T(s, b, M, y + 0.45, 3.7, 0.35, { color: C.accent5 });
});

// ------------------------------------------------------------------ 15. several companies
section("Plateforme et site public");
s = slide("Contenu", "Chaque entreprise travaille dans son propre espace");
[["Entreprise de démonstration", "Formule Pro · protégée", true], ["Atelier Ben Salah", "Formule Standard · 15 comptes"], ["Votre entreprise", "Formule Essentiel · 5 comptes"]].forEach(([a, b, dark], i) => {
    const x = M + i * 2.62; box(s, x, 1.75, 2.42, 1.35, dark ? C.text2 : C.background2);
    T(s, a, x + 0.2, 1.88, 2.05, 0.62, { bold: true, color: dark ? C.background1 : C.text1 }); T(s, b, x + 0.2, 2.55, 2.05, 0.4, { fontSize: 14, color: dark ? C.accent6 : C.accent5 });
    arrow(s, x + 1.21, 3.15, x + 1.21, 3.85);
});
box(s, M, 3.9, 7.66, 1.05, C.text2);
T(s, [{ text: "Une seule base MySQL : ", options: { bold: true, color: C.accent1 } }, { text: "chaque ligne porte le numéro de son entreprise", options: { color: C.background1 } }], M + 0.25, 3.9, 7.2, 1.05, { valign: "middle" });
T(s, "Une nouvelle entreprise démarre vide, avec un guide « Démarrer » : départements, employés, collègues, clients, produits, projets.", M, 5.3, 7.66, 0.8, { color: C.accent5 });
[["Classe Tenant", "Chaque lecture est limitée à l'entreprise du compte connecté"], ["Clés composites", "Une ligne ne peut pas désigner la ligne d'une autre entreprise"], ["L'entreprise vient du compte", "Jamais de la requête envoyée par le navigateur"]].forEach(([a, b], i) => {
    const y = 1.75 + i * 1.45; T(s, a, 8.75, y, 3.98, 0.4, { fontSize: 18, bold: true }); T(s, b, 8.75, y + 0.45, 3.98, 0.75, { color: C.accent5 });
});

// ------------------------------------------------------------------ 16. public website
s = slide("Contenu", "Un site public présente le produit et vend l'abonnement");
img(s, "s-site-home", M, 1.65, 7.4, "Page d'accueil du site public");
T(s, "Méga-menu, 7 espaces et 38 pages de fonctionnalités, 4 solutions métier, guide, blog, clients, partenaires, contact et vidéo de démonstration.", M, 6.15, 7.4, 0.7, { fontSize: 14, color: C.accent5 });
[["Essentiel", "79", "5 comptes"], ["Standard", "149", "15 comptes"], ["Pro", "390", "Comptes illimités"]].forEach(([a, p, b], i) => {
    const y = 1.65 + i * 1.45, f = i === 1; box(s, 8.3, y, 4.43, 1.25, f ? C.text2 : C.background2);
    T(s, a, 8.55, y + 0.2, 2.0, 0.4, { fontSize: 20, bold: true, color: f ? C.background1 : C.text1 }); T(s, b, 8.55, y + 0.68, 2.0, 0.35, { fontSize: 14, color: f ? C.accent6 : C.accent5 });
    T(s, [{ text: p, options: { fontSize: 30, bold: true } }, { text: " TND / mois", options: { fontSize: 14 } }], 10.35, y, 2.2, 1.25, { valign: "middle", align: "right", color: f ? C.accent1 : C.text1 });
});
T(s, "Trois formules payantes, sans essai gratuit", 8.3, 6.15, 4.43, 0.4, { fontSize: 14, color: C.accent5 });

// ------------------------------------------------------------------ 17. sign-up and payment
s = slide("Contenu", "S'abonner, payer, et l'espace est prêt");
[["s-signup", "Choisir une formule et remplir le formulaire"], ["s-payment", "Payer par carte"], ["s-app-start", "L'entreprise et son administrateur sont créés"]].forEach(([f, a], i) => {
    const x = M + i * 4.11; badge(s, String(i + 1), x, 1.68, 0.5); T(s, a, x + 0.65, 1.6, 3.25, 0.66, { bold: true, valign: "middle" });
    const h = img(s, f, x, 2.45, 3.91, a); if (i < 2) { arrow(s, x + 3.94, 2.45 + h / 2, x + 4.08, 2.45 + h / 2); }
});
box(s, M, 5.1, W - 2 * M, 1.45);
T(s, [{ text: "Mode test : ", options: { bold: true } }, { text: "aucune somme n'est prélevée. La carte 4242\u00a04242\u00a04242\u00a04242 est acceptée, la carte 4000\u00a00000\u00a00000\u00a00002 est refusée et son motif s'affiche. Stripe Checkout en mode test est prêt pour la production." }], M + 0.3, 5.1, W - 2 * M - 0.6, 1.45, { valign: "middle" });

// ------------------------------------------------------------------ 18. back office
s = slide("Contenu", "Le back office fait tourner la plateforme");
img(s, "s-bo-companies", M, 1.65, 7.4, "Back office : entreprises");
T(s, "L'équipe de la plateforme ne voit jamais les données d'une entreprise : seulement ses nombres de comptes et de lignes.", M, 6.15, 7.4, 0.7, { fontSize: 14, color: C.accent5 });
[["Inscriptions", "Paiements en attente, payés ou échoués"], ["Entreprises", "Créer, activer, changer la formule, suspendre"], ["Contenu du site", "Articles, partenaires et clients"], ["Messages", "Reçus par le formulaire de contact"], ["Administrateurs et journal", "Qui a fait quoi, et quand"]].forEach(([a, b], i) => {
    const y = 1.65 + i * 0.95; T(s, a, 8.3, y, 4.43, 0.38, { fontSize: 18, bold: true }); T(s, b, 8.3, y + 0.42, 4.43, 0.35, { fontSize: 14, color: C.accent5 });
});

// ------------------------------------------------------------------ 19. adviser review: figures and money
section("Retours de l'encadrant");
s = slide("Contenu", "Chaque chiffre s'explique, et l'argent se suit");
[["f-twin-3d", "Campus", "couleur = incidents critiques, hauteur = critiques + retards"], ["p-cash", "Trésorerie", "qui doit, depuis quand, les trois prochains mois"]].forEach(([f, a, b], i) => {
    const x = M + i * 6.18, h = img(s, f, x, 1.65, 5.95, a); T(s, [{ text: a + "   ", options: { bold: true, fontSize: 18 } }, { text: b, options: { color: C.accent5 } }], x, 1.85 + h, 5.9, 0.6);
});
T(s, [{ text: "Aussi : ", options: { bold: true } }, { text: "« Pourquoi pas 100 % » sous la note de santé, coût réel et prévision de chaque projet, charge de l'équipe." }], M, 6.2, 12, 0.4);

// ------------------------------------------------------------------ 20. adviser review: import, spaces, e-mails
s = slide("Contenu", "Import Excel, espaces par département, rappels");
[["f-import-preview", "Import", "chaque ligne vérifiée, tout ou rien"], ["f-dept-space", "Espace Ventes", "un compte qui ne voit que son département"]].forEach(([f, a, b], i) => {
    const x = M + i * 6.18, h = img(s, f, x, 1.65, 5.95, a); T(s, [{ text: a + "   ", options: { bold: true, fontSize: 18 } }, { text: b, options: { color: C.accent5 } }], x, 1.85 + h, 5.9, 0.6);
});
T(s, [{ text: "Chaque matin : ", options: { bold: true } }, { text: "échéances du lendemain, retards, approbations en attente, chef de département prévenu après 3 jours ; résumé le lundi." }], M, 6.2, 12, 0.4);

// ------------------------------------------------------------------ 21. tests
section("Qualité et mise en ligne");
s = slide("Contenu", "247 contrôles automatiques valident l'application");
s.addChart(pres.charts.BAR, [{ name: "Vérifications", labels: ["API (PHPUnit)", "Plateforme et site public", "Pages métier et droits", "Gestion des données et rôles", "Téléphone et tablette", "Parcours principal"], values: [84, 55, 45, 28, 18, 17] }], {
    x: M, y: 1.65, w: 7.9, h: 5.0, barDir: "bar", barGapWidthPct: 55, chartColors: [C.accent2], catAxisOrientation: "maxMin", showValue: true, dataLabelPosition: "outEnd", dataLabelColor: C.text1, dataLabelFontSize: 16, dataLabelFontBold: true, dataLabelFontFace: "+mn-lt",
    catAxisLabelColor: C.text1, catAxisLabelFontSize: 14, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valAxisMinVal: 0, valGridLine: { style: "none" }, catGridLine: { style: "none" }, showLegend: false,
    showTitle: true, title: "Nombre de contrôles par suite, tous réussis", titleFontSize: 14, titleColor: C.accent5, titleFontFace: "+mn-lt", altText: "Contrôles par suite de tests : 84, 55, 45, 28, 18 et 17", objectName: "Contrôles par suite" });
[["568", "assertions dans les 84 tests de l'API"], ["5", "suites dans un vrai navigateur Chrome"], ["3", "rôles testés sur les pages métier"]].forEach(([a, b], i) => {
    const y = 1.75 + i * 1.65; box(s, 8.95, y, 3.78, 1.45); T(s, a, 9.2, y, 1.2, 1.45, { fontSize: 36, bold: true, valign: "middle" }); T(s, b, 10.45, y, 2.15, 1.45, { valign: "middle" });
});

// ------------------------------------------------------------------ 16. deployment
s = slide("Contenu", "La mise en ligne ne perd aucune donnée des utilisateurs");
[["Tester", "API et navigateur"], ["Versionner", "Git et GitHub"], ["Construire", "Docker en deux étapes"], ["Mettre en ligne", "Railway : web et MySQL"], ["Vérifier", "Tests sur l'adresse publique"]].forEach(([a, b], i) => {
    const x = M + i * 2.495, dark = i === 3; box(s, x, 1.85, 2.15, 2.1, dark ? C.text2 : C.background2); badge(s, String(i + 1), x + 0.2, 2.05, 0.5); T(s, a, x + 0.2, 2.7, 1.9, 0.35, { bold: true, color: dark ? C.background1 : C.text1 }); T(s, b, x + 0.2, 3.08, 1.8, 0.75, { fontSize: 14, color: dark ? C.accent6 : C.accent5 });
    if (i < 4) { arrow(s, x + 2.19, 2.9, x + 2.455, 2.9); }
});
[["Données protégées", "Une nouvelle version met à jour la structure de la base sans effacer ce que les utilisateurs ont saisi."], ["Secrets hors du code", "Les clés et l'accès à la base sont des variables du service, jamais dans le dépôt Git."]].forEach(([a, b], i) => {
    const x = M + i * 6.2; T(s, a, x, 4.45, 5.8, 0.4, { fontSize: 20, bold: true }); T(s, b, x, 4.95, 5.6, 0.8);
});
T(s, [{ text: "web-production-7ed674ac.up.railway.app", options: { hyperlink: { url: "https://web-production-7ed674ac.up.railway.app" }, bold: true } }], M, 6.2, 8, 0.4, { color: C.accent3, fontSize: 18 });

// ------------------------------------------------------------------ 17. demo
section("Démonstration et bilan");
s = slide("Sombre", "Démonstration");
[["Filtrer", "le Centre de commande par période et département"], ["Créer", "une tâche, puis actualiser la page"], ["Modifier", "le statut d'un client dans la gestion des données"], ["Retrouver", "ces actions dans le journal d'audit"], ["Comparer", "avec un compte analyste : clients en lecture seule"], ["S'abonner", "depuis le site avec la carte de test"]].forEach(([a, b], i) => {
    const y = 1.6 + i * 0.86; badge(s, String(i + 1), M, y, 0.6); T(s, [{ text: a + " ", options: { bold: true, color: C.accent1 } }, { text: b, options: { color: C.background1 } }], M + 0.95, y, 7.0, 0.6, { fontSize: 18, color: C.background1, valign: "middle" });
});
dial(s, 9.0, 1.9, 3.6);

// ------------------------------------------------------------------ 18. conclusion
s = slide("Contenu", "Les objectifs sont atteints et la suite est tracée");
[["Réalisé", ["Une source unique de 32 tables", "Plusieurs entreprises isolées", "Des droits selon trois rôles", "Des indicateurs automatiques", "Une trace de chaque modification", "Une application testée et en ligne", "Import Excel et rappels par e-mail"]], ["Appris", ["Modéliser avec UML", "Sécuriser une API côté serveur", "Construire une interface React", "Automatiser les tests", "Faire évoluer une base en production"]],
    ["À venir", ["Paiement réel et factures", "Envoi réel des e-mails (Brevo)", "Import depuis la comptabilité", "Historique des versions", "Double authentification"]]].forEach(([a, l], i) => {
    const x = M + i * 4.11, dark = i === 2, col = dark ? C.background1 : C.text1; box(s, x, 1.75, 3.91, 4.6, dark ? C.text2 : C.background2); T(s, a, x + 0.3, 2.0, 3.3, 0.45, { fontSize: 24, bold: true, color: dark ? C.accent1 : col }); T(s, bullets(l, 12), x + 0.3, 2.7, 3.45, 3.5, { color: col });
});

// ------------------------------------------------------------------ 19. thanks
s = slide("Couverture", "Merci");
s.addText("Je suis à votre disposition pour vos questions", { placeholder: "body" });
T(s, "Hedi Souaied · ISET de Sousse", M, 6.6, 6, 0.35, { color: C.accent6 }); dial(s, 8.35, 1.55, 4.3);

// ------------------------------------------------------------------ annex: UML for the jury's questions
section("Annexe");
const annex = (title, f, points) => {
    const t = slide("Contenu", title), H = 6.4, w = Math.min(H * dim(f), 7.6), h = w / dim(f);
    t.addImage({ path: IMG(f), x: W - M - w, y: 0.4 + (H - h) / 2, w, h, altText: title, objectName: title }); T(t, bullets(points, 12), M, 1.75, 4.2, 4.2);
};
annex("Annexe : cas d'utilisation", "d-uc-global", ["Cinq acteurs : visiteur, trois rôles d'entreprise, administrateur de la plateforme", "Le responsable hérite de l'analyste", "L'administrateur hérite du responsable"]);
annex("Annexe : classes", "d-class-global", ["Principales entités du modèle", "Une commande est composée de lignes", "L'employé est au centre des opérations", "Version lisible dans le rapport, chapitre 2"]);
annex("Annexe : inscription et paiement", "d-seq-s7", ["Le formulaire attend le paiement, chiffré", "L'entreprise est créée après une carte acceptée", "Une carte refusée affiche son motif"]);
annex("Annexe : séquence", "d-seq-s5", ["Modification d'un client", "Contrôle du rôle, de la valeur, puis des clés étrangères", "Écriture, puis journal d'activité"]);

if (missing.size) { console.error("sans traduction :", [...missing].join("\n")); process.exit(1); }
(async () => { await pres.writeFile({ fileName: OUT }); await applyTheme(OUT, THEME); console.log("pptx", OUT, fs.statSync(OUT).size); })().catch(e => { console.error(e); process.exit(1); });
