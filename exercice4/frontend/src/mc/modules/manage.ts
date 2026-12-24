"use strict";

/**
 * Web-only management views: the team's workload (who is overloaded, who is free, who has late tasks) and cash
 * (who owes money, how late, and the next three months). Every figure says how it is computed.
 */
import type { Ctx } from "../app";
import { Row } from "../core/data";
import { addDays, addMonths, daysBetween, isOverdueTask, month, monthLabel, sum } from "../core/engine";
import { bar, btn, card, chip, dataTable, empty, fmt, h, newTableState, TableState } from "../core/ui";

function title(el: HTMLElement, t: string, sub: string, ...extra: Node[]): void { el.appendChild(h("div", "mc-page-title", h("h1", null, t), h("span", "mc-muted", sub), h("div", "mc-row-gap mc-push", ...extra))); }
const stat = (value: string, label: string, sub: string, tone = ""): HTMLElement => h("div", "mc-stat-card", h("b", tone ? `mc-tone-${tone}` : null, value), h("span", null, label), h("span", "mc-small mc-muted", sub));

// ======================================================================== team workload
/** Overloaded: 8 open tasks or more, or 3 late tasks or more. Available: 2 open tasks at most and none late. */
export const LOAD = { heavyOpen: 8, heavyLate: 3, freeOpen: 2 };
export interface Load { e: Row; open: Row[]; late: Row[]; soon: Row[]; urgent: number; approvals: number; tag: "À réassigner" | "Surchargé" | "Normal" | "Disponible"; why: string }
export function workload(c: Ctx): Load[] {
    const ref = c.ix.ref, week = addDays(ref, 7);
    return c.d.employees.filter(e => !c.ec.dept || e.department_id === c.ec.dept).map(e => {
        const mine = c.d.tasks.filter(t => t.assignee_employee_id === e.employee_id && t.task_status !== "Terminé");
        const late = mine.filter(t => isOverdueTask(t, ref));
        const soon = mine.filter(t => !isOverdueTask(t, ref) && String(t.due_date).slice(0, 10) <= week);
        const urgent = mine.filter(t => t.priority === "Critique" || t.priority === "Élevée").length;
        const approvals = c.d.approval_requests.filter(a => a.approver_employee_id === e.employee_id && a.approval_status === "En attente").length;
        const heavy = mine.length >= LOAD.heavyOpen || late.length >= LOAD.heavyLate;
        const free = mine.length <= LOAD.freeOpen && late.length === 0;
        // someone on leave who still holds open tasks: they need another owner
        const away = e.employment_status === "En congé" && mine.length > 0;
        const tag = away ? "À réassigner" : heavy ? "Surchargé" : free ? "Disponible" : "Normal";
        const why = away ? `en congé avec ${mine.length} tâche${mine.length > 1 ? "s" : ""} ouverte${mine.length > 1 ? "s" : ""}` : heavy ? (late.length >= LOAD.heavyLate ? `${late.length} tâches en retard` : `${mine.length} tâches ouvertes`) : free ? (mine.length ? `${mine.length} tâche${mine.length > 1 ? "s" : ""} ouverte${mine.length > 1 ? "s" : ""}, aucun retard` : "aucune tâche ouverte") : `${mine.length} ouvertes · ${late.length} en retard`;
        return { e, open: mine, late, soon, urgent, approvals, tag, why };
    });
}

