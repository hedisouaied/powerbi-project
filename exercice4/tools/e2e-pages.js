// End-to-end test of the records managed on their own pages (projects, missions, decisions, approvals, comments) and of
// what each role may do there: interface and API. Creates an analyst and a manager account, and removes everything it adds
// except the activity_log entries (append-only). Usage: node tools/e2e-pages.js [outDir]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const out = process.argv[2] || path.join(os.tmpdir(), "mc-web-pages");
const EMAIL = "demo@missioncontrol.local", PASS = "Demo12345";
const BASE = process.env.MC_BASE || "http://localhost:8000/app/", W = 1600, H = 900, PORT = 9344;
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = []; const ok = (name, cond, info = "") => { results.push(`${cond ? "ok  " : "FAIL"} ${name}${cond || !info ? "" : " (" + info + ")"}`); console.log(results[results.length - 1]); };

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
    const center = async sel => js(`(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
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

    // Test accounts, one per role, created through the API as the administrator.
    ok("administrator signs in", await signIn(EMAIL, PASS)); await sleep(1200);
    const stamp = Date.now() % 1000000, PW = "Secret123", users = {};
    for (const role of ["analyst", "manager"]) {
        const email = `${role}.e2e.${stamp}@example.com`;
        const r = await apiJs("/users", `{ method: 'POST', body: JSON.stringify({ name: 'E2E ${role}', email: '${email}', role: '${role}', password: '${PW}' }) }`);
        users[role] = { email, id: r.body.user?.id };
        ok(`${role} account created`, r.status === 201, JSON.stringify(r.body));
    }
    const go = async page => { await send("Page.navigate", { url: BASE + page }); await waitFor("!!document.querySelector('.mc-page-title')", 30000); await sleep(900); };
    const has = t => js(`!!${byText(".mc-btn, .mc-icon-btn", t)}`);
    const press = async t => { const r = await click(byText(".mc-btn, .mc-icon-btn", t)); await sleep(500); return r; };
    const inModal = async t => { await click(byText(".mc-modal-actions .mc-btn", t)); await sleep(1300); };
    const rows = async table => { const f = (await apiJs("/feeds")).body.feeds[table]; return f.r.map(r => Object.fromEntries(f.c.map((c, i) => [c, r[i]]))); };
    const find = async (table, key, id) => (await rows(table)).find(r => r[key] === id);
    const count = t => js(`document.querySelectorAll('[title^="${t}"]').length`);
    const searchTable = async q => { await type("document.querySelector('.mc-table-tools input')", q); await sleep(500); };
    const made = [];
    const probe = (table, id, method, body) => apiJs(`/tables/${table}${id ? "/" + id : ""}`, `{ method: '${method}'${body ? ", body: JSON.stringify(" + JSON.stringify(body) + ")" : ""} }`);

    try {
    // ---- analyst: projects and missions are read-only, decisions and approvals cannot be deleted
    await signOut(); ok("analyst signs in", await signIn(users.analyst.email, PW));
    await go("projects");
    ok("analyst: no create, edit or delete on projects", !(await has("Nouveau projet")) && !(await count("Modifier PR")) && !(await count("Supprimer PR")) && (await js("document.querySelector('.mc-outlet').textContent")).includes("Responsable »"));
    await shot("01-analyst-projects.png");
    await go("missions"); ok("analyst: no create, edit or delete on missions", !(await has("Nouvelle mission")) && !(await count("Modifier MIS")) && !(await count("Supprimer MIS")));
    await go("decisions"); ok("analyst: records decisions but cannot delete them", (await has("Enregistrer une décision")) && !(await count("Supprimer DEC")));
    await go("approvals"); ok("analyst: submits requests but cannot delete them", (await has("Soumettre une demande")) && !(await count("Supprimer APR")));
    for (const [t, i] of [["projects", "PR001"], ["missions", "MIS001"], ["decisions", "DEC0001"], ["approval_requests", "APR0001"]]) {
        const r = await probe(t, i, "DELETE"); ok(`API refuses the analyst's delete on ${t} (403)`, r.status === 403, String(r.status));
    }
    // ---- analyst: a click on a calendar day opens the form on that day
    await go("calendar"); const cell = n => `Array.from(document.querySelectorAll('.mc-cal-cell:not(.mc-cal-out)')).find(e => e.querySelector('.mc-cal-num').textContent === '${n}')`;
    const dateIn = "document.querySelector('.mc-modal input[type=date]')?.value", monthOf = await js("document.querySelector('.mc-cal-nav input[type=date]').value.slice(0, 8)");
    await click(`(${cell(17)}).querySelector('.mc-cal-num')`); await sleep(500); await shot("01b-calendar-day.png");
    ok("calendar: a click on the 17th opens the form on the 17th", (await js(dateIn)) === monthOf + "17", String(await js(dateIn)));
    ok("calendar: the title is ready to type", await js("document.activeElement?.dataset.focus === 'ev-title'"));
    await send("Input.insertText", { text: `E2E jour ${stamp}` }); await inModal("Enregistrer");
    const evt = (await rows("calendar_events")).find(r => r.event_title === `E2E jour ${stamp}`); if (evt) { made.push(["calendar_events", evt.event_id]); }
    ok("calendar: event saved on that day in MySQL", evt?.start_datetime.slice(0, 10) === monthOf + "17", JSON.stringify(evt));
    await click("document.querySelector('.mc-cal-cell .mc-ev')"); await sleep(400);
    ok("calendar: a click on an event still opens the event", await js("!document.querySelector('.mc-modal') && !!document.querySelector('.mc-inspector')"));
    await go("calendar"); await click(byText(".mc-tab", "Semaine")); await sleep(500); await click("Array.from(document.querySelectorAll('.mc-cal-slot')).slice(6 * 7, 7 * 7).find(e => !e.children.length)"); await sleep(500); await shot("01c-calendar-hour.png");
    ok("calendar: a click on an hour of the week fills the hour", (await js("Array.from(document.querySelectorAll('.mc-modal input[type=time]')).map(e => e.value).join()")) === "13:00,14:00");
    // ---- analyst: own comments
    await go("collab");
    ok("analyst: no action on other people's comments", !(await count("Modifier COM")) && !(await count("Supprimer COM")));
    const post = async text => { await type("document.querySelector('[data-focus=col-text]')", text); await press("Publier le commentaire"); await sleep(1000); const r = (await rows("collaboration_comments")).find(x => x.comment_text === text); if (r) { made.push(["collaboration_comments", r.comment_id]); } return r; };
    let com = await post("Avis e2e");
    ok("analyst: comment posted with edit and delete buttons", !!com && (await count("Modifier COM")) === 1 && (await count("Supprimer COM")) === 1);
    await press(`Modifier ${com.comment_id}`); await type("document.querySelector('[data-focus=col-edit]')", "Avis e2e corrigé"); await shot("02-comment-edit.png");
    await click("Array.from(document.querySelectorAll('.mc-comment-edit .mc-btn')).find(b => b.textContent.includes('Enregistrer'))"); await sleep(1200);
    ok("analyst: own comment edited in MySQL", (await find("collaboration_comments", "comment_id", com.comment_id))?.comment_text === "Avis e2e corrigé");
    await press(`Supprimer ${com.comment_id}`); await shot("03-comment-delete.png"); await inModal("Supprimer");
    ok("analyst: own comment deleted from MySQL", !(await find("collaboration_comments", "comment_id", com.comment_id)));
    const again = await post("Avis e2e bis");
    ok("a new comment reusing the freed id is visible at once", again?.comment_id === com.comment_id && (await js("document.querySelector('.mc-outlet').textContent")).includes("Avis e2e bis"), again?.comment_id);
    await go("collab"); ok("own comment is still editable after a reload", (await count(`Modifier ${again.comment_id}`)) === 1);

    // ---- manager
    await signOut(); ok("manager signs in", await signIn(users.manager.email, PW));
    await go("collab"); ok("manager: cannot touch the analyst's comment", !(await count("Supprimer COM")) && (await probe("collaboration_comments", again.comment_id, "PATCH", { comment_text: "x" })).status === 403);
    for (const p of [
        { page: "projects", table: "projects", key: "project_id", add: "Nouveau projet", name: "project_name", pct: "completion_percent", end: "planned_end_date", start: "start_date", table2: true },
        { page: "missions", table: "missions", key: "mission_id", add: "Nouvelle mission", name: "mission_title", pct: "progress_pct", end: "target_date", start: "start_date" }]) {
        await go(p.page); const title = `E2E ${p.page} ${stamp}`;
        await press(p.add); await inModal("Créer");
        ok(`${p.page}: empty name refused`, (await js("document.querySelector('.mc-modal')?.textContent ?? ''")).includes("Obligatoire"));
        await type(col(p.name), title); await type(col(p.pct), "150"); await js(`(() => { const e = ${col(p.end)}; e.value = '2020-01-01'; e.dispatchEvent(new Event('input')); })()`); await inModal("Créer");
        const t = await js("document.querySelector('.mc-modal')?.textContent ?? ''");
        ok(`${p.page}: progress over 100 and end before start refused`, t.includes("Entre 0 et 100") && t.includes("Antérieure"));
        await shot(`04-${p.page}-form.png`);
        await type(col(p.pct), "35"); await js(`(() => { const e = ${col(p.end)}; e.value = '2026-12-31'; e.dispatchEvent(new Event('input')); })()`); await inModal("Créer");
        let r = (await rows(p.table)).find(x => x[p.name] === title); if (r) { made.push([p.table, r[p.key]]); }
        ok(`${p.page}: created in MySQL`, !!r && r[p.pct] === 0.35 && r[p.end] === "2026-12-31", JSON.stringify(r));
        if (p.table2) { await searchTable(title); }
        await press(`Modifier ${r[p.key]}`); await type(col(p.pct), "60"); await inModal("Enregistrer");
        ok(`${p.page}: edited in MySQL`, (await find(p.table, p.key, r[p.key]))?.[p.pct] === 0.6);
        await shot(`05-${p.page}.png`);
        await press(`Supprimer ${r[p.key]}`); await inModal("Supprimer");
        ok(`${p.page}: deleted from MySQL`, !(await find(p.table, p.key, r[p.key])) && !(await js("document.querySelector('.mc-outlet').textContent")).includes(title));
    }
    const busy = (await rows("tasks")).find(x => x.project_id).project_id;
    await go("projects"); await searchTable((await find("projects", "project_id", busy)).project_name); await press(`Supprimer ${busy}`);
    ok("a project with tasks is not deleted: the dialog says why", (await js("document.querySelector('.mc-modal')?.textContent ?? ''")).includes("a encore")); await shot("06-project-blocked.png");
    await inModal("Voir ses tâches"); ok("…and opens its tasks", (await js("location.pathname")) === "/app/tasks");
    for (const p of [["decisions", "Enregistrer une décision", "Enregistrer", "decisions", "decision_id"], ["approvals", "Soumettre une demande", "Soumettre", "approval_requests", "approval_id"]]) {
        await go(p[0]); const old = new Set((await rows(p[3])).map(r => r[p[4]]));
        await press(p[1]); await inModal(p[2]);
        const r = (await rows(p[3])).find(x => !old.has(x[p[4]])); if (r) { made.push([p[3], r[p[4]]]); }
        await searchTable(r[p[4]]); await shot(`07-${p[0]}.png`); await press(`Supprimer ${r[p[4]]}`); await inModal("Supprimer");
        ok(`${p[0]}: manager creates then deletes`, !!r && !(await find(p[3], p[4], r[p[4]])));
    }
    // ---- administrator
    await signOut(); await signIn(EMAIL, PASS); await go("collab");
    ok("administrator: can delete any comment, edits only their own", (await count("Supprimer COM")) > 5 && !(await count(`Modifier ${again.comment_id}`)));
    await press(`Supprimer ${again.comment_id}`); await inModal("Supprimer");
    ok("administrator: analyst's comment deleted", !(await find("collaboration_comments", "comment_id", again.comment_id)));
    await go("users"); await waitFor("!!document.querySelector('.mc-table')"); ok("role matrix names the delete rights", (await js("document.querySelector('.mc-roles').textContent")).includes("Suppression : Décisions"));
    } catch (e) { ok("scenario completed", false, e.message); }

    // ---- cleanup
    if (!(await js("!!localStorage.getItem('mc.token')")) || (await apiJs("/schema")).body.role !== "admin") { await js("localStorage.clear()"); await signIn(EMAIL, PASS); }
    for (const [t, i] of made) { await probe(t, i, "DELETE"); }
    for (const u of Object.values(users)) { const r = await apiJs("/users/" + u.id, "{ method: 'DELETE' }"); ok("test account deleted", r.status === 200, String(r.status)); }
    ok("no JavaScript errors", errors.length === 0, errors.slice(0, 3).join(" | "));

    ws.close(); chrome.kill();

    const failed = results.filter(r => r.startsWith("FAIL")).length;
    console.log(`${failed ? "FAILED" : "PASS"} ${results.length - failed}/${results.length} · screenshots in ${out}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
