// Takes every application screenshot of the report (img/*.png) from the local app, in headless Chrome.
// Nothing is written to the app: preference saves are blocked, forms are opened but never submitted, and the rows typed
// by hand during trials (ids absent from the CSV data set) are left out of the pictures. Usage: node shots.js [name,name…]
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const IMG = path.join(__dirname, "img"), BASE = "http://localhost:8000/app/", PORT = 9377;
const DATA = path.join(__dirname, "..", "..", "exercice4", "backend", "database", "data");
const only = process.argv[2] ? new Set(process.argv[2].split(",")) : null;
const want = n => !only || only.has(n);
const ids = t => fs.readFileSync(path.join(DATA, t + ".csv"), "utf8").trim().split(/\r?\n/).slice(1).map(l => l.split(",")[0]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const PAGES = { command: "command", warroom: "warroom", terminal: "terminal", synthesis: "synthesis", risk: "risk", forecast: "forecast", network: "network", geo: "geo", explorer: "explorer",
    doctor: "doctor", tasks: "tasks", calendar: "calendar", approvals: "approvals", projects: "projects", missions: "missions", decisions: "decisions", collab: "collab", audit: "audit",
    datamgmt: "datamgmt", users: "users", settings: "settings", queue: "queue", notifications: "notifications", assistant: "assistant", detective: "detective", rootcause: "rootcause",
    whatif: "whatif", crisis: "crisis", sandbox: "sandbox", compare: "compare", sources: "sources", cash: "cash", team: "team", transfer: "transfer", twin: "twin" };
const keep = Object.fromEntries(["missions", "projects", "tasks", "decisions", "approval_requests", "collaboration_comments", "customers", "activity_log", "departments", "calendar_events"].map(t => [t, ids(t)]));
// runs before the page's own scripts
const inject = theme => `(() => { const keep = ${JSON.stringify(keep)}; const f = window.fetch;
  window.fetch = async (u, o) => { const url = String(u.url || u);
    if (url.includes('/me/preferences') && o && o.method === 'PUT') { return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    const r = await f(u, o); const json = b => new Response(JSON.stringify(b), { status: r.status, headers: { 'Content-Type': 'application/json' } });
    if (url.includes('/me/preferences')) { const b = await r.json(); b.preferences = Object.assign({}, b.preferences, { theme: '${theme}', accent: 'blue', fontScale: 1, density: 'comfortable', motion: 'reduced', sidebar: 'expanded', landing: 'command' }); b.workspace = {}; return json(b); }
    if (url.endsWith('/feeds')) { const b = await r.json(); for (const t in keep) { const s = new Set(keep[t]), d = b.feeds[t]; if (d) { d.r = d.r.filter(x => s.has(x[0])); } } return json(b); }
    return r; }; })()`;

(async () => {
    const ud = path.join(os.tmpdir(), "mc-pfe-" + Date.now());
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, "--hide-scrollbars", "--no-first-run", `--user-data-dir=${ud}`, "about:blank"], { stdio: "ignore" });
    let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.find(t => t.type === "page")) { break; } } catch { /* starting */ } await sleep(250); }
    const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const cb = {}, errs = [];
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { cb[d.id](d.result ?? d); delete cb[d.id]; } else if (d.method === "Runtime.exceptionThrown") { errs.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text); } };
    const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
    const wait = async e => { for (let i = 0; i < 150; i++) { if (await js(e)) { return true; } await sleep(200); } console.log("TIMEOUT", e); return false; };
    const size = (w, h, dpr) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: dpr, mobile: w < 700 });
    const shot = async n => { if (!want(n)) { return; } const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(IMG, n + ".png"), Buffer.from(r.data, "base64")); console.log("ok", n); };
    const clk = async (sel, txt) => { const ok = await js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find(x => ${txt ? `x.textContent.includes(${JSON.stringify(txt)}) || x.title === ${JSON.stringify(txt)}` : "true"}); if (!e) return false; e.click(); return true; })()`); if (!ok) { console.log("MISSING", sel, txt || ""); } await sleep(900); };
    const go = async r => { await send("Page.navigate", { url: BASE + (r === "command" ? "" : r) }); await wait("!!document.querySelector('.mc-kpi-value, .mc-page-title')"); await sleep(2200); };
    let script; const theme = async t => { if (script) { await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: script }); } script = (await send("Page.addScriptToEvaluateOnNewDocument", { source: inject(t) })).identifier; };
    await send("Page.enable"); await send("Runtime.enable"); await theme("light"); await size(1360, 800, 1.5);

    await send("Page.navigate", { url: BASE }); await wait("!!document.querySelector('.auth-submit')"); await sleep(800); await shot("01-connexion");
    await clk(".auth-card button, .auth-card a, button, a", "Créer un compte"); await shot("02-inscription");
    await send("Page.navigate", { url: BASE }); await wait("!!document.querySelector('.auth-submit')"); await sleep(300);
    await js("document.querySelector('.auth-submit').click()"); await wait("!!document.querySelector('.mc-kpi-value')");
    for (const [n, route] of Object.entries(PAGES)) { if (want("p-" + n)) { await go(route); if (n === "users") { await wait("!!document.querySelector('.mc-table tbody tr')"); await sleep(400); }
        if (n === "assistant") { await clk("button", "Quels clients sont à risque"); await sleep(1500); } await shot("p-" + n); } }

    if (want("f-palette")) { await go("command"); await clk(".mc-search"); await shot("f-palette"); }
    if (want("f-projects-edit")) { await go("projects"); await clk(".mc-btn", "Nouveau projet"); await shot("f-projects-edit"); }
    if (want("f-datamgmt-new")) { await go("datamgmt"); await clk(".mc-btn", "Nouvel enregistrement"); await shot("f-datamgmt-new"); }
    if (want("f-datamgmt-edit")) { await go("datamgmt"); await clk(".mc-table tbody tr"); await shot("f-datamgmt-edit"); }
    if (want("f-datamgmt-journal")) { await go("datamgmt"); await js("(() => { const s = document.querySelector('.mc-dm-bar select'); s.value = 'activity_log'; s.dispatchEvent(new Event('change')); })()"); await sleep(1200); await shot("f-datamgmt-journal"); }
    if (want("f-users-new")) { await go("users"); await clk(".mc-btn", "Nouvel utilisateur"); await shot("f-users-new"); }
    if (want("f-twin-3d")) { await go("twin"); await clk("button, .mc-tab, [role=tab]", "Environnement 3D"); await sleep(3500); await shot("f-twin-3d"); }
    if (want("f-projects-detail")) { await go("projects"); await clk(".mc-table tbody tr, .mc-ledger-row, .mc-row"); await sleep(800); await shot("f-projects-detail"); }
    if (want("f-import-preview")) { await go("transfer"); await js(`(() => { const s = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.value === "customers")); s.value = "customers"; s.dispatchEvent(new Event("change", { bubbles: true })); })()`); await sleep(900);
        await js(`(() => { const i = document.querySelector(".mc-xfer-input"); const dt = new DataTransfer(); dt.items.add(new File(["customer_id;customer_name;customer_segment;industry;region;acquisition_date;customer_status;annual_contract_value_tnd\\nC9001;Pharmacie Ennour;PME;Santé;Sousse;15/03/2026;Actif;\\\"12 500,50\\\"\\nC9002;Atelier Carthage;Grand compte;Industrie;Tunis;2026-04-02;actif;48000\\nC9003;Boulangerie Yasmine;PME;Commerce;Nabeul;31/02/2026;Inconnu;abc"], "clients.csv", { type: "text/csv" })); i.files = dt.files; i.dispatchEvent(new Event("change")); })()`); await sleep(2000); await js("(() => { const t = [...document.querySelectorAll(\".mc-card, .mc-panel, section\")].find(x => /4\\./.test(x.textContent.slice(0, 40))) || document.querySelector(\".mc-xfer-map\"); t && t.scrollIntoView({ block: \"start\" }); return !!t; })()"); await sleep(700); await shot("f-import-preview"); }
    if (want("f-theme-sombre")) { await theme("dark"); await go("command"); await shot("f-theme-sombre"); await theme("light"); }
    await size(820, 1180, 1.5); if (want("tablet-01-dashboard")) { await go("command"); await shot("tablet-01-dashboard"); }
    await size(390, 844, 2); await go("command"); await shot("phone-01-dashboard"); await clk(".mc-menu-btn"); await shot("phone-02-menu"); await go("tasks"); await shot("phone-03-tasks");
    console.log("errors", errs.length, errs.slice(0, 3)); ws.close(); chrome.kill(); await sleep(400); try { fs.rmSync(ud, { recursive: true, force: true }); } catch { /* still locked */ } process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