export function team(c: Ctx, el: HTMLElement): void {
    const all = workload(c);
    title(el, "Charge de l'équipe", `Qui est surchargé, qui est disponible, qui a le plus de retards. À réassigner : en congé avec des tâches ouvertes · surchargé : ${LOAD.heavyOpen} tâches ouvertes ou plus, ou ${LOAD.heavyLate} en retard ou plus · disponible : ${LOAD.freeOpen} tâches ouvertes au plus et aucun retard.`,
        btn("Gestionnaire de tâches", { icon: "SquareKanban", kind: "ghost", small: true, onClick: () => c.go("tasks") }));
    if (!all.length) { el.appendChild(empty("Ajoutez vos employés et leurs tâches pour voir la charge de l'équipe.", "Users")); return; }
    const heavy = all.filter(x => x.tag === "Surchargé"), away = all.filter(x => x.tag === "À réassigner"), free = all.filter(x => x.tag === "Disponible"), late = sum(all, x => x.late.length);
    const worst = all.slice().sort((a, b) => b.late.length - a.late.length || b.open.length - a.open.length)[0];
    el.appendChild(h("div", "mc-strip",
        stat(String(all.length), "Personnes", c.ec.dept ? c.ix.deptName(c.ec.dept) : "toute l'entreprise"),
        stat(String(heavy.length), "Surchargées", heavy.map(x => x.e.employee_name).slice(0, 3).join(" · ") || "personne", heavy.length ? "bad" : ""),
        stat(String(away.length), "À réassigner", away.length ? `en congé avec des tâches : ${away.map(x => x.e.employee_name).slice(0, 2).join(" · ")}` : "personne", away.length ? "warn" : ""),
        stat(String(free.length), "Disponibles", free.map(x => x.e.employee_name).slice(0, 3).join(" · ") || "personne", free.length ? "good" : ""),
        stat(String(late), "Tâches en retard", worst && worst.late.length ? `le plus : ${worst.e.employee_name} (${worst.late.length})` : "aucune", late ? "warn" : "")));

    const max = Math.max(1, ...all.map(x => x.open.length));
    const ts = c.m<TableState>("teamTable", () => newTableState("load", true, 20));
    const cd = card("Charge par personne", { icon: "Users", sub: "Barre = tâches ouvertes (rouge : en retard, orange : à rendre dans les 7 jours) · cliquez sur une ligne pour voir ses tâches" });
    cd.body.appendChild(dataTable<Load>([
        { key: "name", label: "Personne", get: x => x.e.employee_name, render: x => h("div", null, h("b", null, x.e.employee_name), h("div", "mc-small mc-muted", `${x.e.job_title ?? ""}${x.e.employment_status === "En congé" ? " · en congé" : ""}`)) },
        { key: "dept", label: "Département", get: x => c.ix.deptName(x.e.department_id) },
        { key: "load", label: "Tâches ouvertes", get: x => x.open.length * 100 + x.late.length, render: x => {
            const w = (n: number): string => `${(n / max) * 100}%`;
            return h("div", "mc-load", h("div", "mc-load-bar", h("i", { class: "mc-load-late", style: { width: w(x.late.length) } }), h("i", { class: "mc-load-soon", style: { width: w(x.soon.length) } }), h("i", { class: "mc-load-rest", style: { width: w(x.open.length - x.late.length - x.soon.length) } })), h("span", "mc-num", String(x.open.length)));
        } },
        { key: "late", label: "En retard", get: x => x.late.length, num: true, render: x => h("span", x.late.length ? "mc-tone-bad" : "mc-muted", String(x.late.length)) },
        { key: "soon", label: "Sous 7 jours", get: x => x.soon.length, num: true },
        { key: "urgent", label: "Critiques ou élevées", get: x => x.urgent, num: true },
        { key: "approvals", label: "Approbations à donner", get: x => x.approvals, num: true },
        { key: "tag", label: "Charge", get: x => (x.tag === "À réassigner" ? 3 : x.tag === "Surchargé" ? 2 : x.tag === "Normal" ? 1 : 0), render: x => chip(x.tag, x.tag === "Surchargé" ? "bad" : x.tag === "À réassigner" ? "warn" : x.tag === "Disponible" ? "good" : "info", x.why) }
    ], all, ts, () => c.rerender(), { id: "team", onRow: x => { c.s.m.taskF = { q: "", priority: "", dept: "", assignee: x.e.employee_id, project: "" }; c.go("tasks"); } }));
    el.appendChild(cd.el);

    // the late tasks, oldest first, with who holds them
    const lateRows = all.flatMap(x => x.late).sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)));
    const lc = card("Tâches en retard", { icon: "AlarmClock", sub: `${lateRows.length} tâche${lateRows.length > 1 ? "s" : ""}, la plus ancienne d'abord` });
    if (!lateRows.length) { lc.body.appendChild(empty("Aucune tâche en retard.", "CircleCheck")); }
    lateRows.slice(0, 12).forEach(t => {
        const r = h("div", "mc-ins-row mc-click", h("span", null, h("b", null, t.task_title), h("span", "mc-small mc-muted", ` · ${c.ix.empName(t.assignee_employee_id)}`)), h("span", "mc-small mc-tone-bad", `${daysBetween(t.due_date, c.ix.ref)} j de retard`));
        r.onclick = (): void => c.select("task", t.task_id); lc.body.appendChild(r);
    });
    el.appendChild(lc.el);
}

