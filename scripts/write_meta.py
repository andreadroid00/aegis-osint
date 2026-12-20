"""Merge per-dataset 'last updated' timestamps into OUT_DIR/meta.json (only for datasets regenerated in this run)."""
import json
import os
from datetime import datetime, timezone

OUT_DIR = os.environ.get("OUT_DIR", "data")
path = os.path.join(OUT_DIR, "meta.json")
try:
    with open(path, encoding="utf-8") as f:
        meta = json.load(f)
except Exception:
    meta = {}
if not isinstance(meta.get("datasets"), dict):
    meta["datasets"] = {}
now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
for d in os.environ.get("OK", "").split():
    meta["datasets"][d] = now
meta["updated"] = now
with open(path, "w", encoding="utf-8") as f:
    json.dump(meta, f, separators=(",", ":"))
print(json.dumps(meta))
