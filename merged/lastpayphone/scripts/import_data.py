"""Reproduce this edition from verified sources. Only network checks use --fetch."""

import argparse, csv, hashlib, io, json, re, urllib.request, zipfile
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "scripts/edition.json").read_text())
ARCHIVE = ROOT / "archive" / CONFIG["checked"]


def rows(blob):
    return list(csv.reader(io.StringIO(blob.decode("cp1252"))))


def ensure(condition):
    if not condition:
        raise ValueError(
            "Unexpected source coverage, field or control total. Review before publication."
        )


def authenticate(blob, source):
    if hashlib.sha256(blob).hexdigest() != source["sha256"]:
        raise ValueError("Changed source " + source["file"] + " requires a new edition")
    return blob


def read_inputs(fetch):
    parts = []
    for src in CONFIG["sources"]:
        if fetch:
            with urllib.request.urlopen(
                urllib.request.Request(
                    src["url"],
                    headers={
                        "User-Agent": "Mozilla/5.0 (compatible; CoolCode.ca public data check)"
                    },
                ),
                timeout=75,
            ) as response:
                content = response.read()
        else:
            content = (ARCHIVE / src["file"]).read_bytes()
        parts.append(authenticate(content, src))
    return parts


def transform(parts):
    labels = [
        "Number of payphones",
        "Number of payphones per 1,000 households",
        "Coin-operated payphones as a percentage of total payphones",
        "Percentage of payphones equipped with Teletype capability",
        "Annual revenue per payphone ($)",
        "Total revenues ($ million)",
    ]
    years = list(range(2013, 2026))
    fields = {}
    with zipfile.ZipFile(io.BytesIO(parts[0])) as z:
        for name in z.namelist():
            table = rows(z.read(name))
            if not any(
                "Large incumbent" in str(r) and "payphone" in str(r) for r in table[:3]
            ):
                continue
            yr = next(r for r in table if r[0] == "Metric")
            index = {int(v): i for i, v in enumerate(yr) if v.isdigit()}
            ensure(sorted(index) == years)
            for r in table:
                if r[0] in labels:
                    ensure(r[0] not in fields)
                    fields[r[0]] = [
                        float(r[index[y]].replace(",", "").replace("%", ""))
                        for y in years
                    ]
    data = [[y, *values] for y, *values in zip(years, *[fields[k] for k in labels])]
    for row in data:
        ensure(
            row[1].is_integer() and row[1] > 0 and all(0 <= n <= 100 for n in row[3:5])
        )
        row[1] = int(row[1])
    ensure(data[0][1] == 84870 and data[-1][1] == 13429 and data[-1][-2] == 96.91)
    return [
        [
            "year",
            "count",
            "per_1000_households",
            "coin_pct",
            "tty_pct",
            "annual_CAD_per_phone",
            "total_million_CAD",
        ],
        *data,
    ]


def generate(parts):
    data = transform(parts)
    ensure(len(data) > 1 and all(len(r) == len(data[0]) for r in data))
    rates = [Decimal(str(r[2])) * 10 for r in data[1:]]
    ensure(all(n == int(n) and n >= 0 for n in rates))
    marks = CONFIG["thresholds"]
    ensure(type(CONFIG["interval_ms"]) is int and CONFIG["interval_ms"] >= 300)
    ensure(marks and len(set(marks)) == len(marks))
    ensure(all(type(m) is int and min(rates) < m <= rates[0] for m in marks))
    dest = io.StringIO()
    csv.writer(dest, lineterminator="\n").writerows(data)
    series = {
        "fields": data[0],
        "rows": data[1:],
        "checked": CONFIG["checked"],
        "presets": CONFIG["presets"],
        "thresholds": CONFIG["thresholds"],
        "interval_ms": CONFIG["interval_ms"],
    }
    return {
        "series.json": json.dumps(series, ensure_ascii=False, separators=(",", ":"))
        + "\n",
        "series.csv": dest.getvalue(),
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    cli.add_argument("--fetch", action="store_true")
    args = cli.parse_args()
    exports = generate(read_inputs(args.fetch))
    for name, body in exports.items():
        path = ROOT / "web" / name
        if args.check:
            ensure(path.read_text() == body)
        else:
            temp = path.with_suffix(".tmp")
            temp.write_text(body)
            temp.replace(path)
    print(
        "Verified",
        CONFIG["period"],
        len(json.loads(exports["series.json"])["rows"]),
        "records",
    )


if __name__ == "__main__":
    main()