// ======================================================================== cash
/** Payment terms: an invoice is due 30 days after the order (the data has no due date). */
export const TERMS_DAYS = 30;
const OUTSTANDING = new Set(["En attente", "En retard"]), RECEIVED = new Set(["Payé", "Partiel"]);
export interface Receivable { p: Row; customer: string; order: string; due: string; late: number }
export function receivables(c: Ctx): Receivable[] {
    return c.d.payments.filter(p => OUTSTANDING.has(p.payment_status)).map(p => {
        const o = c.ix.order.get(p.order_id);
        const due = addDays(String(o?.order_date ?? p.payment_date).slice(0, 10), TERMS_DAYS);
        return { p, customer: String(o?.customer_id ?? ""), order: String(o?.order_date ?? "").slice(0, 10), due, late: Math.max(0, daysBetween(due, c.ix.ref)) };
    }).filter(r => !c.ec.dept || c.ix.empDept(c.ix.order.get(r.p.order_id)?.sales_owner_id) === c.ec.dept);
}
const AGES: Array<[string, number, number, string]> = [["Pas encore dû", -1, 0, "good"], ["1 à 30 j", 1, 30, "info"], ["31 à 60 j", 31, 60, "warn"], ["61 à 90 j", 61, 90, "warn"], ["Plus de 90 j", 91, 1e9, "bad"]];

