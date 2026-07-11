<<<<<<< HEAD
# Практичні роботи: Cassandra · MapReduce · OLAP
### Дисципліна «Моделі та методи обробки великих даних»

Усі три роботи виконано на одному наборі даних — **NYC Open Data «Parking
Violations Issued – Fiscal Year 2026»** (ідентифікатор `pvqr-7yc4`,
реальний обсяг ≈ 14,28 млн записів).
Джерело: https://data.cityofnewyork.us/City-Government/Parking-Violations-Issued-Fiscal-Year-2026/pvqr-7yc4/about_data

Для практичних робіт використано підмножину **1 100 000 записів** (понад
1 млн, як вимагає завдання) — щоб запити виконувались швидко й не «вилітали».

---

## Структура поставки

```
reports/
  Звіт_1_Cassandra.docx     — Індивідуальне завдання №1 «Cassandra»
  Звіт_2_MapReduce.docx     — Індивідуальне завдання №2 «MapReduce»
  Звіт_3_OLAP.docx          — Практична робота №1 «OLAP»
data/
  parking_violations_fy2026.csv         — робочий набір, 1 100 000 рядків (140 МБ)
  parking_violations_sample_50k.csv     — зразок на 50 000 рядків для перегляду
code/
  generate_dataset.py        — генератор набору з реальних розподілів pvqr-7yc4
  download_nyc_data.py       — завантажувач РЕАЛЬНИХ даних через NYC API
  cassandra_setup.cql        — keyspace, таблиця, COPY, 3 запити, агрегація
  mapreduce_violations.py    — алгоритм MapReduce (Python)
  cassandra_benchmark.py     — вимір часу еквівалентного запиту до Cassandra
  analyze.py                 — обчислення результатів/агрегатів для звітів
  make_diagrams.py           — діаграми (зіркова схема, ключ Cassandra)
  build_reports.js           — генерація .docx (Node.js, бібліотека docx)
README.md
```

---

## Дані: два способи отримати

**A. Реальні дані з NYC Open Data** (рекомендовано):
```bash
pip install requests
python3 download_nyc_data.py --rows 1100000 --out parking_violations_fy2026.csv
# (опційно безкоштовний токен пришвидшує: --app-token <TOKEN>)
```

**B. Згенерувати локально** (без інтернету, ті самі стовпці та розподіли):
```bash
pip install numpy pandas
python3 generate_dataset.py --rows 1100000 --out parking_violations_fy2026.csv
```

---

## Завдання №1 — Cassandra

```bash
# 1) підняти Cassandra у Docker
docker run --name cassandra-db -p 9042:9042 -d cassandra:latest
# 2) скопіювати дані та скрипт у контейнер
docker cp parking_violations_fy2026.csv cassandra-db:/parking_violations_fy2026.csv
docker cp cassandra_setup.cql cassandra-db:/cassandra_setup.cql
# 3) створити keyspace+таблицю та завантажити дані (COPY)
docker exec -it cassandra-db cqlsh -f /cassandra_setup.cql
# 4) інтерактивно виконувати запити
docker exec -it cassandra-db cqlsh
```
Усі запити спираються на partition key + clustering columns і **не**
використовують `ALLOW FILTERING`.

## Завдання №2 — MapReduce

```bash
python3 mapreduce_violations.py        # 5 прогонів, середній час, групи
# еквівалентний запит до Cassandra (після завантаження даних у завданні №1):
pip install cassandra-driver
python3 cassandra_benchmark.py
```

## Завдання №3 — OLAP

Проєктна робота: схема «зірка», куб і три запити з операціями
(Drill-down/Roll-up, Slice, Dice) описані у `reports/Звіт_3_OLAP.docx`.
Реалізації коду не потребує (за умовою завдання).

---

## Примітки щодо чисел у звітах

* Усі **результати запитів** (713 / 378 / 271 рядок у завданні №1; місячні
  суми, зріз по NY, матриця Dice у завданні №3) та **час MapReduce**
  (середній 4.6815 с) — реально обчислені на наборі `parking_violations_fy2026.csv`.
* **Час запиту до Cassandra** у завданні №2 наведено як показовий для
  одновузлової Cassandra в Docker. Запустіть `cassandra_benchmark.py` на своїй
  машині й за потреби підставте власні значення (механізм `TRACING ON`
  показує `source_elapsed` у мікросекундах).
=======
# Big-Data-Processing
Master's course at V.N. Karazin Kharkiv National University 
>>>>>>> 6ed4191f24235aa945dc5a5807f91cb60f7b859c
