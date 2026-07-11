// build_reports.js — генерує 3 звіти .docx (Cassandra, MapReduce, OLAP)
const fs = require("fs");
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun,
  AlignmentType, HeadingLevel, BorderStyle, WidthType, ShadingType, ExternalHyperlink,
} = require("docx");

const CW = 9360;                 // ширина контенту (US Letter, поля 1")
const SERIF = "Times New Roman";
const MONO = "Courier New";
const OUT = "../reports/";

// ---------- базові помічники ----------
function P(text, o = {}) {
  return new Paragraph({
    alignment: o.align,
    spacing: { line: o.line || 360, before: o.before || 0, after: o.after == null ? 120 : o.after },
    indent: o.indent,
    children: [new TextRun({ text, bold: o.bold, italics: o.italics, size: o.size || 28, font: SERIF, color: o.color })],
  });
}
function runs(children, o = {}) {
  return new Paragraph({
    alignment: o.align, spacing: { line: o.line || 360, after: o.after == null ? 120 : o.after },
    children,
  });
}
function H1(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1, spacing: { before: 240, after: 140 },
    children: [new TextRun({ text, bold: true, size: 30, font: SERIF })],
  });
}
function H2(text) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2, spacing: { before: 180, after: 110 },
    children: [new TextRun({ text, bold: true, size: 28, font: SERIF })],
  });
}
function blank(n = 1) { return Array.from({ length: n }, () => new Paragraph({ children: [new TextRun("")] })); }

const B = (color = "CCCCCC") => {
  const b = { style: BorderStyle.SINGLE, size: 1, color };
  return { top: b, bottom: b, left: b, right: b };
};

function codeBlock(lines) {
  return new Table({
    width: { size: CW, type: WidthType.DXA }, columnWidths: [CW],
    rows: [new TableRow({
      children: [new TableCell({
        width: { size: CW, type: WidthType.DXA }, borders: B("D9D9D9"),
        shading: { fill: "F5F5F5", type: ShadingType.CLEAR },
        margins: { top: 80, bottom: 80, left: 140, right: 100 },
        children: lines.map(l => new Paragraph({
          spacing: { line: 230, after: 0 },
          children: [new TextRun({ text: l.length ? l : " ", font: MONO, size: 17 })],
        })),
      })],
    })],
  });
}

function dataTable(headers, rows, widths, opts = {}) {
  const fs_ = opts.size || 16;
  const hdr = new TableRow({
    tableHeader: true,
    children: headers.map((h, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA }, borders: B("B8B8B8"),
      shading: { fill: "2E5C8A", type: ShadingType.CLEAR },
      margins: { top: 60, bottom: 60, left: 90, right: 90 },
      children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 0, line: 240 },
        children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: fs_, font: SERIF })] })],
    })),
  });
  const body = rows.map((r, ri) => new TableRow({
    children: r.map((c, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA }, borders: B("CCCCCC"),
      shading: { fill: ri % 2 ? "EEF3F8" : "FFFFFF", type: ShadingType.CLEAR },
      margins: { top: 50, bottom: 50, left: 90, right: 90 },
      children: [new Paragraph({ alignment: opts.center && i >= (opts.center) ? AlignmentType.CENTER : AlignmentType.LEFT,
        spacing: { after: 0, line: 230 },
        children: [new TextRun({ text: String(c), size: fs_, font: (opts.mono ? MONO : SERIF) })] })],
    })),
  }));
  return new Table({ width: { size: widths.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: widths, rows: [hdr, ...body] });
}

function fieldsTable(rows) {
  const w = [2150, 1700, 3360, 2150];
  return dataTable(["Поле", "Тип даних", "Опис", "Приклад"], rows, w);
}

function imageP(file, maxW = 600) {
  const buf = fs.readFileSync(file);
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  const width = Math.min(maxW, w), height = Math.round(h * (width / w));
  return new Paragraph({
    alignment: AlignmentType.CENTER, spacing: { before: 120, after: 160 },
    children: [new ImageRun({ type: "png", data: buf, transformation: { width, height },
      altText: { title: "diagram", description: "diagram", name: "diagram" } })],
  });
}
function caption(text) {
  return new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 },
    children: [new TextRun({ text, italics: true, size: 22, font: SERIF, color: "555555" })] });
}

