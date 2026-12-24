"use strict";

/** World modules: Business Digital Twin (11) with a 2D operations map, and the 3D Interactive Environment (19) built with
 *  CSS 3D transforms (no WebGL library: small bundle, works in the Power BI sandbox; 2D map is the fallback).
 *  Geographical Intelligence (21): schematic tile map of the 7 Tunisian regions present in the data — no fabricated coordinates. */
import type { Ctx } from "../app";
import { Row } from "../core/data";
import { critTone, day, deptProblems, isRevenue, kpis, OPEN_INCIDENT, sum, warehouseHealth } from "../core/engine";
import { bar, btn, card, chip, fmt, h, icon, iconBtn, s, select, tabs } from "../core/ui";

function title(el: HTMLElement, t: string, sub: string, ...extra: Node[]): void { el.appendChild(h("div", "mc-page-title", h("h1", null, t), h("span", "mc-muted", sub), h("div", "mc-row-gap mc-push", ...extra))); }

// ------------------------------------------------------------------ 3D campus (CSS 3D)
interface Block { id: string; kind: "Département" | "Entrepôt"; label: string; line: string; sentence: string; x: number; y: number; w: number; d: number; hgt: number; tone: string; onClick: () => void }
/** Departments: colour = open critical incidents (red from 3), height = critical incidents + late tasks.
 *  Warehouses: colour = stock health (see warehouseHealth). */
function blocks(c: Ctx): Block[] {
    const out: Block[] = [];
    const deps = deptProblems(c.ix);
    const maxP = Math.max(1, ...deps.map(d => d.crit + d.late));
    deps.forEach((d, i) => {
        out.push({ id: d.id, kind: "Département", label: d.name, line: d.line, sentence: d.sentence, x: (i % 4) * 100 - 170, y: Math.floor(i / 4) * 110 - 120, w: 62, d: 62, hgt: 24 + 136 * ((d.crit + d.late) / maxP), tone: d.tone, onClick: () => c.select("department", d.id) });
    });
    warehouseHealth(c.ix).forEach((w, i) => {
        out.push({ id: w.name, kind: "Entrepôt", label: w.name, line: w.line, sentence: w.sentence, x: i * 128 - 150, y: 130, w: 96, d: 48, hgt: 30, tone: w.tone, onClick: () => { c.s.m.twinSel = `wh:${w.name}`; c.go("twin"); } });
    });
    return out;
}
/** The building that needs attention first, in one sentence (red before orange, then the most problems). */
export function campusHeadline(c: Ctx): string {
    const rank = (t: string): number => (t === "bad" ? 2 : t === "warn" ? 1 : 0);
    const deps = deptProblems(c.ix).sort((a, b) => rank(b.tone) - rank(a.tone) || (b.crit + b.late) - (a.crit + a.late));
    const top = deps[0];
    if (!top || top.crit + top.late === 0) { return "Aucun département n'a d'incident critique ni de tâche en retard."; }
    return `Le plus urgent — ${top.sentence}`;
}
/** Flat labels drawn over the scene: each sits above its roof; when it would cover another one it moves to the nearest
 *  free place (up first, then sideways), inside the scene, with a line down to the roof. Compact labels (home page)
 *  show the name only; the sentence is in the building's tooltip and under the campus. */
