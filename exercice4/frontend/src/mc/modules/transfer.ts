"use strict";

/**
 * Web-only: import rows from an Excel (.xlsx) or CSV file, and export a table to Excel or CSV. The file is read in the
 * browser (no library: the .xlsx zip is opened with DecompressionStream), its columns are matched to the table's,
 * every line is checked here (types, allowed values, references), then POST /api/import/<table> checks again and
 * writes everything or nothing.
 */
import type { Ctx } from "../app";
import { Row, TableName } from "../core/data";
import { btn, card, chip, dataTable, empty, h, icon, newTableState, select, TableState } from "../core/ui";
import type { SchemaColumn } from "../core/web";

// ======================================================================== zip
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) { c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; } t[n] = c >>> 0; } return t; })();
function crc32(b: Uint8Array): number { let c = 0xffffffff; for (let i = 0; i < b.length; i++) { c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); } return (c ^ 0xffffffff) >>> 0; }

/** Files of a zip archive, unpacked on demand (stored or deflated entries). */
function unzip(buf: ArrayBuffer): Map<string, () => Promise<Uint8Array>> {
    const v = new DataView(buf), bytes = new Uint8Array(buf), out = new Map<string, () => Promise<Uint8Array>>();
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) { if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) { throw new Error("Ce fichier n'est pas un classeur Excel (.xlsx) valide."); }
    let p = v.getUint32(eocd + 16, true);
    const count = v.getUint16(eocd + 10, true);
    for (let n = 0; n < count && v.getUint32(p, true) === 0x02014b50; n++) {
        const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nameLen = v.getUint16(p + 28, true);
        const local = v.getUint32(p + 42, true), name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
        p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
        out.set(name, async () => {
            const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
            const data = bytes.slice(start, start + size);
            if (method === 0) { return data; }
            if (method !== 8) { throw new Error("Compression non prise en charge dans ce classeur."); }
            const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
            return new Uint8Array(await new Response(stream).arrayBuffer());
        });
    }
    return out;
}

