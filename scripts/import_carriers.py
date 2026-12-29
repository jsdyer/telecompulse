"""Extract the public comparative rate panels from the FCC Table 7.4 workbook."""
import argparse
import csv
import io
import json
from pathlib import Path

from import_long_distance import CITIES, OUTPUT

TARGET = OUTPUT.with_name("carriers.csv")
TITLE = "TABLE 7.4-COMPARATIVE HISTORICAL RATES AT YEAR END, 1980 THROUGH 1994"


def normalize(sheets):
    out = io.StringIO()
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["route", "from", "to", "year", "line", "carrier", "day5", "day10",
                     "evening5", "evening10", "night5", "night10", "table_panel", "group"])
    if len(sheets) != 14:
        raise ValueError("Expected a control sheet plus thirteen panels")
    seen = set()
    for panel, sheet in enumerate(sheets[1:], 1):
        if sheet[0][0] != TITLE or len(sheet) != 72:
            raise ValueError(f"Unexpected title or length on panel {panel}")
        origin, start = CITIES[sheet[2][0].removeprefix("BETWEEN ").removesuffix(" AND")]
        for group, col in enumerate(range(1, len(sheet[3]), 7), 1):
            dest, end = CITIES[sheet[3][col]]
            if [sheet[4][i].strip() for i in (col, col+2, col+4)] != ["DAY", "EVENING", "NIGHT/WEEKEND"] or \
                    [cell.strip() for cell in sheet[5][col:col+6]] != ["FIVE", "TEN"] * 3:
                raise ValueError(f"Unexpected columns on panel {panel}, group {group}")
            rows = iter(sheet[6:])
            for year in range(1980, 1995):
                if next(rows) != [str(year)]:
                    raise ValueError(f"Missing year {year} on panel {panel}")
                for kind in (["BUS", "RES"] if year >= 1993 else [""]):
                    for carrier in ("AT&T", "MCI", "Sprint"):
                        row = next(rows)
                        key = (f"{origin}-{dest}", year, kind.lower() or "common", carrier)
                        if row[0].strip() != (carrier.upper() + " " + kind).strip() or key in seen:
                            raise ValueError(f"Incorrect or repeated row {key}")
                        seen.add(key)
                        values = []
                        for j in range(6):
                            value = row[col+j]
                            unavailable = j in (2, 3) and ((carrier == "MCI" and year == 1980)
                                                            or (carrier == "Sprint" and year <= 1981))
                            if unavailable and value is None:
                                values.append("")
                            elif unavailable or type(value) not in (int, float) or not 0 < value < 10 or \
                                    abs(value - round(value, 5)) > 1e-9:
                                raise ValueError(f"Unexpected value in {key}, column {j}")
                            else:
                                values.append(round(value, 5))
                        writer.writerow([key[0], start, end, *key[1:], *values, panel, group])
    if len(seen) != 33 * 17 * 3:
        raise ValueError("Incomplete set of comparative rates")
    return out.getvalue()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("table", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    data = normalize(json.loads(args.table.read_text(encoding="utf-8")))
    if args.check:
        if data != TARGET.read_text(encoding="utf-8"):
            raise SystemExit("Published rates differ from Table 7.4")
    else:
        TARGET.write_text(data, encoding="utf-8", newline="")