export function cash(c: Ctx, el: HTMLElement): void {
    const rec = receivables(c), ref = c.ix.ref;
    title(el, "Trésorerie", `Qui vous doit de l'argent, depuis combien de temps, et les trois prochains mois. Échéance d'une facture : ${TERMS_DAYS} jours après la commande.`);
    const total = sum(rec, r => r.p.amount_tnd), late = rec.filter(r => r.late > 0), lateSum = sum(late, r => r.p.amount_tnd);
    const avgLate = lateSum ? sum(late, r => r.late * r.p.amount_tnd) / lateSum : 0;
    // collected over the last 3 full months, and spending over the same months
    const m0 = month(ref), months3 = [addMonths(m0 + "-01", -3), addMonths(m0 + "-01", -2), addMonths(m0 + "-01", -1)].map(m => m.slice(0, 7));
    const inMonths = (iso: unknown): boolean => months3.includes(String(iso).slice(0, 7));
    const collected = sum(c.d.payments.filter(p => RECEIVED.has(p.payment_status) && inMonths(p.payment_date)), p => p.amount_tnd) / 3;
    const spending = sum(c.d.expenses.filter(e => e.approval_status !== "Rejeté" && inMonths(e.expense_date) && (!c.ec.dept || e.department_id === c.ec.dept)), e => e.amount_tnd) / 3;
    const byCust = new Map<string, Receivable[]>(); rec.forEach(r => { const l = byCust.get(r.customer); if (l) { l.push(r); } else { byCust.set(r.customer, [r]); } });
    const debtors = Array.from(byCust.entries()).map(([id, rs]) => ({ id, name: c.ix.cust.get(id)?.customer_name ?? id, rs, total: sum(rs, r => r.p.amount_tnd), late: sum(rs.filter(r => r.late > 0), r => r.p.amount_tnd), oldest: Math.max(...rs.map(r => r.late)) }));
    const top = debtors.slice().sort((a, b) => b.late - a.late || b.total - a.total)[0];

    el.appendChild(h("div", "mc-strip",
        stat(fmt.compact(total), "À encaisser", `${rec.length} paiement${rec.length > 1 ? "s" : ""} attendu${rec.length > 1 ? "s" : ""}`),
        stat(fmt.compact(lateSum), "En retard", `${late.length} paiement${late.length > 1 ? "s" : ""} après l'échéance`, lateSum ? "bad" : ""),
        stat(`${Math.round(avgLate)} j`, "Retard moyen", "pondéré par les montants", avgLate > 60 ? "bad" : avgLate > 30 ? "warn" : ""),
        stat(top ? fmt.compact(top.late || top.total) : "—", "Plus gros débiteur", top ? top.name : "personne")));
    if (!rec.length && !collected && !spending) { el.appendChild(empty("Aucun paiement attendu. Les paiements de vos clients apparaîtront ici.", "Wallet")); return; }

    const g = h("div", "mc-grid mc-g-2"); el.appendChild(g);
    // age of what is owed
    const ages = card("Ancienneté des créances", { icon: "Hourglass", sub: "Jours après l'échéance" });
    const ageMax = Math.max(1, ...AGES.map(([, a, b]) => sum(rec.filter(r => (a < 0 ? r.late === 0 : r.late >= a && r.late <= b)), r => r.p.amount_tnd)));
    AGES.forEach(([label, a, b, tone]) => {
        const rs = rec.filter(r => (a < 0 ? r.late === 0 : r.late >= a && r.late <= b)), v = sum(rs, r => r.p.amount_tnd);
        ages.body.appendChild(h("div", "mc-age-row", h("span", null, label), bar(v / ageMax, tone), h("span", "mc-num", fmt.compact(v)), h("span", "mc-small mc-muted mc-num", String(rs.length))));
    });
    g.appendChild(ages.el);
    // the next three months
    const next = card("Les trois prochains mois", { icon: "CalendarClock", sub: "Échéances réelles, puis estimation au rythme des trois derniers mois complets" });
    const fut = [0, 1, 2].map(i => addMonths(m0 + "-01", i).slice(0, 7));
    const due = (m: string): number => sum(rec.filter(r => r.late === 0 && r.due.slice(0, 7) === m), r => r.p.amount_tnd);
    const tb = h("table", "mc-table mc-cash-table", h("thead", null, h("tr", null, h("th", null, ""), ...fut.map(m => h("th", "mc-num", monthLabel(m)))))), body = h("tbody");
    const line = (label: string, sub: string, vals: number[], cls = ""): void => { body.appendChild(h("tr", cls, h("td", null, h("div", null, label), h("div", "mc-small mc-muted", sub)), ...vals.map(v => h("td", `mc-num${v < 0 ? " mc-tone-bad" : ""}`, fmt.compact(v))))); };
    line("Factures à échéance", "paiements attendus ce mois-ci", fut.map(due));
    line("Encaissements habituels", `estimation : moyenne de ${months3.map(m => monthLabel(m)).join(", ")}`, fut.map(() => collected));
    line("Dépenses habituelles", "estimation : même période", fut.map(() => -spending));
    line("Solde habituel", "encaissements − dépenses", fut.map(() => collected - spending), "mc-cash-total");
    tb.appendChild(body); next.body.appendChild(h("div", "mc-cash-wrap", tb));
    next.body.appendChild(h("div", "mc-small mc-muted", `En plus : ${fmt.compact(lateSum)} de factures en retard à relancer, non comptées dans l'estimation.`));
    g.appendChild(next.el);

    // who owes what
    const ts = c.m<TableState>("cashTable", () => newTableState("late", true, 12));
    const who = card("Qui doit de l'argent", { icon: "Wallet", sub: "Cliquez sur un client pour sa fiche" });
    who.body.appendChild(dataTable<typeof debtors[number]>([
        { key: "name", label: "Client", get: x => x.name, render: x => h("div", null, h("b", null, x.name), h("div", "mc-small mc-muted", `${x.rs.length} paiement${x.rs.length > 1 ? "s" : ""} attendu${x.rs.length > 1 ? "s" : ""}`)) },
        { key: "total", label: "À encaisser", get: x => x.total, num: true, render: x => fmt.money(x.total) },
        { key: "late", label: "Dont en retard", get: x => x.late, num: true, render: x => h("span", x.late ? "mc-tone-bad" : "mc-muted", x.late ? fmt.money(x.late) : "—") },
        { key: "oldest", label: "Plus ancien retard", get: x => x.oldest, num: true, render: x => h("span", x.oldest > 90 ? "mc-tone-bad" : x.oldest > 30 ? "mc-tone-warn" : null, x.oldest ? `${x.oldest} j` : "à jour") },
        { key: "risk", label: "Statut client", get: x => c.ix.cust.get(x.id)?.customer_status ?? "", render: x => chip(c.ix.cust.get(x.id)?.customer_status ?? "—", c.ix.cust.get(x.id)?.customer_status === "À risque" ? "bad" : "muted") }
    ], debtors, ts, () => c.rerender(), { id: "cash", onRow: x => c.select("customer", x.id) }));
    el.appendChild(who.el);
}
