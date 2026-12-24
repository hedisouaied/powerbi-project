"use strict";

/**
 * Web app only (not in the Power BI visual):
 *  - Gestion des données: create, edit and delete the rows of every table the user's role may write. Forms are built
 *    from GET /api/schema (column types, enum values, referenced tables). Writes go through the Store, so the dashboard
 *    recalculates at once and a write the server refuses is undone.
 *  - Utilisateurs et rôles (administrators): user accounts and their role.
 */

import type { Ctx } from "../app";
import { Row, TableName } from "../core/data";
import { btn, chip, Col, dataTable, empty, formGrid, h, icon, input, modal, newTableState, select, TableState } from "../core/ui";
import { SchemaColumn, SchemaTable } from "../core/web";

const MODULE = "Gestion des données";
const ROLE_TONE: Record<string, string> = { analyst: "info", manager: "accent", admin: "good" };

function title(el: HTMLElement, t: string, sub: string, ...extra: Array<Node | null>): void {
    el.appendChild(h("div", "mc-page-title", h("h1", null, t), h("span", "mc-muted", sub), h("div", "mc-row-gap mc-push", ...extra.filter(Boolean) as Node[])));
}

/** Next key in the table's own pattern (C0300 → C0301, O01800 → O01801). */
function nextKey(rows: Row[], key: string): string {
    const parts = rows.map(r => String(r[key] ?? "").match(/^([A-Za-z]*)(\d+)$/)).filter((m): m is RegExpMatchArray => !!m);
    if (!parts.length) { return ""; }
    const counts = new Map<string, number>();
    parts.forEach(m => counts.set(m[1], (counts.get(m[1]) ?? 0) + 1));
    const prefix = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const same = parts.filter(m => m[1] === prefix);
    const width = Math.max(...same.map(m => m[2].length));
    const max = Math.max(...same.map(m => Number(m[2])));
    return `${prefix}${String(max + 1).padStart(width, "0")}`;
}

/** A readable label for a referenced row: its id plus the first name/title-like column. */
function refLabel(r: Row, key: string): string {
    const name = Object.keys(r).find(k => /(_name|_title)$/.test(k) && k !== key);
    return name && r[name] ? `${r[key]} · ${r[name]}` : String(r[key]);
}

const NUMERIC = ["I", "N", "C", "P"];
function toInput(v: unknown, type: string): string {
    if (v === null || v === undefined) { return ""; }
    if (type === "T") { return String(v).replace(" ", "T").slice(0, 16); }
    if (type === "D") { return String(v).slice(0, 10); }
    return String(v);
}
function fromInput(v: string | boolean, type: string): unknown {
    if (type === "B") { return !!v; }
    const s = String(v ?? "").trim();
    if (s === "") { return null; }
    if (NUMERIC.includes(type)) { return Number(s); }
    if (type === "T") { return s.replace("T", " ").slice(0, 16); }
    return s;
}
function display(v: unknown, type: string): string {
    if (v === null || v === undefined || v === "") { return "—"; }
    if (type === "B") { return v ? "Oui" : "Non"; }
    if (NUMERIC.includes(type)) { return Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 2 }); }
    return String(v);
}

interface DmForm { mode: "new" | "edit"; id?: string; v: Record<string, string | boolean>; err: Record<string, string>; confirmDelete?: boolean }

