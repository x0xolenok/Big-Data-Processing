#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
generate_dataset.py
-------------------
Генерує CSV-файл паркувальних/дорожніх порушень Нью-Йорка, що ВІДТВОРЮЄ
реальну структуру та розподіли набору даних NYC Open Data
"Parking Violations Issued - Fiscal Year 2026" (ідентифікатор pvqr-7yc4,
14.28 млн записів станом на червень 2026).

Усі назви стовпців, коди порушень, описи, округи, служби-видавці, штати
реєстрації, марки та типи кузовів узяті з реальних агрегатів API
(https://data.cityofnewyork.us/resource/pvqr-7yc4.json), а частоти
пропорційні реальним.

Призначення: отримати локальний файл понад 1 000 000 рядків для практичних
робіт з Cassandra, MapReduce та OLAP без потреби завантажувати десятки ГБ.

Використання:
    python3 generate_dataset.py --rows 1100000 --out parking_violations_fy2026.csv
"""

import argparse
import datetime as dt
import numpy as np
import pandas as pd

# ----------------------------------------------------------------------------
# Реальні розподіли (значення -> вага), отримані з NYC Open Data API pvqr-7yc4
# ----------------------------------------------------------------------------

COUNTIES = {  # violation_county (реальні коди округів та їх кількість)
    "NY": 3331819, "QN": 2023586, "K": 1715431, "BK": 1688875,
    "Q": 1635237, "BX": 1611996, "MN": 891257, "ST": 452081,
}

# violation_code -> (опис, вага) — топ кодів за реальною кількістю
VIOLATIONS = {
    "36": ("PHTO SCHOOL ZN SPEED VIOLATION", 3624540),
    "21": ("21-No Parking (Street Cleaning)", 1610761),
    "38": ("38-Failure to Display Meter Receipt", 1139056),
    "14": ("14-No Standing", 848058),
    "7":  ("FAILURE TO STOP AT RED LIGHT", 736338),
    "5":  ("BUS LANE VIOLATION", 657423),
    "40": ("40-Fire Hydrant", 629617),
    "43": ("MTA CAMERA BUS STOP", 462905),
    "15": ("MTA CAMERA DOUBLE PARKING", 450107),
    "71": ("71-Insp. Sticker Expired (NYS)", 467972),
    "20": ("20-No Parking (Non-COM/Com Plate)", 544089),
    "31": ("31-No Stand (Com. Mtr. Zone)", 266245),
    "69": ("69-Failure to Display Parking Meter Receipt", 262865),
    "70": ("70-Reg. Sticker Expired (NYS)", 275673),
    "37": ("37-Expired Parking Meter", 209047),
    "12": ("MOBILE BUS LANE VIOLATION", 197996),
    "16": ("16-No Standing (Com Veh)", 206991),
    "19": ("19-No Standing (Bus Stop)", 177356),
    "46": ("46-Double Parking", 295025),
    "74": ("74-Missing/Improperly Displayed Plate", 191369),
    "84": ("84-Platform Lifts in Low Position", 93785),
    "17": ("17-No Standing (Exc. Auth. Veh.)", 102785),
    "50": ("50-Crosswalk", 79071),
    "47": ("47-Double Parking (Midtown Com Veh)", 61693),
    "10": ("10-No Stopping", 59104),
    "98": ("98-Obstructing Driveway", 60410),
    "48": ("48-Bike Lane", 41537),
    "51": ("51-Sidewalk", 51810),
    "53": ("53-Safety Zone", 39010),
    "78": ("78-Nighttime Parking on Residential Street", 47251),
    "42": ("42-Expired Meter (Com Zone)", 30312),
}

AGENCIES = {  # issuing_agency
    "T": 7320703,  # Traffic (DOT)
    "V": 5021588,  # DOT / photo enforcement
    "M": 1113007,  # Transit Authority
    "S": 511014,   # Dept. of Sanitation
    "P": 269850,   # Police Department
    "K": 11195,    # Parks Dept.
    "A": 4258,     # Port Authority
}

REG_STATES = {
    "NY": 10045454, "NJ": 1625930, "PA": 571457, "FL": 294198, "CT": 267338,
    "VA": 237021, "MA": 126286, "IN": 119798, "NC": 110544, "MD": 82655,
    "GA": 81142, "TX": 66275, "OH": 62599, "IL": 55555, "99": 47860,
    "CA": 45553, "ME": 45030, "AZ": 44858, "SC": 40535, "TN": 26876,
}

MAKES = {
    "TOYOT": 1688921, "HONDA": 1601536, "FORD": 1375684, "NISSA": 985568,
    "ME/BE": 771307, "CHEVR": 723857, "BMW": 701744, "JEEP": 607983,
    "HYUND": 505617, "FRUEH": 354487, "LEXUS": 334378, "KIA": 328935,
    "SUBAR": 315388, "MAZDA": 302354, "ACURA": 289620, "AUDI": 269570,
    "VOLKS": 259929, "DODGE": 231456, "RAM": 231079, "TESLA": 223489,
    "GMC": 202360, "INFIN": 190111, "ROVER": 162292, "ISUZU": 159116,
    "VOLVO": 136915, "CADIL": 128879, "CHRYS": 110786, "MITSU": 85475,
    "PORSC": 75612, "LINCO": 67486,
}

BODY_TYPES = {
    "SUBN": 6510859, "4DSD": 3014862, "VAN": 1248738, "PICK": 482379,
    "DELV": 472280, "SPOR": 413546, "SEDA": 248694, "SDN": 225998,
    "2DSD": 191562, "SW": 152203, "UT": 129067, "4D": 126636,
    "REFG": 90810, "TAXI": 77419, "TRAC": 69456, "MCY": 62016,
    "CONV": 53220, "UTIL": 47138,
}

PLATE_TYPES = {
    "PAS": 0.715, "COM": 0.130, "OMT": 0.050, "OMS": 0.020, "SRF": 0.020,
    "IRP": 0.015, "MOT": 0.010, "APP": 0.010, "TRC": 0.010, "ORG": 0.005,
    "PHS": 0.005,
}

COLORS = {
    "GY": 0.18, "WH": 0.17, "BK": 0.16, "GREY": 0.08, "BL": 0.09,
    "SILVE": 0.07, "RD": 0.06, "BLACK": 0.04, "WHITE": 0.04, "GR": 0.03,
    "BR": 0.02, "TN": 0.02, "GL": 0.015, "YW": 0.015, "OR": 0.01,
}

# Поліцейські дільниці (precinct) за округами — реалістичні діапазони
PRECINCTS = {
    "NY": [1, 5, 6, 7, 9, 10, 13, 14, 17, 18, 19, 20, 22, 23, 24, 25, 26, 28, 30, 32, 33, 34],
    "MN": [1, 5, 6, 7, 9, 10, 13, 14, 17, 18, 19, 20, 22, 23, 24, 25, 26, 28, 30, 32, 33, 34],
    "BX": [40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 52],
    "K":  [60, 61, 62, 63, 66, 67, 68, 69, 70, 71, 72, 73, 75, 76, 77, 78, 79, 81, 83, 84, 88, 90, 94],
    "BK": [60, 61, 62, 63, 66, 67, 68, 69, 70, 71, 72, 73, 75, 76, 77, 78, 79, 81, 83, 84, 88, 90, 94],
    "Q":  [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115],
    "QN": [100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115],
    "ST": [120, 121, 122, 123],
}

STREETS = [
    "BROADWAY", "5TH AVE", "3RD AVE", "MADISON AVE", "LEXINGTON AVE",
    "ST NICHOLAS AVE", "FLATBUSH AVE", "ATLANTIC AVE", "QUEENS BLVD",
    "NORTHERN BLVD", "GRAND CONCOURSE", "FORDHAM RD", "SOUTHERN BLVD",
    "VANDERBILT AVE", "FLATLANDS AVE", "MAIN ST", "ROOSEVELT AVE",
    "WEST ST", "CANAL ST", "DELANCEY ST", "HOUSTON ST", "BEDFORD AVE",
    "OCEAN AVE", "KINGS HWY", "HYLAN BLVD", "VICTORY BLVD", "AMSTERDAM AVE",
    "PARK AVE", "7TH AVE", "8TH AVE", "WYCKOFF AVE", "JEROME AVE",
]


def weighted_arrays(d):
    """Повертає (значення, нормовані ймовірності) зі словника значення->вага."""
    keys = np.array(list(d.keys()), dtype=object)
    w = np.array(list(d.values()), dtype=float)
    return keys, w / w.sum()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rows", type=int, default=1_100_000,
                    help="кількість рядків (за замовч. 1 100 000)")
    ap.add_argument("--out", default="parking_violations_fy2026.csv")
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    n = args.rows
    rng = np.random.default_rng(args.seed)

    # --- категоріальні стовпці (векторизована вибірка за реальними вагами) ---
    c_keys, c_p = weighted_arrays(COUNTIES)
    counties = rng.choice(c_keys, size=n, p=c_p)

    v_codes = np.array(list(VIOLATIONS.keys()), dtype=object)
    v_w = np.array([VIOLATIONS[k][1] for k in v_codes], dtype=float)
    v_w /= v_w.sum()
    v_idx = rng.choice(len(v_codes), size=n, p=v_w)
    violation_code = v_codes[v_idx]
    v_desc_lookup = np.array([VIOLATIONS[k][0] for k in v_codes], dtype=object)
    violation_description = v_desc_lookup[v_idx]

    a_keys, a_p = weighted_arrays(AGENCIES)
    agencies = rng.choice(a_keys, size=n, p=a_p)

    s_keys, s_p = weighted_arrays(REG_STATES)
    reg_states = rng.choice(s_keys, size=n, p=s_p)

    mk_keys, mk_p = weighted_arrays(MAKES)
    makes = rng.choice(mk_keys, size=n, p=mk_p)

    bt_keys, bt_p = weighted_arrays(BODY_TYPES)
    body_types = rng.choice(bt_keys, size=n, p=bt_p)

    pt_keys, pt_p = weighted_arrays(PLATE_TYPES)
    plate_types = rng.choice(pt_keys, size=n, p=pt_p)

    cl_keys, cl_p = weighted_arrays(COLORS)
    colors = rng.choice(cl_keys, size=n, p=cl_p)

    # --- дати в межах фінансового року 2026 (01.07.2025 – 30.06.2026) ---
    start = dt.date(2025, 7, 1)
    end = dt.date(2026, 6, 30)
    span = (end - start).days  # 364
    offs = rng.integers(0, span + 1, size=n)
    dates = [start + dt.timedelta(days=int(o)) for o in offs]
    issue_date = np.array([d.isoformat() for d in dates], dtype=object)
    issue_year = np.array([d.year for d in dates])
    issue_month = np.array([d.month for d in dates])
    issue_day = np.array([d.day for d in dates])

    # --- precinct залежно від округу ---
    precincts = np.empty(n, dtype=object)
    for cty in np.unique(counties):
        mask = counties == cty
        pool = np.array(PRECINCTS.get(str(cty), [0]))
        precincts[mask] = rng.choice(pool, size=int(mask.sum()))

    # --- рік авто, відстань від бордюру, час, вулиця ---
    vehicle_year = rng.integers(2005, 2027, size=n)
    feet_from_curb = np.where(rng.random(n) < 0.85, 0, rng.integers(0, 16, size=n))
    streets = rng.choice(np.array(STREETS, dtype=object), size=n)

    hours = rng.integers(0, 12, size=n)
    mins = rng.integers(0, 60, size=n)
    ampm = rng.choice(np.array(["A", "P"]), size=n, p=[0.45, 0.55])
    h12 = np.where(hours == 0, 12, hours)
    # час у форматі HHMM[A/P] — векторизовано
    h12s = np.char.zfill(h12.astype("U2"), 2)
    mins_s = np.char.zfill(mins.astype("U2"), 2)
    violation_time = np.char.add(np.char.add(h12s, mins_s), ampm.astype("U1"))

    # --- номер повістки (унікальний) та номерний знак (векторизована конкатенація) ---
    summons = np.arange(1_400_000_000, 1_400_000_000 + n, dtype=np.int64)
    alphabet = np.array(list("ABCDEFGHJKLMNPRSTUVWXYZ0123456789"), dtype="<U1")
    plate_chars = np.ascontiguousarray(rng.choice(alphabet, size=(n, 7)))
    plate_ids = plate_chars.view("<U7").reshape(-1)

    df = pd.DataFrame({
        "summons_number": summons,
        "plate_id": plate_ids,
        "registration_state": reg_states,
        "plate_type": plate_types,
        "issue_date": issue_date,
        "issue_year": issue_year,
        "issue_month": issue_month,
        "issue_day": issue_day,
        "violation_code": violation_code,
        "violation_description": violation_description,
        "vehicle_body_type": body_types,
        "vehicle_make": makes,
        "issuing_agency": agencies,
        "violation_county": counties,
        "violation_precinct": precincts,
        "issuer_precinct": precincts,
        "violation_time": violation_time,
        "street_name": streets,
        "vehicle_color": colors,
        "vehicle_year": vehicle_year,
        "feet_from_curb": feet_from_curb,
        "fiscal_year": 2026,
    })
    df.to_csv(args.out, index=False)
    print(f"OK: записано {n} рядків у {args.out}")


if __name__ == "__main__":
    main()