function placeTags(scene: HTMLElement, layer: HTMLElement, tags: Array<{ b: Block; top: HTMLElement }>, compact: boolean): void {
    if (!scene.isConnected) { return; }
    layer.textContent = "";
    const sr = scene.getBoundingClientRect();
    const items = tags.map(t => { const r = t.top.getBoundingClientRect(); return { t, x: r.left + r.width / 2 - sr.left, y: r.top + r.height / 2 - sr.top }; }).sort((a, b) => b.y - a.y);
    const placed: Array<{ l: number; r: number; t: number; b: number }> = [];
    const free = (q: { l: number; r: number; t: number; b: number }): boolean => q.t >= 2 && q.l >= 2 && q.r <= sr.width - 2 && !placed.some(p => q.l < p.r + 4 && q.r > p.l - 4 && q.t < p.b + 3 && q.b > p.t - 3);
    items.forEach(({ t, x, y }) => {
        const name = compact && t.b.kind === "Entrepôt" ? t.b.label.replace(/^Entrepôt (de |d')?/i, "") : t.b.label;
        const tag = h("div", `mc-tag mc-block-${t.b.tone}${compact ? " mc-tag-compact" : ""}`, h("b", null, h("i"), name), compact ? "" : h("span", null, t.b.line));
        const stem = h("div", "mc-tag-stem");
        layer.append(stem, tag);
        const w = tag.offsetWidth, ht = tag.offsetHeight;
        const at = (dx: number, dy: number): { l: number; r: number; t: number; b: number } => ({ l: x - w / 2 + dx, r: x + w / 2 + dx, t: y - 8 - ht + dy, b: y - 8 + dy });
        let box = at(0, 0);
        search: for (let d = 0; d <= 320; d += 6) {
            for (const [dx, dy] of [[0, -d], [-d, -d / 3], [d, -d / 3], [-d, 0], [d, 0], [-d, d / 3], [d, d / 3], [0, d / 2]]) {
                const q = at(dx, dy);
                if (free(q)) { box = q; break search; }
            }
        }
        placed.push(box);
        tag.style.left = `${box.l}px`; tag.style.top = `${box.t}px`;
        // the line runs from the roof to the label's nearest edge
        const sx = Math.max(box.l + 4, Math.min(box.r - 4, x)), len = Math.hypot(sx - x, box.b - y);
        stem.style.left = `${x}px`; stem.style.top = `${y}px`; stem.style.height = `${len}px`;
        stem.style.transform = `rotate(${Math.atan2(-(sx - x), box.b - y)}rad)`;
    });
}
function setView(world: HTMLElement, v: { rx: number; rz: number; zoom: number; px: number; py: number }, scale: number): void {
    world.style.transform = `translate(${v.px}px, ${v.py}px) scale(${scale}) rotateX(${v.rx}deg) rotateZ(${v.rz}deg)`;
    // the labels turn the other way so that they always face the screen
    world.style.setProperty("--mc-rx", `${-v.rx}deg`); world.style.setProperty("--mc-rz", `${-v.rz}deg`);
}
export function campus(c: Ctx, host: HTMLElement, opts: { mini?: boolean } = {}): void {
    const view = c.m<{ rx: number; rz: number; zoom: number; px: number; py: number }>("campusView", () => ({ rx: 58, rz: -38, zoom: 1, px: 0, py: 0 }));
    const scene = h("div", { class: `mc-scene${opts.mini ? " mc-scene-mini" : ""}`, role: "group", "aria-label": "Campus 3D : départements et entrepôts" });
    const world = h("div", "mc-world"); setView(world, opts.mini ? { rx: 58, rz: -38, zoom: 1, px: 0, py: 0 } : view, opts.mini ? 0.62 : view.zoom);
    world.appendChild(h("div", "mc-ground"));
    world.appendChild(h("div", "mc-ground-ring"));
    const tags: Array<{ b: Block; top: HTMLElement }> = [];
    const layer = h("div", "mc-tags");
    blocks(c).forEach(b => {
        const el = h("button", { class: `mc-block mc-block-${b.tone}${b.kind === "Entrepôt" ? " mc-block-wh" : ""}`, type: "button", style: { width: `${b.w}px`, height: `${b.d}px`, transform: `translate3d(${b.x}px, ${b.y}px, 0)` }, "aria-label": b.sentence, title: b.sentence });
        const z = b.hgt;
        const top = h("div", { class: "mc-face mc-top", style: { transform: `translateZ(${z}px)` } }); el.appendChild(top);
        tags.push({ b, top });
        [0, b.d].forEach(y => el.appendChild(h("div", { class: "mc-face mc-front", style: { height: `${z}px`, transform: "rotateX(90deg)", transformOrigin: "top", top: `${y}px` } })));
        [0, b.w].forEach(x => el.appendChild(h("div", { class: "mc-face mc-wall", style: { width: `${z}px`, transform: "rotateY(-90deg)", transformOrigin: "left", left: `${x}px` } })));
        el.onclick = (e): void => { e.stopPropagation(); b.onClick(); };
        world.appendChild(el);
    });
    scene.appendChild(world); scene.appendChild(layer);
    const relayout = (): void => placeTags(scene, layer, tags, !!opts.mini);
    window.requestAnimationFrame(relayout);
    world.addEventListener("transitionend", relayout);
    window.addEventListener("resize", relayout);
    if (!opts.mini) {
        let drag: { x: number; y: number; rz: number; rx: number } | null = null;
        scene.onmousedown = (e: MouseEvent): void => { drag = { x: e.clientX, y: e.clientY, rz: view.rz, rx: view.rx }; };
        scene.onmousemove = (e: MouseEvent): void => { if (!drag) { return; } view.rz = drag.rz + (e.clientX - drag.x) * 0.4; view.rx = Math.max(20, Math.min(80, drag.rx - (e.clientY - drag.y) * 0.3)); setView(world, view, view.zoom); relayout(); };
        scene.onmouseup = scene.onmouseleave = (): void => { drag = null; };
        scene.onwheel = (e: WheelEvent): void => { e.preventDefault(); view.zoom = Math.max(0.5, Math.min(2.2, view.zoom - e.deltaY * 0.001)); setView(world, view, view.zoom); relayout(); };
    }
    host.appendChild(scene);
}

// ------------------------------------------------------------------ Digital Twin (11) + 3D environment (19)
export function twin(c: Ctx, el: HTMLElement): void {
    const mode = c.m<string>("twinMode", () => "2d");
    const view = c.m<{ rx: number; rz: number; zoom: number; px: number; py: number }>("campusView", () => ({ rx: 58, rz: -38, zoom: 1, px: 0, py: 0 }));
    title(el, "Jumeau numérique de l'entreprise", "Départements, entrepôts, projets, fournisseurs et régions clients avec des flux dimensionnés par les vrais indicateurs. Données historiques synthétiques — pas de télémétrie en direct.",
        tabs([{ id: "2d", label: "Carte des opérations 2D", icon: "Network" }, { id: "3d", label: "Environnement 3D", icon: "Cuboid" }], mode, v => { c.s.m.twinMode = v; c.rerender(); }));
    const g = h("div", "mc-grid mc-g-graph"); el.appendChild(g);
    if (mode === "3d") {
        const cd = card("Campus 3D", { icon: "Rotate3d", sub: "Glissez pour pivoter · molette pour zoomer · cliquez sur un bâtiment · couleur = incidents critiques (rouge dès 3), hauteur = incidents critiques + tâches en retard, entrepôts = santé du stock", actions: [
            iconBtn("RotateCcw", "Pivoter à gauche", () => { view.rz -= 20; c.rerender(); }), iconBtn("RefreshCw", "Pivoter à droite", () => { view.rz += 20; c.rerender(); }),
            iconBtn("Plus", "Zoom avant", () => { view.zoom = Math.min(2.2, view.zoom + 0.15); c.rerender(); }), iconBtn("Minus", "Zoom arrière", () => { view.zoom = Math.max(0.5, view.zoom - 0.15); c.rerender(); }),
            iconBtn("ArrowLeft", "Déplacer à gauche", () => { view.px -= 40; c.rerender(); }), iconBtn("ArrowRight", "Déplacer à droite", () => { view.px += 40; c.rerender(); }),
            btn("Réinitialiser la vue", { small: true, onClick: () => { c.s.m.campusView = { rx: 58, rz: -38, zoom: 1, px: 0, py: 0 }; c.rerender(); } })] });
        campus(c, cd.body);
        cd.body.appendChild(h("div", "mc-small mc-muted", "Clavier : Tab jusqu'à un bâtiment, Entrée pour l'inspecter. Si la 3D n'est pas disponible, utilisez l'onglet carte 2D (mêmes données, mêmes interactions)."));
        g.appendChild(cd.el);
    } else {
        const cd = card("Carte des opérations", { icon: "Network", sub: "Épaisseur = volume du flux (CA, stock ou tâches) · animé pour les plus gros volumes", actions: [iconBtn("Plus", "Zoom avant", () => { c.s.m.twinZoom = Math.min(2, (c.s.m.twinZoom ?? 1) + 0.2); c.rerender(); }), iconBtn("Minus", "Zoom arrière", () => { c.s.m.twinZoom = Math.max(0.6, (c.s.m.twinZoom ?? 1) - 0.2); c.rerender(); }), btn("Réinitialiser", { small: true, onClick: () => { c.s.m.twinZoom = 1; c.s.m.twinPan = 0; c.rerender(); } })] });
        const W = 900, H = 440, z = c.s.m.twinZoom ?? 1, pan = c.s.m.twinPan ?? 0;
        const svg = s("svg", { viewBox: `${(W - W / z) / 2 - pan} ${(H - H / z) / 2} ${W / z} ${H / z}`, class: "mc-twin2d", role: "img", "aria-label": "Carte des opérations" });
        const col = (xs: string[], x: number): Map<string, { x: number; y: number }> => { const m = new Map<string, { x: number; y: number }>(); xs.forEach((id, i) => m.set(id, { x, y: 40 + (i + 0.5) * ((H - 60) / Math.max(1, xs.length)) })); return m; };
        const suppliers = c.d.suppliers.slice().sort((a, b) => a.risk_level.localeCompare(b.risk_level)).slice(0, 12);
        const whs = Array.from(new Set(c.d.inventory_snapshots.map(i => i.warehouse))).sort();
        const deps = c.d.departments.map(d => d.department_id);
        const regions = Array.from(new Set(c.d.customers.map(x => x.region))).sort();
        const projects = c.d.projects.slice(0, 10);
        const P = { s: col(suppliers.map(x => x.supplier_id), 70), w: col(whs, 250), d: col(deps, 450), p: col(projects.map(x => x.project_id), 640), r: col(regions, 820) };
        const flows: Array<{ a: { x: number; y: number }; b: { x: number; y: number }; v: number; label: string }> = [];
        suppliers.forEach(sp => whs.forEach(w => { const v = c.d.inventory_snapshots.filter(i => i.supplier_id === sp.supplier_id && i.warehouse === w).reduce((a, i) => a + i.quantity_on_hand, 0); if (v) { flows.push({ a: P.s.get(sp.supplier_id)!, b: P.w.get(w)!, v, label: `${sp.supplier_name} → ${w} : ${v} unités en stock (relevés)` }); } }));
        whs.forEach((w, i) => { const d = deps[i % deps.length]; const ops = c.d.departments.find(x => x.department_name === "Opérations" || x.department_name === "Chaîne logistique")?.department_id ?? d; flows.push({ a: P.w.get(w)!, b: P.d.get(ops)!, v: 1, label: `${w} dessert ${c.ix.deptName(ops)}` }); });
        projects.forEach(pj => { const v = c.d.tasks.filter(t => t.project_id === pj.project_id && t.task_status !== "Terminé").length; flows.push({ a: P.d.get(pj.department_id)!, b: P.p.get(pj.project_id)!, v: Math.max(1, v), label: `${c.ix.deptName(pj.department_id)} → ${pj.project_name} : ${v} tâches ouvertes` }); });
        regions.forEach(r => deps.forEach(d => { const v = sum(c.d.sales_orders.filter(o => isRevenue(o) && c.ix.cust.get(o.customer_id)?.region === r && c.ix.empDept(o.sales_owner_id) === d), o => o.net_amount_tnd); if (v) { flows.push({ a: P.d.get(d)!, b: P.r.get(r)!, v: v / 1e5, label: `${c.ix.deptName(d)} → ${r} : ${fmt.compact(v)} de CA` }); } }));
        const maxV = Math.max(...flows.map(f => f.v));
        flows.forEach(f => { if (!f.a || !f.b) { return; } const w = 0.6 + 5 * (f.v / maxV); svg.appendChild(s("path", { d: `M${f.a.x},${f.a.y} C${(f.a.x + f.b.x) / 2},${f.a.y} ${(f.a.x + f.b.x) / 2},${f.b.y} ${f.b.x},${f.b.y}`, class: `mc-flow${f.v / maxV > 0.4 && !c.reduced ? " mc-edge-flow" : ""}`, "stroke-width": w.toFixed(2) }, s("title", {}, document.createTextNode(f.label) as any))); });
        const node = (pos: { x: number; y: number } | undefined, label: string, kind: string, toneC: string, onClick: () => void, sub = ""): void => { if (!pos) { return; } const gg = s("g", { class: `mc-twin-node mc-fill-${toneC}`, transform: `translate(${pos.x},${pos.y})`, tabindex: "0", role: "button", "aria-label": `${kind} ${label} ${sub}` }); gg.appendChild(s("rect", { x: "-62", y: "-13", width: "124", height: "26", rx: "7" })); const t = s("text", { x: "0", y: "4", "text-anchor": "middle" }); t.textContent = label.length > 18 ? label.slice(0, 17) + "…" : label; gg.appendChild(t); const tt = s("title", {}); tt.textContent = `${kind}: ${label} ${sub}`; gg.appendChild(tt); gg.addEventListener("click", onClick); gg.addEventListener("keydown", (e: Event) => { if ((e as KeyboardEvent).key === "Enter") { onClick(); } }); svg.appendChild(gg); };
        ["Fournisseurs", "Entrepôts", "Départements", "Projets", "Régions clients"].forEach((l, i) => { const t = s("text", { x: String([70, 250, 450, 640, 820][i]), y: "20", "text-anchor": "middle", class: "mc-twin-col" }); t.textContent = l; svg.appendChild(t); });
        suppliers.forEach(sp => node(P.s.get(sp.supplier_id), sp.supplier_name, "Fournisseur", sp.risk_level === "Élevée" ? "bad" : sp.risk_level === "Moyenne" ? "warn" : "good", () => c.select("supplier", sp.supplier_id), `risque ${sp.risk_level}`));
        const whTone = new Map(warehouseHealth(c.ix).map(x => [x.name, x.tone]));
        whs.forEach(w => node(P.w.get(w), w, "Entrepôt", whTone.get(w) ?? "good", () => { c.s.m.twinSel = `wh:${w}`; c.rerender(); }));
        c.d.departments.forEach(d => { const crit = c.d.incidents.filter(x => x.department_id === d.department_id && OPEN_INCIDENT.has(x.incident_status) && x.severity === "Critique").length; node(P.d.get(d.department_id), d.department_name, "Département", critTone(crit), () => c.select("department", d.department_id), `${crit} incidents critiques`); });
        projects.forEach(pj => node(P.p.get(pj.project_id), pj.project_name, "Projet", pj.project_status === "À risque" ? "bad" : pj.project_status === "Terminé" ? "good" : "info", () => c.select("project", pj.project_id), pj.project_status));
        regions.forEach(r => node(P.r.get(r), r, "Région", "violet", () => { c.s.m.geoSel = r; c.go("geo"); }));
        cd.body.appendChild(svg);
        cd.body.appendChild(h("div", "mc-row-gap", btn("Déplacer à gauche", { small: true, icon: "ArrowLeft", onClick: () => { c.s.m.twinPan = (c.s.m.twinPan ?? 0) + 60; c.rerender(); } }), btn("Déplacer à droite", { small: true, icon: "ArrowRight", onClick: () => { c.s.m.twinPan = (c.s.m.twinPan ?? 0) - 60; c.rerender(); } }), h("span", "mc-small mc-muted", "Les 12 premiers fournisseurs et 10 projets sont affichés pour la lisibilité.")));
        g.appendChild(cd.el);
    }
    // inspector column
    const side = card("Nœud sélectionné", { icon: "Crosshair" });
    const sel = c.s.m.twinSel as string | undefined;
    if (sel?.startsWith("wh:")) {
        const w = sel.slice(3); const latest = new Map<string, Row>(); c.d.inventory_snapshots.filter(x => x.warehouse === w).sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date)).forEach(x => latest.set(x.product_id, x));
        const rows = Array.from(latest.values()); const low = rows.filter(x => x.quantity_on_hand < x.reorder_point);
        const wh = warehouseHealth(c.ix).find(x => x.name === w);
        side.body.append(h("b", null, w), wh ? h("div", `mc-small mc-tone-${wh.tone}`, wh.sentence) : "", h("div", "mc-small mc-muted", `${rows.length} produits au dernier relevé · ${low.length} sous le point de commande · ${rows.reduce((a, x) => a + x.quantity_on_hand, 0)} unités`));
        low.slice(0, 10).forEach(x => { const r = h("div", "mc-ins-row mc-click", h("span", null, c.ix.prodName(x.product_id)), h("span", "mc-tone-warn mc-small", `${x.quantity_on_hand} < ${x.reorder_point}`)); r.onclick = (): void => c.select("product", x.product_id); side.body.appendChild(r); });
    } else {
        side.body.appendChild(h("div", "mc-muted", "Cliquez sur un département, un entrepôt, un fournisseur, un projet ou une région. Départements, fournisseurs et projets ouvrent la fiche complète."));
        const k = kpis(c.ix, c.ec);
        side.body.appendChild(h("div", "mc-stat-grid", h("div", "mc-stat", h("span", null, "Chiffre d'affaires"), h("b", null, fmt.compact(k.netRevenue))), h("div", "mc-stat", h("span", null, "Incidents ouverts"), h("b", null, String(k.openIncidents))), h("div", "mc-stat", h("span", null, "Tâches en retard"), h("b", null, String(k.overdueTasks)))));
    }
    g.appendChild(side.el);
}

