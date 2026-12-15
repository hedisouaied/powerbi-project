// Builds the 3-minute pitch video: French voice-over on the pitch deck slides and extracts of the product demo.
// Usage: node pitch-video.js   (writes Pitch_Mission_Control.mp4 next to this file)
"use strict";
const { spawn, execFileSync } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const W = 1280, H = 720, PORT = 9383, GAP = 0.7;
const DECK = path.join(__dirname, "..", "pitch", "pitch.html"), DEMO = path.join(__dirname, "Demo_Mission_Control.mp4"), OUT = path.join(__dirname, "Pitch_Mission_Control.mp4");
const WORK = fs.mkdtempSync(path.join(os.tmpdir(), "mc-pitch-"));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// slide = deck slide number; demo = start second in the product demo
const STEPS = [
    { slide: 1, say: "Mission Control est une plateforme web qui permet à une PME de piloter toute son activité depuis un seul écran. Le projet est porté par son fondateur, Hedi Souaied, à Sousse." },
    { slide: 2, say: "Dans beaucoup de PME, chaque service a ses propres tableurs. Les mêmes chiffres existent en plusieurs versions. Les indicateurs sont calculés à la main, donc en retard. Et quand une donnée change, on ne sait pas qui l'a modifiée, ni quand." },
    { slide: 3, say: "Mission Control réunit tout au même endroit." },
    { demo: 23.7, say: "Trente-cinq modules d'analyse se calculent automatiquement : ventes, finances, projets, ressources humaines, incidents." },
    { demo: 44.7, say: "Et on peut agir tout de suite : créer une tâche, valider une demande, corriger une donnée." },
    { demo: 119.8, len: 5, say: "Chacun a des droits selon son rôle, et chaque modification est enregistrée." },
    { slide: 5, say: "Voici l'innovation. Un outil de reporting permet de voir, mais pas d'agir. Un tableur permet d'agir, mais sans contrôle. Mission Control permet de voir, d'agir et de tracer, dans un seul outil léger." },
    { demo: 107.4, say: "Et pour un nouveau domaine métier, les écrans de gestion sont générés automatiquement, à partir de la description des données." },
    { slide: 6, say: "La cible : d'abord les PME tunisiennes de dix à deux cent cinquante salariés, puis le Maghreb et l'Afrique de l'Ouest francophones." },
    { slide: 8, say: "Le modèle est un abonnement, de cent cinquante à deux cent cinquante dinars par mois et par entreprise." },
    { slide: 11, say: "L'objectif : cinq entreprises clientes en 2027, vingt en 2028, et soixante en 2029, pour cent cinquante mille dinars de chiffre d'affaires." },
    { slide: 12, say: "Hedi Souaied est seul fondateur. Il a conçu, développé et mis en ligne le produit lui-même. Pour compléter l'équipe, deux recrutements sont prévus : un profil commercial, et un second développeur." },
    { slide: 9, say: "Le produit fonctionne déjà, en ligne. Il n'a pas encore de clients : la prochaine étape, ce sont cinq PME pilotes dans la région de Sousse." },
    { slide: 13, say: "Le Label Startup permettra au fondateur de se consacrer à plein temps à Mission Control, et d'en faire une vraie entreprise. Merci." }
];
const wavDur = f => { const b = fs.readFileSync(f), rate = b.readUInt32LE(28); let p = 12; while (p < b.length - 8) { const sz = b.readUInt32LE(p + 4); if (b.toString("ascii", p, p + 4) === "data") { return sz / rate; } p += 8 + sz + (sz & 1); } throw new Error("no data"); };
const ff = a => execFileSync("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...a], { stdio: "inherit" });

(async () => {
    fs.writeFileSync(path.join(WORK, "tts.ps1"), "\ufeff" + "Add-Type -AssemblyName System.Speech\n$s = New-Object System.Speech.Synthesis.SpeechSynthesizer\n$s.SelectVoice('Microsoft Hortense Desktop')\n"
        + STEPS.map((s, i) => `$s.SetOutputToWaveFile('${path.join(WORK, `n${i}.wav`)}'); $s.Speak('${s.say.replace(/'/g, "''")}')`).join("\n") + "\n$s.Dispose()\n", "utf8");
    execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(WORK, "tts.ps1")], { stdio: "inherit" });

    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, "--hide-scrollbars", "--no-first-run", `--user-data-dir=${path.join(WORK, "profile")}`, "about:blank"], { stdio: "ignore" });
    let tab; for (let i = 0; i < 60 && !tab; i++) { try { tab = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find(t => t.type === "page"); } catch { } await sleep(250); }
    const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
    let id = 0; const cb = {}; ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { cb[d.id](d.result); } };
    const send = (method, params = {}) => new Promise(r => { cb[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    await send("Page.enable"); await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send("Page.navigate", { url: "file:///" + DECK.replace(/\\/g, "/") });
    for (let i = 0; i < 100 && !(await js("document.readyState==='complete' && document.fonts.status==='loaded' && [...document.images].every(i=>i.complete)")); i++) { await sleep(200); }
    for (const n of new Set(STEPS.filter(s => s.slide).map(s => s.slide))) {
        const r = JSON.parse(await js(`(()=>{const r=document.querySelectorAll('section.s')[${n - 1}].getBoundingClientRect();return JSON.stringify({x:r.left+scrollX,y:r.top+scrollY,w:r.width,h:r.height})})()`));
        const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: r.x, y: r.y, width: W, height: H, scale: 1 } });
        fs.writeFileSync(path.join(WORK, `s${n}.png`), Buffer.from(shot.data, "base64"));
        if (Math.abs(r.w - W) > 1 || Math.abs(r.h - H) > 1) { console.log("slide size", n, r); }
    }
    ws.close(); chrome.kill();

    let total = 0; const list = [];
    STEPS.forEach((s, i) => {
        const wav = path.join(WORK, `n${i}.wav`), d = wavDur(wav) + GAP, o = path.join(WORK, `c${i}.mp4`);
        const src = s.slide ? ["-loop", "1", "-framerate", "25", "-i", path.join(WORK, `s${s.slide}.png`)] : ["-ss", String(s.demo), "-i", DEMO];
        ff([...src, "-i", wav, "-filter_complex", `[0:v]${s.len ? `trim=duration=${s.len},` : ""}fps=25,scale=${W}:${H}:out_range=tv:out_color_matrix=bt709,setsar=1,tpad=stop_mode=clone:stop_duration=20,fade=t=in:d=0.25,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709[v];[1:a]adelay=250,apad[a]`,
            "-map", "[v]", "-map", "[a]", "-t", d.toFixed(2), "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-c:a", "aac", "-ar", "44100", "-ac", "1", "-b:a", "96k", o]);
        console.log(i, s.slide ? "slide " + s.slide : "demo " + s.demo, total.toFixed(1), "+", d.toFixed(1)); total += d; list.push(`file '${o.replace(/\\/g, "/")}'`);
    });
    fs.writeFileSync(path.join(WORK, "l.txt"), list.join("\n"));
    ff(["-f", "concat", "-safe", "0", "-i", path.join(WORK, "l.txt"), "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", OUT]);
    console.log("video", total.toFixed(0), "s", (fs.statSync(OUT).size / 1048576).toFixed(1), "MB");
    process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
