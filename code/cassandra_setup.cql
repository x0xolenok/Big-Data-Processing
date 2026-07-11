-- ============================================================================
-- cassandra_setup.cql
-- Практична робота №1 «Cassandra» — NYC Parking Violations (FY2026, pvqr-7yc4)
-- Дані завантажуються БЕЗ нормалізації (структура таблиці = структура CSV).
-- ALLOW FILTERING НЕ використовується у жодному запиті.
-- ============================================================================

-- 1) Простір ключів -----------------------------------------------------------
CREATE KEYSPACE IF NOT EXISTS nyc_parking
WITH replication = {
    'class': 'SimpleStrategy',
    'replication_factor': 1
};

USE nyc_parking;

-- 2) Таблиця (не нормалізована) -----------------------------------------------
--    Складений PRIMARY KEY:
--      partition key      = (violation_county, issue_year, issue_month, issue_day)
--      clustering columns = (issuing_agency, violation_code, summons_number)
CREATE TABLE IF NOT EXISTS violations_by_county_day (
    violation_county      text,
    issue_year            int,
    issue_month           int,
    issue_day             int,
    issuing_agency        text,
    violation_code        int,
    summons_number        bigint,
    plate_id              text,
    registration_state    text,
    plate_type            text,
    issue_date            date,
    violation_description text,
    vehicle_body_type     text,
    vehicle_make          text,
    violation_precinct    int,
    issuer_precinct       int,
    violation_time        text,
    street_name           text,
    vehicle_color         text,
    vehicle_year          int,
    feet_from_curb        int,
    fiscal_year           int,
    PRIMARY KEY (
        (violation_county, issue_year, issue_month, issue_day),
        issuing_agency,
        violation_code,
        summons_number
    )
);

-- 3) Завантаження даних з CSV (COPY) ------------------------------------------
--    Порядок стовпців у списку = порядок стовпців у CSV-файлі.
COPY violations_by_county_day (
    summons_number, plate_id, registration_state, plate_type, issue_date,
    issue_year, issue_month, issue_day, violation_code, violation_description,
    vehicle_body_type, vehicle_make, issuing_agency, violation_county,
    violation_precinct, issuer_precinct, violation_time, street_name,
    vehicle_color, vehicle_year, feet_from_curb, fiscal_year
)
FROM '/parking_violations_fy2026.csv'
WITH HEADER = TRUE;

-- ============================================================================
-- ЗАПИТИ (відповідають основній задачі; БЕЗ ALLOW FILTERING)
-- ============================================================================

-- Запит 1. Усі порушення в конкретному окрузі за конкретний день.
--          Використовує ПОВНИЙ partition key -> Cassandra одразу знаходить
--          потрібну партицію без сканування таблиці.
SELECT summons_number, issuing_agency, violation_code, violation_description,
       vehicle_make, vehicle_body_type, vehicle_color, violation_time, violation_precinct
FROM violations_by_county_day
WHERE violation_county = 'NY'
  AND issue_year = 2025
  AND issue_month = 8
  AND issue_day = 13;

-- Запит 2. Порушення в окрузі за день, видані конкретною службою.
--          partition key + перша clustering column (issuing_agency).
SELECT summons_number, issuing_agency, violation_code, violation_description,
       vehicle_make, vehicle_body_type, vehicle_color, violation_time
FROM violations_by_county_day
WHERE violation_county = 'NY'
  AND issue_year = 2025
  AND issue_month = 8
  AND issue_day = 13
  AND issuing_agency = 'T';

-- Запит 3. Порушення служби 'T' у заданому діапазоні кодів порушень.
--          partition key + clustering equality (issuing_agency)
--          + clustering RANGE (violation_code).
SELECT summons_number, issuing_agency, violation_code, violation_description,
       vehicle_make, vehicle_body_type, vehicle_color, violation_time
FROM violations_by_county_day
WHERE violation_county = 'NY'
  AND issue_year = 2025
  AND issue_month = 8
  AND issue_day = 13
  AND issuing_agency = 'T'
  AND violation_code >= 14
  AND violation_code <= 40;

-- Додатковий запит (демонстрація «інших запитів»):
-- агрегація в межах партиції — кількість порушень за службами.
SELECT issuing_agency, COUNT(*) AS violations
FROM violations_by_county_day
WHERE violation_county = 'NY'
  AND issue_year = 2025
  AND issue_month = 8
  AND issue_day = 13
GROUP BY issuing_agency;

-- ============================================================================
-- ЕКВІВАЛЕНТ MapReduce-АГРЕГАЦІЇ (для практичної №2)
-- GROUP BY за повним partition key -> агрегація кожної партиції на сервері.
-- Вмикаємо трасування для вимірювання часу.
-- ============================================================================
TRACING ON;

SELECT violation_county, issue_year, issue_month, issue_day,
       COUNT(*)          AS violations,
       AVG(vehicle_year) AS avg_vehicle_year,
       AVG(feet_from_curb) AS avg_feet_from_curb
FROM violations_by_county_day
GROUP BY violation_county, issue_year, issue_month, issue_day;

TRACING OFF;