// ------------------------------------------------------------------ Geographical Intelligence (21)
const TILES: Record<string, { col: number; row: number }> = { Bizerte: { col: 1, row: 0 }, Tunis: { col: 2, row: 1 }, Nabeul: { col: 3, row: 1 }, Sousse: { col: 3, row: 2 }, Monastir: { col: 3, row: 3 }, Sfax: { col: 2, row: 4 }, Gabes: { col: 1, row: 5 } };
export function geo(c: Ctx, el: HTMLElement): void {
    const metric = c.m<string>("geoMetric", () => "revenue");
    const sel = c.m<string>("geoSel", () => "");
    const seg = c.m<string>("geoSeg", () => "");
    title(el, "Intelligence géographique", "Carte schématique des régions clients présentes dans les données (positions relatives nord-sud, sans échelle ; aucune coordonnée inventée). Entrepôts et sites des employés sont indiqués en texte.");
    const regions = Array.from(new Set(c.d.customers.map(x => x.region))).sort();
    const stats = new Map<string, { rev: number; cust: number; atRisk: number; churned: number; orders: number; acv: number }>();
    regions.forEach(r => { const cs = c.d.customers.filter(x => x.region === r && (!seg || x.customer_segment === seg)); const ids = new Set(cs.map(x => x.customer_id)); const os = c.d.sales_orders.filter(o => isRevenue(o) && ids.has(o.customer_id) && day(o.order_date) >= c.ec.p.from && day(o.order_date) <= c.ec.p.to); stats.set(r, { rev: sum(os, o => o.net_amount_tnd), cust: cs.length, atRisk: cs.filter(x => x.customer_status === "À risque").length, churned: cs.filter(x => x.customer_status === "Perdu").length, orders: os.length, acv: sum(cs, x => x.annual_contract_value_tnd) }); });
    const val = (r: string): number => { const x = stats.get(r)!; return metric === "revenue" ? x.rev : metric === "customers" ? x.cust : metric === "atrisk" ? (x.cust ? x.atRisk / x.cust : 0) : x.acv; };
    const fmtV = (v: number): string => metric === "atrisk" ? fmt.pct(v) : metric === "customers" ? fmt.int(v) : fmt.compact(v);
    const max = Math.max(...regions.map(val), 1);
    el.appendChild(h("div", "mc-filters", tabs([["revenue", "Chiffre d'affaires"], ["customers", "Clients"], ["atrisk", "Part à risque"], ["acv", "Valeur du contrat"]].map(([id, l]) => ({ id, label: l })), metric, v => { c.s.m.geoMetric = v; c.rerender(); }),
        select(Array.from(new Set(c.d.customers.map(x => x.customer_segment))).sort().map(v => ({ value: v, label: v })), seg, v => { c.s.m.geoSeg = v; c.rerender(); }, "Segment (filtre de territoire)", "Tous"), sel ? btn("Retirer la région", { small: true, icon: "X", onClick: () => { c.s.m.geoSel = ""; c.rerender(); } }) : null));
    const g = h("div", "mc-grid mc-g-2"); el.appendChild(g);
    const map = card("Tunisie — régions clients", { icon: "Map", sub: "Intensité = indicateur choisi · cliquez sur une région pour filtrer" });
    const grid = h("div", "mc-tilemap");
    regions.forEach(r => { const t = TILES[r] ?? { col: 0, row: 6 }; const v = val(r); const b = h("button", { class: `mc-tile${sel === r ? " mc-on" : ""}`, type: "button", style: { gridColumn: String(t.col + 1), gridRow: String(t.row + 1) }, "aria-label": `${r}: ${fmtV(v)}` }, h("b", null, r), h("span", null, fmtV(v))); b.style.setProperty("--mc-int", String(0.15 + 0.85 * (v / max))); b.onclick = (): void => { c.s.m.geoSel = sel === r ? "" : r; c.rerender(); }; grid.appendChild(b); });
    map.body.appendChild(grid);
    const wh = Array.from(new Set(c.d.inventory_snapshots.map(i => i.warehouse))).sort(); const loc = Array.from(new Set(c.d.employees.map(e => e.location))).sort();
    map.body.appendChild(h("div", "mc-small mc-muted", `Entrepôts : ${wh.join(", ")} · Bureaux (sites des employés) : ${loc.map(l => `${l} (${c.d.employees.filter(e => e.location === l).length})`).join(", ")}`));
    g.appendChild(map.el);
    const cmp = card("Comparaison des régions", { icon: "Columns2" });
    const tbl = h("table", "mc-table", h("thead", null, h("tr", null, ...["Région", "Chiffre d'affaires", "Commandes", "Clients", "À risque", "Perdu", "Valeur du contrat"].map(x => h("th", null, x)))));
    const tb = h("tbody"); tbl.appendChild(tb);
    regions.slice().sort((a, b) => val(b) - val(a)).forEach(r => { const x = stats.get(r)!; const tr = h("tr", { class: `mc-click${sel === r ? " mc-row-on" : ""}` }, h("td", null, h("b", null, r)), h("td", "mc-num", fmt.compact(x.rev)), h("td", "mc-num", String(x.orders)), h("td", "mc-num", String(x.cust)), h("td", "mc-num", `${x.atRisk} (${fmt.pct(x.cust ? x.atRisk / x.cust : 0, 0)})`), h("td", "mc-num", String(x.churned)), h("td", "mc-num", fmt.compact(x.acv))); tr.onclick = (): void => { c.s.m.geoSel = r; c.rerender(); }; tb.appendChild(tr); });
    cmp.body.appendChild(h("div", "mc-table-scroll", tbl));
    const bEl = h("div", "mc-chart mc-h200"); cmp.body.appendChild(bEl);
    c.ch.bars(bEl, regions.map(r => ({ name: r, value: val(r) })), { fmt: fmtV, selected: sel, onClick: p => { c.s.m.geoSel = p.name; c.rerender(); } });
    g.appendChild(cmp.el);
    if (sel) {
        const cs = c.d.customers.filter(x => x.region === sel && (!seg || x.customer_segment === seg));
        const det = card(`${sel} · clients`, { icon: "Users" });
        cs.sort((a, b) => b.annual_contract_value_tnd - a.annual_contract_value_tnd).slice(0, 15).forEach(x => { const r = h("div", "mc-ins-row mc-click", h("span", null, x.customer_name), chip(x.customer_status, x.customer_status === "Actif" ? "good" : x.customer_status === "À risque" ? "warn" : "bad"), h("span", "mc-small mc-muted", `${x.customer_segment} · ${fmt.compact(x.annual_contract_value_tnd)}`)); r.onclick = (): void => c.select("customer", x.customer_id); det.body.appendChild(r); });
        det.body.appendChild(bar(cs.length / Math.max(1, c.d.customers.length)));
        el.appendChild(det.el);
    }
    el.appendChild(h("div", "mc-hint", icon("Info", 14), "Une vraie carte nécessiterait une bibliothèque cartographique et l'accès à des fonds de carte ; ce schéma évite les appels externes et les coordonnées inventées."));
}
