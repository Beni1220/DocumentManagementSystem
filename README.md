# Document Management System — Sprint 6

## Start

Install Docker Compose and .NET 10 SDK. Copy `.env.example` to `.env` and set your own passwords. The GenAI worker also uses `GEMINI_API_KEY` and `GEMINI_MODEL`; supply a valid API key before starting all services.

```powershell
dotnet build DocumentManagementSystem.slnx
docker compose up -d --build
```

The API is at `http://localhost:8080`, and the frontend is at `http://localhost`.

## Integration test HOWTO

From the project root in PowerShell, run:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/test-sprint6.ps1
```

The test creates a unique external access-log XML file, runs the actual batch container, checks that the file moved to the archive, and queries PostgreSQL for the imported event. It prints `PASS` only when the entire story succeeds. It requires a working Docker daemon.

## Daily access-log batch

The `batch` service runs daily at 01:00 in the `Europe/Vienna` time zone. Set `BATCH_DAILY_TIME` (`HH:mm`), `BATCH_TIME_ZONE` (IANA time-zone name), or `BATCH_FILE_PATTERN` (for example `access-*.xml`) in `.env` to configure it. Input and archive folders are bind-mounted at `batch/input` and `batch/archive`. Place files in the input folder before the next run. To process them immediately:

```powershell
docker compose run --rm batch --once
```

See `batch/input/access-sample.xml` for the XML format. Root element `accessLogs` requires `source`; each `event` requires `id`, `occurredAt` (ISO 8601 with offset), `actor`, `action`, `resource`, and `outcome`. All events in a file are inserted in one database transaction. Invalid files stay in the input folder for correction. Successfully imported files move to the archive. Replaying a file does not duplicate events because `(source, event_id)` is unique.

Verify the sample data with:

```powershell
docker compose exec db psql -U $env:POSTGRES_USER -d $env:POSTGRES_DB -c 'SELECT source, event_id, occurred_at, actor, action, resource, outcome FROM access_log_imports ORDER BY occurred_at;'
```
if it doens't work try this
```powershell
"SELECT source, event_id, occurred_at, actor, action, resource, outcome FROM access_log_imports ORDER BY occurred_at;" | docker compose exec -T db sh -c 'psql -U $POSTGRES_USER -d $POSTGRES_DB'
```


To prepare the submission ZIP after running the build and integration test, run `powershell -ExecutionPolicy Bypass -File scripts/package-sprint6.ps1`. It creates `DocumentManagementSystem-Sprint6.zip` without local secrets such as `.env`, build outputs, or archived input files. Upload that ZIP to the Moodle Sprint 6 submission.

## Architecture

The application follows a layered architecture:

- Presentation Layer: REST API and web frontend
- Business Logic Layer: document management and processing logic
- Data Access Layer: repositories and database access
- Domain Layer: entities, DTOs and messages

Dependency Injection is used to reduce coupling between components.

## Technologies

- ASP.NET Core: REST API
- Entity Framework Core: database access
- PostgreSQL: metadata and access logs
- MinIO: PDF storage
- RabbitMQ: asynchronous communication
- Tesseract and Ghostscript: OCR processing
- Elasticsearch: full-text search
- Google Gemini: document summarization
- Nginx: reverse proxy and web frontend
- Docker Compose: containerized deployment
- xUnit and Moq: unit testing

## Document Versioning

Users can upload new versions of existing documents.

Each version is stored as a separate document with its own
metadata and PDF file. The DocumentVersion entity connects
related documents through a GroupId and a version number.

Only the latest version is displayed in the document list.
Previous versions can be accessed through the version history.

Deleting a document also deletes its associated versions.

## Testing

Run the unit tests from the project root:

    dotnet test DocumentManagementSystem.Test

Unit tests use mocks to isolate the business logic
and presentation layer from external dependencies.

The integration test verifies the batch processing workflow
using Docker and PostgreSQL.

## Error Handling

The application uses custom exceptions, structured logging
and compensating actions to handle failures.

If a document upload fails, the application attempts to
remove already created database entries and stored files.

## System Overview

```mermaid
flowchart TD
    Web[Web Frontend] --> Nginx
    Nginx --> API[REST API]
    API --> BL[Business Logic]
    BL --> DAL[Data Access Layer]
    DAL --> DB[(PostgreSQL)]
    BL --> MinIO[(MinIO)]
    BL --> RabbitMQ
    API --> ES[(Elasticsearch)]
    RabbitMQ --> OCR[OCR Worker]
    RabbitMQ --> IDX[Indexing Worker]
    RabbitMQ --> AI[GenAI Worker]
    IDX --> ES
    AI --> Gemini
    Batch[Batch Service] --> DB
    XML[XML Access Logs] --> Batch
```

