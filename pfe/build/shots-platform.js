// Screenshots of sprint 7 for the report and the deck (img/s-*.png, 2040 x 1200): public website, sign-up, test payment,
// a new company's empty space, back office. Runs against the local app. The company it creates is deleted at the end.
// Needs a back office account: MC_PLATFORM_EMAIL / MC_PLATFORM_PASSWORD. Usage: node shots-platform.js [only-name]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = "http://localhost:8000/", W = 1360, H = 800, PORT = 9381, OUT = path.join(__dirname, "img");
const PEMAIL = process.env.MC_PLATFORM_EMAIL, PPASS = process.env.MC_PLATFORM_PASSWORD;
if (!PEMAIL || !PPASS) { console.error("Set MC_PLATFORM_EMAIL and MC_PLATFORM_PASSWORD."); process.exit(2); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--hide-scrollbars",
        `--user-data-dir=${path.join(os.tmpdir(), "mc-pfe-shots-" + Date.now())}`, "about:blank"], { stdio: "ignore" });
    let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.length) { break; } } catch { } await sleep(200); }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pending = new Map();
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } if (m.method === "Page.javascriptDialogOpening") { void send("Page.handleJavaScriptDialog", { accept: true }); } });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    const waitFor = async (e, ms = 40000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(e)) { return true; } await sleep(200); } console.log("  timeout:", e.slice(0, 90)); return false; };
    const center = async sel => js(`(() => { const e = ${sel}; if (!e) return null; e.scrollIntoView({block:'center'}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    const click = async sel => { const p = await center(sel); if (!p) { console.log("  no element:", sel.slice(0, 90)); return false; } for (const type of ["mousePressed", "mouseReleased"]) { await send("Input.dispatchMouseEvent", { type, x: p.x, y: p.y, button: "left", clickCount: 1 }); } await sleep(300); return true; };
    const type = async (sel, text) => { await click(sel); await js(`(() => { const e = ${sel}; if (e && e.select) e.select(); })()`); await send("Input.insertText", { text }); await sleep(80); };
    const pick = async (sel, value) => js(`(() => { const e = ${sel}; const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    const byText = (sel, t) => `Array.from(document.querySelectorAll(${JSON.stringify(sel)})).find(e => e.textContent.trim().startsWith(${JSON.stringify(t)}))`;
    const go = async url => { await send("Page.navigate", { url }); await sleep(900); };
    const api = (p, token, init = "{}") => js(`fetch('/api${p}', Object.assign({ headers: { Authorization: 'Bearer ' + ${token}, Accept: 'application/json', 'Content-Type': 'application/json' } }, ${init})).then(async r => ({ status: r.status, body: await r.json().catch(() => null) }))`);
    // scrolls the page once so every reveal animation has run, then comes back to y
    const settle = async (y = 0) => { const h = await js("document.documentElement.scrollHeight"); for (let s = 0; s < Math.min(h, y + 2400); s += 400) { await js(`window.scrollTo(0, ${s})`); await sleep(180); } await js(`window.scrollTo(0, ${y})`); await sleep(1600); };
    const only = process.argv[2];
    const shot = async name => { if (only && only !== name) { return; } const r = await send("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(r.data, "base64")); console.log("ok", name); };

    await send("Page.enable"); await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1.5, mobile: false });
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
    const stamp = Date.now() % 100000, company = "Atelier Ben Salah", email = `pfe.${stamp}@example.com`, PW = "Atelier2026";
    let companyId = null;
    try {
        // ---- public website
        await go(ROOT); await waitFor("!!document.querySelector('.hero h1')"); await settle(0); await waitFor("Array.from(document.querySelectorAll('.hero img')).every(i => i.complete && i.naturalWidth > 0)"); await sleep(3000); await shot("s-site-home");
        await click(byText(".hd-link", "Produit")); await sleep(900); await shot("s-site-mega");
        await go(ROOT + "fonctionnalites/operations"); await waitFor("!!document.querySelector('.pg-hero')"); await settle(0); await shot("s-site-space");
        await go(ROOT + "tarifs"); await waitFor("document.querySelectorAll('.plan').length === 3"); await settle(0);
        await js("window.scrollTo(0, document.querySelector('.plan').getBoundingClientRect().top + scrollY - 150)"); await sleep(900); await shot("s-site-pricing");
        await go(ROOT + "blog"); await waitFor("document.querySelectorAll('a.post').length > 0"); await settle(0); await shot("s-site-blog");
        await go(ROOT + "contact"); await waitFor("!!document.querySelector('form')"); await settle(0); await shot("s-site-contact");
        await go(ROOT); await waitFor("!!document.querySelector('.hero h1')"); await sleep(1200);
        await click(byText(".hero button, .hero a", "Voir la démo")); await waitFor("!!document.querySelector('dialog.vid[open] iframe')"); await sleep(4000); await shot("s-site-demo");

        // ---- sign-up and test payment
        await go(ROOT + "inscription?plan=Standard"); await waitFor("!!document.querySelector('input[name=company_name]')");
        await type("document.querySelector('input[name=company_name]')", company);
        await type("document.querySelector('input[name=sector]')", "Menuiserie");
        await pick("document.querySelector('select[name=size]')", "11-50");
        await type("document.querySelector('input[name=name]')", "Sami Ben Salah");
        await type("document.querySelector('input[name=email]')", email);
        await type("document.querySelector('input[name=password]')", PW);
        await type("document.querySelector('input[name=password_confirmation]')", PW);
        await click("document.querySelector('input[name=terms]')");
        await js("window.scrollTo(0, 0)"); await sleep(500); await shot("s-signup");
        await click("document.querySelector('.su-go')");
        await waitFor("location.pathname.startsWith('/inscription/paiement/') && !!document.querySelector('.su-card')");
        await click(byText(".su-cards button", "4242 4242 4242 4242")); await js("window.scrollTo(0, 0)"); await sleep(400); await shot("s-payment");
        await click(byText(".su-cards button", "4000 0000 0000 0002")); await click("document.querySelector('.su-go')");
        await waitFor("document.querySelector('.lp-invalid em')?.textContent.includes('refusée')"); await js("window.scrollTo(0, 0)"); await sleep(400); await shot("s-payment-declined");
        await click(byText(".su-cards button", "4242 4242 4242 4242"));
        await click("document.querySelector('.su-go')");
        await waitFor(`location.pathname === '/app/' && document.querySelector('.mc-brand-co')?.textContent === ${JSON.stringify(company)}`, 60000);
        companyId = (await api("/auth/me", "localStorage.getItem('mc.token')")).body?.user?.company?.id;
        await waitFor("!!document.querySelector('.mc-start')"); await sleep(1500); await shot("s-app-start");
        await js("localStorage.removeItem('mc.token')");

        // ---- back office
        await go(ROOT + "admin/"); await waitFor("!!document.querySelector('.bo-login')");
        if (await js("document.querySelector('.bo').classList.contains('bo-dark')")) { await click("document.querySelector('.bo-theme button[title=\"Thème clair\"]')"); }
        await type("document.querySelector('input[name=email]')", PEMAIL); await type("document.querySelector('input[name=password]')", PPASS);
        await click("document.querySelector('.bo-login .bo-btn')"); await waitFor("!!document.querySelector('.bo-top')");
        await waitFor("!!document.querySelector('.bo-table')"); await sleep(1200); await shot("s-bo-signups");
        for (const [tab, name] of [["Entreprises", "s-bo-companies"], ["Contenu du site", "s-bo-content"], ["Messages", "s-bo-messages"], ["Journal", "s-bo-journal"]]) {
            await click(byText(".bo-tabs button", tab)); await sleep(2500); await waitFor("!document.querySelector('.bo-loading')"); await sleep(800);
            if (name === "s-bo-companies") { await click(`Array.from(document.querySelectorAll('.bo-table tbody tr')).find(r => r.textContent.includes(${JSON.stringify(company)}))`); await sleep(1500); }
            if (name === "s-bo-content") { await click("document.querySelector('.bo-table tbody tr')"); await sleep(1500); }
            await shot(name);
        }
    } finally {
        if (companyId) {
            const pt = "localStorage.getItem('mc.platform.token')";
            await api(`/admin/companies/${companyId}`, pt, "{ method: 'PATCH', body: JSON.stringify({ status: 'suspendue' }) }");
            const r = await api(`/admin/companies/${companyId}`, pt, "{ method: 'DELETE' }");
            console.log("company", companyId, "deleted:", r?.status);
        }
        ws.close(); chrome.kill();
    }
})().catch(e => { console.error(e); process.exit(1); });