/** A zip archive with stored (uncompressed) entries: enough for a small .xlsx. */
function zip(files: Array<[string, string]>): Blob {
    const enc = new TextEncoder(), parts: Uint8Array[] = [], dir: Uint8Array[] = [];
    let offset = 0;
    files.forEach(([name, text]) => {
        const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
        const head = new Uint8Array(30 + n.length), hv = new DataView(head.buffer);
        hv.setUint32(0, 0x04034b50, true); hv.setUint16(4, 20, true); hv.setUint16(6, 0x0800, true); hv.setUint32(14, crc, true);
        hv.setUint32(18, d.length, true); hv.setUint32(22, d.length, true); hv.setUint16(26, n.length, true); head.set(n, 30);
        const c = new Uint8Array(46 + n.length), cv = new DataView(c.buffer);
        cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true); cv.setUint32(16, crc, true);
        cv.setUint32(20, d.length, true); cv.setUint32(24, d.length, true); cv.setUint16(28, n.length, true); cv.setUint32(42, offset, true); c.set(n, 46);
        parts.push(head, d); dir.push(c); offset += head.length + d.length;
    });
    const size = dir.reduce((s, x) => s + x.length, 0), end = new Uint8Array(22), ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true); ev.setUint32(12, size, true); ev.setUint32(16, offset, true);
    return new Blob([...parts, ...dir, end] as BlobPart[], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

// ======================================================================== xlsx / csv
type Cell = string | number | boolean | null;

async function readXlsx(buf: ArrayBuffer): Promise<Cell[][]> {
    const files = unzip(buf), text = async (name: string): Promise<string> => { const f = files.get(name); return f ? new TextDecoder().decode(await f()) : ""; };
    const xml = (s: string): Document => new DOMParser().parseFromString(s, "application/xml");
    const all = (d: Document | Element, tag: string): Element[] => Array.from(d.getElementsByTagNameNS("*", tag));
    let sheet = "xl/worksheets/sheet1.xml";
    const wb = xml(await text("xl/workbook.xml")), first = all(wb, "sheet")[0];
    const rid = first ? (first.getAttribute("r:id") ?? Array.from(first.attributes).find(a => a.localName === "id")?.value) : null;
    if (rid) {
        const rel = all(xml(await text("xl/_rels/workbook.xml.rels")), "Relationship").find(r => r.getAttribute("Id") === rid)?.getAttribute("Target");
        if (rel) { sheet = rel.startsWith("/") ? rel.slice(1) : `xl/${rel.replace(/^\.\//, "")}`; }
    }
    if (!files.has(sheet)) { sheet = Array.from(files.keys()).filter(k => /^xl\/worksheets\/[^/]+\.xml$/.test(k)).sort()[0] ?? sheet; }
    const shared = all(xml(await text("xl/sharedStrings.xml")), "si").map(si => all(si, "t").map(t => t.textContent ?? "").join(""));
    const rows: Cell[][] = [];
    all(xml(await text(sheet)), "row").forEach(r => {
        const line: Cell[] = [];
        all(r, "c").forEach((c, i) => {
            const ref = c.getAttribute("r"), letters = ref ? ref.replace(/\d+/g, "") : "";
            const col = letters ? letters.split("").reduce((s, ch) => s * 26 + ch.charCodeAt(0) - 64, 0) - 1 : i;
            const t = c.getAttribute("t"), v = all(c, "v")[0]?.textContent ?? null;
            line[col] = t === "s" ? shared[Number(v)] ?? "" : t === "inlineStr" ? all(c, "t").map(x => x.textContent ?? "").join("") : t === "b" ? v === "1"
                : t === "str" || t === "e" ? v : v === null ? null : Number(v);
        });
        const at = Number(r.getAttribute("r") ?? rows.length + 1) - 1;
        rows[at] = Array.from(line, x => x ?? null);
    });
    return Array.from(rows, x => x ?? []);
}

function parseCsv(text: string): Cell[][] {
    text = text.replace(/^\uFEFF/, "");
    const head = text.slice(0, text.search(/\r?\n/) >>> 0 || text.length);
    const sep = [";", ",", "\t"].map(s => ({ s, n: head.split(s).length })).sort((a, b) => b.n - a.n)[0].s;
    const rows: Cell[][] = []; let row: Cell[] = [], cur = "", q = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else { q = false; } } else { cur += ch; } }
        else if (ch === '"') { q = true; }
        else if (ch === sep) { row.push(cur); cur = ""; }
        else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") { i++; } row.push(cur); rows.push(row); row = []; cur = ""; }
        else { cur += ch; }
    }
    if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
    return rows;
}

const esc = (s: string): string => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i: number): string => { let s = ""; for (i++; i > 0; i = Math.floor((i - 1) / 26)) { s = String.fromCharCode(65 + ((i - 1) % 26)) + s; } return s; };
const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';

