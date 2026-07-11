#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
download_nyc_data.py
--------------------
Завантажує РЕАЛЬНІ дані набору "Parking Violations Issued - Fiscal Year 2026"
(NYC Open Data, ідентифікатор pvqr-7yc4) через Socrata API посторінково та
зберігає у CSV з тим самим набором стовпців, що й generate_dataset.py
(включно з похідними issue_year / issue_month / issue_day).

Отриманий файл можна напряму вантажити в Cassandra (COPY) і подавати в
MapReduce-скрипт.

Приклади:
    python3 download_nyc_data.py --rows 1100000 --out parking_violations_fy2026.csv
    python3 download_nyc_data.py --rows 2000000 --app-token <TOKEN> --out big.csv

Примітка: без app-token діють ліміти швидкості. Безкоштовний токен:
https://data.cityofnewyork.us/profile/edit/developer_settings
"""
import argparse
import csv
import sys
import time
import requests

ENDPOINT = "https://data.cityofnewyork.us/resource/pvqr-7yc4.json"

SRC_COLS = [
    "summons_number", "plate_id", "registration_state", "plate_type",
    "issue_date", "violation_code", "violation_description",
    "vehicle_body_type", "vehicle_make", "issuing_agency",
    "violation_precinct", "issuer_precinct", "violation_time",
    "street_name", "vehicle_color", "vehicle_year", "feet_from_curb",
    "fiscal_year",
]

OUT_HEADER = [
    "summons_number", "plate_id", "registration_state", "plate_type",
    "issue_date", "issue_year", "issue_month", "issue_day",
    "violation_code", "violation_description", "vehicle_body_type",
    "vehicle_make", "issuing_agency", "violation_county",
    "violation_precinct", "issuer_precinct", "violation_time",
    "street_name", "vehicle_color", "vehicle_year", "feet_from_curb",
    "fiscal_year",
]


def parse_date_parts(iso):
    # формат "2025-08-13T00:00:00.000"
    try:
        d = iso[:10].split("-")
        return d[0], d[1], d[2]
    except Exception:
        return "", "", ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rows", type=int, default=1_100_000)
    ap.add_argument("--out", default="parking_violations_fy2026.csv")
    ap.add_argument("--app-token", default=None)
    ap.add_argument("--page", type=int, default=50000)
    args = ap.parse_args()

    headers = {"X-App-Token": args.app_token} if args.app_token else {}
    select = ",".join(SRC_COLS + ["violation_county"])

    got = 0
    t0 = time.time()
    with open(args.out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(OUT_HEADER)
        offset = 0
        while got < args.rows:
            limit = min(args.page, args.rows - got)
            params = {
                "$select": select,
                "$where": "issue_date between '2025-07-01T00:00:00' and '2026-06-30T23:59:59'",
                "$order": "summons_number",
                "$limit": limit,
                "$offset": offset,
            }
            r = requests.get(ENDPOINT, params=params, headers=headers, timeout=120)
            r.raise_for_status()
            batch = r.json()
            if not batch:
                print("Дані вичерпано на сервері.")
                break
            for row in batch:
                yy, mm, dd = parse_date_parts(row.get("issue_date", ""))
                w.writerow([
                    row.get("summons_number", ""), row.get("plate_id", ""),
                    row.get("registration_state", ""), row.get("plate_type", ""),
                    row.get("issue_date", "")[:10], yy, mm, dd,
                    row.get("violation_code", ""), row.get("violation_description", ""),
                    row.get("vehicle_body_type", ""), row.get("vehicle_make", ""),
                    row.get("issuing_agency", ""), row.get("violation_county", ""),
                    row.get("violation_precinct", ""), row.get("issuer_precinct", ""),
                    row.get("violation_time", ""), row.get("street_name", ""),
                    row.get("vehicle_color", ""), row.get("vehicle_year", ""),
                    row.get("feet_from_curb", ""), row.get("fiscal_year", ""),
                ])
            got += len(batch)
            offset += len(batch)
            print(f"  завантажено {got:,} рядків...", file=sys.stderr)

    print(f"OK: {got:,} рядків -> {args.out} за {time.time()-t0:.1f} с")


if __name__ == "__main__":
    main()
