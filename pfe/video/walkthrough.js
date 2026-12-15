// Records a narrated walkthrough video of Mission Control (front office and back office) from the live site, in headless Chrome.
// Nothing is written to the app: preference saves are blocked and forms are opened but never submitted.
// Steps: French narration with the Windows "Hortense" voice (System.Speech), Chrome screencast frames, then ffmpeg -> MP4.
// Usage: node walkthrough.js   (writes Demo_Mission_Control.mp4 next to this file)
"use strict";
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const BASE = "https://web-production-7ed674ac.up.railway.app/app/", PORT = 9379, W = 1280, H = 720;
const OUT = path.join(__dirname, "Demo_Mission_Control.mp4");
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "mc-video-")), FR = path.join(WORK, "frames"); fs.mkdirSync(FR);
const sleep = ms => new Promise(r => setTimeout(r, ms));

// One step = one sentence of narration + what happens on screen meanwhile.
const STEPS = [
    { cap: "Mission Control · démonstration du produit", say: "Bonjour. Voici une démonstration de Mission Control, une plateforme web de pilotage et de gestion d'entreprise, conçue pour les PME tunisiennes.", act: "intro" },
    { cap: "Connexion : chaque compte a un rôle", say: "On commence par la connexion. Chaque utilisateur a un rôle : analyste, responsable ou administrateur, et ses droits en dépendent.", act: "login" },
    { cap: "Centre de commande : indicateurs calculés automatiquement", say: "Voici le centre de commande. Le chiffre d'affaires, la marge, les commandes et la santé de l'entreprise sont calculés automatiquement à partir de la base de données.", act: "command" },
    { cap: "Centre de commande : ventes, régions et risques", say: "Plus bas, on retrouve l'évolution des ventes, la performance par région et le radar des risques, sur la période choisie.", act: "scroll" },
    { cap: "Gestionnaire de tâches en Kanban", say: "Côté opérations, le gestionnaire de tâches présente le travail en Kanban, avec des filtres par priorité, département, responsable et projet.", act: ["nav", "Gestionnaire de tâches"] },
    { cap: "Détail d'une tâche", say: "Un clic sur une carte ouvre le détail de la tâche : priorité, échéance, responsable et projet.", act: "taskcard" },
    { cap: "Projets", say: "Les projets sont suivis avec leur avancement, leur budget et leur calendrier.", act: ["nav", "Projets"] },
    { cap: "Approbations : circuit de validation", say: "Les demandes d'approbation suivent un circuit de validation, selon le rôle de chaque utilisateur.", act: ["nav", "Approbations"] },
    { cap: "Calendrier", say: "Le calendrier regroupe les réunions, les échéances et les événements de l'entreprise.", act: ["nav", "Calendrier"] },
    { cap: "Collaboration : commentaires et mentions", say: "La collaboration permet de commenter chaque élément et de mentionner un collègue, qui reçoit une notification.", act: ["nav", "Collaboration"] },
    { cap: "Assistant métier", say: "L'assistant répond aux questions sur les données, et indique la source de chaque réponse.", act: "assistant" },
    { cap: "Back-office : gestion des données", say: "Passons maintenant au back-office. La gestion des données permet de consulter, de créer et de modifier chaque table de l'entreprise.", act: ["nav", "Gestion des données"] },
    { cap: "Formulaire avec valeurs contrôlées", say: "Les formulaires sont générés automatiquement. Les statuts, les priorités et les gravités sont choisis dans des listes contrôlées, ce qui évite les erreurs de saisie.", act: "dmnew" },
    { cap: "Journal d'audit : chaque modification est tracée", say: "Chaque modification est tracée dans le journal d'audit, avec le nom de l'utilisateur et la date.", act: ["nav", "Journal d'audit"] },
    { cap: "Utilisateurs et rôles (administrateur)", say: "L'administrateur gère les comptes et attribue les rôles. Les autres utilisateurs n'ont pas accès à cet écran.", act: "users" },
    { cap: "Paramètres : chaque utilisateur personnalise son espace", say: "Enfin, chaque utilisateur personnalise son espace dans les paramètres : thème clair ou sombre, densité, page d'accueil. L'application s'adapte aussi au téléphone et à la tablette.", act: ["nav", "Paramètres et aide"] },
    { cap: "Mission Control · Hedi Souaied · Sousse", say: "Merci de votre attention. Mission Control : piloter toute l'entreprise depuis un seul écran.", act: "outro" }
];

