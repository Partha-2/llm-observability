# LLM Observability System

A full-stack observability system for monitoring LLM inference calls. Built with React, Express, and PostgreSQL, running in Docker Compose.

---

## Setup (3 commands)

```bash
cp .env.example .env
# edit .env and add your GROQ_API_KEY

docker-compose up --build
```

Open **http://localhost:5173** in your browser.

---

## Architecture Overview

```
Browser (React + Vite)
    │
    ├── SDK ──▶ Groq API (streaming chat completions)
    │              │
    │              ▼ (async, fire-and-forget)
    │         Ingestion API (Express.js)
    │              │
    │              ▼
    │         PostgreSQL
    │
    └── Dashboard ──▶ Ingestion API (GET /stats)
```

**Flow:**
1. User types a message in the ChatWindow
2. SDK calls Groq API directly with streaming
3. On completion, SDK fires a POST to the Ingestion API with latency, token counts, PII-redacted previews
4. Ingestion API stores the log in PostgreSQL
5. Dashboard queries GET /stats to render charts

---

## Schema Design Decisions

- **Separate tables** — `conversations` and `inference_logs` are intentionally separate. Chat history ≠ observability data. They have different retention, access patterns, and privacy requirements.
- **Soft delete** — `conversations.deleted_at` preserves log integrity. The conversation disappears from the UI but the inference logs remain for analytics.
- **PII redaction** — `input_preview` and `output_preview` are capped at 200 chars and redacted via `redactPII()` before leaving the browser. Raw user messages are stored in `messages.content` but never in `inference_logs`.
- **Indexes** — `created_at DESC` for fast dashboard queries, `session_id` for log lookups, `updated_at DESC` for conversation list sorting (with `WHERE deleted_at IS NULL` partial index).

---

## Tradeoffs

- **Groq API key in frontend** — Acceptable for demo. In production, move LLM calls to a backend proxy to keep the API key server-side.
- **Fire-and-forget logging** — `fetch().catch(() => {})` means chat is never blocked by ingestion failures, but logs can be lost if the Ingestion API is down. Production fix: add a Redis queue.
- **In-memory nothing** — All state lives in PostgreSQL. Conversations survive page refreshes, container restarts, and redeploys.
- **SSE parsing** — Custom SSE parser in the SDK (no external dependency) keeps the bundle small.

---

## Example Curl Commands

### POST /logs — Send an inference log

```bash
curl -X POST http://localhost:3001/logs \
  -H "Content-Type: application/json" \
  -d '{
    "session_id": "550e8400-e29b-41d4-a716-446655440000",
    "model": "llama-3.3-70b-versatile",
    "provider": "groq",
    "latency_ms": 1234,
    "input_tokens": 45,
    "output_tokens": 120,
    "status": "success",
    "input_preview": "Hello, how are you?",
    "output_preview": "I am doing well, thank you!",
    "timestamp": "2026-05-22T12:00:00Z"
  }'
```

### GET /logs — List recent logs

```bash
curl "http://localhost:3001/logs?limit=10&offset=0"
```

### POST /conversations — Create a conversation

```bash
curl -X POST http://localhost:3001/conversations \
  -H "Content-Type: application/json" \
  -d '{"title": "Hello, world!"}'
```

### GET /conversations — List conversations

```bash
curl http://localhost:3001/conversations
```

### GET /conversations/:id — Get conversation with messages

```bash
curl http://localhost:3001/conversations/550e8400-e29b-41d4-a716-446655440000
```

### POST /conversations/:id/messages — Add a message

```bash
curl -X POST http://localhost:3001/conversations/550e8400-e29b-41d4-a716-446655440000/messages \
  -H "Content-Type: application/json" \
  -d '{"role": "user", "content": "What is the capital of France?"}'
```

### DELETE /conversations/:id — Soft delete a conversation

```bash
curl -X DELETE http://localhost:3001/conversations/550e8400-e29b-41d4-a716-446655440000
```

### GET /stats — Dashboard metrics

```bash
curl http://localhost:3001/stats
```

---

## What I Would Improve With More Time

1. **Move LLM calls to backend** — Hide the Groq API key by proxying through ingestion-api
2. **Redis queue** — Guaranteed log delivery between SDK and ingestion
3. **Authentication** — Session tokens for multi-user support
4. **Retry logic** — Exponential backoff in SDK for failed log deliveries
5. **OpenTelemetry** — Distributed tracing across frontend → ingestion → DB

---

## Failure Handling

| Scenario | Behavior |
|---|---|
| Ingestion API down | SDK swallows the error, chat continues unaffected |
| Groq API error | SDK captures error, logs with `status='error'`, shows message in UI |
| PostgreSQL down | Ingestion API returns 503, SDK fire-and-forget catches silently |
| Page refresh | Conversations reload from DB (no in-memory state loss) |
