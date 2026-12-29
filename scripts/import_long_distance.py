"""Normalize the FCC's Table 7.1 from a local JSON export of its Lotus workbook.

Use an array of worksheets containing rows of cells, including the macro sheet
at position zero. Only the thirteen public rate sheets are read. Never run macros.
"""
import argparse
import csv
import io
import json
from pathlib import Path
import re

OUTPUT = Path(__file__).resolve().parents[1] / "web/long-distance/rates.csv"
CITIES = {
    "NEW YORK CITY, NY": ("nyc", "New York City"),
    "SAN FRANCISCO AND LOS ANGELES, CA": ("sf-la", "San Francisco / Los Angeles"),
    "SAN FRANCISCO, CA": ("sf", "San Francisco"),
    "LOS ANGELES, CA": ("la", "Los Angeles"),
    "BOSTON, MA": ("bos", "Boston"),
    "CHICAGO, IL": ("chi", "Chicago"),
    "DETROIT, MI": ("det", "Detroit"),
    "PHILADELPHIA, PA": ("phi", "Philadelphia"),
    "DALLAS AND HOUSTON, TX": ("dal-hou", "Dallas / Houston"),
    "DALLAS, TX": ("dal", "Dallas"),
    "HOUSTON, TX": ("hou", "Houston"),
    "WASHINGTON, DC": ("dc", "Washington DC"),
}


def normalize(sheets):
    output = io.StringIO()
    writer = csv.writer(output, lineterminator="\n")
    writer.writerow(["route", "from", "to", "year", "line", "day5", "day10", "evening5",
                     "evening10", "night5", "night10", "table_panel", "group", "note"])
    if len(sheets) != 14:
        raise ValueError("Expected the control sheet and 13 panels of Table 7.1")
    seen = set()
    for panel, sheet in enumerate(sheets[1:], 1):
        if sheet[0][0] != "TABLE 7.1-AT&T HISTORICAL RATES AT YEAR END, 1950 THROUGH 1994":
            raise ValueError(f"Unexpected title on panel {panel}")
        source, origin = CITIES[sheet[2][0].removeprefix("BETWEEN ").removesuffix(" AND")]
        for group, i in enumerate((1, 8, 15), 1):
            if panel == 13 and group == 3:
                continue
            target, destination = CITIES[sheet[3][i]]
            if [sheet[4][j].strip() for j in [i, i+2, i+4]] != ["DAY", "EVENING", "NIGHT/WEEKEND"] or \
                    [word.strip() for word in sheet[5][i:i+6]] != ["FIVE", "TEN"]*3:
                raise ValueError(f"Unexpected rate columns on panel {panel}")
            for row in sheet[6:]:
                stamp = re.fullmatch(r"\s*(\d{4})(?: (BUS|RES))?(?: (\d+)/)?\s*", row[0])
                if not stamp:
                    raise ValueError(f"Unexpected label on panel {panel}")
                year, category, note = stamp.groups()
                year, line = int(year), (category or "common").lower()
                if category == "RES":
                    note = "27" if year == 1993 else "28"
                key = (f"{source}-{target}", year, line)
                if key in seen or year not in range(1950, 1995) or (year >= 1993) != bool(category):
                    raise ValueError(f"Unexpected row {key}")
                seen.add(key)
                values = row[i:i+6]
                if len(values) != 6:
                    raise ValueError(f"Missing rate column in {key}")
                for column, rate in enumerate(values):
                    if year < 1963 and column in (2, 3) and rate is None:
                        continue
                    if type(rate) not in (float, int) or not 0 < rate < 100 or abs(rate-round(rate,4)) > 1e-8:
                        raise ValueError(f"Unexpected value for {key} in column {column}")
                writer.writerow([key[0], origin, destination, year, line,
                                 *[round(v,4) if v is not None else "" for v in values], panel, group, note])
    if len(seen) != 38 * 47 or len({key[0] for key in seen}) != 38:
        raise ValueError("Missing routes or observations")
    return output.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("table", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    result = normalize(json.loads(args.table.read_text(encoding="utf-8")))
    if args.check:
        if result != OUTPUT.read_text(encoding="utf-8"):
            raise SystemExit("Table 7.1 differs from the published CSV")
    else:
        OUTPUT.write_text(result, encoding="utf-8", newline="")
