// Screenshots of every app page for the public website (frontend/public/site/shots/<route>.webp), taken in headless
// Chrome with the demo account in the light theme at 100 % text size. The account's own preferences are restored after.
// Usage: node tools/site-shots.js [baseUrl]   (default http://localhost:8000)
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path"), os = require("os");
const BASE = (process.argv[2] || "http://localhost:8000").replace(/\/$/, ""), PORT = 9361, W = 1440, H = 900;
const OUT = path.join(__dirname, "..", "frontend", "public", "site", "shots");
const ROUTES = ["command", "warroom", "terminal", "cash", "story", "synthesis", "queue", "missions", "tasks", "projects", "team", "approvals", "calendar", "decisions",
    "notifications", "collab", "audit", "assistant", "detective", "network", "risk", "rootcause", "forecast", "profiles", "whatif", "crisis", "sandbox",
    "timemachine", "compare", "twin", "geo", "explorer", "doctor", "sources", "datamgmt", "transfer", "settings", "users"];
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
(async () => {
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, `--window-size=${W},${H}`, "--hide-scrollbars",
        `--user-data-dir=${path.join(os.tmpdir(), "mc-shots-" + Date.now())}`, "about:blank"], { stdio: "ignore" });
    let t; for (let i = 0; i < 50; i++) { try { t = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (t.length) { break; } } catch { /* starting */ } await sleep(200); }
    const ws = new WebSocket(t.find(x => x.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pend = new Map();
    ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m.result); pend.delete(m.id); } });
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    await send("Page.enable"); await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: BASE + "/app/" }); await sleep(2000);
    const api = (p, init = "{}") => js(`fetch('${BASE}/api${p}', Object.assign({ headers: { Authorization: 'Bearer ' + localStorage.getItem('mc.token'), Accept: 'application/json', 'Content-Type': 'application/json' } }, ${init})).then(r => r.json())`);
    await js(`fetch('/api/auth/login', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@missioncontrol.local', password: 'Demo12345' }) }).then(r => r.json()).then(j => localStorage.setItem('mc.token', j.token))`);
    const original = (await api("/me/preferences")).preferences ?? {};
    await api("/me/preferences", `{ method: 'PUT', body: JSON.stringify({ preferences: Object.assign({}, ${JSON.stringify(original)}, { theme: 'light', fontScale: 1, density: 'comfortable', accent: 'gold' }) }) }`);
    try {
        for (const r of ROUTES) {
            await send("Page.navigate", { url: `${BASE}/app/${r}` });
            for (let i = 0; i < 60 && !(await js("!!document.querySelector('.mc-page-title') && !document.querySelector('.mc-loading')")); i++) { await sleep(200); }
            await sleep(r === "twin" || r === "geo" || r === "network" ? 4500 : 2200);
            await js("document.querySelectorAll('.mc-toast').forEach(e => e.remove())");
            const shot = await send("Page.captureScreenshot", { format: "webp", quality: 82 });
            fs.writeFileSync(path.join(OUT, `${r}.webp`), Buffer.from(shot.data, "base64"));
            console.log("ok", r);
        }
    } finally {
        await api("/me/preferences", `{ method: 'PUT', body: JSON.stringify({ preferences: ${JSON.stringify(original)} }) }`);
        ws.close(); chrome.kill();
    }
})().catch(e => { console.error(e); process.exit(1); });
