// End-to-end test of the multi-company flow, in headless Chrome:
// public site (home, mega menu, every page, blog, clients, contact, prices) -> sign-up -> test payment (declined, then accepted) -> the new company's empty space (every
// page renders, start guide) -> back office (light/dark, sign-ups, create a company whose admin activates the account,
// administrators, messages, site content, suspend and delete, journal).
// Needs a back office account: MC_PLATFORM_EMAIL / MC_PLATFORM_PASSWORD. Usage: node tools/e2e-platform.js [outDir]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const out = process.argv[2] || path.join(os.tmpdir(), "mc-web-platform");
const ROOT = (process.env.MC_BASE || "http://localhost:8000/app/").replace(/\/app\/?$/, "/"), W = 1600, H = 900, PORT = 9345;
const PEMAIL = process.env.MC_PLATFORM_EMAIL, PPASS = process.env.MC_PLATFORM_PASSWORD;
if (!PEMAIL || !PPASS) { console.error("Set MC_PLATFORM_EMAIL and MC_PLATFORM_PASSWORD (back office account)."); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = []; const ok = (name, cond, info = "") => { results.push(`${cond ? "ok  " : "FAIL"} ${name}${cond || !info ? "" : " (" + info + ")"}`); console.log(results[results.length - 1]); };

(async () => {
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--hide-scrollbars",
        `--user-data-dir=${path.join(out, "profile-" + Date.now())}`, "about:blank"], { stdio: "ignore" });
    let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.length) { break; } } catch { /* starting */ } await sleep(200); }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pending = new Map(); const errors = []; let promptText = "";
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    ws.addEventListener("message", ev => {
        const m = JSON.parse(ev.data);
        if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); }
        if (m.method === "Runtime.exceptionThrown") { errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); }
        if (m.method === "Page.javascriptDialogOpening") { void send("Page.handleJavaScriptDialog", { accept: true, promptText }); }
    });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    const waitFor = async (e, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(e)) { return true; } await sleep(150); } return false; };
    const shot = async name => { const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(out, name), Buffer.from(r.data, "base64")); };
    const center = async sel => js(`(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const click = async sel => { const p = await center(sel); if (!p) { return false; } for (const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); } await sleep(250); return true; };
    const type = async (sel, text) => { await click(sel); await js(`(() => { const e = ${sel}; if (e && e.select) e.select(); })()`); await send("Input.insertText", { text }); await sleep(80); };
    const pick = async (sel, value) => js(`(() => { const e = ${sel}; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event('change', { bubbles: true })); return e.value; })()`);
    const byText = (sel, t) => `Array.from(document.querySelectorAll(${JSON.stringify(sel)})).find(e => e.textContent.trim().startsWith(${JSON.stringify(t)}))`;
    const go = async url => { await send("Page.navigate", { url }); await sleep(600); };
    const size = async (w, h, mobile = false) => send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile });
    const overflow = () => js("document.documentElement.scrollWidth - document.documentElement.clientWidth");
    const api = (p, token, init = "{}") => js(`fetch('/api${p}', Object.assign({ headers: { Authorization: 'Bearer ' + ${token}, Accept: 'application/json', 'Content-Type': 'application/json' } }, ${init})).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) }))`);

    await size(W, H); await send("Runtime.enable"); await send("Page.enable");
    const stamp = Date.now() % 1000000, company = `E2E Atelier ${stamp}`, email = `e2e.${stamp}@example.com`, PW = "Atelier2026";
    const company2 = `E2E Logistique ${stamp}`, email2 = `e2e2.${stamp}@example.com`, adminEmail = `e2e.admin.${stamp}@missioncontrol.local`;
    const companyIds = [];
    try {
        // ---- public website: home
        await go(ROOT); await js("localStorage.clear()"); await go(ROOT);
        ok("site: home page and headline", await waitFor("document.querySelector('.hero h1')?.textContent.includes('poste de pilotage')"));
        ok("site: product screenshot is shown", await waitFor("document.querySelector('.hero-shot img')?.naturalWidth > 0", 8000));
        ok("site: 3 paid plans from the API, no free plan", await waitFor("['79', '149', '390'].every(p => Array.from(document.querySelectorAll('.plan-price b')).some(b => b.textContent === p)) && document.querySelectorAll('.plan').length === 3 && !document.body.textContent.includes('Essai gratuit')"));
        ok("site: sample references are labelled as examples", await waitFor("document.querySelectorAll('.ref').length >= 6 && document.querySelector('.refs-h').textContent.includes('fictives')"));
        ok("site: FAQ shown", (await js("document.querySelectorAll('.faq details').length")) >= 5);
        await click(byText(".tab", "Simulation"));
        ok("site: the space explorer switches space and screenshot", await waitFor("document.querySelector('.tab.on')?.textContent === 'Simulation' && document.querySelector('.explorer-shot img')?.src.endsWith('/whatif.webp')"));
        ok("site: no horizontal overflow (desktop)", (await overflow()) <= 0, String(await overflow()));
        await shot("01-site-home.png");

        // mega menu, then in-page navigation without reload
        await js("window.__noReload = 1; window.scrollTo(0, 0)");
        await click(byText(".hd-link", "Produit"));
        ok("mega menu: the 7 spaces", await waitFor("document.querySelectorAll('.mg-product .mg-item').length === 7"));
        await shot("02-mega-menu.png");
        await click(byText(".mg-item", "Opérations"));
        ok("mega menu: opens the Opérations page without reloading", await waitFor("location.pathname === '/fonctionnalites/operations' && window.__noReload === 1 && document.querySelectorAll('article.story').length === 11", 30000));
        const pages = ["fonctionnalites", "fonctionnalites/pilotage", "fonctionnalites/intelligence", "fonctionnalites/simulation", "fonctionnalites/monde", "fonctionnalites/donnees", "fonctionnalites/systeme",
            "solutions", "solutions/direction", "solutions/finance", "solutions/operations", "solutions/commercial", "tarifs", "guide", "guide/creer-votre-espace", "blog", "clients", "partenaires", "contact", "a-propos"];
        const bad = [];
        for (const p of pages) {
            await go(ROOT + p);
            if (!(await waitFor("!!document.querySelector('main h1')", 15000))) { bad.push(p + " (no title)"); continue; }
            await sleep(500);
            if ((await overflow()) > 0) { bad.push(p); }
        }
        ok(`site: the ${pages.length} pages render without overflow`, bad.length === 0, bad.join(", "));
        await go(ROOT + "page-qui-nexiste-pas");
        ok("site: an unknown page shows a way back", await waitFor("document.querySelector('main h1')?.textContent.includes('existe pas')"));

        // blog, clients, contact
        await go(ROOT + "blog");
        ok("blog: published articles listed", await waitFor("document.querySelectorAll('a.post').length >= 5"));
        await click("document.querySelector('a.post-big')");
        ok("blog: an article opens with its headings", await waitFor("location.pathname.startsWith('/blog/') && document.querySelectorAll('.prose h2').length >= 2"));
        await go(ROOT + "clients");
        ok("clients: sample references carry the Exemple badge", await waitFor("document.querySelectorAll('.card').length >= 6 && document.querySelectorAll('.card .sample').length === document.querySelectorAll('.card').length"));
        await go(ROOT + "contact");
        await waitFor("!!document.querySelector('.contact-form button[type=submit]')");
        await click("document.querySelector('.contact-form button[type=submit]')");
        ok("contact: required fields are checked", await waitFor("document.querySelectorAll('.fld-bad').length >= 3"));
        const contactName = `Contact${stamp}`;
        await type("document.querySelectorAll('.fld input')[0]", "E2E"); await type("document.querySelectorAll('.fld input')[1]", contactName);
        await type("document.querySelector('.fld input[type=email]')", `contact.${stamp}@example.com`);
        await click(byText(".topics label", "Tarifs"));
        await type("document.querySelector('.fld textarea')", "Bonjour, nous voulons comparer les formules pour 12 personnes.");
        await click("document.querySelector('.contact-form button[type=submit]')");
        ok("contact: message sent", await waitFor("!!document.querySelector('.sent')"));
        await shot("03-contact.png");

        // pricing page -> sign-up
        await go(ROOT + "tarifs");
        ok("pricing: comparison table", await waitFor("document.querySelectorAll('.compare tbody tr').length >= 6"));
        await click(byText(".plan .btn", "Choisir Standard"));
        ok("pricing: Choisir Standard opens the sign-up with Standard selected", await waitFor("location.pathname === '/inscription' && document.querySelector('.su-plan.on')?.textContent.startsWith('Standard')"));

        // ---- sign-up
        await click("document.querySelector('.su-go')");
        ok("sign-up: required fields are checked", await waitFor("document.querySelectorAll('.lp-invalid').length >= 4 && !document.querySelector('.su-go').disabled"));
        await type("document.querySelector('input[name=company_name]')", company);
        await type("document.querySelector('input[name=sector]')", "Industrie");
        await pick("document.querySelector('select[name=size]')", "11-50");
        await type("document.querySelector('input[name=name]')", "Sami Ferchichi");
        await type("document.querySelector('input[name=email]')", email);
        await type("document.querySelector('input[name=password]')", PW);
        await type("document.querySelector('input[name=password_confirmation]')", PW);
        await click("document.querySelector('input[name=terms]')");
        await shot("02-signup.png");
        await click("document.querySelector('.su-go')");
        ok("sign-up: goes to the payment page", await waitFor("location.pathname.startsWith('/inscription/paiement/') && !!document.querySelector('.su-card')"), await js("document.querySelector('.lp-invalid em, .lp-error')?.textContent"));
        ok("payment: amount 149,00 TND and the company", await waitFor("document.querySelector('.su-go')?.textContent.includes('149,00') && document.querySelector('.su-summary').textContent.includes(" + JSON.stringify(company) + ")"));

        // ---- payment: declined card, then the accepted test card
        await click(byText(".su-cards button", "4000 0000 0000 0002"));
        await click("document.querySelector('.su-go')");
        ok("payment: a declined card shows why", await waitFor("document.querySelector('.lp-invalid em')?.textContent.includes('refusée')"));
        await shot("03-payment-declined.png");
        await click(byText(".su-cards button", "4242 4242 4242 4242"));
        await click("document.querySelector('.su-go')");
        ok("payment: accepted, signed in to the new company", await waitFor(`location.pathname === '/app/' && document.querySelector('.mc-brand-co')?.textContent === ${JSON.stringify(company)}`, 40000));
        const token = "localStorage.getItem('mc.token')";
        const me = (await api("/auth/me", token)).body.user;
        companyIds.push(me?.company?.id);
        ok("new company: the sign-up's admin account", me?.email === email && me?.role === "admin");
        ok("new company: start guide shown", await waitFor("!!document.querySelector('.mc-start')"));
        await sleep(800); await shot("04-new-company.png");
        const feeds = (await api("/feeds", token)).body;
        ok("new company: its data is empty", feeds.feeds.sales_orders.r.length === 0 && feeds.feeds.employees.r.length === 0 && feeds.company.name === company);

        // every page renders with no data
        const broken = await js(`(async () => {
            const bad = []; const navs = () => Array.from(document.querySelectorAll('.mc-nav'));
            for (let i = 0; i < navs().length; i++) {
                navs()[i].click(); await new Promise(r => setTimeout(r, 350));
                const err = document.querySelector('.mc-error-box'); if (err) { bad.push(navs()[i]?.title + ': ' + err.textContent.slice(0, 120)); }
            }
            return bad; })()`);
        ok("new company: every page renders without data", broken.length === 0, broken.join(" | "));
        const created = await api("/tables/departments", token, "{ method: 'POST', body: JSON.stringify({ department_id: 'D01', department_name: 'Atelier' }) }");
        ok("new company: writes its own D01", created.status === 201, JSON.stringify(created.body));

        // ---- sign-in page: link to the sign-up
        await js("localStorage.removeItem('mc.token')");
        await go(ROOT + "app/"); await waitFor("!!document.querySelector('.auth-submit')");
        ok("sign-in: links to the sign-up, no open registration", !(await js("document.body.textContent.includes('Créer un compte')")) && (await js("!!document.querySelector('a[href=\"/tarifs\"]')")));

        // ---- back office: light by default, theme switch
        await go(ROOT + "admin/"); await waitFor("!!document.querySelector('.bo-login')");
        ok("back office: light theme by default", await js("document.querySelector('.bo').classList.contains('bo-light')"));
        await type("document.querySelector('input[name=email]')", PEMAIL); await type("document.querySelector('input[name=password]')", PPASS);
        await click("document.querySelector('.bo-login .bo-btn')");
        ok("back office: platform admin signs in", await waitFor("!!document.querySelector('.bo-top')"));
        await click("document.querySelector('.bo-theme button[title=\"Thème sombre\"]')");
        ok("back office: dark theme on demand", await js("document.querySelector('.bo').classList.contains('bo-dark')"));
        await go(ROOT + "admin/"); await waitFor("!!document.querySelector('.bo-top')");
        ok("back office: the theme is remembered", await js("document.querySelector('.bo').classList.contains('bo-dark')"));
        await shot("05-backoffice-dark.png");
        await click("document.querySelector('.bo-theme button[title=\"Thème clair\"]')");

        // sign-ups and payments
        const prow = `Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify(company)}) && r.textContent.includes('Payé'))`;
        ok("inscriptions: the paid sign-up is listed with its card", await waitFor(`!!${prow} && ${prow}.textContent.includes('4242') && ${prow}.textContent.includes('149')`));
        await shot("06-inscriptions.png");

        // ---- companies: create one directly, its admin activates the account
        await click(byText(".bo-tabs button", "Entreprises")); await waitFor("!!document.querySelector('.bo-table')");
        await click(byText(".bo-head .bo-btn", "Nouvelle entreprise")); await waitFor("!!document.querySelector('.bo-detail form')");
        await type("document.querySelector('.bo-detail input[name=name]')", company2);
        await pick("document.querySelector('.bo-detail select[name=plan]')", "Pro");
        await pick("document.querySelector('.bo-detail select[name=currency]')", "EUR");
        await type("document.querySelector('.bo-detail input[name=admin_name]')", "Leila Mansour");
        await type("document.querySelector('.bo-detail input[name=admin_email]')", email2);
        await shot("07-new-company-form.png");
        await click(byText(".bo-detail .bo-btn", "Créer"));
        ok("companies: created from the back office, activation link shown", await waitFor("document.querySelector('.bo-link input')?.value.includes('/app/activer?token=')"));
        const link = await js("document.querySelector('.bo-link input').value");
        const ptoken = "localStorage.getItem('mc.platform.token')";
        const list = (await api("/admin/companies", ptoken)).body.companies ?? [];
        const c2 = list.find(c => c.name === company2); companyIds.push(c2?.id);
        ok("companies: Pro, EUR, one admin account", c2?.plan === "Pro" && c2?.currency === "EUR" && c2?.users === 1 && c2?.admin_email === email2);
        await go(link); await waitFor("!!document.querySelector('.auth-card h1')");
        await type("document.querySelector('input[name=password]')", PW); await type("document.querySelector('input[name=password_confirmation]')", PW);
        await click("document.querySelector('.auth-submit')");
        ok("activation: the admin enters the new company", await waitFor(`document.querySelector('.mc-brand-co')?.textContent === ${JSON.stringify(company2)}`, 40000));
        await js("localStorage.removeItem('mc.token')");

        // ---- administrators
        await go(ROOT + "admin/"); await waitFor("!!document.querySelector('.bo-top')");
        await click(byText(".bo-tabs button", "Administrateurs")); await waitFor("!!document.querySelector('.bo-table')");
        await type("document.querySelector('.bo-detail input[name=name]')", "Test E2E");
        await type("document.querySelector('.bo-detail input[name=email]')", adminEmail);
        await click(byText(".bo-detail .bo-btn", "Ajouter"));
        ok("administrators: added, temporary password shown once", await waitFor("document.querySelector('.bo-link input')?.value.length >= 12"));
        const temp = await js("document.querySelector('.bo-link input').value");
        await shot("08-administrators.png");
        const login = await js(`fetch('/api/admin/login', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ${JSON.stringify(adminEmail)}, password: ${JSON.stringify(temp)} }) }).then(r => r.status)`);
        ok("administrators: the new account can sign in", login === 200, String(login));
        const arow = `Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify(adminEmail)}))`;
        ok("administrators: you cannot remove yourself", await js(`Array.from(document.querySelectorAll('.bo-table tbody tr')).filter(r => r.textContent.includes('vous')).every(r => !r.querySelector('.bo-danger'))`));
        await click(`${arow}.querySelector('.bo-danger')`);
        ok("administrators: removed", await waitFor(`!${arow}`));

        // ---- companies: suspend, then delete
        await click(byText(".bo-tabs button", "Entreprises")); await waitFor("!!document.querySelector('.bo-table')");
        const crow = `Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify(company)}))`;
        ok("companies: the signed-up company shows its rows and plan", await waitFor(`!!${crow} && ${crow}.querySelector('select').value === 'Standard'`));
        ok("companies: the demonstration company is protected", (await js("document.querySelector('.bo-table tbody tr').textContent")).includes("protégée"));
        await shot("09-companies.png");
        await click(`Array.from(${crow}.querySelectorAll('.bo-btn')).find(b => b.textContent === 'Suspendre')`);
        ok("companies: suspended", await waitFor(`${crow}?.textContent.includes('Suspendue')`));
        promptText = company;
        await click(`Array.from(${crow}.querySelectorAll('.bo-btn')).find(b => b.textContent === 'Supprimer')`);
        ok("companies: deleted with its data", await waitFor(`!${crow}`));
        for (const cid of companyIds.filter(Boolean)) {
            await api(`/admin/companies/${cid}`, ptoken, "{ method: 'PATCH', body: JSON.stringify({ status: 'suspendue' }) }");
            await api(`/admin/companies/${cid}`, ptoken, "{ method: 'DELETE' }");
        }
        companyIds.length = 0;
        await click(byText(".bo-tabs button", "Journal")); await waitFor("!!document.querySelector('.bo-table')");
        ok("journal: sign-up, creation, team and deletion are logged", await js(`['Inscription payée', 'Entreprise créée', 'Administrateur ajouté', 'Administrateur supprimé', 'Entreprise supprimée'].every(a => Array.from(document.querySelectorAll('.bo-table tbody tr')).some(r => r.textContent.includes(a)))`));
        await shot("10-journal.png");

        // ---- back office: messages and site content
        await click(byText(".bo-tabs button", "Messages")); await waitFor("!!document.querySelector('.bo-table')");
        const mrow = `Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify("E2E " + contactName)}))`;
        ok("messages: the contact message arrived, unread", await waitFor(`!!${mrow} && ${mrow}.classList.contains('bo-unread')`));
        await click(`${mrow}?.querySelector('.bo-linkbtn')`);
        ok("messages: opened and marked read", (await waitFor("document.querySelector('.bo-message')?.textContent.includes('12 personnes')")) && (await waitFor(`!!${mrow} && !${mrow}.classList.contains('bo-unread')`)));
        await shot("09-messages.png");
        await click(byText(".bo-detail .bo-btn", "Supprimer"));
        ok("messages: deleted", await waitFor(`!${mrow}`));
        await click(byText(".bo-tabs button", "Contenu du site")); await waitFor("!!document.querySelector('.bo-table')");
        await click(byText(".bo-seg button", "Clients")); await waitFor("document.querySelector('.bo-head .bo-btn')?.textContent === 'Nouveau client' && !!document.querySelector('.bo-table')");
        await click("document.querySelector('.bo-head .bo-btn')");
        const clientName = `E2E Client ${stamp}`;
        await type("document.querySelector('.bo-detail input')", clientName);
        await type("document.querySelectorAll('.bo-detail input')[1]", "Industrie");
        await type("document.querySelector('.bo-detail textarea')", "Suit ses commandes et ses projets chaque semaine.");
        await click(byText(".bo-detail .bo-btn", "Enregistrer"));
        const siteRow = `Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify(clientName)}))`;
        ok("content: a client is added from the back office", await waitFor(`!!${siteRow}`));
        const pub = await js("fetch('/api/site/clients').then(r => r.json()).then(j => j.clients.filter(c => !c.sample).map(c => c.name))");
        ok("content: the new client is on the public site, not marked as an example", (pub || []).includes(clientName));
        await shot("09b-content.png");
        await click(`${siteRow}?.querySelector('.bo-danger')`);
        ok("content: client deleted", await waitFor(`!${siteRow}`));

        // ---- phone
        await size(390, 844, true);
        await go(ROOT); await waitFor("!!document.querySelector('.hero h1')");
        ok("phone: home page has no horizontal overflow", (await overflow()) <= 0, String(await overflow()));
        await shot("11-phone-home.png");
        await go(ROOT + "admin/"); await waitFor("!!document.querySelector('.bo-table')");
        ok("phone: back office has no horizontal overflow", (await overflow()) <= 0, String(await overflow()));
        await shot("12-phone-backoffice.png");
    } catch (e) { ok("scenario completed", false, e.stack); }

    // ---- cleanup if the scenario stopped half-way
    for (const cid of companyIds.filter(Boolean)) {
        const ptoken = "localStorage.getItem('mc.platform.token')";
        await api(`/admin/companies/${cid}`, ptoken, "{ method: 'PATCH', body: JSON.stringify({ status: 'suspendue' }) }");
        const r = await api(`/admin/companies/${cid}`, ptoken, "{ method: 'DELETE' }");
        ok("cleanup: test company deleted", r.status === 200, String(r.status));
    }
    ok("no JavaScript errors", errors.length === 0, errors.slice(0, 3).join(" | "));
    ws.close(); chrome.kill();
    const failed = results.filter(r => r.startsWith("FAIL")).length;
    console.log(`${failed ? "FAILED" : "PASS"} ${results.length - failed}/${results.length} · screenshots in ${out}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
