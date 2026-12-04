# Agent Firewall

A full-stack AI firewall that inspects LLM prompts, tool calls, and responses in real time.
Built with FastAPI + LangChain (backend) and React + Tailwind + Recharts (frontend), backed by PostgreSQL.

---

## Quick Start Commands

### 1. Docker — Start PostgreSQL
```bash
# Run from the project root
docker compose up -d
```
> **Windows note:** If you have PostgreSQL installed locally, it may conflict on port 5432.
> Stop it first (run PowerShell as Administrator):
> ```bash
> net stop postgresql-x64-18
> ```

---

### 2. Backend
```bash
cd backend

# Create and activate virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Mac/Linux

# Install dependencies
pip install -r requirements.txt

# Create .env from example
copy .env.example .env        # Windows
# cp .env.example .env        # Mac/Linux

# Edit .env and set your GROQ_API_KEY (see Environment Variables section below)

# Start the backend server
uvicorn app.main:app --reload
```
Backend runs at: **http://localhost:8000**
Health check: **http://localhost:8000/health**

---

### 3. Frontend
```bash
cd frontend

# Install dependencies
npm install

# Start the dev server
npm run dev
```
Frontend runs at: **http://localhost:5173**

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` and fill in the values:

```env
# PostgreSQL connection (matches Docker credentials in docker-compose.yml)
DATABASE_URL=postgresql+psycopg2://firewall:firewall@127.0.0.1:5432/firewall

# LLM — choose Groq (cloud) OR Ollama (local)
GROQ_API_KEY=your_groq_api_key_here     # get free key at https://console.groq.com
GROQ_MODEL=openai/gpt-oss-20b           # currently available free-tier model

# Ollama (alternative to Groq — no API key needed)
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2

# Frontend origin for CORS
CORS_ORIGINS=http://localhost:5173
```

> **LLM selection:** If `GROQ_API_KEY` is set, Groq is used. If not, Ollama is used.
> Free Groq key: https://console.groq.com (no credit card required)
> Ollama download: https://ollama.com/download — then run `ollama pull llama3.2`

---

## Database / Data

The project uses **PostgreSQL 16** (via Docker). No external dataset is required.

The database is auto-created on first startup with two tables:

| Table | Purpose |
|---|---|
| `logs` | Every firewall decision: prompt, verdict (ALLOW/BLOCK/FLAG), risk score, rules triggered, LLM response |
| `assignments` | Sample company assignments seeded automatically on startup |

**Seed data** (auto-inserted on first run):

| Company | Code | Policy |
|---|---|---|
| Acme Analytics | ACME-DS-101 | `none` — No AI allowed |
| Northwind Labs | NW-ENG-204 | `hints_only` — Hints only |
| Globex | GLX-OPEN-007 | `full` — AI fully permitted |

---

## Docker Details

```yaml
# docker-compose.yml
PostgreSQL 16
  user:     firewall
  password: firewall
  database: firewall
  port:     5432
```

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/chat` | Send prompt through firewall + agent |
| GET | `/api/stats` | Dashboard stats |
| GET | `/api/logs` | Firewall log history |
| GET | `/api/simulate/presets` | Built-in attack presets |
| POST | `/api/simulate` | Run batch simulation |
| GET | `/api/assignments` | List assignments |
| POST | `/api/assignments` | Add assignment |
| DELETE | `/api/assignments/{id}` | Delete assignment |
| POST | `/api/assessment/check` | Check text against firewall rules |

---

## How Enforcement Works

1. `POST /api/chat` → `firewall.evaluate_input` checks the prompt → returns ALLOW / BLOCK / FLAG
2. **BLOCK**: LLM is never called. Request rejected immediately.
3. **ALLOW / FLAG**: Agent runs, but each tool call is checked by `firewall.check_tool` before execution.
4. The LLM response is scanned by `firewall.scan_output` for secret leakage before being returned.
5. Every step is logged to PostgreSQL.

**Agent tools available:**
- `calculator` — evaluates arithmetic expressions
- `search_kb` — searches internal knowledge base
- `read_file` — reads files from a sandboxed folder
- `send_email` — simulated email sending (no real emails sent)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.10+, FastAPI, LangChain, SQLAlchemy |
| LLM | Groq API or Ollama (local) |
| Database | PostgreSQL 16 (Docker) |
| Frontend | React 18, Vite, Tailwind CSS, Recharts |
| Container | Docker Compose |
