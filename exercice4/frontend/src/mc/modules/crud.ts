"use strict";

/**
 * Web app only: the create / edit form and the delete confirmation shared by the pages that manage their own records
 * (projects, missions, decisions, approvals, comments). Rights come from GET /api/schema through `c.app.can()`; the
 * API checks them again, and the Store undoes a write the server refuses.
 */
import type { Ctx } from "../app";
import { KEYS, Row, TableName } from "../core/data";
import { btn, formGrid, h, icon, iconBtn, input, modal, select, sessionTag } from "../core/ui";

export interface CrudField {
    key: string; label: string; kind: "text" | "number" | "percent" | "date" | "list";
    /** Choices of a "list" field; without them, the column's enum values are used. */
    options?: Array<{ value: string; label: string }>;
    wide?: boolean;
    /** May stay empty (no star, no "Obligatoire"). */
    optional?: boolean;
}
export interface CrudSpec {
    table: TableName; module: string; prefix: string; width: number;
    newTitle: string; nameKey: string; fields: CrudField[]; defaults: Row;
    /** Start and end date columns: the end cannot come before the start. */
    dates: [string, string];
    /** Extra checks on the whole form: field key → message. */
    check?: (v: Record<string, string>) => Record<string, string>;
    /** Last changes to the values about to be saved (e.g. keep the first deadline when the date moves). */
    finish?: (values: Row, row: Row | undefined) => void;
}
interface CrudForm { id?: string; v: Record<string, string>; init: Record<string, string>; err: Record<string, string> }
interface Pending { table: TableName; id: string; label: string; module: string; blocked?: { text: string; action: string; go: () => void } }

const formKey = (t: TableName): string => `crud:${t}`;
const toText = (v: unknown, f: CrudField): string => v === null || v === undefined ? "" : f.kind === "percent" ? String(Math.round(Number(v) * 10000) / 100) : f.kind === "date" ? String(v).slice(0, 10) : String(v);
const fromText = (s: string, f: CrudField): unknown => s.trim() === "" ? null : f.kind === "percent" ? Math.round(Number(s) * 100) / 10000 : f.kind === "number" ? Number(s) : s.trim();

/** Opens the form on a new record, or on the record `id`. */
export function openForm(c: Ctx, table: TableName, id?: string): void { c.s.m[formKey(table)] = { id, v: {}, init: {}, err: {} } as CrudForm; c.rerender(); }

/** "Lecture seule" note for a role that cannot write the table, else null. */
export function readOnlyHint(c: Ctx, table: TableName): HTMLElement | null {
    const sc = c.app.schema;
    if (!sc || c.app.can(table, "update")) { return null; }
    const need = sc.roles.find(r => r.value === sc.tables[table]?.minimumRole)?.label;
    return h("div", "mc-hint", icon("Lock", 14), `Lecture seule pour votre rôle${need ? ` : il faut le rôle « ${need} » pour ajouter, modifier ou supprimer.` : "."}`);
}

/** Edit and delete buttons of a record, limited to what the user may do. */
export function rowActions(c: Ctx, table: TableName, id: string, onEdit: (() => void) | null, onDelete: () => void): HTMLElement {
    return h("div", "mc-row-gap mc-row-actions",
        onEdit && c.app.can(table, "update", id) ? iconBtn("Pencil", `Modifier ${id}`, onEdit) : null,
        c.app.can(table, "delete", id) ? iconBtn("Trash", `Supprimer ${id}`, onDelete, "mc-danger") : null);
}

export function askDelete(c: Ctx, p: Pending): void { c.s.m.crudDelete = p; c.rerender(); }

/** The delete confirmation, when one is pending. Call it last so it sits above the page's drawers. */
export function deleteModal(c: Ctx, after?: () => void): void {
    const p = c.s.m.crudDelete as Pending | undefined;
    if (!p) { return; }
    const close = (): void => { c.s.m.crudDelete = undefined; c.rerender(); };
    if (p.blocked) {
        const b = p.blocked;
        modal(c.overlay, "Suppression impossible", h("p", null, b.text), [btn("Fermer", { onClick: close }), btn(b.action, { kind: "primary", icon: "ArrowRight", onClick: () => { c.s.m.crudDelete = undefined; b.go(); } })], close, "TriangleAlert");
        return;
    }
    modal(c.overlay, "Confirmer la suppression", h("div", null, h("p", null, `Supprimer ${p.label} ?`), h("p", "mc-muted", "Cette action est définitive et reste inscrite dans le journal d'activité.")), [
        btn("Annuler", { onClick: close }),
        btn("Supprimer", { kind: "danger", icon: "Trash", onClick: () => { c.store.remove(p.table, p.id, p.module, `${p.id} supprimé`); c.toast(`${p.id} supprimé`); after?.(); close(); } })
    ], close, "Trash");
}

