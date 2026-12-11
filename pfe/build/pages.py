# Finds the page of every TOC / figure / table entry in pass1.pdf and writes pages.json. Run in WSL (PyMuPDF).
import json, re, sys, pymupdf

d = pymupdf.open(sys.argv[1])
entries = json.load(open(sys.argv[2], encoding="utf-8"))
norm = lambda s: re.sub(r"\s+", " ", s).strip()
texts = [norm(p.get_text()) for p in d]
# the lists themselves sit before "Liste des abréviations"; search the body only
start = next(i for i, t in enumerate(texts) if "Liste des abréviations" in t and "Abbreviation" not in t and i > 3)
pages, cursor, missing = {}, {"toc": 0, "lof": start, "lot": start}, []
for e in entries:
    key = e["k"] + "|" + e["t"]
    needle = norm(e["t"])[:60]
    first = cursor[e["k"]] if e["k"] != "toc" else max(cursor["toc"], 1)
    found = None
    for i in range(first, len(texts)):
        if i <= start and e["k"] == "toc" and not needle.startswith(("Dédicace", "Remerciements", "Résumé", "Abstract", "Liste des abréviations")):
            continue
        if needle in texts[i]:
            found = i; break
    if found is None:
        missing.append(e["t"]); continue
    pages[key] = found + 1
    cursor[e["k"]] = found
json.dump(pages, open(sys.argv[3], "w", encoding="utf-8"), ensure_ascii=False)
print("pages", d.page_count, "found", len(pages), "missing", len(missing), missing[:5])