// 1. Narration (one WAV per step)
const ps = STEPS.map((s, i) => `$s.SetOutputToWaveFile('${path.join(WORK, `n${i}.wav`)}'); $s.Speak('${s.say.replace(/'/g, "''")}');`).join("\n");
fs.writeFileSync(path.join(WORK, "tts.ps1"), "\ufeff" + `Add-Type -AssemblyName System.Speech\n$s = New-Object System.Speech.Synthesis.SpeechSynthesizer\n$s.SelectVoice('Microsoft Hortense Desktop')\n$s.Rate = 0\n${ps}\n$s.SetOutputToNull()\n`, "utf8");
execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(WORK, "tts.ps1")], { stdio: "inherit" });
const wavDur = f => { const b = fs.readFileSync(f); const rate = b.readUInt32LE(28); let p = 12; while (p < b.length - 8) { const idc = b.toString("ascii", p, p + 4), sz = b.readUInt32LE(p + 4); if (idc === "data") { return sz / rate; } p += 8 + sz + (sz & 1); } throw new Error("no data chunk " + f); };
STEPS.forEach((s, i) => { s.dur = wavDur(path.join(WORK, `n${i}.wav`)); });
console.log("tts done");console.log("narration", STEPS.reduce((a, s) => a + s.dur, 0).toFixed(1), "s");