// ======================================================================== Gestion des données
export function datamgmt(c: Ctx, el: HTMLElement): void {
    const sc = c.app.schema;
    title(el, "Gestion des données", "Créez, modifiez et supprimez les enregistrements. Chaque modification est écrite dans MySQL et le tableau de bord se recalcule aussitôt.");
    if (!sc) { el.appendChild(empty("Schéma indisponible : la gestion des données n'existe que dans l'application web.", "Database")); return; }
    const names = Object.keys(sc.tables).sort((a, b) => sc.tables[a].label.localeCompare(sc.tables[b].label, "fr"));
    const writable = names.filter(n => sc.tables[n].can.update || sc.tables[n].can.create);
    const tbl = c.m<string>("dmTable", () => writable.includes("customers") ? "customers" : (writable[0] ?? names[0]));
    const meta: SchemaTable = sc.tables[tbl];
    const roleLabel = sc.roles.find(r => r.value === sc.role)?.label ?? sc.role;
    const rows = (c.d[tbl as TableName] ?? []) as Row[];

    const picker = select(names.map(n => ({ value: n, label: `${sc.tables[n].label}${sc.tables[n].can.update || sc.tables[n].can.create ? "" : " (lecture seule)"}` })), tbl,
        v => { c.s.m.dmTable = v; c.s.m.dmForm = undefined; c.rerender(); }, "Table");
    el.appendChild(h("div", "mc-row-gap mc-dm-bar", picker, chip(`Votre rôle : ${roleLabel}`, ROLE_TONE[sc.role] ?? "muted"),
        meta.can.create ? chip("Création", "good") : null, meta.can.update ? chip("Modification", "good") : null, meta.can.delete ? chip("Suppression", "good") : null));
    if (!meta.can.create && !meta.can.update) {
        const need = sc.roles.find(r => r.value === meta.minimumRole)?.label;
        el.appendChild(h("div", "mc-hint", icon("Lock", 14), need ? `Lecture seule pour votre rôle : il faut le rôle « ${need} » pour modifier « ${meta.label} ».` : `« ${meta.label} » est en lecture seule (données de référence ou d'analyse).`));
    } else if (meta.can.create && !meta.can.update) {
        el.appendChild(h("div", "mc-hint", icon("Info", 14), `« ${meta.label} » est en ajout seul : les lignes existantes ne peuvent être ni modifiées ni supprimées.`));
    }

    if (meta.ownRowsOnly) { el.appendChild(h("div", "mc-hint", icon("Info", 14), "Vous pouvez modifier ou supprimer uniquement les commentaires que vous avez écrits.")); }

    const shown = meta.columns.filter(col => !col.name.endsWith("_description") && !col.name.endsWith("_details")).slice(0, 7);
    const cols: Array<Col<Row>> = shown.map(col => ({
        key: col.name, label: col.name, num: NUMERIC.includes(col.type), get: (r: Row) => r[col.name],
        render: (r: Row) => col.enum.length && r[col.name] ? chip(String(r[col.name]), "muted") : display(r[col.name], col.type)
    }));
    const st = c.m<TableState>(`dmState:${tbl}`, () => newTableState(meta.primaryKey, false, 15));
    const open = (r?: Row): void => {
        const v: Record<string, string | boolean> = {};
        meta.columns.forEach(col => { v[col.name] = col.type === "B" ? !!r?.[col.name] : toInput(r?.[col.name], col.type); });
        if (!r) { v[meta.primaryKey] = nextKey(rows, meta.primaryKey); }
        c.s.m.dmForm = { mode: r ? "edit" : "new", id: r ? String(r[meta.primaryKey]) : undefined, v, err: {} } as DmForm;
        c.rerender();
    };
    el.appendChild(dataTable(cols, rows, st, c.rerender, {
        id: "dm-table", search: true, emptyText: "Aucun enregistrement",
        onRow: r => open(r),
        toolbar: [btn("Nouvel enregistrement", { icon: "Plus", kind: "primary", disabled: !meta.can.create, onClick: () => open() })]
    }));

    const form = c.s.m.dmForm as DmForm | undefined;
    if (form) { formModal(c, tbl, meta, rows, form); }
}

