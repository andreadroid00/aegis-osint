import csv
import io
import json
import os
import requests

# Puoi passare FIRMS_MAP_KEY come secret in GitHub Actions (opzionale: se assente usa dataset pubblico HDX)
MAP_KEY = os.environ.get("FIRMS_MAP_KEY", "").strip()
HDX_URL = "https://data.humdata.org/dataset/nasa-firms-active-fire-global-viirs/resource/download/viirs-noaa21-c2-global-24h.csv"
OUT_PATH = "data/firms.geojson"


def fetch_csv():
    if MAP_KEY:
        # Ultimi 2 giorni globali VIIRS NOAA-21 NRT
        url = f"https://firms.modaps.eosdis.nasa.gov/api/area/csv/{MAP_KEY}/VIIRS_NOAA21_NRT/world/2"
        r = requests.get(url, timeout=45)
        r.raise_for_status()
        return r.text

    r = requests.get(HDX_URL, timeout=60)
    r.raise_for_status()
    return r.text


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
        # Tiene anomalie con almeno potenza termica minima (15 MW) o alta confidenza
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

    # Limita ai 3500 punti più intensi per mantenere la mappa scattante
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
