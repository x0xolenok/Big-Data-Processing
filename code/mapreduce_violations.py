#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
mapreduce_violations.py
-----------------------
Реалізація алгоритму MapReduce мовою Python для агрегації набору даних
паркувальних порушень Нью-Йорка (NYC pvqr-7yc4).

Алгоритм стискає та агрегує дані з групуванням за ключем:
    (violation_county, issue_year, issue_month, issue_day)

і обчислює такі показники:
  * кількість порушень,
  * середній «вік» транспортного засобу (issue_year - vehicle_year),
  * середню відстань від бордюру (feet_from_curb).

Map-функція зчитує кожен рядок CSV і формує пару ключ–значення.
Reduce-функція об’єднує значення кожного ключа та обчислює підсумки.
Алгоритм запускається 5 разів; обчислюється середній час виконання.
"""
import csv
import time
from collections import defaultdict

FILE_PATH = "../data/parking_violations_fy2026.csv"


def safe_int_or_none(value):
    if value is None or value == "":
        return None
    try:
        return int(float(value))
    except ValueError:
        return None


def map_function(row):
    """Map: рядок -> (ключ, значення)."""
    county = row["violation_county"]
    year = safe_int_or_none(row["issue_year"])
    month = safe_int_or_none(row["issue_month"])
    day = safe_int_or_none(row["issue_day"])

    vehicle_year = safe_int_or_none(row["vehicle_year"])
    feet = safe_int_or_none(row["feet_from_curb"])

    age = (year - vehicle_year) if (year is not None and vehicle_year) else None

    key = (county, year, month, day)
    value = (
        1,                                  # лічильник порушень
        age if age is not None else 0,      # сума «віку» авто
        1 if age is not None else 0,        # к-ть валідних значень віку
        feet if feet is not None else 0,    # сума відстані від бордюру
        1 if feet is not None else 0,       # к-ть валідних значень відстані
    )
    return key, value


def reduce_function(values):
    """Reduce: список значень одного ключа -> агрегати."""
    total_count = 0
    total_age = 0
    age_count = 0
    total_feet = 0
    feet_count = 0
    for v in values:
        total_count += v[0]
        total_age += v[1]
        age_count += v[2]
        total_feet += v[3]
        feet_count += v[4]

    avg_age = total_age / age_count if age_count > 0 else 0
    avg_feet = total_feet / feet_count if feet_count > 0 else 0
    return {
        "count": total_count,
        "avg_vehicle_age": avg_age,
        "avg_feet_from_curb": avg_feet,
    }


def run_mapreduce(file_path):
    start_time = time.time()
    mapped_data = defaultdict(list)
    with open(file_path, newline="", encoding="utf-8") as csvfile:
        reader = csv.DictReader(csvfile)
        for row in reader:
            key, value = map_function(row)
            mapped_data[key].append(value)

    reduced_results = {}
    for key, values in mapped_data.items():
        reduced_results[key] = reduce_function(values)

    end_time = time.time()
    return reduced_results, end_time - start_time


if __name__ == "__main__":
    runs = 5
    times = []
    final_results = None
    for i in range(runs):
        results, execution_time = run_mapreduce(FILE_PATH)
        times.append(execution_time)
        final_results = results
        print(f"Run {i + 1}: {execution_time:.4f} s")

    average_time = sum(times) / len(times)
    print("\nExecution statistics:")
    print(f"Average time: {average_time:.4f} s")
    print(f"Min time: {min(times):.4f} s")
    print(f"Max time: {max(times):.4f} s")
    print(f"Number of groups: {len(final_results)}")

    print("\nFirst 5 grouped results:")
    for i, (key, result) in enumerate(final_results.items()):
        if i == 5:
            break
        print(f"\nGroup: {key}")
        print(f"  Count of violations: {result['count']}")
        print(f"  Average vehicle age: {result['avg_vehicle_age']:.2f}")
        print(f"  Average feet from curb: {result['avg_feet_from_curb']:.2f}")
