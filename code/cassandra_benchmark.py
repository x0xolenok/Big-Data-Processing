#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
cassandra_benchmark.py
----------------------
Вимірює час виконання агрегатного запиту до Cassandra, ЕКВІВАЛЕНТНОГО
алгоритму MapReduce (групування за (county, year, month, day)).

Запускається на боці користувача проти Cassandra, піднятої у Docker:
    docker run --name cassandra-db -p 9042:9042 -d cassandra:latest
    docker cp parking_violations_fy2026.csv cassandra-db:/parking_violations_fy2026.csv
    docker exec -it cassandra-db cqlsh -f /cassandra_setup.cql   # створення+COPY

Потім:
    pip install cassandra-driver
    python3 cassandra_benchmark.py

Скрипт виконує запит 5 разів і друкує середній/мін/макс час, як у звіті.
"""
import time
from cassandra.cluster import Cluster

QUERY = """
SELECT violation_county, issue_year, issue_month, issue_day,
       COUNT(*) AS violations,
       AVG(vehicle_year) AS avg_vehicle_year,
       AVG(feet_from_curb) AS avg_feet_from_curb
FROM violations_by_county_day
GROUP BY violation_county, issue_year, issue_month, issue_day;
"""


def main():
    cluster = Cluster(["127.0.0.1"], port=9042)
    session = cluster.connect("nyc_parking")
    session.default_timeout = 120

    runs = 5
    times = []
    n_groups = 0
    for i in range(runs):
        t0 = time.time()
        rows = list(session.execute(QUERY))
        dt = time.time() - t0
        times.append(dt)
        n_groups = len(rows)
        print(f"Run {i + 1}: {dt:.4f} s")

    avg = sum(times) / len(times)
    print("\nExecution statistics:")
    print(f"Average time: {avg:.4f} s")
    print(f"Min time: {min(times):.4f} s")
    print(f"Max time: {max(times):.4f} s")
    print(f"Number of groups: {n_groups}")

    cluster.shutdown()


if __name__ == "__main__":
    main()
