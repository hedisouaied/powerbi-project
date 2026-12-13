// Draws a UML use-case diagram as SVG: stick-figure actors, a system boundary, ellipses, associations,
// actor generalisation and <<include>> / <<extend>> dependencies. Use cases sit in up to two columns.
"use strict";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function wrap(label, max) {
    const words = label.split(" "), lines = []; let cur = "";
    for (const w of words) { if ((cur + " " + w).trim().length > max && cur) { lines.push(cur); cur = w; } else { cur = (cur + " " + w).trim(); } }
    if (cur) { lines.push(cur); }
    return lines.map(l => /[\u0600-\u06ff]/.test(l) ? "\u202b" + l + "\u202c" : l);
}

function useCase(d) {
    const ucW = 230, ucH = 54, gapY = 22, colGap = 90, actorW = 120;
    const cols = [d.uses.filter(u => !u.col), d.uses.filter(u => u.col === 1)];
    const rows = Math.max(cols[0].length, cols[1].length);
    const hasCol2 = cols[1].length > 0;
    const leftActors = d.actors.filter(a => a.side !== "right"), rightActors = d.actors.filter(a => a.side === "right");
    const bx = actorW + 60, by = 50;
    const bw = 60 + ucW + (hasCol2 ? colGap + ucW : 0) + 60;
    const bh = 50 + rows * (ucH + gapY) + 10;
    const W = bx + bw + (rightActors.length ? actorW + 60 : 40), H = by + bh + 40;
    const pos = {};
    cols.forEach((c, ci) => {
        const off = (rows - c.length) * (ucH + gapY) / 2;
        c.forEach((u, i) => { pos[u.id] = { x: bx + 60 + ucW / 2 + ci * (ucW + colGap), y: by + 60 + off + i * (ucH + gapY) + ucH / 2 }; });
    });
    const actorPos = {};
    const place = (list, x) => list.forEach((a, i) => {
        const linked = d.links.filter(l => l[0] === a.id).map(l => pos[l[1]]).filter(Boolean);
        let y = linked.length ? linked.reduce((s, p) => s + p.y, 0) / linked.length : by + bh / 2;
        if (a.y !== undefined) { y = by + a.y * bh; }
        actorPos[a.id] = { x, y };
    });
    place(leftActors, actorW / 2 + 20); place(rightActors, bx + bw + 60 + actorW / 2 - 20);
    // spread actors on the same side that collide
    for (const list of [leftActors, rightActors]) {
        const ys = list.map(a => actorPos[a.id]).sort((a, b) => a.y - b.y);
        for (let i = 1; i < ys.length; i++) { if (ys[i].y - ys[i - 1].y < 175) { ys[i].y = ys[i - 1].y + 175; } }
    }
    const parts = [];
    parts.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="#f7f9fc" stroke="#33475b" stroke-width="1.4"/>`);
    parts.push(`<text x="${bx + bw / 2}" y="${by + 28}" text-anchor="middle" font-weight="700" font-size="15" fill="#1f2d3d">${esc(wrap(d.system, 200)[0])}</text>`);
    // associations
    for (const [a, u] of d.links) {
        const ap = actorPos[a], up = pos[u]; if (!ap || !up) { continue; }
        const left = ap.x < up.x; const ex = up.x + (left ? -ucW / 2 : ucW / 2) * 0.98;
        parts.push(`<line x1="${ap.x + (left ? 22 : -22)}" y1="${ap.y}" x2="${ex}" y2="${up.y}" stroke="#33475b" stroke-width="1.1"/>`);
    }
    // include / extend
    for (const r of d.rels || []) {
        const a = pos[r.from], b = pos[r.to]; if (!a || !b) { continue; }
        let x1 = a.x, y1 = a.y, x2 = b.x, y2 = b.y;
        if (Math.abs(a.x - b.x) > 10) { x1 = a.x + Math.sign(b.x - a.x) * ucW / 2; x2 = b.x - Math.sign(b.x - a.x) * ucW / 2; } else { y1 = a.y + Math.sign(b.y - a.y) * ucH / 2; y2 = b.y - Math.sign(b.y - a.y) * ucH / 2; }
        parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#5a6b7d" stroke-width="1.1" stroke-dasharray="6 4" marker-end="url(#open)"/>`);
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 6;
        parts.push(`<text x="${mx}" y="${my}" text-anchor="middle" font-size="11.5" font-style="italic" fill="#5a6b7d">«${r.type}»</text>`);
    }
    // use cases
    for (const u of d.uses) {
        const p = pos[u.id]; const lines = wrap(u.label, 30);
        parts.push(`<ellipse cx="${p.x}" cy="${p.y}" rx="${ucW / 2}" ry="${ucH / 2}" fill="#ffffff" stroke="#2b6cb0" stroke-width="1.4"/>`);
        lines.forEach((l, i) => parts.push(`<text x="${p.x}" y="${p.y + 5 + (i - (lines.length - 1) / 2) * 16}" text-anchor="middle" font-size="13" fill="#1f2d3d">${esc(l)}</text>`));
    }
    // actor generalisation
    for (const [child, parent] of d.gen || []) {
        const c = actorPos[child], p = actorPos[parent]; if (!c || !p) { continue; }
        const dir = Math.sign(p.y - c.y) || 1;
        parts.push(`<line x1="${c.x}" y1="${c.y + dir * 52}" x2="${p.x}" y2="${p.y - dir * 66}" stroke="#33475b" stroke-width="1.1" marker-end="url(#tri)"/>`);
    }
    // actors
    for (const a of d.actors) {
        const { x, y } = actorPos[a.id];
        parts.push(`<g stroke="#1f2d3d" stroke-width="1.6" fill="none"><circle cx="${x}" cy="${y - 30}" r="9" fill="#fff"/><line x1="${x}" y1="${y - 21}" x2="${x}" y2="${y + 6}"/><line x1="${x - 16}" y1="${y - 12}" x2="${x + 16}" y2="${y - 12}"/><line x1="${x}" y1="${y + 6}" x2="${x - 13}" y2="${y + 26}"/><line x1="${x}" y1="${y + 6}" x2="${x + 13}" y2="${y + 26}"/></g>`);
        wrap(a.label, 16).forEach((l, i) => parts.push(`<text x="${x}" y="${y + 44 + i * 15}" text-anchor="middle" font-size="13" font-weight="600" fill="#1f2d3d">${esc(l)}</text>`));
    }
    const maxY = Math.max(H, ...Object.values(actorPos).map(p => p.y + 80));
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${maxY}" viewBox="0 0 ${W} ${maxY}" font-family="Segoe UI, Arial, sans-serif">
<defs><marker id="open" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0 0L10 5L0 10" fill="none" stroke="#5a6b7d" stroke-width="1.3"/></marker>
<marker id="tri" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="12" markerHeight="12" orient="auto"><path d="M0 0L10 5L0 10z" fill="#fff" stroke="#33475b" stroke-width="1"/></marker></defs>
<rect width="100%" height="100%" fill="#fff"/>${parts.join("\n")}</svg>`;
}
module.exports = { useCase };
