import csv
import io
import json
import os
import requests

MAP_KEY = os.environ.get("FIRMS_MAP_KEY", "").strip()
OUT_DIR = os.environ.get("OUT_DIR", "data")
OUT_PATH = os.path.join(OUT_DIR, "firms.geojson")

PUBLIC_CSV_URLS = [
    "https://firms.modaps.eosdis.nasa.gov/data/active_fire/modis-c6.1/csv/MODIS_C6_1_Global_24h.csv",
    "https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv",
    "https://firms.modaps.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv",
]


def discover_hdx_urls():
    urls = []
    try:
        r = requests.get(
            "https://data.humdata.org/api/3/action/package_search?q=firms+active+fire&rows=5",
            timeout=20,
        )
        r.raise_for_status()
        results = r.json().get("result", {}).get("results", [])
        for pkg in results:
            for res in pkg.get("resources", []):
                u = res.get("url") or ""
                if ".csv" in u.lower():
                    urls.append(u)
    except Exception:
        pass
    return urls


def fetch_csv():
    headers = {"User-Agent": "AEGIS-OSINT/5.0 (+https://github.com/andreadroid00/aegis-osint)"}

    if MAP_KEY:
        try:
            url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_NOAA21_NRT/world/2"
            r = requests.get(url, headers=headers, timeout=45)
            r.raise_for_status()
            first = (r.text.splitlines() or [""])[0].lower()
            if "latitude" in first or "lat" in first:
                return r.text
        except Exception as e:
            print(f"FIRMS MAP_KEY fetch failed: {e}")

    for url in PUBLIC_CSV_URLS + discover_hdx_urls():
        try:
            r = requests.get(url, headers=headers, timeout=45)
            r.raise_for_status()
            first = (r.text.splitlines() or [""])[0].lower()
            if ("latitude" in first or "lat" in first) and ("frp" in first or "brightness" in first):
                print(f"Using feed: {url}")
                return r.text
        except Exception as e:
            print(f"Skipping {url}: {e}")

    return None


def main():
    raw_csv = fetch_csv()
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)

    if not raw_csv:
        print("No public FIRMS CSV reachable without API key.")
        if not os.path.exists(OUT_PATH):
            with open(OUT_PATH, "w", encoding="utf-8") as f:
                json.dump(
                    {"type": "FeatureCollection", "metadata": {"count": 0}, "features": []},
                    f,
                    separators=(",", ":"),
                )
        return

    reader = csv.DictReader(io.StringIO(raw_csv))
    features = []

    for row in reader:
        try:
            lat = float(row.get("latitude") or row.get("lat") or 0)
            lon = float(row.get("longitude") or row.get("lon") or 0)
            frp = float(row.get("frp") or 0)
        except ValueError:
            continue

        if lat == 0 and lon == 0:
            continue

        conf = str(row.get("confidence") or "").lower()
        if frp < 15.0 and conf not in ("h", "high"):
            continue

        acq_date = row.get("acq_date", "")
        acq_time = str(row.get("acq_time", "")).zfill(4)
        time_fmt = f"{acq_time[:2]}:{acq_time[2:]} UTC" if len(acq_time) == 4 else ""
        daynight = row.get("daynight", "")
        sat = row.get("satellite") or row.get("version") or "FIRMS"

        severity = "extreme" if frp >= 100 else ("high" if frp >= 35 else "mod")
        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [round(lon, 4), round(lat, 4)]},
            "properties": {
                "frp": round(frp, 1),
                "conf": conf or "n/a",
                "date": acq_date,
                "time": time_fmt,
                "dn": daynight,
                "sat": sat,
                "sev": severity,
            },
        })

    features.sort(key=lambda f: f["properties"]["frp"], reverse=True)
    features = features[:3500]

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {"type": "FeatureCollection", "metadata": {"count": len(features)}, "features": features},
            f,
            separators=(",", ":"),
        )

    print(f"Saved {len(features)} NASA FIRMS thermal anomalies to {OUT_PATH}")


if __name__ == "__main__":
    main()
