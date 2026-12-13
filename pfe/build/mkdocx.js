// Packs rapport-word.html (+ its images) into a .docx without Word: the HTML goes in as a MIME HTML "altChunk",
// which Word converts when it opens the file. Adds A4 page setup, centred page numbers and asks Word to update the
// table-of-contents field on opening. Usage: FOR_WORD=1 node report.js && node mkdocx.js out.docx
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const out = process.argv[2], AR = process.env.AR === "1";
let html = fs.readFileSync(path.join(__dirname, AR ? "rapport-ar-docx.html" : "rapport-docx.html"), "utf8");

// Word field for the table of contents (headings 1-3), filled when Word updates fields on opening
const field = code => `<p class="toc"><span style='mso-element:field-begin'></span>${code}<span style='mso-element:field-separator'></span>${AR ? "انقر بالزر الأيمن ثم اختر « تحديث الحقل » لعرض الفهرس." : "Clic droit, puis « Mettre à jour les champs » pour afficher la table."}<span style='mso-element:field-end'></span></p>`;
html = html.replace(/<table\b[^>]*class="tocl"[^>]*>[\s\S]*?<\/table>/, field(` TOC \\o "1-3" \\h \\z \\u `));
// lists of figures and tables: entries without page numbers (the numbers depend on Word's pagination)
html = html.replace(/<td class="pn">[^<]*<\/td>/g, "");

// MIME HTML with every picture inline
const boundary = "----=_MissionControl_" + Date.now();
const imgs = [...new Set([...html.matchAll(/src="(img\/[^"]+)"/g)].map(m => m[1]))];
const b64 = s => Buffer.from(s).toString("base64").replace(/.{76}/g, "$&\r\n");
let mht = `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${boundary}"; type="text/html"\r\n\r\n`;
mht += `--${boundary}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/mc/rapport.html\r\n\r\n${b64(html)}\r\n`;
for (const src of imgs) {
    mht += `--${boundary}\r\nContent-Type: image/png\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/mc/${src}\r\n\r\n${b64(fs.readFileSync(path.join(__dirname, src)))}\r\n`;
}
mht += `--${boundary}--\r\n`;

const W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main", R = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const files = {
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="mht" ContentType="message/rfc822"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    "word/_rels/document.xml.rels": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rChunk" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/aFChunk" Target="rapport.mht"/><Relationship Id="rSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
    "word/settings.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="${W}"><w:updateFields w:val="true"/><w:defaultTabStop w:val="708"/></w:settings>`,
    "word/footer1.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr xmlns:w="${W}"><w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> PAGE </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:ftr>`,
    "word/document.xml": `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}" xmlns:r="${R}"><w:body><w:altChunk r:id="rChunk"/><w:sectPr><w:footerReference w:type="default" r:id="rFooter"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1247" w:right="1247" w:bottom="1247" w:left="1417" w:header="567" w:footer="567" w:gutter="0"/><w:titlePg/>${AR ? "<w:bidi/>" : ""}</w:sectPr></w:body></w:document>`,
    "word/rapport.mht": mht
};

// minimal ZIP writer (deflate)
const parts = [], central = []; let offset = 0;
for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content, "utf8"), comp = zlib.deflateRawSync(data), crc = zlib.crc32(data), nameB = Buffer.from(name);
    const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x0800, 6); h.writeUInt16LE(8, 8); h.writeUInt32LE(0, 10);
    h.writeUInt32LE(crc >>> 0, 14); h.writeUInt32LE(comp.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nameB.length, 26); h.writeUInt16LE(0, 28);
    parts.push(h, nameB, comp);
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0800, 8); c.writeUInt16LE(8, 10); c.writeUInt32LE(0, 12);
    c.writeUInt32LE(crc >>> 0, 16); c.writeUInt32LE(comp.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(nameB.length, 28); c.writeUInt32LE(offset, 42);
    central.push(c, nameB);
    offset += 30 + nameB.length + comp.length;
}
const cd = Buffer.concat(central);
const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
fs.writeFileSync(out, Buffer.concat([...parts, cd, end]));
console.log("docx", out, fs.statSync(out).size, "bytes,", imgs.length, "pictures");
