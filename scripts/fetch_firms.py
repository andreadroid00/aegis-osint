import csv
import io
import json
import os
import requests

MAP_KEY = os.environ.get("FIRMS_MAP_KEY", "").strip()
OUT_PATH = "data/firms.geojson"

FALLBACK_URLS = [
    "https://data.humdata.org/dataset/nasa-firms-active-fire-global-viirs/resource/download/viirs-noaa21-c2-global-24h.csv",
    "https://data.humdata.org/dataset/nasa-firms-active-fire-global-viirs/resource/download/viirs-snpp-c2-global-24h.csv",
    "https://firms.modaps.eosdis.nasa.gov/data/active_fire/noaa-20-viirs-c2/csv/J1_VIIRS_C2_Global_24h.csv",
    "https://firms.modaps.eosdis.eosdis.nasa.gov/data/active_fire/suomi-npp-viirs-c2/csv/SUOMI_VIIRS_C2_Global_24h.csv"
]


def discover_hdx_csv_urls():
    urls = []
    try:
        r = requests.get(
            "https://data.humdata.org/api/3/action/package_show?id=nasa-firms-active-fire-global-viirs",
            timeout=20
        )
        r.raise_for_status()
        pkg = r.json().get("result", {})
        for res in pkg.get("resources", []):
            dl = res.get("url") or res.get("download_url") or ""
            fmt = (res.get("format") or "").upper()
            if dl.lower().endswith(".csv") or fmt == "CSV":
                urls.append(dl)
    except Exception:
        pass
    return urls


def fetch_csv():
    headers = {"User-Agent": "AEGIS-OSINT/3.4"}

    if MAP_KEY:
        url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_NOAA21_NRT/world/2"
        r = requests.get(url, headers=headers, timeout=45)
        r.raise_for_status()
        if "latitude" in r.text.splitlines()[0].lower():
            return r.text

    candidates = discover_hdx_csv_urls() + FALLBACK_URLS
    last_err = None
    for url in candidates:
        try:
            r = requests.get(url, headers=headers, timeout=60)
            r.raise_for_status()
            first_line = (r.text.splitlines() or [""])[0].lower()
            if "latitude" in first_line or "lat" in first_line:
                return r.text
        except Exception as e:
            last_err = e

    raise RuntimeError(f"Nessun feed FIRMS CSV disponibile. Ultimo errore: {last_err}")


def main():
    raw_csv = fetch_csv()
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
        sat = row.get("satellite") or row.get("version") or "VIIRS"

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
                "sev": severity
            }
        })

    features.sort(key=lambda f: f["properties"]["frp"], reverse=True)
    features = features[:3500]

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {"type": "FeatureCollection", "metadata": {"count": len(features)}, "features": features},
            f,
            separators=(",", ":")
        )

    print(f"Saved {len(features)} NASA FIRMS thermal anomalies to {OUT_PATH}")


if __name__ == "__main__":
    main()