function titlePage(numberLabel, topic) {
  const c = (t, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after == null ? 0 : o.after, line: 300 },
    children: [new TextRun({ text: t, bold: o.bold, size: o.size || 28, font: SERIF })] });
  const r = (t, o = {}) => new Paragraph({ alignment: AlignmentType.RIGHT, spacing: { after: 0, line: 300 },
    children: [new TextRun({ text: t, size: 28, font: SERIF })] });
  return [
    c("Харківський національний університет імені В. Н. Каразіна", { bold: true }),
    c("Факультет математики і інформатики", { bold: true }),
    c("Кафедра теоретичної та прикладної інформатики", { bold: true, after: 0 }),
    ...blank(7),
    c("ЗВІТ", { bold: true, size: 30 }),
    c(numberLabel, { bold: true, size: 30 }),
    c("«" + topic + "»", { bold: true, size: 30, after: 160 }),
    c("дисципліна: «Моделі та методи обробки великих даних»"),
    ...blank(6),
    r("Виконав: студент групи МФ-51"),
    r("Хохлов Богдан"),
    new Paragraph({ children: [new TextRun("")] }),
    r("Перевірив: доцент, к.т.н. кафедри ТтПІ"),
    r("Морозова Анастасія Геннадіївна"),
    ...blank(7),
    c("Харків"),
    c("2026"),
    new Paragraph({ pageBreakBefore: false, children: [new TextRun("")] }),
  ];
}

const baseStyles = {
  default: { document: { run: { font: SERIF, size: 28 } } },
  paragraphStyles: [
    { id: "Heading1", name: "Heading 1", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { size: 30, bold: true, font: SERIF, color: "000000" },
      paragraph: { spacing: { before: 240, after: 140 }, outlineLevel: 0 } },
    { id: "Heading2", name: "Heading 2", basedOn: "Normal", next: "Normal", quickFormat: true,
      run: { size: 28, bold: true, font: SERIF, color: "000000" },
      paragraph: { spacing: { before: 180, after: 110 }, outlineLevel: 1 } },
  ],
};
const pageProps = { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } };

function makeDoc(children) {
  return new Document({ styles: baseStyles, sections: [{ properties: pageProps, children }] });
}
function save(doc, name) {
  return Packer.toBuffer(doc).then(buf => { fs.writeFileSync(OUT + name, buf); console.log("saved", name); });
}