// Overlay (caption + cursor), present on every document; blocks preference saves.
const card = (title, sub) => "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><html><head><link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;700;800&display=swap" rel="stylesheet"></head>
<body style="margin:0;height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#13201A;color:#fff;font-family:Archivo,Arial">
<svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="#7FD1A2" stroke-width="2.4" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-4.7-7.3"/><path d="M12 12l6-6"/></svg>
<div style="font-size:56px;font-weight:800;margin-top:20px">${title}</div><div style="font-size:24px;color:#B9C6BE;margin-top:14px">${sub}</div></body></html>`);
const INJECT = `(() => {
  const f = window.fetch; window.fetch = async (u, o) => { const url = String(u.url || u);
    if (url.includes('/me/preferences') && o && o.method === 'PUT') { return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }); }
    return f(u, o); };
  const mk = () => { if (document.getElementById('__cap')) return;
    const st = document.createElement('style'); st.textContent = '#__cap{position:fixed;left:50%;bottom:26px;transform:translateX(-50%);z-index:2147483647;background:rgba(19,32,26,.92);color:#fff;font:600 21px Archivo,Arial,sans-serif;padding:12px 22px;border-radius:10px;max-width:1100px;text-align:center;pointer-events:none;transition:opacity .25s}#__cur{position:fixed;left:640px;top:400px;z-index:2147483647;width:26px;height:26px;pointer-events:none;transition:left .7s ease,top .7s ease}#__cur.clk::after{content:"";position:absolute;left:-14px;top:-14px;width:28px;height:28px;border-radius:50%;background:rgba(30,122,76,.45);animation:__r .5s ease-out}@keyframes __r{from{transform:scale(.3);opacity:1}to{transform:scale(1.6);opacity:0}}';
    document.head.appendChild(st);
    const c = document.createElement('div'); c.id = '__cap'; c.style.opacity = 0; document.body.appendChild(c);
    const k = document.createElement('div'); k.id = '__cur'; k.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M4 2l16 9-7 2-3 7z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>'; document.body.appendChild(k); };
  window.__cap = t => { mk(); const c = document.getElementById('__cap'); c.textContent = t; c.style.opacity = t ? 1 : 0; };
  window.__to = (sel, txt, click) => new Promise(res => { mk(); const e = [...document.querySelectorAll(sel)].find(x => !txt || x.textContent.includes(txt) || x.title === txt);
    if (!e) { res(false); return; } e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), k = document.getElementById('__cur');
    k.style.left = (r.left + Math.min(r.width / 2, 60)) + 'px'; k.style.top = (r.top + r.height / 2) + 'px';
    setTimeout(() => { if (click) { k.classList.remove('clk'); void k.offsetWidth; k.classList.add('clk'); e.click(); } res(true); }, 800); });
  document.addEventListener('DOMContentLoaded', mk);
})()`;

(async () => {
    const ud = path.join(WORK, "profile");
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, "--hide-scrollbars", "--no-first-run", `--user-data-dir=${ud}`, `--window-size=${W},${H}`, "about:blank"], { stdio: "ignore" });
    let tabs; for (let i = 0; i < 60; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (tabs.find(t => t.type === "page")) { break; } } catch { /* starting */ } await sleep(250); }
    const ws = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const cb = {}; const frames = []; let rec = false;
    const send = (method, params = {}) => new Promise(r => { const i = ++id; const to = setTimeout(() => { if (cb[i]) { delete cb[i]; console.log("CDP TIMEOUT", method); r({}); } }, 20000); cb[i] = v => { clearTimeout(to); r(v); }; ws.send(JSON.stringify({ id: i, method, params })); });
    ws.onmessage = m => { const d = JSON.parse(m.data);
        if (d.id) { cb[d.id]?.(d.result ?? d); delete cb[d.id]; }
        else if (d.method === "Page.screencastFrame") { send("Page.screencastFrameAck", { sessionId: d.params.sessionId });
            if (rec) { const f = path.join(FR, `f${String(frames.length).padStart(5, "0")}.jpg`); fs.writeFileSync(f, Buffer.from(d.params.data, "base64")); frames.push({ f, t: Date.now() }); } } };
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true })).result?.value;
    const wait = async (e, n = 150) => { for (let i = 0; i < n; i++) { if (await js(e)) { return true; } await sleep(200); } console.log("TIMEOUT", e); return false; };
    const to = async (sel, txt, click = true) => { const ok = await js(`window.__to(${JSON.stringify(sel)}, ${JSON.stringify(txt || "")}, ${click})`); if (!ok) { console.log("MISSING", sel, txt || ""); } await sleep(700); };
    const key = async k => { for (const type of ["keyDown", "keyUp"]) { await send("Input.dispatchKeyEvent", { type, key: k, code: k, windowsVirtualKeyCode: k === "Escape" ? 27 : 0 }); } await sleep(500); };
    const wheel = async (dy, n) => { for (let i = 0; i < n; i++) { await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 900, y: 450, deltaX: 0, deltaY: dy }); await sleep(90); } };
    const nav = async label => { await to("button.mc-nav", label); await wait("!!document.querySelector('.mc-page-title, h1')"); await sleep(1200); };

    console.log("chrome up"); await send("Page.enable"); await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send("Page.addScriptToEvaluateOnNewDocument", { source: INJECT });
    // warm up the login page (fonts, bundle) before recording
    await send("Page.navigate", { url: BASE }); await wait("!!document.querySelector('.auth-submit')"); await sleep(1500);
    await send("Page.navigate", { url: card("Mission Control", "Démonstration du produit · front office et back office") }); await sleep(1500);
    await send("Page.startScreencast", { format: "jpeg", quality: 82, maxWidth: W, maxHeight: H, everyNthFrame: 1 });
    console.log("recording"); rec = true; const t0 = Date.now();

    for (const [i, s] of STEPS.entries()) {
        console.log("step", i, s.act); s.start = (Date.now() - t0) / 1000; const end = Date.now() + (s.dur + 0.7) * 1000;
        const a = s.act; if (a !== "intro" && a !== "outro") { await js(`window.__cap(${JSON.stringify(s.cap)})`); }
        if (a === "login") { await send("Page.navigate", { url: BASE }); await wait("!!document.querySelector('.auth-submit')"); await sleep(400); await js(`window.__cap(${JSON.stringify(s.cap)})`); await sleep(1800); await to(".auth-submit"); }
        else if (a === "command") { await wait("!!document.querySelector('.mc-kpi-value')"); await sleep(800); await js(`window.__cap(${JSON.stringify(s.cap)})`); await to(".mc-kpi-value", "", false); }
        else if (a === "scroll") { await wheel(120, 12); await sleep(1500); await wheel(-120, 12); }
        else if (Array.isArray(a)) { await nav(a[1]); await js(`window.__cap(${JSON.stringify(s.cap)})`); }
        else if (a === "taskcard") { await to(".mc-kcard"); await sleep(Math.max(0, end - Date.now() - 1200)); await to("button", "Annuler"); }
        else if (a === "assistant") { await nav("Assistant IA"); await js(`window.__cap(${JSON.stringify(s.cap)})`); await to("button.mc-suggest", "Quels clients sont à risque"); }
        else if (a === "dmnew") { await to(".mc-btn", "Nouvel enregistrement"); await sleep(Math.max(0, end - Date.now() - 1200)); await key("Escape"); await to("button", "Annuler"); }
        else if (a === "users") { await js("document.head.insertAdjacentHTML('beforeend', '<style>.mc-table tbody tr:not([data-demo]){filter:blur(6px)}</style>')"); await nav("Utilisateurs et rôles"); await js(`window.__cap(${JSON.stringify(s.cap)})`); await wait("!!document.querySelector('.mc-table tbody tr')", 40); await js("document.querySelectorAll('.mc-table tbody tr').forEach(tr => { if (!tr.textContent.includes('demo@missioncontrol.local')) { tr.style.filter = 'blur(6px)'; } else { tr.dataset.demo = '1'; } })"); }
        else if (a === "theme") { await nav("Centre de commande"); await js(`window.__cap(${JSON.stringify(s.cap)})`); await sleep(800); await to("button", "Thème sombre"); }
        else if (a === "outro") { await send("Page.navigate", { url: card("Mission Control", "Piloter toute l'entreprise depuis un seul écran · Hedi Souaied, Sousse") }); }
        const left = end - Date.now(); if (left > 0) { await sleep(left); }
        console.log(i, s.act, s.start.toFixed(1), "s");
    }
    rec = false; const total = (Date.now() - t0) / 1000; await send("Page.stopScreencast"); ws.close(); chrome.kill();

    // 2. Video: each frame lasts until the next one; 3. audio: each WAV placed at its step start.
    const lines = ["ffconcat version 1.0"]; frames.forEach((fr, i) => { const next = i + 1 < frames.length ? frames[i + 1].t : t0 + total * 1000; lines.push(`file '${fr.f.replace(/\\/g, "/")}'`, `duration ${Math.max(0.001, (next - (i ? fr.t : t0)) / 1000).toFixed(3)}`); });
    lines.push(`file '${frames[frames.length - 1].f.replace(/\\/g, "/")}'`); fs.writeFileSync(path.join(WORK, "v.txt"), lines.join("\n"));
    const ins = [], flt = []; STEPS.forEach((s, i) => { ins.push("-i", path.join(WORK, `n${i}.wav`)); const ms = Math.round(s.start * 1000 + 300); flt.push(`[${i + 1}:a]adelay=${ms}|${ms}[a${i}]`); });
    const mix = `${flt.join(";")};${STEPS.map((_, i) => `[a${i}]`).join("")}amix=inputs=${STEPS.length}:normalize=0,apad[aout]`;
    execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(WORK, "v.txt"), ...ins, "-filter_complex", mix,
        "-map", "0:v", "-map", "[aout]", "-vf", "fps=15,scale=1280:720,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "30", "-c:a", "aac", "-b:a", "64k", "-ac", "1",
        "-t", total.toFixed(2), "-movflags", "+faststart", OUT], { stdio: "inherit" });
    console.log("video", OUT, (fs.statSync(OUT).size / 1048576).toFixed(1), "MB,", total.toFixed(0), "s,", frames.length, "frames");
    try { fs.rmSync(WORK, { recursive: true, force: true }); } catch { /* locked */ }
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
