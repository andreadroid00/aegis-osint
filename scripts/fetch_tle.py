"""Download real TLEs (CelesTrak groups) into OUT_DIR/tle.txt. The API filters the satellites it needs.

No fictitious elements are ever written: on failure the previous file (if any) is left untouched.
"""
import os
import sys
import requests

OUT_DIR = os.environ.get("OUT_DIR", "data")
OUT_PATH = os.path.join(OUT_DIR, "tle.txt")
GROUPS = ["resource", "stations", "weather"]
UA = {"User-Agent": "AEGIS-OSINT/5.0 (+https://github.com/andreadroid00/aegis-osint)"}


def main():
    chunks = []
    for g in GROUPS:
        try:
            r = requests.get(f"https://celestrak.org/NORAD/elements/gp.php?GROUP={g}&FORMAT=tle", headers=UA, timeout=30)
            r.raise_for_status()
            if "\n1 " in r.text:
                chunks.append(r.text.strip())
        except Exception as e:  # noqa: BLE001
            print(f"CelesTrak group {g} failed: {e}", file=sys.stderr)
    if not chunks:
        print("No TLE downloaded; keeping previous file")
        return
    os.makedirs(OUT_DIR, exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(chunks) + "\n")
    print(f"Saved TLE groups: {len(chunks)}/{len(GROUPS)}")


if __name__ == "__main__":
    main()