/** A workbook with one sheet per entry; the first row of each is bold and frozen. */
function xlsx(sheets: Array<{ name: string; rows: Cell[][]; widths?: number[] }>): Blob {
    const sheetXml = (s: { rows: Cell[][]; widths?: number[] }): string => {
        const cols = s.widths ? `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : "";
        const data = s.rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
            const at = `${colName(ci)}${ri + 1}`, st = ri === 0 ? ' s="1"' : "";
            if (v === null || v === "") { return ""; }
            if (typeof v === "number" && Number.isFinite(v)) { return `<c r="${at}"${st}><v>${v}</v></c>`; }
            if (typeof v === "boolean") { return `<c r="${at}" t="b"${st}><v>${v ? 1 : 0}</v></c>`; }
            return `<c r="${at}" t="inlineStr"${st}><is><t xml:space="preserve">${esc(String(v))}</t></is></c>`;
        }).join("")}</row>`).join("");
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ${NS}><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${data}</sheetData></worksheet>`;
    };
    const names = sheets.map((s, i) => s.name.replace(/[[\]:*?/\\]/g, " ").slice(0, 31) || `Feuille${i + 1}`);
    return zip([
        ["[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`],
        ["_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
        ["xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ${NS} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`],
        ["xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
        ["xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ${NS}><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`],
        ...sheets.map((s, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
    ]);
}

function csvText(rows: Cell[][]): string {
    const q = (v: Cell): string => { const s = v === null ? "" : typeof v === "number" ? String(v).replace(".", ",") : typeof v === "boolean" ? (v ? "Oui" : "Non") : v; return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    return "\uFEFF" + rows.map(r => r.map(q).join(";")).join("\r\n");
}

function download(name: string, blob: Blob): void {
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ======================================================================== values
const norm = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
const TYPE_LABEL: Record<string, string> = { S: "Texte", D: "Date (AAAA-MM-JJ)", T: "Date et heure (AAAA-MM-JJ HH:MM)", I: "Nombre entier", N: "Nombre", C: "Montant (TND)", P: "Pourcentage (0 à 1)", B: "Oui / Non" };
const NUMERIC = ["I", "N", "C", "P"];
const pad = (n: number): string => String(n).padStart(2, "0");

/** A file cell converted to what the API expects for the column, or an error. Empty cells are left out. */
export function convert(col: SchemaColumn, raw: Cell): { value?: string | number | boolean; error?: string } {
    if (raw === null || (typeof raw === "string" && raw.trim() === "")) { return {}; }
    const s = typeof raw === "string" ? raw.trim() : raw;
    if (col.type === "D" || col.type === "T") {
        if (typeof s === "number") {
            const d = new Date(Date.UTC(1899, 11, 30) + Math.round(s * 86400000));
            const day = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
            return { value: col.type === "D" ? day : `${day} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
        }
        const str = String(s), fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/.exec(str), iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(str);
        const parts = fr ? [fr[3], pad(+fr[2]), pad(+fr[1]), fr[4] ? pad(+fr[4]) : "00", fr[5] ?? "00"] : iso ? [iso[1], iso[2], iso[3], iso[4] ?? "00", iso[5] ?? "00"] : null;
        if (!parts || +parts[1] < 1 || +parts[1] > 12 || +parts[2] < 1 || +parts[2] > new Date(Date.UTC(+parts[0], +parts[1], 0)).getUTCDate()) { return { error: `« ${str} » n'est pas une date (AAAA-MM-JJ ou JJ/MM/AAAA)` }; }
        return { value: col.type === "D" ? `${parts[0]}-${parts[1]}-${parts[2]}` : `${parts[0]}-${parts[1]}-${parts[2]} ${parts[3]}:${parts[4]}` };
    }
    if (NUMERIC.includes(col.type)) {
        let n: number;
        if (typeof s === "number") { n = s; }
        else {
            let t = String(s).replace(/[\s\u00a0\u202f]/g, "").replace(/(TND|DT)$/i, "");
            const lc = t.lastIndexOf(","), ld = t.lastIndexOf(".");
            t = lc > ld ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
            n = t === "" ? NaN : Number(t);
        }
        if (!Number.isFinite(n)) { return { error: `« ${String(s)} » n'est pas un nombre` }; }
        if (col.type === "I" && !Number.isInteger(n)) { return { error: `« ${String(s)} » doit être un nombre entier` }; }
        return { value: n };
    }
    if (col.type === "B") {
        if (typeof s === "boolean") { return { value: s }; }
        const k = norm(String(s));
        if (["1", "oui", "vrai", "true", "yes", "x"].includes(k)) { return { value: true }; }
        if (["0", "non", "faux", "false", "no"].includes(k)) { return { value: false }; }
        return { error: `« ${String(s)} » : écrivez Oui ou Non` };
    }
    const str = String(s);
    if (col.enum.length) {
        const hit = col.enum.find(e => e === str) ?? col.enum.find(e => norm(e) === norm(str));
        return hit ? { value: hit } : { error: `« ${str} » n'est pas une valeur permise (${col.enum.join(", ")})` };
    }
    return { value: str };
}

// ======================================================================== page
interface Xfer { table: string; mode: "add" | "update" | "upsert"; file: string; headers: string[]; rows: Cell[][]; map: string[]; busy: boolean; server: Array<{ row: number; messages: string[] }>; done: string; error: string }
interface Line { n: number; id: string; status: "Nouvelle" | "Mise à jour" | "Erreur"; errors: string[]; values: Record<string, string | number | boolean> }
const MAX_ROWS = 2000;
const EXCLUDED = ["activity_log", "collaboration_comments"];
const MODES: Record<Xfer["mode"], string> = { add: "Ajouter seulement", update: "Mettre à jour seulement", upsert: "Ajouter et mettre à jour" };

export function transfer(c: Ctx, el: HTMLElement): void {
    el.appendChild(h("div", "mc-page-title", h("h1", null, "Import et export"), h("span", "mc-muted", "Ajoutez ou mettez à jour des lignes depuis un fichier Excel ou CSV, ou téléchargez vos données. Rien n'est enregistré tant que tout le fichier n'est pas correct.")));
    const sc = c.app.schema, api = c.app.api;
    if (!sc || !api) { el.appendChild(empty("L'import et l'export sont disponibles dans l'application web.", "FileSpreadsheet")); return; }
    const names = Object.keys(sc.tables).filter(t => !EXCLUDED.includes(t) && (c.d as unknown as Record<string, Row[]>)[t]).sort((a, b) => sc.tables[a].label.localeCompare(sc.tables[b].label, "fr"));
    const st = c.m<Xfer>("xfer", () => ({ table: names.includes("customers") ? "customers" : names[0], mode: "add", file: "", headers: [], rows: [], map: [], busy: false, server: [], done: "", error: "" }));
    if (!names.includes(st.table)) { st.table = names[0]; }
    const meta = sc.tables[st.table], cols = meta.columns, pk = meta.primaryKey;
    const data = ((c.d as unknown as Record<string, Row[]>)[st.table] ?? []) as Row[];
    const canAdd = meta.can.create, canUpdate = meta.can.update;
    const modes = (Object.keys(MODES) as Array<Xfer["mode"]>).filter(m => (m !== "update" || canUpdate) && (m !== "add" || canAdd) && (m !== "upsert" || (canAdd && canUpdate)));
    if (modes.length && !modes.includes(st.mode)) { st.mode = modes[0]; }
    const reset = (): void => { st.file = ""; st.headers = []; st.rows = []; st.map = []; st.server = []; st.done = ""; st.error = ""; };

    // ---- 1. table, export and template
    const exportRows = (): Cell[][] => [cols.map(x => x.name), ...data.map(r => cols.map(x => { const v = r[x.name]; return v === undefined || v === null ? null : typeof v === "number" || typeof v === "boolean" ? v : String(v); }))];
    const help = (): Cell[][] => [["Colonne", "Type", "Obligatoire", "Valeurs permises", "Fait référence à"],
        ...cols.map(x => [x.name, TYPE_LABEL[x.type] ?? x.type, x.name === pk ? "Oui (identifiant)" : "Non", x.enum.join(" · "), x.ref ? `${sc.tables[x.ref.table]?.label ?? x.ref.table} (${x.ref.column})` : ""])];
    const stamp = c.ix.ref;
    const one = card("1. Choisir la table", { icon: "Table", sub: "Le modèle contient les bonnes colonnes et une feuille « Aide » (types, valeurs permises, références)." });
    one.body.appendChild(h("div", "mc-row-gap mc-xfer-bar",
        select(names.map(n => ({ value: n, label: `${sc.tables[n].label}${sc.tables[n].can.create || sc.tables[n].can.update ? "" : " (lecture seule)"}` })), st.table, v => { st.table = v; reset(); c.rerender(); }, "Table"),
        modes.length ? select(modes.map(m => ({ value: m, label: MODES[m] })), st.mode, v => { st.mode = v as Xfer["mode"]; st.server = []; st.done = ""; c.rerender(); }, "Import") : null,
        h("div", "mc-row-gap mc-push",
            btn("Modèle Excel", { icon: "FileSpreadsheet", kind: "ghost", small: true, onClick: () => download(`modele_${st.table}.xlsx`, xlsx([{ name: meta.label, rows: [cols.map(x => x.name)], widths: cols.map(x => Math.max(12, x.name.length + 2)) }, { name: "Aide", rows: help(), widths: [26, 30, 18, 60, 30] }])) }),
            btn(`Exporter en Excel (${data.length})`, { icon: "Download", kind: "ghost", small: true, onClick: () => { download(`${st.table}_${stamp}.xlsx`, xlsx([{ name: meta.label, rows: exportRows(), widths: cols.map(x => Math.max(12, Math.min(40, x.name.length + 4))) }])); c.toast(`${data.length} lignes exportées`, "good"); } }),
            btn("Exporter en CSV", { icon: "FileText", kind: "ghost", small: true, onClick: () => { download(`${st.table}_${stamp}.csv`, new Blob([csvText(exportRows())], { type: "text/csv;charset=utf-8" })); c.toast(`${data.length} lignes exportées`, "good"); } }))));
    one.body.appendChild(h("div", "mc-hint", icon("Info", 14), modes.length
        ? "Importez d'abord les tables auxquelles les autres font référence : départements, employés, clients, fournisseurs, produits, projets, puis commandes, paiements, tâches. Une cellule vide ne change pas la valeur existante."
        : `Votre rôle ne permet pas de modifier « ${meta.label} » : vous pouvez seulement l'exporter.`));
    el.appendChild(one.el);
    if (!modes.length) { return; }

    // ---- 2. file
    const two = card("2. Déposer le fichier", { icon: "Upload", sub: "Excel (.xlsx) ou CSV (séparateur ; , ou tabulation). La première ligne donne les noms des colonnes." });
    const fileInput = h("input", { type: "file", accept: ".xlsx,.csv,.txt", class: "mc-xfer-input", "aria-label": "Fichier à importer" }) as HTMLInputElement;
    const load = async (f: File): Promise<void> => {
        reset(); st.file = f.name;
        try {
            const buf = await f.arrayBuffer();
            let rows: Cell[][];
            if (/\.xlsx$/i.test(f.name)) { rows = await readXlsx(buf); }
            else { let text = new TextDecoder("utf-8").decode(buf); if (text.includes("\uFFFD")) { text = new TextDecoder("windows-1252").decode(buf); } rows = parseCsv(text); }
            const filled = (r: Cell[]): boolean => r.some(v => v !== null && String(v).trim() !== "");
            const start = rows.findIndex(filled);
            if (start < 0) { throw new Error("Le fichier est vide."); }
            st.headers = rows[start].map(v => (v === null ? "" : String(v).trim()));
            st.rows = rows.slice(start + 1).filter(r => r && filled(r));
            const used = new Set<string>();
            st.map = st.headers.map(hd => { const m = cols.find(x => !used.has(x.name) && norm(x.name) === norm(hd)); if (m) { used.add(m.name); } return m?.name ?? ""; });
            if (!st.rows.length) { st.error = "Le fichier ne contient que la ligne d'en-tête."; }
            else if (st.rows.length > MAX_ROWS) { st.error = `Le fichier contient ${st.rows.length} lignes : importez-en au plus ${MAX_ROWS} à la fois.`; }
        } catch (e) { st.error = (e as Error).message || "Impossible de lire ce fichier."; st.headers = []; st.rows = []; }
        c.rerender();
    };
    fileInput.onchange = (): void => { const f = fileInput.files?.[0]; if (f) { void load(f); } };
    const zone = h("label", "mc-xfer-drop", fileInput, icon("Upload", 22), h("b", null, st.file || "Choisir un fichier ou le déposer ici"),
        h("span", "mc-small mc-muted", st.file && !st.error ? `${st.rows.length} ligne(s) · ${st.headers.filter(Boolean).length} colonne(s)` : ".xlsx ou .csv, 2 000 lignes au plus"));
    zone.ondragover = (e: DragEvent): void => { e.preventDefault(); zone.classList.add("mc-xfer-over"); };
    zone.ondragleave = (): void => zone.classList.remove("mc-xfer-over");
    zone.ondrop = (e: DragEvent): void => { e.preventDefault(); zone.classList.remove("mc-xfer-over"); const f = e.dataTransfer?.files?.[0]; if (f) { void load(f); } };
    two.body.appendChild(zone);
    if (st.error) { two.body.appendChild(h("div", "mc-hint mc-tone-bad", icon("TriangleAlert", 14), st.error)); }
    if (st.done) { two.body.appendChild(h("div", "mc-hint mc-tone-good", icon("CircleCheck", 14), st.done)); }
    el.appendChild(two.el);
    if (!st.headers.length || st.error) { return; }

    // ---- 3. columns
    const three = card("3. Faire correspondre les colonnes", { icon: "Columns2", sub: "Reconnues automatiquement par leur nom ; changez-les si besoin. Une colonne ignorée n'est pas importée." });
    const sample = (i: number): string => { const v = st.rows.find(r => r[i] !== null && r[i] !== undefined && String(r[i]).trim() !== "")?.[i]; return v === undefined || v === null ? "—" : String(v).slice(0, 40); };
    three.body.appendChild(h("div", "mc-xfer-map", ...st.headers.map((hd, i) => h("div", "mc-xfer-map-row",
        h("div", null, h("b", null, hd || `(colonne ${colName(i)})`), h("div", "mc-small mc-muted", `ex. : ${sample(i)}`)),
        icon("ArrowRight", 14),
        select(cols.map(x => ({ value: x.name, label: `${x.name}${x.name === pk ? " (identifiant)" : ""}` })), st.map[i] ?? "", v => {
            const was = st.map.indexOf(v); if (v && was >= 0 && was !== i) { st.map[was] = ""; }
            st.map[i] = v; st.server = []; c.rerender();
        }, undefined, "— ignorer —")))));
    const pkAt = st.map.indexOf(pk);
    if (pkAt < 0) { three.body.appendChild(h("div", "mc-hint mc-tone-bad", icon("TriangleAlert", 14), `Associez une colonne à l'identifiant « ${pk} » : il dit quelle ligne ajouter ou mettre à jour.`)); }
    el.appendChild(three.el);
    if (pkAt < 0) { return; }

    // ---- 4. check and import
    const existing = new Set(data.map(r => String(r[pk])));
    const refIds = new Map<string, Set<string>>();
    const fileIds = new Set(st.rows.map(r => String(r[pkAt] ?? "").trim()).filter(Boolean));
    const seen = new Map<string, number>();
    const lines: Line[] = st.rows.map((r, i) => {
        const n = i + 1, errors: string[] = [], values: Line["values"] = {};
        st.map.forEach((name, ci) => {
            const col = cols.find(x => x.name === name); if (!col) { return; }
            const out = convert(col, r[ci] ?? null);
            if (out.error) { errors.push(`${name} : ${out.error}`); return; }
            if (out.value === undefined) { return; }
            if (col.ref) {
                const key = `${col.ref.table}.${col.ref.column}`;
                if (!refIds.has(key)) { refIds.set(key, new Set((((c.d as unknown as Record<string, Row[]>)[col.ref.table] ?? []) as Row[]).map(x => String(x[col.ref!.column])))); }
                if (!refIds.get(key)!.has(String(out.value)) && !(col.ref.table === st.table && fileIds.has(String(out.value)))) { errors.push(`${name} : ${out.value} n'existe pas dans « ${sc.tables[col.ref.table]?.label ?? col.ref.table} »`); }
            }
            values[name] = out.value;
        });
        const id = String(values[pk] ?? "").trim();
        if (!id) { errors.unshift("identifiant vide"); }
        else if (seen.has(id)) { errors.unshift(`${id} déjà présent à la ligne ${seen.get(id)}`); }
        else {
            seen.set(id, n);
            if (st.mode === "add" && existing.has(id)) { errors.unshift(`${id} existe déjà (choisissez « Ajouter et mettre à jour »)`); }
            if (st.mode === "update" && !existing.has(id)) { errors.unshift(`${id} n'existe pas encore`); }
        }
        st.server.filter(x => x.row === n).forEach(x => errors.push(...x.messages));
        return { n, id, status: errors.length ? "Erreur" : existing.has(id) ? "Mise à jour" : "Nouvelle", errors, values };
    });
    const bad = lines.filter(l => l.status === "Erreur").length, added = lines.filter(l => l.status === "Nouvelle").length, changed = lines.length - bad - added;
    const run = async (): Promise<void> => {
        st.busy = true; st.server = []; c.rerender();
        try {
            const res = await api<{ created: number; updated: number }>(`/import/${st.table}`, { method: "POST", body: { mode: st.mode, rows: lines.map(l => l.values) } });
            const msg = `${st.file} : ${res.created} ligne(s) ajoutée(s), ${res.updated} mise(s) à jour dans « ${meta.label} ».`;
            st.busy = false; reset(); st.done = msg;
            c.toast(msg, "good");
            await c.app.reloadData?.();
        } catch (e) {
            const err = e as Error & { fields?: unknown };
            st.busy = false; st.server = Array.isArray(err.fields) ? err.fields as Xfer["server"] : [];
            c.toast(`Rien n'a été importé : ${err.message}`, "bad"); c.rerender();
        }
    };
    const four = card("4. Vérifier puis importer", { icon: "ListChecks", sub: "Chaque ligne est vérifiée ici (types, valeurs permises, références), puis de nouveau par le serveur. Tout ou rien.",
        actions: [btn(bad ? `${bad} ligne(s) à corriger` : `Importer ${lines.length} ligne(s)`, { icon: "Upload", kind: "primary", small: true, disabled: bad > 0 || st.busy, onClick: () => { void run(); } })] });
    four.body.appendChild(h("div", "mc-row-gap mc-xfer-sum", chip(`${added} nouvelle(s)`, added ? "good" : "muted"), chip(`${changed} mise(s) à jour`, changed ? "info" : "muted"), chip(`${bad} erreur(s)`, bad ? "bad" : "muted"), st.busy ? chip("Import en cours…", "info") : null));
    const mapped = st.map.filter(Boolean);
    const ts = c.m<TableState>("xferTable", () => newTableState("n", false, 15));
    four.body.appendChild(dataTable<Line>([
        { key: "n", label: "Ligne", num: true, get: l => l.n },
        { key: "status", label: "Résultat", get: l => (l.status === "Erreur" ? 0 : 1), render: l => chip(l.status, l.status === "Erreur" ? "bad" : l.status === "Nouvelle" ? "good" : "info") },
        { key: "errors", label: "À corriger", get: l => l.errors.join(" · "), render: l => (l.errors.length ? h("div", "mc-xfer-err", ...l.errors.map(x => h("div", null, x))) : h("span", "mc-muted", "—")) },
        ...mapped.map(name => ({ key: `v_${name}`, label: name, num: NUMERIC.includes(cols.find(x => x.name === name)?.type ?? ""), get: (l: Line) => { const v = l.values[name]; return v === undefined ? "" : typeof v === "boolean" ? (v ? "Oui" : "Non") : v; } })),
    ], lines, ts, () => c.rerender(), { search: true, id: "xfer-preview" }));
    el.appendChild(four.el);
}
