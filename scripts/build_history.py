"""Compact snapshots of the latest FIRMS / GPSJam data for the 72h timeline (phase 4).

Files are flat (served by api/data/[name]): hist_firms_YYYYMMDDHH.json, hist_gpsjam_YYYYMMDDHH.json,
plus hist_index.json. Snapshots older than 72 h are pruned.
"""
import json
import os
import re
from datetime import datetime, timedelta, timezone

OUT_DIR = os.environ.get("OUT_DIR", "data")
KEEP_HOURS = 72


def load(name):
    p = os.path.join(OUT_DIR, name)
    if not os.path.exists(p):
        return None
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def write(name, obj):
    with open(os.path.join(OUT_DIR, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, separators=(",", ":"))


def main():
    now = datetime.now(timezone.utc)
    stamp = now.strftime("%Y%m%d%H")
    iso = now.strftime("%Y-%m-%dT%H:00:00Z")

    firms = load("firms.geojson")
    if firms:
        pts = [
            [round(f["geometry"]["coordinates"][0], 3), round(f["geometry"]["coordinates"][1], 3), f["properties"]["frp"]]
            for f in firms["features"][:1500]
        ]
        write(f"hist_firms_{stamp}.json", {"t": iso, "pts": pts})

    gps = load("gpsjam.geojson")
    if gps:
        cells = [[f["properties"]["hex"], f["properties"]["pct"]] for f in gps["features"]]
        write(f"hist_gpsjam_{stamp}.json", {"t": iso, "date": gps.get("metadata", {}).get("date"), "cells": cells})

    cutoff = now - timedelta(hours=KEEP_HOURS)
    index = {"firms": [], "gpsjam": []}
    for name in sorted(os.listdir(OUT_DIR)):
        m = re.fullmatch(r"hist_(firms|gpsjam)_(\d{10})\.json", name)
        if not m:
            continue
        ts = datetime.strptime(m.group(2), "%Y%m%d%H").replace(tzinfo=timezone.utc)
        if ts < cutoff:
            os.remove(os.path.join(OUT_DIR, name))
        else:
            index[m.group(1)].append(m.group(2))
    write("hist_index.json", {"updated": iso, "keepHours": KEEP_HOURS, **index})
    print(f"History index: firms={len(index['firms'])} gpsjam={len(index['gpsjam'])}")


if __name__ == "__main__":
    main()