function field(c: Ctx, col: SchemaColumn, form: DmForm, locked: boolean): Node {
    const v = form.v;
    const set = (x: string | boolean): void => { v[col.name] = x; };
    let el: HTMLElement;
    if (col.type === "B") {
        const cb = h("input", { type: "checkbox" }) as HTMLInputElement; cb.checked = !!v[col.name]; cb.disabled = locked; cb.onchange = (): void => set(cb.checked);
        el = h("label", "mc-check", cb, "Oui");
    } else if (col.enum.length) {
        el = select(col.enum.map(x => ({ value: x, label: x })), String(v[col.name] ?? ""), set, undefined, "—");
    } else if (col.ref && (c.d[col.ref.table as TableName]?.length ?? 0) > 0 && (c.d[col.ref.table as TableName]?.length ?? 0) <= 2000) {
        const ref = col.ref;
        el = select((c.d[ref.table as TableName] as Row[]).map(r => ({ value: String(r[ref.column]), label: refLabel(r, ref.column) })), String(v[col.name] ?? ""), set, undefined, "—");
    } else {
        const type = col.type === "D" ? "date" : col.type === "T" ? "datetime-local" : NUMERIC.includes(col.type) ? "number" : "text";
        el = input(String(v[col.name] ?? ""), set, "", type);
        if (type === "number") { el.setAttribute("step", "any"); }
    }
    const ctl = el.matches("select, input") ? el : el.querySelector("select, input");
    if (locked && ctl) { (ctl as HTMLInputElement).disabled = true; }
    if (ctl) { ctl.setAttribute("aria-label", col.name); ctl.setAttribute("data-col", col.name); }
    return el;
}

function formModal(c: Ctx, tbl: string, meta: SchemaTable, rows: Row[], form: DmForm): void {
    const close = (): void => { c.s.m.dmForm = undefined; c.rerender(); };
    const pk = meta.primaryKey;
    const canSave = c.app.can(tbl as TableName, form.mode === "new" ? "create" : "update", form.id);
    const body = formGrid(meta.columns.map(col => ({
        label: `${col.name}${col.name === pk ? " *" : ""}${col.ref ? ` → ${col.ref.table}` : ""}`,
        el: field(c, col, form, !canSave || (col.name === pk && form.mode === "edit")),
        error: form.err[col.name],
        wide: col.type === "S" && !col.enum.length && !col.ref && col.name !== pk
    })));
    const save = (): void => {
        const err: Record<string, string> = {};
        const row: Row = {};
        meta.columns.forEach(col => { row[col.name] = fromInput(form.v[col.name], col.type); });
        if (!row[pk]) { err[pk] = "Obligatoire"; }
        if (form.mode === "new" && rows.some(r => String(r[pk]) === String(row[pk]))) { err[pk] = `${row[pk]} existe déjà`; }
        meta.columns.forEach(col => { if (NUMERIC.includes(col.type) && row[col.name] !== null && !Number.isFinite(row[col.name])) { err[col.name] = "Nombre invalide"; } });
        if (Object.keys(err).length) { form.err = err; c.rerender(); return; }
        const id = String(row[pk]);
        if (form.mode === "new") {
            c.store.add(tbl as TableName, row, MODULE, `${meta.label} : ${id} créé`);
            c.toast(`${id} créé dans « ${meta.label} »`, "good");
        } else {
            const before = rows.find(r => String(r[pk]) === id) ?? {};
            const diff: Row = {};
            meta.columns.forEach(col => { if (col.name !== pk && JSON.stringify(row[col.name] ?? null) !== JSON.stringify(fromInput(toInput(before[col.name], col.type), col.type))) { diff[col.name] = row[col.name]; } });
            if (!Object.keys(diff).length) { c.toast("Aucune modification", "info"); close(); return; }
            c.store.change(tbl as TableName, id, diff, MODULE, `${meta.label} : ${id} modifié (${Object.keys(diff).join(", ")})`);
            c.toast(`${id} enregistré`, "good");
        }
        close();
    };
    const del = (): void => {
        if (!form.confirmDelete) { form.confirmDelete = true; c.rerender(); return; }
        c.store.remove(tbl as TableName, form.id as string, MODULE, `${meta.label} : ${form.id} supprimé`);
        c.toast(`${form.id} supprimé`, "good");
        close();
    };
    const actions: Node[] = [];
    if (form.mode === "edit" && c.app.can(tbl as TableName, "delete", form.id)) { actions.push(btn(form.confirmDelete ? "Confirmer la suppression" : "Supprimer", { icon: "Trash", kind: "danger", onClick: del })); }
    actions.push(btn(canSave ? "Annuler" : "Fermer", { onClick: close }));
    if (canSave) { actions.push(btn(form.mode === "new" ? "Créer" : "Enregistrer", { kind: "primary", icon: "Save", onClick: save })); }
    const head = form.mode === "new" ? `Nouvel enregistrement · ${meta.label}` : `${canSave ? "Modifier" : "Consulter"} ${form.id} · ${meta.label}`;
    modal(c.overlay, head, h("div", "mc-dm-form", form.confirmDelete ? h("div", "mc-hint", icon("TriangleAlert", 14), "Cliquez de nouveau pour supprimer définitivement cet enregistrement.") : null, body), actions, close, form.mode === "new" ? "Plus" : "Pencil");
}

