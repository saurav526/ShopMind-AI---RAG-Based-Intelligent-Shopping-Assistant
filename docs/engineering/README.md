# ShopMind AI — Production Engineering Playbook (`docs/engineering/`)

This directory contains the operational, reliability, data governance, and release engineering documentation required to operate **ShopMind AI** as a real-world production software product.

---

## Playbook Index

| Document | Audience | Purpose |
| :--- | :--- | :--- |
| **[OBSERVABILITY_AND_SLOS.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/OBSERVABILITY_AND_SLOS.md)** | SRE / Backend Engineers | Service Level Indicators (SLIs), SLO targets, Prometheus scrape metrics, alerting rules, and structured `X-Request-ID` log schemas. |
| **[INCIDENT_RUNBOOK.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/INCIDENT_RUNBOOK.md)** | On-Call Engineers | Step-by-step triage and recovery procedures for Gemini outages, PostgreSQL/Redis degradation, FAISS index drift, security bursts, and price-alert worker failures. |
| **[PRODUCTION_READINESS_CHECKLIST.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/PRODUCTION_READINESS_CHECKLIST.md)** | Tech Leads / DevOps | Pre-launch hardening gate distinguishing controls already implemented in code vs. infrastructure actions required before public internet exposure. |
| **[DATA_AND_CATALOG_OPERATIONS.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/DATA_AND_CATALOG_OPERATIONS.md)** | Data / Catalog Ops | Product ingestion contracts (`.csv`/`.json`), indirect injection sanitization, FAISS+BM25 re-indexing lifecycle, cache invalidation, and synthetic vs. live data boundaries. |
| **[CONTRIBUTING_AND_RELEASE.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/CONTRIBUTING_AND_RELEASE.md)** | All Contributors | Branching, local quality gates (`pytest` + `ci_gate` + `tsc/vite`), Alembic migration workflow, and production release checklist. |

---

## Core System Documentation

- [ARCHITECTURE.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/ARCHITECTURE.md) — Container topology, sequence flows, and module matrix.
- [DESIGN_DECISIONS.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/DESIGN_DECISIONS.md) — Architecture Decision Records (`ADR-001` through `ADR-007`).
- [API_REFERENCE.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/API_REFERENCE.md) — 39-endpoint REST API & SSE contract.
- [EVALUATION.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/EVALUATION.md) — 156-question RAGAS/DeepEval benchmark and ablation results.
- [SECURITY.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/SECURITY.md) — OWASP LLM Top 10 guardrails, SSRF defense, and 10-vector audit.
- [TESTING.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/TESTING.md) — 66-test automated backend suite and CI verification.
- [DEPLOYMENT.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/DEPLOYMENT.md) — Local setup, Docker Compose, and Alembic runbook.

---

## Quick Operational Commands

```bash
# Liveness / DB readiness probe
curl -fsS http://127.0.0.1:8000/api/health

# Deep component health (DB, Vector Store, Gemini config, Security)
curl -fsS http://127.0.0.1:8000/api/admin/system-health

# JSON & Prometheus telemetry
curl -fsS http://127.0.0.1:8000/api/metrics
curl -fsS http://127.0.0.1:8000/api/metrics/prometheus

# Run 10-vector security verification suite
curl -fsS -X POST http://127.0.0.1:8000/api/security/test
```
