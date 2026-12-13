// Prints rapport.html to PDF with headless Chrome (A4, page numbers in the footer). Usage: node print.js out.pdf [page.html]
"use strict";
const { spawn } = require("child_process");
const fs = require("fs"), path = require("path");
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
    const outPdf = process.argv[2]; const PORT = 9371;
    const chrome = spawn("C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", ["--headless=new", `--remote-debugging-port=${PORT}`, "--hide-scrollbars",
        `--user-data-dir=${path.join(__dirname, "chrome-print")}`, "about:blank"], { stdio: "ignore" });
    let targets; for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); if (targets.length) { break; } } catch { } await sleep(200); }
    const ws = new WebSocket(targets.find(t => t.type === "page").webSocketDebuggerUrl); await new Promise(r => ws.addEventListener("open", r));
    let id = 0; const pending = new Map();
    ws.addEventListener("message", ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result ?? m.error); pending.delete(m.id); } });
    const send = (method, params = {}) => new Promise(r => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    const js = async e => (await send("Runtime.evaluate", { expression: e, awaitPromise: true, returnByValue: true }))?.result?.value;
    await send("Page.enable");
    await send("Page.navigate", { url: "file:///" + path.join(__dirname, process.argv[3] || "rapport.html").replace(/\\/g, "/") });
    for (let i = 0; i < 120 && !(await js("document.readyState === 'complete' && Array.from(document.images).every(i => i.complete)")); i++) { await sleep(250); }
    const cm = v => v / 2.54;
    const r = await send("Page.printToPDF", {
        paperWidth: cm(21), paperHeight: cm(29.7), marginTop: cm(2.2), marginBottom: cm(2.2), marginLeft: cm(2.5), marginRight: cm(2.2),
        printBackground: true, displayHeaderFooter: true, preferCSSPageSize: false,
        headerTemplate: "<div></div>",
        footerTemplate: "<div style='width:100%;font-size:9pt;font-family:Times New Roman;color:#555;text-align:center'><span class='pageNumber'></span></div>"
    });
    fs.writeFileSync(outPdf, Buffer.from(r.data, "base64")); console.log("pdf", outPdf);
    ws.close(); chrome.kill(); process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