// ======================================================================== Utilisateurs et rôles
interface UserRow { id: number; name: string; email: string; role: string; role_label: string; protected: boolean; created_at: string | null; employee_id: string | null; department_only: boolean; email_reminders: boolean }
interface UserForm { mode: "new" | "edit"; id?: number; name: string; email: string; role: string; password: string; employee_id: string; department_only: boolean; email_reminders: boolean; err: Record<string, string>; busy?: boolean; confirmDelete?: boolean }
interface UserState { list: UserRow[] | null; loading: boolean; error: string }

export function users(c: Ctx, el: HTMLElement): void {
    title(el, "Utilisateurs et rôles", "Comptes de l'application et ce que chaque rôle peut modifier.");
    const sc = c.app.schema; const api = c.app.api;
    if (!sc || !api) { el.appendChild(empty("La gestion des utilisateurs n'existe que dans l'application web.", "Users")); return; }
    if (sc.role !== "admin") { el.appendChild(empty("Réservé aux administrateurs.", "Lock")); return; }
    const state = c.m<UserState>("users", () => ({ list: null, loading: false, error: "" }));
    const load = (): void => {
        state.loading = true;
        api<{ users: UserRow[] }>("/users").then(r => { state.list = r.users; state.error = ""; }).catch((e: Error) => { state.error = e.message; })
            .finally(() => { state.loading = false; c.rerender(); });
    };
    if (!state.list && !state.loading && !state.error) { load(); }

    // What each role may write, from the schema.
    const matrix = h("div", "mc-grid mc-g-3 mc-roles");
    sc.roles.forEach(role => {
        const own = Object.values(sc.tables).filter(t => t.minimumRole === role.value).map(t => t.label).sort((a, b) => a.localeCompare(b, "fr"));
        const extra = Object.values(sc.tables).filter(t => t.deleteRole === role.value && t.minimumRole !== role.value).map(t => `Suppression : ${t.label}`);
        matrix.appendChild(h("section", "mc-card", h("div", "mc-card-head", h("div", "mc-card-title", icon(role.value === "admin" ? "Shield" : role.value === "manager" ? "Briefcase" : "User", 15), h("span", null, role.label))),
            h("div", "mc-card-body", h("div", "mc-small mc-muted", role.value === "analyst" ? "Opérations du quotidien :" : role.value === "manager" ? "Tout ce que fait l'analyste, plus les données métier :" : "Tout ce que fait le responsable, plus l'organisation et les comptes :"),
                h("div", "mc-row-gap", ...own.concat(extra).map(l => chip(l, ROLE_TONE[role.value] ?? "muted")), role.value === "admin" ? chip("Utilisateurs", "good") : null))));
    });
    el.appendChild(matrix);

    if (state.error) { el.appendChild(h("div", "mc-hint", icon("TriangleAlert", 14), `Impossible de charger les utilisateurs : ${state.error}`)); }
    const open = (u?: UserRow): void => {
        c.s.m.userForm = { mode: u ? "edit" : "new", id: u?.id, name: u?.name ?? "", email: u?.email ?? "", role: u?.role ?? "analyst", password: "", employee_id: u?.employee_id ?? "", department_only: u?.department_only ?? false, email_reminders: u?.email_reminders ?? true, err: {} } as UserForm;
        c.rerender();
    };
    const cols: Array<Col<UserRow>> = [
        { key: "name", label: "Nom", get: u => u.name },
        { key: "email", label: "E-mail", get: u => u.email },
        { key: "role", label: "Rôle", get: u => u.role_label, render: u => chip(u.role_label, ROLE_TONE[u.role] ?? "muted") },
        { key: "employee", label: "Employé lié", get: u => (u.employee_id ? c.ix.empName(u.employee_id) : ""), render: u => (u.employee_id ? h("div", null, h("div", null, c.ix.empName(u.employee_id)), h("div", "mc-small mc-muted", c.ix.deptName(c.ix.emp.get(u.employee_id)?.department_id))) : h("span", "mc-muted", "—")) },
        { key: "space", label: "Espace", get: u => (u.department_only && u.employee_id && u.role !== "admin" ? "Son département" : "Toute l'entreprise"), render: u => (u.department_only && u.employee_id && u.role !== "admin" ? chip(`${c.ix.deptName(c.ix.emp.get(u.employee_id)?.department_id)} seulement`, "info") : chip("Toute l'entreprise", "muted")) },
        { key: "mail", label: "Rappels", get: u => (u.email_reminders && u.employee_id ? 1 : 0), render: u => (u.employee_id ? chip(u.email_reminders ? "Actifs" : "Coupés", u.email_reminders ? "good" : "muted") : h("span", "mc-muted mc-small", "pas d'employé lié")) },
        { key: "created_at", label: "Créé le", get: u => u.created_at ?? "" },
        { key: "protected", label: "", get: u => (u.protected ? "Compte de démonstration" : ""), render: u => (u.protected ? chip("Compte de démonstration (protégé)", "muted") : "") }
    ];
    const st = c.m<TableState>("usersTable", () => newTableState("name", false, 15));
    el.appendChild(state.list ? dataTable(cols, state.list, st, c.rerender, {
        id: "users-table", search: true, onRow: u => open(u),
        toolbar: [btn("Nouvel utilisateur", { icon: "Plus", kind: "primary", onClick: () => open() }), btn("Actualiser", { icon: "RefreshCw", onClick: load })]
    }) : empty(state.loading ? "Chargement des utilisateurs…" : "Aucun utilisateur", "Users"));

    const form = c.s.m.userForm as UserForm | undefined;
    if (!form) { return; }
    const target = form.id !== undefined ? state.list?.find(u => u.id === form.id) : undefined;
    const isSelf = target?.email === c.app.user.email;
    const locked = !!target?.protected;
    const close = (): void => { c.s.m.userForm = undefined; c.rerender(); };
    const bind = (k: "name" | "email" | "role" | "password") => (v: string): void => { form[k] = v; };
    const fail = (e: any): void => {
        form.busy = false;
        const fields = (e?.fields ?? {}) as Record<string, string[]>;
        form.err = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0]]));
        if (!Object.keys(form.err).length) { c.toast(e?.message ?? "Échec", "bad"); }
        c.rerender();
    };
    const save = (): void => {
        if (form.busy) { return; }
        form.busy = true;
        const body: Record<string, string | boolean | null> = { name: form.name.trim(), email: form.email.trim(), role: form.role, employee_id: form.employee_id || null, department_only: form.department_only, email_reminders: form.email_reminders };
        if (form.password || form.mode === "new") { body.password = form.password; }
        const req = form.mode === "new" ? api("/users", { method: "POST", body }) : api(`/users/${form.id}`, { method: "PATCH", body });
        req.then(() => { c.toast(form.mode === "new" ? `Utilisateur ${body.name} créé` : `Utilisateur ${body.name} enregistré`, "good"); c.s.m.userForm = undefined; load(); }).catch(fail);
    };
    const del = (): void => {
        if (!form.confirmDelete) { form.confirmDelete = true; c.rerender(); return; }
        api(`/users/${form.id}`, { method: "DELETE" }).then(() => { c.toast(`Utilisateur ${form.name} supprimé`, "good"); c.s.m.userForm = undefined; load(); }).catch(fail);
    };
    const roleSelect = select(sc.roles.map(r => ({ value: r.value, label: r.label })), form.role, v => { form.role = v; c.rerender(); });
    if (isSelf || locked) { (roleSelect as HTMLSelectElement).disabled = true; }
    const fields = formGrid([
        { label: "Nom *", el: input(form.name, bind("name"), "Prénom Nom"), error: form.err.name },
        { label: "E-mail *", el: input(form.email, bind("email"), "nom@entreprise.tn", "email"), error: form.err.email },
        { label: "Rôle", el: roleSelect, error: form.err.role },
        { label: form.mode === "new" ? "Mot de passe *" : "Nouveau mot de passe", el: input(form.password, bind("password"), form.mode === "new" ? "8 caractères, lettres et chiffres" : "Laisser vide pour le conserver", "password"), error: form.err.password }
    ]);
    const taken = new Set((state.list ?? []).filter(u => u.id !== form.id && u.employee_id).map(u => u.employee_id as string));
    const empSelect = select(c.d.employees.filter(e => !taken.has(String(e.employee_id))).map(e => ({ value: String(e.employee_id), label: `${e.employee_name} · ${c.ix.deptName(e.department_id)}` })).sort((a, b) => a.label.localeCompare(b.label, "fr")),
        form.employee_id, v => { form.employee_id = v; c.rerender(); }, undefined, "— aucun —");
    const check = (label: string, value: boolean, set: (v: boolean) => void, disabled = false): HTMLElement => {
        const cb = h("input", { type: "checkbox", "aria-label": label }) as HTMLInputElement; cb.checked = value; cb.disabled = disabled; cb.onchange = (): void => { set(cb.checked); c.rerender(); };
        return h("label", "mc-check", cb, label);
    };
    const dept = form.employee_id ? c.ix.deptName(c.ix.emp.get(form.employee_id)?.department_id) : "";
    fields.appendChild(h("div", "mc-user-people",
        h("label", "mc-field", h("span", "mc-field-label", "Employé lié"), empSelect, form.err.employee_id ? h("span", "mc-error", form.err.employee_id) : h("span", "mc-small mc-muted", "Ses tâches et ses validations lui sont rappelées par e-mail.")),
        check(form.employee_id ? `Ne voit et ne modifie que son département (${dept})` : "Ne voit que son département (liez d'abord un employé)", form.department_only, v => { form.department_only = v; }, !form.employee_id || form.role === "admin"),
        form.role === "admin" ? h("div", "mc-small mc-muted", "Un administrateur voit toujours toute l'entreprise.") : null,
        check("Rappels par e-mail et résumé du lundi", form.email_reminders, v => { form.email_reminders = v; }, !form.employee_id && form.role !== "admin")));
    if (locked) { fields.querySelectorAll("input, select").forEach(x => { (x as HTMLInputElement).disabled = true; }); }
    const actions: Node[] = [];
    if (form.mode === "edit" && !locked && !isSelf) { actions.push(btn(form.confirmDelete ? "Confirmer la suppression" : "Supprimer", { icon: "Trash", kind: "danger", onClick: del })); }
    actions.push(btn(locked ? "Fermer" : "Annuler", { onClick: close }));
    if (!locked) { actions.push(btn(form.mode === "new" ? "Créer" : "Enregistrer", { kind: "primary", icon: "Save", onClick: save, disabled: !!form.busy })); }
    modal(c.overlay, form.mode === "new" ? "Nouvel utilisateur" : `Modifier ${target?.name ?? ""}`, h("div", null,
        locked ? h("div", "mc-hint", icon("Lock", 14), "Le compte de démonstration est protégé : il ne peut être ni modifié ni supprimé.") : null,
        isSelf ? h("div", "mc-hint", icon("Info", 14), "C'est votre compte : vous ne pouvez ni changer votre rôle ni le supprimer.") : null,
        form.confirmDelete ? h("div", "mc-hint", icon("TriangleAlert", 14), "Cliquez de nouveau pour supprimer définitivement ce compte.") : null,
        fields), actions, close, form.mode === "new" ? "Plus" : "Pencil");
}