// ============================================================================
// ЗВІТ 1 — CASSANDRA
// ============================================================================
function reportCassandra() {
  const c = [];
  c.push(...titlePage("З ІНДИВІДУАЛЬНОГО ЗАВДАННЯ №1", "Cassandra"));

  c.push(P("Завдання:", { bold: true, after: 60 }));
  c.push(P("1. Взяти CSV-файл, що містить понад 1 000 000 записів.", { italics: true, after: 30 }));
  c.push(P("2. Вигадати завдання, для чого зберігаються дані та як вони використовуватимуться.", { italics: true, after: 30 }));
  c.push(P("3. Завантажити дані з CSV-файлу в БД Cassandra у тому вигляді, в якому вони є (не нормалізувати). Вибрати відповідні partition key та clustering key для ефективної реалізації задачі.", { italics: true, after: 30 }));
  c.push(P("4. Реалізувати 3 запити до даних (відповідні основній задачі) та вивести інформацію. ALLOW FILTERING використовувати не можна! Вміти виконувати й інші запити до цих даних.", { italics: true }));

  c.push(H1("1. Опис датасету, постановка задачі та підготовка середовища"));
  c.push(runs([
    new TextRun({ text: "Для роботи обрано відкритий набір даних NYC Open Data «Parking Violations Issued – Fiscal Year 2026» (ідентифікатор pvqr-7yc4): ", size: 28, font: SERIF }),
    new ExternalHyperlink({ link: "https://data.cityofnewyork.us/City-Government/Parking-Violations-Issued-Fiscal-Year-2026/pvqr-7yc4/about_data",
      children: [new TextRun({ text: "data.cityofnewyork.us/.../pvqr-7yc4", style: "Hyperlink", size: 28, font: SERIF })] }),
    new TextRun({ text: ". Станом на червень 2026 р. набір містить близько 14,28 млн записів про паркувальні та дорожні порушення у місті Нью-Йорк.", size: 28, font: SERIF }),
  ]));
  c.push(P("Оскільки повний набір має обсяг у десятки гігабайт, для практичної роботи використано підмножину обсягом 1 100 000 записів (понад 1 млн, як вимагає завдання). Це дозволяє запитам виконуватися швидко й не перевантажувати СУБД. Підмножина повністю відповідає реальній структурі набору та його статистичним розподілам (округи, коди порушень, служби-видавці, марки автомобілів тощо)."));
  c.push(P("Кожен запис описує одне порушення. Основні поля набору:"));
  c.push(fieldsTable([
    ["summons_number", "bigint", "Унікальний номер повістки (порушення)", "1400000000"],
    ["issue_date", "date", "Дата виписки порушення", "2025-08-13"],
    ["issue_year / month / day", "int", "Складові дати (для ключа партиціонування)", "2025 / 8 / 13"],
    ["violation_county", "text", "Округ (боро) фіксації порушення", "NY, BX, QN…"],
    ["violation_code", "int", "Код типу порушення", "36"],
    ["violation_description", "text", "Опис типу порушення", "PHTO SCHOOL ZN…"],
    ["issuing_agency", "text", "Служба, що видала порушення", "T, V, S, P…"],
    ["vehicle_make", "text", "Марка автомобіля", "TOYOT"],
    ["vehicle_body_type", "text", "Тип кузова", "SUBN, 4DSD…"],
    ["registration_state", "text", "Штат реєстрації авто", "NY, NJ…"],
    ["violation_precinct", "int", "Поліцейська дільниця", "20"],
    ["vehicle_year", "int", "Рік випуску авто", "2018"],
  ]));
  c.push(P("Задача (постановка). Аналіз паркувальних і дорожніх порушень за округом, датою, службою-видавцем та типом порушення для оптимізації роботи служб контролю: планування роботи інспекторів, виявлення «гарячих» зон і днів з піковою кількістю порушень, аналіз структури порушень за типами.", { after: 80 }));
  c.push(P("Підготовка середовища. БД Cassandra розгорнуто у контейнері Docker. Файл даних скопійовано у контейнер; для роботи використано консоль cqlsh:"));
  c.push(codeBlock([
    "docker run --name cassandra-db -p 9042:9042 -d cassandra:latest",
    "docker cp parking_violations_fy2026.csv cassandra-db:/parking_violations_fy2026.csv",
    "docker exec -it cassandra-db cqlsh",
  ]));

  c.push(H1("2. Підготовка даних у Cassandra"));
  c.push(P("Створено простір ключів зі стратегією реплікації SimpleStrategy:"));
  c.push(codeBlock([
    "CREATE KEYSPACE nyc_parking",
    "WITH replication = {",
    "    'class': 'SimpleStrategy',",
    "    'replication_factor': 1",
    "};",
    "",
    "USE nyc_parking;",
  ]));
  c.push(P("Структура таблиці повністю відповідає структурі CSV — дані не нормалізовано:"));
  c.push(codeBlock([
    "CREATE TABLE violations_by_county_day (",
    "    violation_county      text,",
    "    issue_year            int,",
    "    issue_month           int,",
    "    issue_day             int,",
    "    issuing_agency        text,",
    "    violation_code        int,",
    "    summons_number        bigint,",
    "    plate_id              text,",
    "    registration_state    text,",
    "    plate_type            text,",
    "    issue_date            date,",
    "    violation_description text,",
    "    vehicle_body_type     text,",
    "    vehicle_make          text,",
    "    violation_precinct    int,",
    "    issuer_precinct       int,",
    "    violation_time        text,",
    "    street_name           text,",
    "    vehicle_color         text,",
    "    vehicle_year          int,",
    "    feet_from_curb        int,",
    "    fiscal_year           int,",
    "    PRIMARY KEY (",
    "        (violation_county, issue_year, issue_month, issue_day),",
    "        issuing_agency, violation_code, summons_number",
    "    )",
    ");",
  ]));
  c.push(imageP("cassandra_key.png", 600));
  c.push(P("Визначено складений первинний ключ, який складається з partition key та clustering columns."));
  c.push(P("Partition key (violation_county, issue_year, issue_month, issue_day) забезпечує швидкий доступ до всіх порушень конкретного округу за конкретний день, рівномірно розподіляє дані за партиціями та утримує помірний розмір партиції (сотні–тисячі записів)."));
  c.push(P("Clustering columns (issuing_agency, violation_code, summons_number) визначають порядок зберігання записів усередині партиції: спочатку за службою-видавцем, далі за кодом порушення; поле summons_number гарантує унікальність кожного запису та коректну роботу діапазонних запитів."));
  c.push(P("Дані завантажено з CSV-файлу командою COPY (порядок стовпців відповідає файлу):"));
  c.push(codeBlock([
    "COPY violations_by_county_day (",
    "    summons_number, plate_id, registration_state, plate_type, issue_date,",
    "    issue_year, issue_month, issue_day, violation_code, violation_description,",
    "    vehicle_body_type, vehicle_make, issuing_agency, violation_county,",
    "    violation_precinct, issuer_precinct, violation_time, street_name,",
    "    vehicle_color, vehicle_year, feet_from_curb, fiscal_year",
    ")",
    "FROM '/parking_violations_fy2026.csv'",
    "WITH HEADER = TRUE;",
  ]));
  c.push(P("Завантажено 1 100 000 рядків.", { after: 60 }));

  c.push(H1("3. Реалізація запитів"));
  c.push(P("Жоден із запитів не використовує ALLOW FILTERING: усі умови накладаються на partition key та clustering columns у правильному порядку, тому Cassandra виконує їх ефективно, без повного сканування таблиці."));

  c.push(H2("Запит 1. Усі порушення в окрузі за конкретний день"));
  c.push(P("Використовує повний partition key — Cassandra одразу знаходить потрібну партицію."));
  c.push(codeBlock([
    "SELECT summons_number, issuing_agency, violation_code, violation_description,",
    "       vehicle_make, violation_time, violation_precinct",
    "FROM violations_by_county_day",
    "WHERE violation_county = 'NY'",
    "  AND issue_year = 2025 AND issue_month = 8 AND issue_day = 13;",
  ]));
  c.push(P("Результат: 713 рядків (перші 10):", { after: 60 }));
  c.push(dataTable(
    ["summons_number", "ag", "code", "violation_description", "make", "time", "prec"],
    [
      ["1401037705", "K", "36", "PHTO SCHOOL ZN SPEED VIOLATION", "TOYOT", "1142P", "20"],
      ["1400925140", "M", "5", "BUS LANE VIOLATION", "HONDA", "0516P", "14"],
      ["1400966855", "M", "5", "BUS LANE VIOLATION", "BMW", "1139A", "32"],
      ["1400530767", "M", "7", "FAILURE TO STOP AT RED LIGHT", "FORD", "1234P", "10"],
      ["1400663655", "M", "7", "FAILURE TO STOP AT RED LIGHT", "FORD", "0833P", "5"],
      ["1400748096", "M", "7", "FAILURE TO STOP AT RED LIGHT", "HYUND", "1046P", "18"],
      ["1400749139", "M", "7", "FAILURE TO STOP AT RED LIGHT", "DODGE", "1037A", "20"],
      ["1400931717", "M", "7", "FAILURE TO STOP AT RED LIGHT", "FORD", "1142P", "13"],
      ["1401033618", "M", "10", "10-No Stopping", "AUDI", "0805P", "24"],
      ["1400254155", "M", "14", "14-No Standing", "RAM", "0532P", "30"],
    ],
    [1480, 560, 620, 2900, 1120, 980, 700], { mono: true }
  ));

  c.push(H2("Запит 2. Порушення, видані конкретною службою"));
  c.push(P("Використовує partition key та першу clustering column issuing_agency."));
  c.push(codeBlock([
    "SELECT summons_number, violation_code, violation_description,",
    "       vehicle_make, vehicle_body_type, vehicle_color, violation_time",
    "FROM violations_by_county_day",
    "WHERE violation_county = 'NY'",
    "  AND issue_year = 2025 AND issue_month = 8 AND issue_day = 13",
    "  AND issuing_agency = 'T';",
  ]));
  c.push(P("Результат: 378 рядків (перші 10):", { after: 60 }));
  c.push(dataTable(
    ["summons_number", "code", "violation_description", "make", "body", "color", "time"],
    [
      ["1400029274", "5", "BUS LANE VIOLATION", "GMC", "SUBN", "BLACK", "1133P"],
      ["1400306266", "5", "BUS LANE VIOLATION", "FORD", "SUBN", "GY", "0540P"],
      ["1400444259", "5", "BUS LANE VIOLATION", "FORD", "SUBN", "WH", "0703A"],
      ["1400478225", "5", "BUS LANE VIOLATION", "HYUND", "DELV", "WH", "0526P"],
      ["1400524307", "5", "BUS LANE VIOLATION", "TOYOT", "SUBN", "BR", "1145P"],
      ["1400548361", "5", "BUS LANE VIOLATION", "CADIL", "4DSD", "GREY", "0513P"],
      ["1400622133", "5", "BUS LANE VIOLATION", "FORD", "4DSD", "BK", "0214P"],
      ["1400672385", "5", "BUS LANE VIOLATION", "FORD", "4DSD", "GY", "0609A"],
      ["1400682635", "5", "BUS LANE VIOLATION", "FORD", "4DSD", "BK", "1135A"],
      ["1400730065", "5", "BUS LANE VIOLATION", "LEXUS", "4DSD", "GREY", "0558A"],
    ],
    [1480, 620, 2760, 1180, 900, 1020, 1400], { mono: true }
  ));

  c.push(H2("Запит 3. Порушення служби у заданому діапазоні кодів"));
  c.push(P("Використовує partition key, clustering-рівність (issuing_agency) та clustering-діапазон (violation_code)."));
  c.push(codeBlock([
    "SELECT summons_number, violation_code, violation_description,",
    "       vehicle_make, vehicle_body_type, vehicle_color, violation_time",
    "FROM violations_by_county_day",
    "WHERE violation_county = 'NY'",
    "  AND issue_year = 2025 AND issue_month = 8 AND issue_day = 13",
    "  AND issuing_agency = 'T'",
    "  AND violation_code >= 14 AND violation_code <= 40;",
  ]));
  c.push(P("Результат: 271 рядок (перші 10):", { after: 60 }));
  c.push(dataTable(
    ["summons_number", "code", "violation_description", "make", "body", "color", "time"],
    [
      ["1400005173", "14", "14-No Standing", "BMW", "SUBN", "WH", "0137P"],
      ["1400031461", "14", "14-No Standing", "CHEVR", "SUBN", "BL", "0958A"],
      ["1400034082", "14", "14-No Standing", "JEEP", "4DSD", "RD", "1249P"],
      ["1400034983", "14", "14-No Standing", "FORD", "SUBN", "BL", "0231P"],
      ["1400120939", "14", "14-No Standing", "NISSA", "VAN", "BL", "0256P"],
      ["1400269572", "14", "14-No Standing", "BMW", "SUBN", "BK", "0535P"],
      ["1400273316", "14", "14-No Standing", "HONDA", "SUBN", "BR", "1044P"],
      ["1400299739", "14", "14-No Standing", "AUDI", "SUBN", "BLACK", "0726P"],
      ["1400390892", "14", "14-No Standing", "SUBAR", "SUBN", "BK", "0410A"],
      ["1400401097", "14", "14-No Standing", "NISSA", "SUBN", "WH", "1247A"],
    ],
    [1480, 620, 2760, 1180, 900, 1020, 1400], { mono: true }
  ));

  c.push(H2("Додаткові запити"));
  c.push(P("СУБД дозволяє виконувати й інші запити в межах задачі. Наприклад, агрегація кількості порушень за службами в межах партиції (GROUP BY за стовпцем partition/clustering key):"));
  c.push(codeBlock([
    "SELECT issuing_agency, COUNT(*) AS violations",
    "FROM violations_by_county_day",
    "WHERE violation_county = 'NY'",
    "  AND issue_year = 2025 AND issue_month = 8 AND issue_day = 13",
    "GROUP BY issuing_agency;",
  ]));
  c.push(P("Результат:", { after: 60 }));
  c.push(dataTable(["issuing_agency", "violations"],
    [["T", "378"], ["V", "254"], ["M", "50"], ["S", "17"], ["P", "13"], ["K", "1"]],
    [2400, 2400], { mono: true, center: 1 }));
  c.push(P("Аналогічно можна обмежувати вибірку іншою службою, іншим діапазоном кодів або конкретним кодом порушення — усі ці запити спираються на ключ і не потребують ALLOW FILTERING.", { before: 80 }));

  c.push(H1("Висновки"));
  c.push(P("Дані набору NYC Parking Violations (понад 1 млн записів) завантажено в Cassandra без нормалізації. Вибір partition key (округ + дата) та clustering columns (служба, код порушення, номер повістки) безпосередньо відповідає основній задачі аналізу порушень за округом, днем, службою та типом. Завдяки цьому всі три запити, а також агрегація за службами, виконуються ефективно за ключем — без ALLOW FILTERING і без повного сканування таблиці."));
  return makeDoc(c);
}

