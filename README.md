# InvoMind — Agentic AI Intelligent Invoice Processing System

Full-stack intelligent invoice ingestion, OCR/PDF extraction, multi-agent AI validation, duplicate & anomaly detection, RBAC approval workflows, ERP integration, and audit analytics.

## Repository Structure

- [`backend/`](backend/) — FastAPI + SQLAlchemy + Alembic + LangGraph-style 8-agent pipeline + PyMuPDF/OpenCV/Tesseract + Celery/Redis + Pytest suite (21 SQL tables, 64 REST routes).
- [`frontend/`](frontend/) — React 19 + TypeScript + Vite 6 + Tailwind CSS v4 web application connected directly to all FastAPI endpoints.

## Quick Start (Local Development)

### Prerequisites

- Windows with PowerShell
- Python 3.12 or newer
- Node.js 22 LTS
- Optional: Tesseract (OCR for scanned invoices) and Redis (background workers)

### Run with one command

From the project root:

```powershell
powershell -ExecutionPolicy Bypass -File .\run.ps1
```

The script:
- creates `backend/.venv` if it is missing, and recreates it if it is broken
- installs Python and npm packages when needed
- creates `backend/.env` from `.env.example` if it is missing
- applies database migrations
- starts the backend and frontend in the same window

| Service | URL |
| --- | --- |
| Web app | `http://127.0.0.1:3000` |
| Swagger UI | `http://127.0.0.1:8000/docs` |

Press `Ctrl+C` to stop both. Ports 3000 and 8000 must be free before you start. Vite proxies `/api/*` and `/health` to the backend.

### Manual start (alternative)

These steps assume dependencies are installed and `backend/.env` exists.

Backend:

```powershell
cd backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Frontend, in a second terminal:

```powershell
cd frontend
$env:ComSpec = "C:\Windows\System32\cmd.exe"
node .\node_modules\vite\bin\vite.js --port 3000 --host 127.0.0.1
```

See [`backend/README.md`](backend/README.md) for the detailed backend guide.

### Sample Invoices for Testing

Generate or upload sample invoices from `backend/samples/`:
- `backend/samples/sample_valid_invoice.pdf`
- `backend/samples/sample_invalid_math_invoice.pdf`
- `backend/samples/sample_scanned_invoice.png`

## Verification Commands

- **Backend tests & schema check:**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m alembic check
  .\.venv\Scripts\python.exe -m pytest
  ```
- **Frontend typecheck & production build:**
  ```powershell
  cd frontend
  $env:ComSpec = "C:\Windows\System32\cmd.exe"
  node .\node_modules\typescript\bin\tsc -b
  node .\node_modules\vite\bin\vite.js build
  ```
