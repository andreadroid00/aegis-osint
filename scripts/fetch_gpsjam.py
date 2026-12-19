import csv
import io
import json
import os
import re
from datetime import datetime, timedelta, timezone
import requests
import h3

MANIFEST_URL = "https://gpsjam.org/data/manifest.csv"
OUT_DIR = os.environ.get("OUT_DIR", "data")
OUT_PATH = os.path.join(OUT_DIR, "gpsjam.geojson")


def get_latest_date():
    try:
        r = requests.get(MANIFEST_URL, timeout=15)
        r.raise_for_status()
        dates = re.findall(r"\b(\d{4}-\d{2}-\d{2})\b", r.text)
        if dates:
            return sorted(set(dates))[-1]
    except Exception:
        pass
    # Fallback: ieri in UTC
    return (datetime.now(timezone.utc) - timedelta(days=1)).strftime("%Y-%m-%d")


def hex_to_polygon(hex_id):
    # Compatibile con h3 v4 (cell_to_boundary) e v3 (h3_to_geo_boundary)
    if hasattr(h3, "cell_to_boundary"):
        boundary = h3.cell_to_boundary(hex_id)
    else:
        boundary = h3.h3_to_geo_boundary(hex_id)

    coords = [[round(lon, 4), round(lat, 4)] for lat, lon in boundary]
    lons = [c[0] for c in coords]
    # Evita artefatti grafici sugli esagoni che attraversano l'antimeridiano
    if max(lons) - min(lons) > 180:
        return None
    coords.append(coords[0])
    return [coords]


def main():
    date_str = get_latest_date()
    csv_url = f"https://gpsjam.org/data/{date_str}-h3_4.csv"
    print(f"Fetching GPSJam data for {date_str}: {csv_url}")

    r = requests.get(csv_url, timeout=30)
    r.raise_for_status()

    reader = csv.DictReader(io.StringIO(r.text))
    features = []

    for row in reader:
        hex_id = (row.get("hex") or "").strip()
        if not hex_id:
            continue
        try:
            good = int(row.get("count_good_aircraft", 0))
            bad = int(row.get("count_bad_aircraft", 0))
        except ValueError:
            continue

        total = good + bad
        if bad == 0 or total == 0:
            continue

        pct = (bad / total) * 100.0
        # Filtra il rumore di fondo (< 2%): tiene solo interferenze medie e alte
        if pct < 2.0:
            continue

        poly = hex_to_polygon(hex_id)
        if not poly:
            continue

        level = "high" if pct >= 10.0 else "medium"
        features.append({
            "type": "Feature",
            "geometry": {"type": "Polygon", "coordinates": poly},
            "properties": {
                "hex": hex_id,
                "date": date_str,
                "good": good,
                "bad": bad,
                "pct": round(pct, 1),
                "level": level
            }
        })

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    geojson = {
        "type": "FeatureCollection",
        "metadata": {"date": date_str, "count": len(features)},
        "features": features
    }

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(geojson, f, separators=(",", ":"))

    print(f"Saved {len(features)} interference zones to {OUT_PATH}")


if __name__ == "__main__":
    main()