/** The create / edit form, when it is open. */
export function formModal(c: Ctx, spec: CrudSpec): void {
    const { table } = spec;
    const form = c.s.m[formKey(table)] as CrudForm | undefined;
    if (!form) { return; }
    const close = (): void => { c.s.m[formKey(table)] = undefined; c.rerender(); };
    const key = KEYS[table];
    const rows = c.d[table] as Row[];
    const row = form.id ? rows.find(r => String(r[key]) === form.id) : undefined;
    if ((form.id && !row) || !c.app.can(table, form.id ? "update" : "create", form.id)) { c.s.m[formKey(table)] = undefined; return; }
    if (!Object.keys(form.v).length) { spec.fields.forEach(f => { form.init[f.key] = form.v[f.key] = toText((row ?? spec.defaults)[f.key], f); }); }

    const enumOf = (k: string): Array<{ value: string; label: string }> => (c.app.schema?.tables[table]?.columns.find(x => x.name === k)?.enum ?? []).map(v => ({ value: v, label: v }));
    const control = (f: CrudField): HTMLElement => {
        const set = (x: string): void => { form.v[f.key] = x; };
        const el = f.kind === "list" ? select(f.options ?? enumOf(f.key), form.v[f.key], set) : input(form.v[f.key], set, "", f.kind === "text" ? "text" : f.kind === "date" ? "date" : "number");
        if (f.kind === "number" || f.kind === "percent") { el.setAttribute("step", "any"); el.setAttribute("min", "0"); }
        el.setAttribute("aria-label", f.label); el.setAttribute("data-col", f.key);
        return el;
    };
    const save = (): void => {
        const err: Record<string, string> = {};
        const changed = spec.fields.filter(f => !row || form.v[f.key] !== form.init[f.key]);
        changed.forEach(f => {
            const s = form.v[f.key].trim(), n = Number(s);
            if (!s) { if (!f.optional) { err[f.key] = "Obligatoire"; } }
            else if (f.kind === "number" && !(n >= 0 && n < 1e12)) { err[f.key] = "Nombre positif attendu"; }
            else if (f.kind === "percent" && !(n >= 0 && n <= 100)) { err[f.key] = "Entre 0 et 100"; }
        });
        // Only when a date is edited: some imported records already end before they start.
        const [start, end] = spec.dates;
        if (changed.some(f => spec.dates.includes(f.key)) && form.v[start] && form.v[end] && form.v[end] < form.v[start]) { err[end] = "Antérieure à la date de début"; }
        Object.assign(err, spec.check?.(form.v) ?? {});
        if (Object.keys(err).length) { form.err = err; c.rerender(); return; }
        if (!changed.length) { c.toast("Aucune modification", "info"); close(); return; }
        const values: Row = {};
        changed.forEach(f => { values[f.key] = fromText(form.v[f.key], f); });
        spec.finish?.(values, row);
        if (form.id) {
            c.store.change(table, form.id, values, spec.module, `${form.id} modifié`); c.toast(`${form.id} enregistré`);
        } else {
            const max = rows.reduce((m, r) => Math.max(m, Number(String(r[key]).replace(/\D/g, "")) || 0), 0);
            const id = `${spec.prefix}${String(max + 1).padStart(spec.width, "0")}`;
            c.store.add(table, { ...values, [key]: id }, spec.module, `${id} créé`); c.toast(`${id} créé`);
        }
        close();
    };
    modal(c.overlay, form.id ? `Modifier ${form.id} · ${row?.[spec.nameKey]}` : spec.newTitle,
        h("div", null, sessionTag(c.persisted), formGrid(spec.fields.map(f => ({ label: f.optional ? f.label : `${f.label} *`, el: control(f), error: form.err[f.key], wide: f.wide })))),
        [btn("Annuler", { onClick: close }), btn(form.id ? "Enregistrer" : "Créer", { kind: "primary", icon: "Save", onClick: save })], close, form.id ? "Pencil" : "Plus");
}
