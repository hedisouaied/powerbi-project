// End-to-end test of data management and user management in a hidden Chrome (http://localhost:8000/app/).
//  1. Demo account (administrator): creates, edits and deletes a customer in "Gestion des données", each step checked
//     in MySQL through the API; an unknown enum value is refused by the API.
//  2. "Utilisateurs et rôles": creates an analyst account through the form.
//  3. Signs in as that analyst: user management is hidden, customers are read-only, tasks stay writable.
//  4. Back as the administrator: deletes the analyst account through the form.
// Leaves no test data behind. Usage: node tools/e2e-crud.js [outDir]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const out = process.argv[2] || path.join(os.tmpdir(), "mc-web-crud");
const EMAIL = "demo@missioncontrol.local", PASS = "Demo12345";
const BASE = process.env.MC_BASE || "http://localhost:8000/app/", W = 1600, H = 900, PORT = 9343;
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = []; const ok = (name, cond, info = "") => { results.push(`${cond ? "ok  " : "FAIL"} ${name}${cond || !info ? "" : " (" + info + ")"}`); };

(async () => {
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--hide-scrollbars",
        `--user-data-dir=${path.join(out, "profile-" + Date.now())}`, "about:blank"], { stdio: "ignore" });
    let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.length) { break; } } catch { /* starting */ } await sleep(200); }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pending = new Map(); const errors = [];
    ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); }
        if (m.method === "Runtime.exceptionThrown") { errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); } });
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    const waitFor = async (e, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(e)) { return true; } await sleep(150); } return false; };
    const shot = async name => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(out, name), Buffer.from(r.data, "base64")); };
    const center = async sel => js(`(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({block:'nearest'}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const click = async sel => { const p = await center(sel); if (!p) { return false; } for (const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); } await sleep(300); return true; };
    const type = async (sel, text) => { await click(sel); await js(`(() => { const e = ${sel}; if (e && e.select) e.select(); })()`); await send("Input.insertText", { text }); await sleep(150); };
    const pick = async (sel, value) => js(`(() => { const e = ${sel}; e.value = ${JSON.stringify(value)}; e.dispatchEvent(new Event('change')); return e.value; })()`);
    const byText = (sel, t) => `Array.from(document.querySelectorAll(${JSON.stringify(sel)})).find(e => e.textContent.trim() === ${JSON.stringify(t)} || e.title === ${JSON.stringify(t)})`;
    const col = name => `document.querySelector('.mc-modal [data-col="${name}"]')`;
    const apiJs = (p, init = "{}") => js(`fetch('/api${p}', Object.assign({ headers: { Authorization: 'Bearer ' + localStorage.getItem('mc.token'), Accept: 'application/json', 'Content-Type': 'application/json' } }, ${init})).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }))`);
    const customer = async cid => (await apiJs("/feeds")).body.feeds.customers.r.map(r => r).find(r => r[0] === cid);
    const signIn = async (email, pass) => {
        await send("Page.navigate", { url: BASE }); await waitFor("!!document.querySelector('.auth-card')");
        await type("document.querySelector('input[type=email]')", email); await type("document.querySelector('input[type=password]')", pass);
        await click("document.querySelector('.auth-submit')");
        return waitFor("!!document.querySelector('.mc-kpi-value')", 30000);
    };
    const signOut = async () => { await click("document.querySelector('[title=\"Se déconnecter\"]')"); return waitFor("!!document.querySelector('.auth-card')"); };

    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send("Runtime.enable"); await send("Page.enable");
    await send("Page.navigate", { url: BASE }); await waitFor("!!document.querySelector('.auth-card')");
    await js("localStorage.clear()");
    ok("administrator signs in", await signIn(EMAIL, PASS)); await sleep(1500);
    ok("user management is in the sidebar for an administrator", await js(`!!${byText(".mc-nav", "Utilisateurs et rôles")}`));

    // ---- 0. one URL per page
    const crumb = "document.querySelector('.mc-crumb-on')?.textContent";
    await click(byText(".mc-nav", "Gestionnaire de tâches")); await sleep(500);
    ok("the URL names the page (/app/tasks)", (await js("location.pathname")) === "/app/tasks", await js("location.pathname"));
    await click(byText(".mc-nav", "Gestion des données")); await sleep(500);
    ok("page title follows the page", (await js("document.title")).startsWith("Gestion des données"), await js("document.title"));
    await send("Page.reload"); await waitFor("!!document.querySelector('.mc-kpi-value, .mc-dm-bar')", 30000); await sleep(1200);
    ok("refresh stays on the same page", (await js(crumb)) === "Gestion des données" && (await js("location.pathname")) === "/app/datamgmt", await js(crumb));
    await js("history.back()"); await sleep(1200);
    ok("browser Back returns to the previous page", (await js(crumb)) === "Gestionnaire de tâches", await js(crumb));
    await send("Page.navigate", { url: BASE + "calendar" }); await waitFor("!!document.querySelector('.mc-crumb-on')", 30000); await sleep(1200);
    ok("a direct link opens that page (/app/calendar)", (await js(crumb)) === "Calendrier", await js(crumb));
    await send("Page.navigate", { url: BASE + "no-such-page" }); await waitFor("!!document.querySelector('.mc-crumb-on')", 30000); await sleep(1200);
    ok("an unknown page falls back to the home page", (await js(crumb)) === "Centre de commande", await js(crumb));

    // ---- 1. customer CRUD
    await click(byText(".mc-nav", "Gestion des données")); await sleep(500);
    ok("data management opens on Clients", await js("document.querySelector('.mc-dm-bar select').value === 'customers'"));
    const scrolled = await js(`(async () => { const o = document.querySelector('.mc-outlet'); o.scrollTop = o.scrollHeight; await new Promise(r => setTimeout(r, 100)); const before = o.scrollTop;
        document.querySelector('.mc-pager button[title="Page suivante"]').click(); await new Promise(r => setTimeout(r, 300));
        return { before, after: document.querySelector('.mc-outlet').scrollTop, page: document.querySelector('.mc-pager span').textContent }; })()`);
    ok("next page keeps the scroll position", scrolled.before > 0 && Math.abs(scrolled.after - scrolled.before) < 2 && /^Page 2 /.test(scrolled.page), JSON.stringify(scrolled));
    await js("document.querySelector('.mc-pager button[title=\"Page précédente\"]')?.click(); document.querySelector('.mc-outlet').scrollTop = 0");
    await click(byText(".mc-btn", "Nouvel enregistrement")); await sleep(400);
    const cid = await js(`${col("customer_id")}.value`);
    ok("a new customer id is proposed in the table's pattern", /^C\d{4}$/.test(cid), cid);
    await type(col("customer_name"), "Client test e2e");
    await pick(col("customer_segment"), "PME"); await pick(col("industry"), "Santé"); await pick(col("customer_status"), "Actif");
    await type(col("region"), "Sousse"); await type(col("acquisition_date"), "2026-11-20"); await type(col("annual_contract_value_tnd"), "12500");
    ok("status is a list of the enum values", (await js(`Array.from(${col("customer_status")}.options).map(o => o.value).join('|')`)) === "|À risque|Actif|Perdu");
    await shot("01-new-customer.png");
    await click(byText(".mc-modal-actions .mc-btn", "Créer")); await sleep(1500);
    let row = await customer(cid);
    ok("customer created in MySQL", !!row && row[1] === "Client test e2e" && row[2] === "PME", JSON.stringify(row));
    await type("document.querySelector('#dm-table input, .mc-table-tools input')", cid); await sleep(400);
    await click(`Array.from(document.querySelectorAll('.mc-table tbody tr')).find(tr => tr.textContent.includes(${JSON.stringify(cid)}))`); await sleep(400);
    await pick(col("customer_status"), "À risque");
    await click(byText(".mc-modal-actions .mc-btn", "Enregistrer")); await sleep(1500);
    row = await customer(cid);
    ok("customer edited in MySQL (status → À risque)", !!row && row[6] === "À risque", JSON.stringify(row));
    const bad = await apiJs(`/tables/customers/${cid}`, `{ method: 'PATCH', body: JSON.stringify({ customer_status: 'Inconnu' }) }`);
    ok("an unknown enum value is refused (422)", bad.status === 422, String(bad.status));
    await click(`Array.from(document.querySelectorAll('.mc-table tbody tr')).find(tr => tr.textContent.includes(${JSON.stringify(cid)}))`); await sleep(400);
    await click(byText(".mc-modal-actions .mc-btn", "Supprimer")); await sleep(300);
    await click(byText(".mc-modal-actions .mc-btn", "Confirmer la suppression")); await sleep(1500);
    ok("customer deleted from MySQL", !(await customer(cid)));
    await pick("document.querySelector('.mc-dm-bar select')", "activity_log"); await sleep(400);
    ok("activity log is shown as append-only", (await js("document.querySelector('.mc-outlet').textContent")).includes("ajout seul"));

    // ---- 2. create an analyst account
    const email = `analyste.e2e.${Date.now() % 100000}@example.com`;
    await click(byText(".mc-nav", "Utilisateurs et rôles")); await waitFor("!!document.querySelector('.mc-table')"); await sleep(400);
    ok("role matrix shows the three roles", (await js("document.querySelectorAll('.mc-roles .mc-card').length")) === 3);
    await click(byText(".mc-btn", "Nouvel utilisateur")); await sleep(300);
    const f = i => `document.querySelectorAll('.mc-modal input, .mc-modal select')[${i}]`;
    await type(f(0), "Analyste E2E"); await type(f(1), email); await pick(f(2), "analyst"); await type(f(3), "Secret123");
    await shot("02-new-user.png");
    await click(byText(".mc-modal-actions .mc-btn", "Créer"));
    ok("user created and listed", await waitFor(`document.querySelector('.mc-outlet').textContent.includes(${JSON.stringify(email)})`));
    await shot("03-users.png");

    // ---- 3. what the analyst sees
    ok("administrator signs out", await signOut());
    ok("analyst signs in", await signIn(email, "Secret123")); await sleep(1200);
    ok("user management is hidden for an analyst", !(await js(`!!${byText(".mc-nav", "Utilisateurs et rôles")}`)));
    await click(byText(".mc-nav", "Gestion des données")); await sleep(500);
    await pick("document.querySelector('.mc-dm-bar select')", "customers"); await sleep(400);
    ok("customers are read-only for an analyst", await js(`(${byText(".mc-btn", "Nouvel enregistrement")}).disabled && document.querySelector('.mc-outlet').textContent.includes('Responsable')`));
    await shot("04-analyst-read-only.png");
    await pick("document.querySelector('.mc-dm-bar select')", "tasks"); await sleep(400);
    ok("tasks stay writable for an analyst", await js(`!(${byText(".mc-btn", "Nouvel enregistrement")}).disabled`));
    const forbidden = await apiJs("/tables/customers", `{ method: 'POST', body: JSON.stringify({ customer_id: 'C9999' }) }`);
    if (forbidden.status === 201) { await apiJs("/tables/customers/C9999", "{ method: 'DELETE' }"); } // never leave the probe row behind
    ok("the API refuses the analyst (403)", forbidden.status === 403, String(forbidden.status));
    await signOut();

    // ---- 4. delete the analyst account
    await signIn(EMAIL, PASS); await sleep(1200);
    await click(byText(".mc-nav", "Utilisateurs et rôles")); await waitFor("!!document.querySelector('.mc-table tbody tr')"); await sleep(300);
    await click(`Array.from(document.querySelectorAll('.mc-table tbody tr')).find(tr => tr.textContent.includes(${JSON.stringify(email)}))`); await sleep(400);
    await click(byText(".mc-modal-actions .mc-btn", "Supprimer")); await sleep(300);
    await click(byText(".mc-modal-actions .mc-btn", "Confirmer la suppression"));
    ok("user deleted", await waitFor(`!document.querySelector('.mc-outlet').textContent.includes(${JSON.stringify(email)})`));
    await click(`Array.from(document.querySelectorAll('.mc-table tbody tr')).find(tr => tr.textContent.includes('demo@missioncontrol.local'))`); await sleep(400);
    ok("the demo account is protected", (await js("document.querySelector('.mc-modal').textContent")).includes("protégé"));
    ok("no JavaScript errors", errors.length === 0, errors.slice(0, 3).join(" | "));

    ws.close(); chrome.kill();
    console.log(results.join("\n"));
    const failed = results.filter(r => r.startsWith("FAIL")).length;
    console.log(`${failed ? "FAILED" : "PASS"} ${results.length - failed}/${results.length} · screenshots in ${out}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.log(results.join("\n")); console.error(e); process.exit(1); });
