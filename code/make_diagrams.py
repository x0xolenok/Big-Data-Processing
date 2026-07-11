#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Будує діаграми для звітів: зіркова схема OLAP та структура первинного
ключа Cassandra. Зберігає PNG у поточну теку."""
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch

BLUE = "#2E5C8A"
LIGHT = "#EAF1F8"
FACT = "#C0392B"
FACT_LIGHT = "#FBE9E7"
EDGE = "#7F8C8D"


def box(ax, x, y, w, h, title, fields, header_color, body_color):
    # тіло
    ax.add_patch(FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.01,rounding_size=0.04",
                                linewidth=1.2, edgecolor=BLUE, facecolor=body_color, zorder=3))
    # шапка
    hh = 0.34
    ax.add_patch(FancyBboxPatch((x, y + h - hh), w, hh, boxstyle="round,pad=0.01,rounding_size=0.04",
                                linewidth=1.2, edgecolor=header_color, facecolor=header_color, zorder=4))
    ax.text(x + w / 2, y + h - hh / 2, title, ha="center", va="center",
            color="white", fontsize=10.5, fontweight="bold", zorder=5)
    for i, f in enumerate(fields):
        weight = "bold" if f.startswith("PK") or f.startswith("FK") or f.startswith("►") else "normal"
        ax.text(x + 0.12, y + h - hh - 0.28 - i * 0.26, f, ha="left", va="center",
                fontsize=8.6, color="#222", fontweight=weight, zorder=5)


def center(x, y, w, h):
    return (x + w / 2, y + h / 2)


# ---------------- 1. Зіркова схема OLAP ----------------
fig, ax = plt.subplots(figsize=(12.4, 8.4))
ax.set_xlim(0, 12.4); ax.set_ylim(0, 8.4); ax.axis("off")

fw, fh = 2.7, 2.5
fx, fy = (12.4 - fw) / 2, (8.4 - fh) / 2
fact_fields = ["PK fact_id", "FK date_id", "FK location_id", "FK violation_id",
               "FK vehicle_id", "FK agency_id", "► violations_count", "► vehicle_age"]
fc = center(fx, fy, fw, fh)

dims = [
    # (x, y, w, h, title, fields)
    (0.5, 5.7, 3.0, 2.4, "Dim_Date",
     ["PK date_id", "full_date", "year", "quarter", "month", "day_of_week"]),
    (8.9, 5.7, 3.0, 2.4, "Dim_Location",
     ["PK location_id", "borough", "county_code", "precinct", "street_name"]),
    (0.5, 0.3, 3.0, 2.4, "Dim_Vehicle",
     ["PK vehicle_id", "make", "body_type", "color", "model_year"]),
    (8.9, 0.3, 3.0, 2.4, "Dim_Violation",
     ["PK violation_id", "violation_code", "description", "category"]),
    (4.85, 7.0, 2.7, 1.3, "Dim_Agency",
     ["PK agency_id", "agency_code", "agency_name"]),
]

# лінії «факт-вимір»
for (x, y, w, h, t, fl) in dims:
    dc = center(x, y, w, h)
    ax.plot([fc[0], dc[0]], [fc[1], dc[1]], color=EDGE, linewidth=1.3, zorder=1)

for (x, y, w, h, t, fl) in dims:
    box(ax, x, y, w, h, t, fl, BLUE, LIGHT)
box(ax, fx, fy, fw, fh, "Fact_Violations", fact_fields, FACT, FACT_LIGHT)

ax.set_title("Зіркова схема (Star Schema) OLAP-сховища — NYC Parking Violations",
             fontsize=13, fontweight="bold", color="#1B2631", pad=8)
plt.tight_layout()
plt.savefig("olap_star_schema.png", dpi=150, bbox_inches="tight")
plt.close()

# ---------------- 2. Структура первинного ключа Cassandra ----------------
fig, ax = plt.subplots(figsize=(12.4, 4.2))
ax.set_xlim(0, 12.4); ax.set_ylim(0, 4.2); ax.axis("off")

# Partition key
ax.add_patch(FancyBboxPatch((0.3, 1.5), 5.6, 1.7, boxstyle="round,pad=0.02,rounding_size=0.05",
                            linewidth=1.6, edgecolor=FACT, facecolor=FACT_LIGHT, zorder=2))
ax.text(3.1, 2.95, "PARTITION KEY", ha="center", fontsize=11.5, fontweight="bold", color=FACT)
ax.text(3.1, 2.45, "(violation_county, issue_year,", ha="center", fontsize=10.5, family="monospace")
ax.text(3.1, 2.10, "issue_month, issue_day)", ha="center", fontsize=10.5, family="monospace")
ax.text(3.1, 1.70, "→ розміщення партиції на вузлах", ha="center", fontsize=8.6, color="#555", style="italic")

# Clustering columns
ax.add_patch(FancyBboxPatch((6.5, 1.5), 5.6, 1.7, boxstyle="round,pad=0.02,rounding_size=0.05",
                            linewidth=1.6, edgecolor=BLUE, facecolor=LIGHT, zorder=2))
ax.text(9.3, 2.95, "CLUSTERING COLUMNS", ha="center", fontsize=11.5, fontweight="bold", color=BLUE)
ax.text(9.3, 2.45, "issuing_agency, violation_code,", ha="center", fontsize=10.5, family="monospace")
ax.text(9.3, 2.10, "summons_number", ha="center", fontsize=10.5, family="monospace")
ax.text(9.3, 1.70, "→ порядок сортування у партиції", ha="center", fontsize=8.6, color="#555", style="italic")

ax.annotate("", xy=(6.5, 2.35), xytext=(5.9, 2.35),
            arrowprops=dict(arrowstyle="-|>", color="#444", lw=1.6))
ax.text(6.2, 2.55, "+", ha="center", fontsize=15, fontweight="bold")

ax.text(6.2, 0.7, "PRIMARY KEY ((violation_county, issue_year, issue_month, issue_day), "
                  "issuing_agency, violation_code, summons_number)",
        ha="center", fontsize=8.8, family="monospace", color="#1B2631")

ax.set_title("Структура складеного первинного ключа таблиці violations_by_county_day",
             fontsize=12.5, fontweight="bold", color="#1B2631", pad=6)
plt.tight_layout()
plt.savefig("cassandra_key.png", dpi=150, bbox_inches="tight")
plt.close()

print("OK: olap_star_schema.png, cassandra_key.png")
