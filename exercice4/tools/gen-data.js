// Builds the web app's own data set in backend/database/data: about a quarter of exercice3's rows, with readable
// French names (customers, projects, tasks, products…) instead of "Initiative stratégique 01".
// Amounts, statuses and dates start from exercice3's CSVs. The categories stay in English here: mc:import translates them.
// All people and companies are invented. The result is always the same (fixed random seed).
// Usage: node tools/gen-data.js   then   node tools/gen-schema.js   then   php artisan mc:import
"use strict";
const fs = require("fs"), path = require("path");
const SRC = path.resolve(__dirname, "..", "..", "exercice3", "Mission_Control_Enterprise"), OUT = path.resolve(__dirname, "..", "backend", "database", "data");
const REF = "2026-11-22";
const N = require("./data-names.js");

// ---------------------------------------------------------------- helpers
let seed = 20261122;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pad = (n, w) => String(n).padStart(w, "0");
const r2 = v => Math.round(v * 100) / 100;
const addDays = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const num = id => Number(String(id).replace(/\D/g, ""));
const frDate = d => d.slice(0, 10).split("-").reverse().join("/");
const de = name => (/^[AEIOUYÉÈÊÀÂÎ]/i.test(name) ? `d'${name}` : `de ${name}`);
const recent = (d, span) => (d >= addDays(REF, -span) ? d : addDays(REF, -int(1, span)));
/** Texts of a list in turn, so the same one comes back as late as possible. */
const turn = {}; const next = (key, list) => list[(turn[key] = (turn[key] ?? -1) + 1) % list.length];