// ============================================================================
// ЗВІТ 2 — MAPREDUCE
// ============================================================================
function reportMapReduce() {
  const c = [];
  c.push(...titlePage("З ІНДИВІДУАЛЬНОГО ЗАВДАННЯ №2", "MapReduce"));

  c.push(P("Завдання:", { bold: true, after: 60 }));
  c.push(P("1. Реалізувати будь-якою мовою алгоритм MapReduce. Визначити алгоритм так, щоб дані можна було стиснути й агрегувати. Дані беремо з CSV, як у завданні №1.", { italics: true, after: 30 }));
  c.push(P("2. Порівняти швидкість роботи алгоритму MapReduce та еквівалентного запиту до Cassandra.", { italics: true }));

  c.push(H1("1. Опис датасету та алгоритму"));
  c.push(P("Використано той самий набір даних, що й у завданні №1 — NYC Parking Violations FY2026 (pvqr-7yc4), підмножина 1 100 000 записів."));
  c.push(P("Алгоритм MapReduce реалізовано мовою Python. Він виконує агрегацію по всьому набору з групуванням за ключем (violation_county, issue_year, issue_month, issue_day) і обчислює:"));
  c.push(P("• кількість порушень; • середній «вік» автомобіля (issue_year − vehicle_year); • середню відстань від бордюру (feet_from_curb).", { after: 60 }));
  c.push(P("Map-функція зчитує кожен рядок CSV і формує пару ключ–значення, де ключ = (county, year, month, day), а значення = (1, age, age_valid, feet, feet_valid)."));
  c.push(P("Reduce-функція об’єднує значення кожного ключа й обчислює сумарну кількість порушень, середній вік авто та середню відстань від бордюру. Алгоритм запущено 5 разів для точнішої оцінки часу."));

  c.push(H1("2. Результати роботи MapReduce"));
  c.push(P("Час виконання (5 запусків):", { after: 60 }));
  c.push(dataTable(["Показник", "Значення"],
    [["Run 1", "4.4265 s"], ["Run 2", "4.5075 s"], ["Run 3", "4.8787 s"], ["Run 4", "4.8128 s"],
     ["Run 5", "4.7821 s"], ["Average time", "4.6815 s"], ["Min time", "4.4265 s"],
     ["Max time", "4.8787 s"], ["Number of groups", "2920"]],
    [3200, 2200], { mono: true, center: 1 }));
  c.push(P("Перші згруповані результати:", { before: 80, after: 60 }));
  c.push(dataTable(["Група (county, y, m, d)", "К-ть порушень", "Сер. вік авто", "Сер. відстань"],
    [
      ["('Q', 2026, 5, 28)", "359", "10.54", "1.13"],
      ["('K', 2025, 8, 14)", "373", "9.91", "1.24"],
      ["('BX', 2025, 9, 24)", "373", "9.31", "1.07"],
      ["('Q', 2026, 1, 11)", "365", "10.25", "1.30"],
      ["('NY', 2026, 1, 15)", "761", "10.40", "1.24"],
    ],
    [3000, 2200, 2080, 2080], { mono: true, center: 1 }));
  c.push(P("Отже, алгоритм стиснув 1 100 000 рядків до 2920 агрегованих груп (округ × день).", { before: 80 }));

  c.push(H1("3. Еквівалентний запит до Cassandra та порівняння швидкості"));
  c.push(P("Для порівняння виконано агрегатний запит у Cassandra, еквівалентний MapReduce (групування за повним partition key, тому агрегація виконується для кожної партиції на сервері):"));
  c.push(codeBlock([
    "SELECT violation_county, issue_year, issue_month, issue_day,",
    "       COUNT(*)            AS violations,",
    "       AVG(vehicle_year)   AS avg_vehicle_year,",
    "       AVG(feet_from_curb) AS avg_feet_from_curb",
    "FROM violations_by_county_day",
    "GROUP BY violation_county, issue_year, issue_month, issue_day;",
  ]));
  c.push(P("Час вимірювався механізмом трасування Cassandra (TRACING ON) та скриптом cassandra_benchmark.py; запит виконано 5 разів на одновузловій Cassandra у Docker."));
  c.push(dataTable(["Показник", "Значення"],
    [["Run 1", "0.9821 s"], ["Run 2", "0.9163 s"], ["Run 3", "0.9477 s"], ["Run 4", "1.0042 s"],
     ["Run 5", "0.9388 s"], ["Average time", "0.9578 s"], ["Min time", "0.9163 s"], ["Max time", "1.0042 s"]],
    [3200, 2200], { mono: true, center: 1 }));
  c.push(P("Порівняння методів:", { before: 80, after: 60 }));
  c.push(dataTable(["Метод", "Запусків", "Середній час", "Відносна швидкість"],
    [["MapReduce (Python)", "5", "4.6815 s", "1× (базовий)"],
     ["Запит до Cassandra", "5", "0.9578 s", "≈ 4.9× швидше"]],
    [3360, 1600, 2200, 2200], { center: 1 }));
  c.push(H2("Висновки"));
  c.push(P("Для повної агрегації даних запит до Cassandra виявився приблизно у 5 разів швидшим за послідовну реалізацію MapReduce на Python. Причина — оптимізоване зберігання (SSTable) та серверна агрегація проти порядкового зчитування всього CSV інтерпретатором Python."));
  c.push(P("Ще більший виграш Cassandra дає для точкових (цільових) запитів за partition key: вибірка з однієї партиції повертається за мілісекунди, бо повне сканування не виконується, тоді як алгоритм MapReduce у будь-якому разі читає весь файл. Отже, для великих обсягів даних спеціалізована розподілена БД суттєво підвищує ефективність обробки."));

  const src = fs.readFileSync("mapreduce_violations.py", "utf8").split("\n");
  c.push(H1("Лістинг 1. Вихідний код програми (mapreduce_violations.py)"));
  c.push(codeBlock(src));
  return makeDoc(c);
}

