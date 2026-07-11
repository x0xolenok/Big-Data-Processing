#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Обчислює точні результати запитів (Cassandra) та агрегати (OLAP),
які наводяться у звітах. Результати зберігає у results_for_reports.txt."""
import json
import pandas as pd

CSV = "../data/parking_violations_fy2026.csv"
OUT = "results_for_reports.txt"

df = pd.read_csv(CSV, dtype={"violation_code": int})
lines = []


def p(s=""):
    print(s)
    lines.append(str(s))


COLS = ["summons_number", "issuing_agency", "violation_code",
        "violation_description", "vehicle_make", "vehicle_body_type",
        "vehicle_color", "violation_time", "violation_precinct"]

p("ЗАГАЛЬНЕ")
p(f"  Усього рядків: {len(df):,}")
p(f"  Округів (унікальних): {df['violation_county'].nunique()} -> {sorted(df['violation_county'].unique())}")
p(f"  Діапазон дат: {df['issue_date'].min()} .. {df['issue_date'].max()}")
p(f"  Унікальних summons_number: {df['summons_number'].nunique():,}")
p("")

# ----- Cassandra: партиція (county=NY, 2025-08-13) -----
CTY, Y, M, D = "NY", 2025, 8, 13
part = df[(df.violation_county == CTY) & (df.issue_year == Y) &
          (df.issue_month == M) & (df.issue_day == D)]
p(f"CASSANDRA — партиція ('{CTY}', {Y}, {M}, {D})")
p(f"  [Запит 1] весь partition key -> рядків: {len(part)}")
p("  перші рядки:")
p(part.sort_values(["issuing_agency", "violation_code", "summons_number"])[COLS].head(10).to_string(index=False))
p("")

q2 = part[part.issuing_agency == "T"]
p(f"  [Запит 2] + issuing_agency='T' -> рядків: {len(q2)}")
p(q2.sort_values(["violation_code", "summons_number"])[COLS].head(10).to_string(index=False))
p("")

q3 = q2[(q2.violation_code >= 14) & (q2.violation_code <= 40)]
p(f"  [Запит 3] + issuing_agency='T' AND violation_code 14..40 -> рядків: {len(q3)}")
p(q3.sort_values(["violation_code", "summons_number"])[COLS].head(10).to_string(index=False))
p("")

p("  [Додатковий запит] GROUP BY issuing_agency у межах партиції:")
g = part.groupby("issuing_agency").size().sort_values(ascending=False)
p(g.to_string())
p("")

# ----- OLAP -----
p("OLAP — агрегати куба")
cur_year = 2026
df["vehicle_age"] = cur_year - df["vehicle_year"]

p("  [Q1 drill-down] кількість порушень по місяцях (увесь FY2026):")
order = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6]
mon = df.groupby(["issue_year", "issue_month"]).size()
for (yy, mm) in [(2025, m) for m in [7, 8, 9, 10, 11, 12]] + [(2026, m) for m in [1, 2, 3, 4, 5, 6]]:
    p(f"    {yy}-{mm:02d}: {int(mon.get((yy, mm), 0)):,}")
p("")

p("  [Q2 slice] county='NY' — кількість порушень за типом (топ-12):")
sl = (df[df.violation_county == "NY"]
      .groupby(["violation_code", "violation_description"]).size()
      .sort_values(ascending=False).head(12))
for (code, desc), c in sl.items():
    p(f"    {code:>3}  {desc:<48} {int(c):,}")
p("")

p("  [Q3 dice] агенції {T,S} x округи {NY,BX,K} — кількість порушень:")
dice = (df[df.issuing_agency.isin(["T", "S"]) & df.violation_county.isin(["NY", "BX", "K"])]
        .groupby(["issuing_agency", "violation_county"]).size().unstack(fill_value=0))
p(dice.to_string())
p("")

p("  Загальні міри для контексту:")
p(f"    Усього порушень (міра COUNT): {len(df):,}")
p(f"    Середній 'вік' авто (issue_year - vehicle_year): {df['vehicle_age'].mean():.2f}")
p(f"    Топ-округ за кількістю: {df['violation_county'].value_counts().idxmax()} "
  f"({df['violation_county'].value_counts().max():,})")

with open(OUT, "w", encoding="utf-8") as f:
    f.write("\n".join(lines))

# машиночитані ключові числа
key = {
    "total_rows": int(len(df)),
    "part_q1": int(len(part)), "part_q2": int(len(q2)), "part_q3": int(len(q3)),
    "county": CTY, "y": Y, "m": M, "d": D,
}
with open("key_numbers.json", "w", encoding="utf-8") as f:
    json.dump(key, f, ensure_ascii=False, indent=2)
print("\nЗбережено:", OUT, "та key_numbers.json")