function parse(text) {
    const rows = []; let row = [], cell = "", q = false; text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) { const ch = text[i];
        if (q) { if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else { q = false; } } else { cell += ch; } continue; }
        if (ch === '"') { q = true; } else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else { cell += ch; } }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.length > 1);
}
const head = {}, read = t => { const [h, ...rows] = parse(fs.readFileSync(path.join(SRC, `${t}.csv`), "utf8")); head[t] = h.map(x => x.trim()); return rows.map(r => Object.fromEntries(head[t].map((c, i) => [c, r[i] ?? ""]))); };
const write = (t, rows) => { const q = v => { const s = String(v ?? ""); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    fs.writeFileSync(path.join(OUT, `${t}.csv`), [head[t].join(","), ...rows.map(r => head[t].map(c => q(r[c])).join(","))].join("\n") + "\n"); count[t] = [rows.length, before[t]]; };
const count = {}, before = {};
/** The first n rows: exercice3's rows are in random order, so this is a fair sample and the keys stay 1..n. */
const take = (t, n) => { const all = read(t); before[t] = all.length; return n ? all.slice(0, n) : all; };

// ---------------------------------------------------------------- who and what
const departments = take("departments");
const deptOf = Object.fromEntries(departments.map(d => [d.department_id, d]));
const employees = take("employees", 20); // E001..E020: two or three per department
employees.forEach((e, i) => { const [name, job] = N.employees[i]; e.employee_name = name; e.job_title = job; });
/** Same department as in exercice3, among the people who remain. */
const emp = id => { const d = (num(id) - 1) % 8, c = [d + 1, d + 9, d + 17].filter(n => n <= 20); return `E${pad(c[num(id) % c.length], 3)}`; };
const inDept = d => pick(employees.filter(e => e.department_id === d)).employee_id;
const empName = Object.fromEntries(employees.map(e => [e.employee_id, e.employee_name]));

const customers = take("customers", 75);
customers.forEach(c => { c.customer_name = next(`c.${c.industry}`, N.customers[c.industry]);
    if (c.customer_segment === "Public Sector" && !/Healthcare|Education/.test(c.industry)) { c.customer_segment = num(c.customer_id) % 2 ? "Mid-Market" : "Enterprise"; } });
const dup = customers.map(c => c.customer_name).filter((n, i, a) => a.indexOf(n) !== i); if (dup.length) { throw new Error(`customer names used twice: ${dup}`); }
const cust = id => `C${pad((num(id) - 1) % 75 + 1, 4)}`, custName = Object.fromEntries(customers.map(c => [c.customer_id, c.customer_name]));

const suppliers = take("suppliers", 7); suppliers.forEach((s, i) => { Object.assign(s, N.suppliers[i]); });
const supName = Object.fromEntries(suppliers.map(s => [s.supplier_id, s.supplier_name]));
take("products"); const products = N.products.map((p, i) => ({ product_id: `P${pad(i + 1, 3)}`, ...p }));
const prodName = Object.fromEntries(products.map(p => [p.product_id, p.product_name]));
const STOCKED = products.filter(p => p.category === "Hardware"), supplierOf = { P001: "S001", P002: "S001", P003: "S002", P004: "S003", P005: "S002" };

// ---------------------------------------------------------------- sales: order = its lines, tax 19 %, one payment
const oldPrice = Object.fromEntries(read("products").map(p => [p.product_id, +p.list_price_tnd]));
const orders = take("sales_orders", 450), keep = new Set(orders.map(o => o.order_id));
const items = take("sales_order_items").filter(l => keep.has(l.order_id));
items.forEach(l => {
    const ratio = l.unit_price_tnd / oldPrice[l.product_id], p = products[(num(l.product_id) - 1) % products.length];
    l.product_id = p.product_id; l.unit_price_tnd = r2(p.list_price_tnd * ratio);
    l.net_line_amount_tnd = r2(l.quantity * l.unit_price_tnd * (1 - l.discount_rate)); l.line_cost_tnd = r2(l.quantity * p.unit_cost_tnd);
});
const linesOf = {}; items.forEach(l => (linesOf[l.order_id] ??= []).push(l));
const latest = orders.slice().sort((a, b) => b.order_date.localeCompare(a.order_date))[0]; // the data still ends on the reference date
const shift = days(latest.order_date, REF); latest.order_date = REF; latest.promised_delivery_date = addDays(latest.promised_delivery_date, shift);
const payments = take("payments").filter(p => keep.has(p.order_id)), orderById = Object.fromEntries(orders.map(o => [o.order_id, o]));
orders.forEach(o => {
    const gross = +o.gross_amount_tnd; o.customer_id = cust(o.customer_id); o.sales_owner_id = emp(o.sales_owner_id);
    o.net_amount_tnd = r2(linesOf[o.order_id].reduce((a, l) => a + l.net_line_amount_tnd, 0)); o.tax_amount_tnd = r2(o.net_amount_tnd * 0.19);
    const planted = o.order_id === "O00004"; // the demonstration anomaly: gross amount typed as 99 999
    o.gross_amount_tnd = planted ? 99999 : r2(o.net_amount_tnd + o.tax_amount_tnd);
    const p = payments.find(x => x.order_id === o.order_id); p.customer_id = o.customer_id; p.amount_tnd = r2(p.amount_tnd * o.gross_amount_tnd / gross);
    if (o === latest) { p.payment_date = REF; p.settlement_date = ""; p.payment_status = "Pending"; }
});
payments.forEach((p, i) => { p.payment_id = `PAY${pad(i + 1, 5)}`; });

const expenses = take("expenses", 175); expenses.forEach(e => { e.submitted_by_employee_id = emp(e.submitted_by_employee_id); });
const targets = take("kpi_targets"); targets.forEach(t => { t.revenue_target_tnd = r2(t.revenue_target_tnd / 4); });
const stock = take("inventory_snapshots", 150); stock.forEach(s => { s.product_id = STOCKED[(num(s.product_id) - 1) % STOCKED.length].product_id; s.supplier_id = supplierOf[s.product_id]; });
const interactions = take("customer_interactions", 200); interactions.forEach(i => { i.customer_id = cust(i.customer_id); i.owner_employee_id = emp(i.owner_employee_id); });

// ---------------------------------------------------------------- projects and their tasks, in the order the work is done
take("projects"); const projects = N.projects.map(({ tasks, ...p }, i) => ({ project_id: `PR${pad(i + 1, 3)}`, ...p }));
take("tasks"); const tasks = [];
N.projects.forEach((p, k) => {
    const id = `PR${pad(k + 1, 3)}`, n = p.tasks.length, len = days(p.start_date, p.planned_end_date), done = Math.round(n * p.completion_percent);
    p.tasks.forEach((title, i) => {
        const start = addDays(p.start_date, Math.round(len * i / n)), due = addDays(p.start_date, Math.round(len * (i + 1) / n)), after = i - done;
        const status = after < 0 ? "Done" : p.project_status === "Not Started" ? (i < 3 ? "To Do" : "Backlog") : after === 0 ? "In Progress" : after === 1 ? (/At Risk|On Hold/.test(p.project_status) ? "Blocked" : "In Progress") : after < 5 ? "To Do" : "Backlog";
        const late = status !== "Done" && due < REF;
        tasks.push({ task_id: `T${pad(tasks.length + 1, 4)}`, project_id: id, department_id: p.department_id, assignee_employee_id: i % 3 ? inDept(p.department_id) : p.project_owner_id, task_title: title, task_status: status,
            priority: late ? pick(["Critical", "High"]) : pick(["High", "Medium", "Medium", "Low"]), created_date: start > REF ? addDays(REF, -int(3, 20)) : start, due_date: due, task_type: p.task_type ?? pick(["Operational", "Internal", "Customer", "Compliance"]) });
    });
});
projects.forEach(p => { delete p.task_type; });
// web-only columns: the first deadline when the date moved, the reason for a risk or a pause, and the spending recorded
// on each project (expenses.project_id), so the app shows real costs against the budget
const MOVED = { PR003: ["2026-09-30", "Reprise des données plus longue que prévu ; le prestataire a ajouté six semaines de tests"], PR004: ["2026-11-30", ""], PR006: ["2026-09-30", "Rayonnages livrés en retard par le fournisseur ; budget presque consommé"], PR008: ["", "En pause : l'auditeur externe n'est disponible qu'en janvier"] };
projects.forEach(p => { const [first, why] = MOVED[p.project_id] ?? ["", ""]; p.original_end_date = first; p.status_reason = why; });
expenses.forEach(e => { e.project_id = ""; });
head.projects.push("original_end_date", "status_reason"); head.expenses.push("project_id");
[["PR001", "2026-06-15", "Equipment", 24800], ["PR001", "2026-08-04", "Cloud & Software", 9600], ["PR001", "2026-09-21", "Equipment", 14200], ["PR001", "2026-11-02", "Facilities", 8900],
    ["PR002", "2026-02-10", "Cloud & Software", 18500], ["PR002", "2026-04-14", "Marketing", 21300], ["PR002", "2026-06-22", "Cloud & Software", 16900], ["PR002", "2026-07-28", "Marketing", 7800],
    ["PR003", "2026-02-20", "Cloud & Software", 62000], ["PR003", "2026-05-11", "Training", 18400], ["PR003", "2026-07-06", "Cloud & Software", 41500], ["PR003", "2026-09-14", "Cloud & Software", 23600], ["PR003", "2026-11-09", "Training", 9800],
    ["PR004", "2026-05-18", "Facilities", 46000], ["PR004", "2026-07-20", "Equipment", 31500], ["PR004", "2026-09-28", "Marketing", 14200], ["PR004", "2026-11-16", "Travel", 6400],
    ["PR005", "2026-08-24", "Marketing", 9800], ["PR005", "2026-10-12", "Cloud & Software", 8200], ["PR005", "2026-11-18", "Marketing", 4600],
    ["PR006", "2026-04-20", "Equipment", 28500], ["PR006", "2026-06-29", "Logistics", 17400], ["PR006", "2026-09-07", "Equipment", 15300], ["PR006", "2026-11-10", "Logistics", 5200],
    ["PR008", "2026-03-23", "Training", 7400], ["PR008", "2026-06-08", "Travel", 4100], ["PR008", "2026-08-31", "Training", 5600]].forEach(([pid, d, cat, amt], k) => {
    const p = projects.find(x => x.project_id === pid);
    expenses.push({ expense_id: `EX${pad(expenses.length + 1, 5)}`, expense_date: d, department_id: p.department_id, expense_category: cat, amount_tnd: amt.toFixed(2), approval_status: "Approved", submitted_by_employee_id: p.project_owner_id, reference_code: `PRJ-${pid.slice(2)}-${pad(k + 1, 2)}`, project_id: pid });
});
take("missions"); const missions = N.missions.map((m, i) => ({ mission_id: `MIS${pad(i + 1, 3)}`, ...m }));
take("strategic_goals"); const goals = N.goals.map((g, i) => ({ goal_id: `GOAL${pad(i + 1, 3)}`, ...g }));

// ---------------------------------------------------------------- what happens: incidents, alerts, risks
const OWNER = { "System Outage": ["D05", "Internal"], "Customer Escalation": ["D06", "Customer Impact"], "Security Alert": ["D05", "Regulatory"], "Supplier Disruption": ["D07", "Supplier"], "Delivery Delay": ["D03", "Customer Impact"], "Data Issue": ["D04", "Internal"] };
const incidents = take("incidents", 55); incidents.forEach(i => {
    [i.department_id, i.impact_domain] = OWNER[i.incident_type]; i.incident_owner_id = inDept(i.department_id);
    if (/Open|Investigating/.test(i.incident_status)) { i.incident_date = addDays(REF, -int(1, 75)); }
});
const AREA = { "Unusual Payment": "Finance", "Project Delay": "Operations", "Inventory Below Threshold": "Supply Chain", "Customer Churn Risk": "Customer Success", "Margin Erosion": "Finance", "Revenue Drop": "Sales", "Data Quality Failure": "Technology" };
const lateProjects = projects.filter(p => /At Risk|On Hold/.test(p.project_status)), atRisk = customers.filter(c => c.customer_status === "At Risk"), open = orders.filter(o => o.order_status !== "Cancelled");
const alerts = take("alerts", 75); alerts.forEach(a => {
    const o = pick(open), w = pick(["Tunis", "Sfax", "Sousse"]), ws = pick(STOCKED).product_name;
    a.affected_area = AREA[a.alert_type];
    if (a.alert_status !== "Closed") { a.alert_date = addDays(REF, -int(0, 60)); }
    a.alert_description = {
        "Unusual Payment": () => `Montant inhabituel sur la commande ${o.order_id} ${de(custName[o.customer_id])}`,
        "Project Delay": () => { const p = next("late", lateProjects); return `Le projet « ${p.project_name} » prend du retard`; },
        "Inventory Below Threshold": () => `${ws} : stock bas à l'entrepôt de ${w}`,
        "Customer Churn Risk": () => `${next("churn", atRisk).customer_name} n'a pas commandé récemment`,
        "Margin Erosion": () => `La marge baisse sur le produit « ${next("margin", products).product_name} »`,
        "Revenue Drop": () => `Ventes en baisse dans la région de ${next("reg", ["Sfax", "Sousse", "Tunis", "Gabes", "Nabeul", "Bizerte", "Monastir"])}`,
        "Data Quality Failure": () => next("dqa", N.dataAlerts),
    }[a.alert_type]();
});
const RISK_DEPT = { "Data Quality": "D05", Operational: "D03", Supplier: "D07", "Security & Process": "D05", Customer: "D06", Financial: "D04", Project: "D01" };
const risks = take("risk_register", 45); risks.forEach((r, i) => { r.department_id = i % 3 ? RISK_DEPT[r.risk_category] : r.department_id; r.risk_owner_employee_id = inDept(r.department_id); r.risk_description = next(`r.${r.risk_category}`, N.risks[r.risk_category]); });

// ---------------------------------------------------------------- decisions, approvals, investigations
const DEC_DEPT = { "Hiring Plan": "D08", "Customer Retention Campaign": "D06", "Adjust Pricing": "D02", "Supplier Replacement": "D07", "Increase Marketing": "D02", "Cost Reduction": "D04", "Inventory Reallocation": "D07" };
const decisions = take("decisions", 25); decisions.forEach(d => { d.department_id = DEC_DEPT[d.decision_type]; d.decision_owner_id = inDept(d.department_id); d.decision_notes = next(`d.${d.decision_type}`, N.decisions[d.decision_type]); });
const approvals = take("approval_requests", 25); approvals.forEach(a => {
    a.requester_employee_id = emp(a.requester_employee_id); a.approver_employee_id = pick(["E001", "E002", "E004", "E017"].filter(e => e !== a.requester_employee_id));
    a.request_description = next(`a.${a.request_type}`, N.approvals[a.request_type]); if (/Pending|More/.test(a.approval_status)) { a.request_date = addDays(REF, -int(1, 40)); }
});
const paid = orders.filter(o => o.order_status === "Completed");
const cases = take("investigation_cases", 25); cases.forEach(c => {
    const o = pick(paid); c.ref = o;
    c.case_owner_employee_id = emp(c.case_owner_employee_id); c.department_id = { "Payment mismatch": "D04", "Delivery delay": "D07", "Data quality": "D05", "Revenue anomaly": "D04", "Customer churn": "D06", "Supplier review": "D07" }[c.case_type];
    c.opened_date = /Payment|Delivery/.test(c.case_type) ? [addDays(o.order_date, int(8, 40)), REF].sort()[0] : recent(c.opened_date, 240);
    const s = next("cs", suppliers), r = next("cc", atRisk), p = next("cp", products), dq = next("cdq", N.dataCases);
    [c.case_title, c.case_summary] = {
        "Payment mismatch": [`Paiement ${de(custName[o.customer_id])} différent de la facture`, `Le montant payé pour la commande ${o.order_id} ne correspond pas au montant facturé.`],
        "Delivery delay": [`Livraison en retard chez ${custName[o.customer_id]}`, `La commande ${o.order_id} a été livrée après la date promise. Chercher la cause du retard.`],
        "Data quality": dq,
        "Revenue anomaly": [`Ventes inhabituelles de « ${p.product_name} »`, "Les ventes du mois sont très différentes des mois précédents. Vérifier les commandes."],
        "Customer churn": [`Risque de perdre le client ${r.customer_name}`, "Le client commande moins et a déposé des réclamations. Préparer un plan d'action."],
        "Supplier review": [`Contrôle du fournisseur ${s.supplier_name}`, "Retards et défauts répétés. Décider si le contrat continue."],
    }[c.case_type];
});
const KIND = { "Supplier Record": ["suppliers", suppliers, "supplier_id", r => `Fiche du fournisseur ${r.supplier_name}`], Incident: ["incidents", incidents, "incident_id", r => `Incident ${r.incident_id} déclaré le ${frDate(r.incident_date)}`],
    "Activity Event": ["activity_log", null, "activity_id", r => r.event_details], "Customer Interaction": ["customer_interactions", interactions, "interaction_id", r => `Échange avec ${custName[r.customer_id]} le ${frDate(r.interaction_date)}`],
    Alert: ["alerts", alerts, "alert_id", r => r.alert_description], "Order Record": ["sales_orders", orders, "order_id", r => `Commande ${r.order_id} ${de(custName[r.customer_id])}`], "Payment Record": ["payments", payments, "payment_id", r => `Paiement ${de(custName[r.customer_id])} pour la commande ${r.order_id}`] };

// ---------------------------------------------------------------- daily life: log, calendar, comments, notifications
const MODULE = { "Created Task": "Task Manager", "Changed Layout": "Command Center", "Updated Scenario": "Simulator", "Acknowledged Alert": "Command Center", "Viewed KPI": "Command Center", "Changed Filter": "Data Explorer", "Exported Report": "Data Explorer", "Opened Case": "Case Board" };
const activity = take("activity_log", 250); activity.forEach(a => {
    a.employee_id = emp(a.employee_id); a.module_name = MODULE[a.action_type]; a.result = rnd() < 0.06 ? "Failed" : "Success";
    a.event_details = { "Created Task": () => { const t = pick(tasks); a.activity_date = t.created_date; return `Tâche « ${t.task_title} » créée`; }, "Changed Layout": () => "Disposition du tableau de bord modifiée", "Updated Scenario": () => `Scénario « ${pick(["Hausse de la demande", "Pression sur les coûts", "Choc fournisseur", "Stratégie de croissance"])} » mis à jour`,
        "Acknowledged Alert": () => { const x = pick(alerts); a.activity_date = x.alert_date; return `Alerte prise en compte : ${x.alert_description}`; }, "Viewed KPI": () => `Indicateur « ${pick(["Chiffre d'affaires", "Marge brute", "Taux d'encaissement", "Panier moyen"])} » consulté`, "Changed Filter": () => `Filtre ${pick(["département : Ventes", "période : 3 derniers mois", "région : Sfax", "statut : En retard"])} appliqué`,
        "Exported Report": () => `Rapport ${pick(["des ventes", "des paiements en retard", "des stocks", "des projets"])} exporté`, "Opened Case": () => { const x = pick(cases); a.activity_date = x.opened_date; return `Dossier « ${x.case_title} » ouvert`; } }[a.action_type]();
});
KIND["Activity Event"][1] = activity;
const evidence = take("investigation_evidence", 75); evidence.forEach((e, i) => {
    const c = cases[i % cases.length]; e.case_id = c.case_id; const [table, rows, key, text] = KIND[e.evidence_type]; e.source_table = table;
    const own = /Order|Payment/.test(e.evidence_type) ? rows.find(r => r.order_id === c.ref.order_id) : null, r = own ?? pick(rows);
    e.source_record_reference = r[key]; e.evidence_summary = text(r).slice(0, 190); e.evidence_date = [addDays(c.opened_date, int(0, 20)), REF].sort()[0];
});
cases.forEach(c => { delete c.ref; });
take("calendar_events"); const events = N.events.map(([title, type, date, time, minutes, owner, place, repeat, project], i) => {
    const end = new Date(Date.parse(`${date}T${time}:00Z`) + minutes * 6e4).toISOString(), e = employees[num(owner) - 1];
    return { event_id: `EV${pad(i + 1, 4)}`, event_title: title, event_type: type, priority: pick(["Medium", "Medium", "High", "Low"]), start_datetime: `${date} ${time}:00`, end_datetime: end.slice(0, 19).replace("T", " "), owner_employee_id: owner, department_id: e.department_id,
        related_project_id: project ?? "", related_task_id: "", location_or_meeting_link: place, event_status: date < REF && (repeat ?? "Once") === "Once" ? "Completed" : "Scheduled", recurrence_pattern: repeat ?? "Once", reminder_setting: pick(["15 minutes", "1 hour", "1 day"]), event_description: project ? `Projet « ${projects[num(project) - 1].project_name} »` : `Organisé par ${e.employee_name}`, data_origin: "Synthetic demo event" };
});
const LINK = { Project: [projects, "project_id"], Task: [tasks, "task_id"], Risk: [risks, "risk_id"], Decision: [decisions, "decision_id"], Case: [cases, "case_id"], KPI: [targets.filter(t => t.month_start >= "2026-09-01" && t.month_start <= "2026-11-01"), "target_id"] };
const comments = take("collaboration_comments", 50); comments.forEach(c => {
    const [rows, key] = LINK[c.linked_item_type]; c.author_employee_id = emp(c.author_employee_id); c.comment_date = recent(c.comment_date, 90); c.linked_item_reference = pick(rows.slice(0, 12))[key];
    c.comment_text = next(`m.${c.linked_item_type}`, N.comments[c.linked_item_type]); if (c.comment_type === "Mention") { c.comment_text = `@${empName[inDept("D01")].replace(/\s/g, "")} ${c.comment_text}`; }
});
const NOTE = { "Data Quality": ["Data Doctor", () => next("ndq", N.dataAlerts)], System: ["Command Center", () => next("nsys", N.system)], Task: ["Task Manager", () => `Tâche à suivre : ${next("nt", tasks.filter(t => t.task_status !== "Done")).task_title}`], Approval: ["Mission Queue", () => `Demande à valider : ${next("na", approvals).request_description}`],
    Project: ["Mission Queue", () => `Projet « ${next("np", projects).project_name} » mis à jour`], Alert: ["Command Center", () => next("nal", alerts.filter(a => a.alert_status !== "Closed")).alert_description], Calendar: ["Calendar", () => `Rappel : ${next("nev", events).event_title}`] };
const notifications = take("notifications", 62); notifications.forEach(n => { const [module, text] = NOTE[n.notification_category]; n.source_module = module; n.notification_message = text(); n.recipient_employee_id = emp(n.recipient_employee_id); n.notification_date = recent(n.notification_date, n.read_status === "Unread" ? 25 : 90); });
const issues = take("data_quality_issues", 22); issues.forEach(q => { q.issue_description = N.issues[q.issue_type][q.source_table]; });

// ---------------------------------------------------------------- the network: real links first, a few analytical ones
take("entity_relationships"); const rel = [];
const link = (a, ai, type, b, bi, strength, basis = "Verified by source key") => rel.push({ relationship_id: `REL${pad(rel.length + 1, 4)}`, source_entity_type: a, source_entity_id: ai, relationship_type: type, target_entity_type: b, target_entity_id: bi, relationship_strength: strength, relationship_basis: basis });
employees.forEach(e => link("Employee", e.employee_id, "belongs_to", "Department", e.department_id, 1));
projects.forEach(p => { link("Project", p.project_id, "belongs_to", "Department", p.department_id, 1); link("Employee", p.project_owner_id, "owns", "Project", p.project_id, 0.9); });
STOCKED.forEach(p => link("Supplier", supplierOf[p.product_id], "supplies", "Product", p.product_id, 0.9));
const big = orders.filter(o => o.order_status === "Completed").sort((a, b) => b.net_amount_tnd - a.net_amount_tnd).slice(0, 16);
big.forEach(o => { link("Customer", o.customer_id, "purchased", "Order", o.order_id, 0.9); link("Order", o.order_id, "related_to", "Product", linesOf[o.order_id][0].product_id, 0.7); });
incidents.filter(i => /Open|Investigating/.test(i.incident_status)).slice(0, 15).forEach(i => { link("Incident", i.incident_id, "impacts", "Department", i.department_id, 0.8); link("Incident", i.incident_id, "assigned_to", "Employee", i.incident_owner_id, 0.8); });
while (rel.length < 125) { const a = pick(employees), b = pick(projects); if (!rel.some(r => r.source_entity_id === a.employee_id && r.target_entity_id === b.project_id)) { link("Employee", a.employee_id, "works_with", "Project", b.project_id, r2(0.3 + rnd() * 0.5), "Synthetic analytical link"); } }

Object.entries({ departments, employees, customers, suppliers, products, sales_orders: orders, sales_order_items: items, payments, expenses, kpi_targets: targets, inventory_snapshots: stock, customer_interactions: interactions, projects, tasks, missions, strategic_goals: goals,
    incidents, alerts, risk_register: risks, decisions, approval_requests: approvals, investigation_cases: cases, investigation_evidence: evidence, activity_log: activity, calendar_events: events, collaboration_comments: comments, notifications, data_quality_issues: issues, entity_relationships: rel }).forEach(([t, rows]) => write(t, rows));
["dim_date", "scenarios", "data_sources"].forEach(t => write(t, take(t)));
// what mc:import --check expects
const sum = (rows, c) => r2(rows.reduce((a, r) => a + +r[c], 0)), sold = orders.filter(o => /Completed|Processing/.test(o.order_status));
fs.writeFileSync(path.join(OUT, "expected.json"), JSON.stringify({ net_revenue: sum(sold, "net_amount_tnd"), gross_revenue: sum(sold, "gross_amount_tnd"), open_incidents: incidents.filter(i => /Open|Investigating/.test(i.incident_status)).length, open_alerts: alerts.filter(a => a.alert_status !== "Closed").length }, null, 4) + "\n");
console.table(Object.fromEntries(Object.entries(count).map(([t, [a, b]]) => [t, { lignes: a, avant: b }])));
console.log("total", Object.values(count).reduce((s, x) => s + x[0], 0), "au lieu de", Object.values(count).reduce((s, x) => s + x[1], 0));