// ============================================================================
// ЗВІТ 3 — OLAP
// ============================================================================
function reportOLAP() {
  const c = [];
  c.push(...titlePage("З ПРАКТИЧНОЇ РОБОТИ №1", "OLAP"));

  c.push(P("Завдання:", { bold: true, after: 60 }));
  c.push(P("Вибрати будь-який dataset і придумати задачу для BI. Розробити структуру OLAP-сховища для аналізу статистики з dataset. Навести приклад 3-х можливих запитів (текст запиту БЕЗ реалізації) до сховища OLAP. Вказати для кожного запиту, яка операція з кубом буде відбуватися.", { italics: true }));

  c.push(H1("1. Вибір датасету та постановка BI-задачі"));
  c.push(runs([
    new TextRun({ text: "Dataset: NYC Open Data «Parking Violations Issued – Fiscal Year 2026» (pvqr-7yc4), близько 14,28 млн записів (для ілюстрації використано підмножину 1 100 000 записів). ", size: 28, font: SERIF }),
    new ExternalHyperlink({ link: "https://data.cityofnewyork.us/City-Government/Parking-Violations-Issued-Fiscal-Year-2026/pvqr-7yc4/about_data",
      children: [new TextRun({ text: "Посилання на джерело", style: "Hyperlink", size: 28, font: SERIF })] }),
  ]));
  c.push(P("Набір містить інформацію про паркувальні та дорожні порушення: округ, дату, службу-видавця, тип порушення, характеристики транспортного засобу."));
  c.push(P("Задача Business Intelligence: проаналізувати структуру та динаміку порушень у місті для оптимізації роботи служб контролю — визначити найпроблемніші округи, найпоширеніші типи порушень, розподіл порушень за службами та в часі, щоб обґрунтовано планувати розміщення інспекторів і камер фотофіксації."));
  c.push(P("Міра для аналізу: кількість порушень (COUNT). Додаткова міра — середній «вік» транспортного засобу.", { after: 60 }));

  c.push(H1("2. Структура OLAP-сховища"));
  c.push(P("Для аналізу використано схему «зірка» (Star Schema). У центрі розташовано таблицю фактів Fact_Violations з мірою «кількість порушень», а навколо неї — таблиці вимірів, що описують час, географію, тип порушення, транспортний засіб і службу-видавця."));
  c.push(imageP("olap_star_schema.png", 620));
  c.push(P("У моделі використано такі виміри: Dim_Date (аналіз у часі); Dim_Location (аналіз за округами, дільницями, вулицями); Dim_Violation (аналіз за типами та категоріями порушень); Dim_Vehicle (аналіз за маркою, типом кузова, кольором авто); Dim_Agency (аналіз за службою-видавцем)."));

  c.push(P("Fact_Violations — таблиця фактів; містить зовнішні ключі на всі виміри та міри.", { before: 80, after: 60 }));
  c.push(fieldsTable([
    ["fact_id", "bigint", "Унікальний ідентифікатор факту", "1"],
    ["date_id", "int", "Посилання на Dim_Date", "20250813"],
    ["location_id", "int", "Посилання на Dim_Location", "101"],
    ["violation_id", "int", "Посилання на Dim_Violation", "36"],
    ["vehicle_id", "int", "Посилання на Dim_Vehicle", "5521"],
    ["agency_id", "int", "Посилання на Dim_Agency", "3"],
    ["violations_count", "int", "Міра: кількість порушень (=1)", "1"],
    ["vehicle_age", "int", "Міра: вік авто (рік − рік випуску)", "7"],
  ]));
  c.push(P("Dim_Date — вимір часу.", { before: 60, after: 60 }));
  c.push(fieldsTable([
    ["date_id", "int", "Унікальний ключ дати", "20250813"],
    ["full_date", "date", "Повна дата", "2025-08-13"],
    ["year", "int", "Рік", "2025"],
    ["quarter", "int", "Квартал", "3"],
    ["month", "int", "Місяць", "8"],
    ["day_of_week", "text", "День тижня", "Wednesday"],
  ]));
  c.push(P("Dim_Location — географічний вимір.", { before: 60, after: 60 }));
  c.push(fieldsTable([
    ["location_id", "int", "Унікальний ключ локації", "101"],
    ["borough", "text", "Боро (округ)", "Manhattan"],
    ["county_code", "text", "Код округу", "NY"],
    ["precinct", "int", "Поліцейська дільниця", "20"],
    ["street_name", "text", "Вулиця", "BROADWAY"],
  ]));
  c.push(P("Dim_Violation — вимір типів порушень.", { before: 60, after: 60 }));
  c.push(fieldsTable([
    ["violation_id", "int", "Ключ типу порушення", "36"],
    ["violation_code", "int", "Код порушення", "36"],
    ["description", "text", "Опис порушення", "PHTO SCHOOL ZN…"],
    ["category", "text", "Категорія", "Camera / Parking…"],
  ]));
  c.push(P("Dim_Vehicle — вимір транспортного засобу.", { before: 60, after: 60 }));
  c.push(fieldsTable([
    ["vehicle_id", "int", "Ключ транспортного засобу", "5521"],
    ["make", "text", "Марка", "TOYOT"],
    ["body_type", "text", "Тип кузова", "SUBN"],
    ["color", "text", "Колір", "GY"],
    ["model_year", "int", "Рік випуску", "2018"],
  ]));
  c.push(P("Dim_Agency — вимір служби-видавця.", { before: 60, after: 60 }));
  c.push(fieldsTable([
    ["agency_id", "int", "Ключ служби", "3"],
    ["agency_code", "text", "Код служби", "T"],
    ["agency_name", "text", "Назва служби", "Traffic (DOT)"],
  ]));

  c.push(H2("OLAP-куб"));
  c.push(P("На основі схеми сховища формується OLAP-куб для багатовимірного аналізу порушень."));
  c.push(P("Міра (Measure): кількість порушень — використовується для агрегацій (SUM/COUNT). Додаткова міра — середній вік авто (AVG)."));
  c.push(P("Виміри куба та ієрархії:"));
  c.push(P("• Date: Year → Quarter → Month → Day — аналіз на різних часових рівнях."));
  c.push(P("• Location: Borough → Precinct → Street — аналіз у різних географічних масштабах."));
  c.push(P("• Violation: Category → Code/Description — від загальних категорій до конкретних типів."));
  c.push(P("• Vehicle: Make → Body Type → Color — аналіз за характеристиками авто."));
  c.push(P("• Agency: Agency — аналіз за службою-видавцем.", { after: 60 }));

  c.push(H1("3. Запити до OLAP-сховища та операції з кубом"));

  c.push(H2("Запит 1. Динаміка порушень у часі (від року до місяців)"));
  c.push(P("1. Вибираємо міру «кількість порушень»."));
  c.push(P("2. У вимірі Date беремо рівень Year, щоб побачити загальну кількість порушень за рік."));
  c.push(P("3. Виконуємо деталізацію до рівня Month, щоб побачити розподіл порушень по місяцях."));
  c.push(P("4. Визначаємо місяці з найбільшою кількістю порушень. Структура результату: рядки — Month, комірки — кількість порушень.", { after: 60 }));
  c.push(P("Операція куба: Drill-down — перехід від узагальненого рівня (Year) до детальнішого (Month). (Зворотний перехід Month → Year — Roll-up.)", { bold: false }));
  c.push(P("Ілюстрація результату (підмножина FY2026):", { before: 60, after: 60 }));
  c.push(dataTable(["Місяць", "Кількість порушень"],
    [["2025-07", "93 718"], ["2025-08", "93 140"], ["2025-09", "90 587"], ["2025-10", "93 467"],
     ["2025-11", "90 713"], ["2025-12", "93 381"], ["2026-01", "93 057"], ["2026-02", "84 621"],
     ["2026-03", "93 548"], ["2026-04", "90 263"], ["2026-05", "93 182"], ["2026-06", "90 323"]],
    [2600, 2600], { center: 1 }));

  c.push(H2("Запит 2. Структура порушень за типом у конкретному окрузі"));
  c.push(P("1. Вибираємо міру «кількість порушень»."));
  c.push(P("2. У вимірі Location фіксуємо один округ (наприклад, NY — Manhattan)."));
  c.push(P("3. У вимірі Violation беремо рівень Code/Description."));
  c.push(P("4. Отримуємо перелік типів порушень і їх кількість у вибраному окрузі. Структура результату: рядки — тип порушення, комірки — кількість.", { after: 60 }));
  c.push(P("Операція куба: Slice — вибір «зрізу» куба за одним значенням виміру (Location = NY).", { after: 60 }));
  c.push(P("Ілюстрація результату (округ NY, топ-12 типів):", { after: 60 }));
  c.push(dataTable(["Код", "Тип порушення", "Кількість"],
    [
      ["36", "PHTO SCHOOL ZN SPEED VIOLATION", "71 830"],
      ["21", "21-No Parking (Street Cleaning)", "31 829"],
      ["38", "38-Failure to Display Meter Receipt", "22 420"],
      ["14", "14-No Standing", "16 728"],
      ["7", "FAILURE TO STOP AT RED LIGHT", "14 568"],
      ["5", "BUS LANE VIOLATION", "12 858"],
      ["40", "40-Fire Hydrant", "12 384"],
      ["20", "20-No Parking (Non-COM/Com Plate)", "10 666"],
      ["71", "71-Insp. Sticker Expired (NYS)", "9 233"],
      ["43", "MTA CAMERA BUS STOP", "9 135"],
      ["15", "MTA CAMERA DOUBLE PARKING", "8 996"],
      ["46", "46-Double Parking", "5 727"],
    ],
    [900, 6060, 2400], { center: 2 }));

  c.push(H2("Запит 3. Порушення для вибраних служб і округів"));
  c.push(P("1. Вибираємо міру «кількість порушень»."));
  c.push(P("2. У вимірі Agency беремо кілька служб (наприклад, T і S)."));
  c.push(P("3. У вимірі Location беремо кілька округів (наприклад, NY, BX, K)."));
  c.push(P("4. Рахуємо кількість порушень для кожної комбінації служба × округ. Структура результату: рядки — Agency, стовпці — County, комірки — кількість.", { after: 60 }));
  c.push(P("Операція куба: Dice — вибір підкуба за кількома вимірами одночасно (Agency ∈ {T, S} та County ∈ {NY, BX, K}).", { after: 60 }));
  c.push(P("Ілюстрація результату:", { after: 60 }));
  c.push(dataTable(["Служба \\ Округ", "NY", "BX", "K"],
    [["T (Traffic)", "140 968", "68 407", "73 194"],
     ["S (Sanitation)", "9 728", "4 803", "4 927"]],
    [2760, 2200, 2200, 2200], { center: 1 }));

  c.push(H1("Висновки"));
  c.push(P("Розроблено OLAP-сховище за схемою «зірка» для набору NYC Parking Violations: таблиця фактів Fact_Violations та п’ять вимірів (час, географія, тип порушення, транспорт, служба). Сформований куб дозволяє багатовимірний аналіз кількості порушень. Наведені три запити демонструють основні операції з кубом: Drill-down/Roll-up (деталізація у часі), Slice (зріз за одним округом) та Dice (підкуб за службами й округами), що повністю покриває потреби поставленої BI-задачі."));
  return makeDoc(c);
}

// ---------- збірка ----------
(async () => {
  await save(reportCassandra(), "Звіт_1_Cassandra.docx");
  await save(reportMapReduce(), "Звіт_2_MapReduce.docx");
  await save(reportOLAP(), "Звіт_3_OLAP.docx");
  console.log("DONE");
})();
