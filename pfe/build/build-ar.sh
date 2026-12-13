# Builds the Arabic report (PDF and Word). Run in Git Bash from pfe/build, Node 22 on PATH.
set -e
B=$(wsl wslpath -a "$(pwd -W)" | tr -d '\r\0')
node report.js; FOR_WORD=1 node report.js; rm -f pages-ar.json
node report-ar.js marks; node print.js pass-ar.pdf rapport-ar.html
MSYS_NO_PATHCONV=1 wsl -e bash -c "cd '$B' && python3 pages-ar.py pass-ar.pdf pages-ar.json"
node report-ar.js; node print.js ../Rapport_PFE_Mission_Control_arabe.pdf rapport-ar.html
node report-ar.js word; AR=1 node mkdocx.js ../Rapport_PFE_Mission_Control_arabe.docx
rm -f pass-ar.pdf
