# Reads the invisible markers (QZtoc12QZ) of the Arabic report's first pass and writes pages-ar.json. Run in WSL (PyMuPDF).
import json, re, sys, pymupdf
d = pymupdf.open(sys.argv[1]); out = {}
for i, p in enumerate(d):
    for m in re.findall(r"QZ((?:toc|lof|lot)\d+)QZ", re.sub(r"\s", "", p.get_text())): out.setdefault(m, i + 1)
json.dump(out, open(sys.argv[2], "w")); print("pages", d.page_count, "markers", len(out))
