#!/bin/sh
# Brings /zayd/ up to date with the revision tool in Āyah Captions, and tests it.   sh _zayd-sync/sync.sh ../ayah-captions
# Exit 0 with "up to date" or "updated and tested". Anything else: do not commit; see the message.
set -e
cd "$(dirname "$0")/.."; ac=$(cd "$1" && pwd)
# what the copy is made from: the tool itself, and everything here that shapes it
src=$(git -C "$ac" rev-parse HEAD:revise)
now="$src $(cat _zayd-sync/port.py _zayd-sync/shell.html _zayd-sync/own/* | sha256sum | cut -c1-16)"
[ "$now" = "$(cat _zayd-sync/source.txt 2>/dev/null)" ] && { echo "up to date"; exit 0; }
python3 _zayd-sync/port.py "$ac"
# the model changes rarely; when it does, take the parts Āyah Captions already serves and check each one
python3 - "$ac" <<'PY'
import hashlib, json, pathlib, sys, urllib.request
q = json.load(open(sys.argv[1] + '/revise/model-s.json')); d = pathlib.Path('zayd/model-s'); d.mkdir(exist_ok=True)
for n, h in enumerate(q['parts']):
    f = d / str(n)
    if f.exists() and hashlib.sha256(f.read_bytes()).hexdigest() == h: continue
    b = urllib.request.urlopen(urllib.request.Request(f'https://ayahcaptions.com/revise/model-s/{n}', headers={'User-Agent': 'zayd-sync'}), timeout=120).read()
    if hashlib.sha256(b).hexdigest() != h: sys.exit(f'model part {n} does not match')
    f.write_bytes(b)
for f in d.iterdir():
    if int(f.name) >= len(q['parts']): f.unlink()
w = pathlib.Path('zayd/worker.js'); t = w.read_text()
if f"size: {q['size']}," not in t: sys.exit('the model size changed: update it in port.py')
PY
for f in zayd/*.js; do node --check --input-type=module < "$f"; done
node _zayd-sync/test.js
echo "$now" > _zayd-sync/source.txt
echo "updated and tested"
