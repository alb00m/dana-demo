# Тестовое задание: микросервис для обработки Excel/CSV документов

## 1. Цель задания

Разработать самостоятельный микросервис для загрузки, парсинга, нормализации и сохранения Excel/CSV-документов с возможностью дальнейшего сопоставления данных с базой данных.

Главная цель задания — оценить не только код, но и инженерное мышление кандидата: архитектуру, декомпозицию, работу с данными, использование LLM/агентов, качество промптов и документации.

---

## 2. Что должен уметь сервис

### 2.1. Загрузка файлов

Поддержка:
- .xlsx
- .xls
- .csv

Endpoint:

POST /files/upload

После загрузки файл должен сохраняться в raw storage.  --> fym raw storage???

### 2.2. Парсинг структуры файла

--> Parsing from the raw data storage API  

Сервис должен:
- определять листы Excel;  --> identify sheets 
- находить таблицы;
- определять заголовки;
- определять типы данных;
- обрабатывать пустые строки и колонки;
- поддерживать merged cells (по возможности);   --> for reserch 
- приводить данные к единой табличной структуре.

### 2.3. Сохранение данных

--> MongoDB

Необходимо сохранять:

- информацию о файле;
- структуру листов;
- строки таблиц;
- нормализованные данные;
- статус обработки.

Предпочтительные БД:
- PostgreSQL
- MongoDB

### 2.4. Canonical Model


Пример:

```json
{
  "file_id": "uuid",
  "sheet_name": "Sheet1",
  "table_id": "uuid",
  "columns": [
    {
      "original_name": "Дата платежа",
      "normalized_name": "payment_date",
      "type": "date"
    }
  ],
  "rows": [
    {
      "payment_date": "2026-01-15",
      "amount": 150000,
      "counterparty": "ABC LLP"
    }
  ]
}
```

### 2.5. Сопоставление с БД

Endpoint:

POST /reconciliation/run

Необходимо находить:
- совпадения;
- дубли;
- расхождения;
- отсутствующие записи.

---

## 3. Архитектурные требования

Ожидаемый pipeline:

```text
Excel/CSV File
    ↓
Upload API
    ↓
Raw File Storage   --> (Docker S3)
    ↓
Parser Service 
    ↓
Canonical Tabular Model
    ↓
Schema Mapper
    ↓
Database Storage  (some RDB - PostgreSQL)
    ↓
Reconciliation Engine  (Add VCS with git logic)
    ↓
API Response / Report
```

Желательные сервисы:

- upload_service
- parser_service
- schema_detection_service
- canonical_model_service
- storage_service
- reconciliation_service
- llm_agent_service
- api_layer

---

## 4. Мультиагентская система

### File Analysis Agent

Определяет:
- листы;
- таблицы;
- заголовки;
- типы данных.

### Schema Mapping Agent

Нормализует колонки:

--> give a NLP tool for saving tokens 

- Дата платежа → payment_date
- Сумма → amount
- Контрагент → counterparty

### Validation Agent

--> tool for checking the points below using SQL commands 

Проверяет:
- пустые значения;
- ошибки типов;
- ошибки дат;
- отрицательные суммы;
- дубли.

### Reconciliation Agent

--> Use the VCS (version control system when matching the documents - git logic)

--> git for data management 

Выполняет сопоставление с БД.

### Explanation Agent

--> pure LLM with a proper prompt

Формирует объяснение результата.

---

## 5. Промпты

Все промпты должны храниться в одном файле:

```text
prompts.yaml
```

или

```text
prompts.md
```

Для каждого агента должно быть описано:

- роль;
- входные данные;
- ожидаемый результат;
- JSON-формат ответа;
- обработка ошибок;
- обработка неопределенности;
- ограничения.

---

## 6. PRD

Обязательный файл:

```text
PRD.md
```

В PRD должны быть:

- цель продукта;
- бизнес-задача;
- архитектура;
- схема обработки данных;
- описание API;
- описание БД;
- canonical model;
- мультиагентная архитектура;
- описание промптов;
- принятые решения;
- ограничения;
- roadmap улучшений;
- инструкция запуска.

---

## 7. API

Минимальный набор endpoint-ов:

```http
POST /files/upload
GET /files/{file_id}
GET /files/{file_id}/status
GET /files/{file_id}/parsed-data
POST /reconciliation/run
GET /reconciliation/{job_id}
```

Дополнительно:

```http
GET /health
GET /docs
```

---

## 8. Технологический стек

Предпочтительно:

- Python
- FastAPI
- PostgreSQL
- MongoDB
- Pandas
- OpenPyXL
- Polars
- SQLAlchemy
- Pydantic
- Docker
- LangGraph / CrewAI

---

## 9. Что необходимо сдать

Структура репозитория:

```text
README.md
PRD.md
prompts.yaml
docker-compose.yml
src/
tests/
examples/
```

README должен содержать:

- инструкцию запуска;
- примеры запросов;
- описание API;
- примеры файлов;
- описание архитектуры.

---

## 10. Критерии оценки

### Архитектура — 25%

Оценивается:
- микросервисный подход;
- разделение ответственности;
- масштабируемость;
- качество модели данных;
- обработка ошибок.

### Работа с Excel — 20%

Оценивается:
- качество парсинга;
- устойчивость к грязным данным;
- поддержка нескольких листов;
- качество нормализации.

### Мультиагентность — 20%

Оценивается:
- декомпозиция агентов;
- orchestration;
- retry-механизмы;
- контроль качества.

### Промпты — 15%

Оценивается:
- качество инструкций;
- защита от галлюцинаций;
- структурированность;
- единый файл.

### Документация и PRD — 15%

Оценивается:
- полнота документации;
- понятность решений;
- описание архитектуры.

### Качество кода — 5%

Оценивается:
- читаемость;
- типизация;
- тесты;
- структура проекта.

---

## 11. Дополнительные баллы

Будет плюсом:

- Docker Compose;
- Swagger;
- Unit Tests;
- асинхронная обработка;
- очередь задач;
- Job Status;
- reconciliation report;
- сохранение raw/parsing/canonical версий;
- архитектурные диаграммы;
- LangGraph workflow.

---

## 12. Главный фокус

Это задание оценивает:

- инженерное мышление;
- архитектуру;
- проектирование data pipeline;
- работу с LLM;
- качество промптов;
- документацию;
- расширяемость решения.

Ожидается аккуратный, логичный и расширяемый прототип.
