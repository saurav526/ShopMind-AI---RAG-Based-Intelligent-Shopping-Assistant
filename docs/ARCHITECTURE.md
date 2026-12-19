# ShopMind AI — System Architecture & Component Responsibilities

This document defines the production system architecture, runtime request flows, component boundaries, and data storage separation for **ShopMind AI**.


---

## 1. High-Level Container Architecture

```mermaid
flowchart TB
    User(["Shopper / Admin Browser"]) -->|"HTTPS / REST JSON"| Frontend["Frontend SPA\nReact 18 + TypeScript + Tailwind + Recharts\n(Vite Dev :5173 / Nginx :80)"]
    Frontend -->|"REST API + JWT Bearer"| API["FastAPI Application Server\n(:8000 / Uvicorn)"]

    subgraph BackendCore["Backend Modular Monolith (backend/app/)"]
        API --> Middleware["CORS + Sliding-Window Rate Limiter\n(api/deps.py, core/security.py)"]
        Middleware --> SecGate["OWASP LLM Input Guardrail\n(security/guardrails.py)"]
        SecGate --> Agent["LangGraph Agentic Orchestrator\n(agents/shopping_agent.py)"]
        Agent --> RAG["Hybrid RAG Pipeline\nFAISS + BM25 + RRF + Reranker\n(rag/pipeline.py)"]
        Agent --> Eval["RAG Evaluation Engine\n(evaluation/evaluator.py)"]
        API --> Ingest["Multi-Source Ingestion Engine\n(rag/ingestion.py)"]
        API --> DS["Data Science & ML Lab Engine\n(services/data_science.py)"]
    end

    RAG -->|"384-D Dense Vectors"| VectorFS[("FAISS Index + Metadata\n(data/vector_index/)")]
    BackendCore -->|"Parameterized SQLAlchemy ORM"| RelDB[("PostgreSQL 16 (Primary)\nSQLite Fallback (Local Dev)")]
    Middleware -->|"Rate Limit / Cache"| Redis[("Redis 7")]
    Agent -->|"HTTPS GenerateContent"| Gemini["Google Gemini API\n(gemini-3.5-flash-lite)"]
```

---

## 2. End-to-End Request & RAG Execution Sequence

```mermaid
sequenceDiagram
    autonumber
    actor U as User / Shopper
    participant FE as React AssistantPage
    participant API as FastAPI /api/chat
    participant SEC as AISecurityGuard
    participant LG as LangGraph ShopMindAgent
    participant RAG as HybridRAGEngine
    participant LLM as Google Gemini SDK / Grounded Synthesizer
    participant DB as SQLAlchemy DB

    U->>FE: Submit query ("laptop under ₹75,000 with 16GB RAM")
    FE->>API: POST /api/chat (Bearer JWT optional, conversation_id)
    API->>DB: Load Conversation & active_constraints + cross-user check
    API->>SEC: inspect_user_query(query)
    alt Prompt Injection / SQLi / XSS Detected
        SEC->>DB: Persist SecurityEvent (blocked=True)
        SEC-->>API: safe=False (block reason)
        API-->>FE: HTTP 200 with Security Guardrail block notice
    else Query Safe
        API->>LG: run(query, prior_constraints, last_recommended_ids)
        LG->>RAG: QueryAnalyzer.analyze() -> intent, constraints, rewritten_query
        RAG->>RAG: FAISS IndexFlatIP search + Okapi BM25 search
        RAG->>RAG: Reciprocal Rank Fusion (RRF k=20) + Metadata Filter
        RAG->>RAG: Cross-Feature & Bayesian Shrinkage Reranking
        RAG-->>LG: Top-K grounded product docs + confidence_score
        LG->>LLM: Prompt with <UNTRUSTED_PRODUCT_EVIDENCE> boundaries
        LLM-->>LG: Grounded response citing Product IDs (PROD-XXX-NNN)
        LG->>SEC: validate_grounded_output(answer, retrieved_products)
        SEC-->>LG: Redact unverified IDs or secret patterns
        LG-->>API: Structured ChatResponse payload
        API->>DB: Save redacted user Message, assistant Message & updated constraints
        API-->>FE: Render answer, ProductCards, Comparison Matrix & Citations
    end
```

---

## 3. Component Responsibilities Matrix

| Module | File Path | Core Responsibilities |
| :--- | :--- | :--- |
| **App Bootstrapper** | [main.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/main.py) | Initializes SQLAlchemy schema, seeds admin/demo RBAC users, syncs `sample_products.csv`, builds FAISS+BM25 index, starts the 300s wishlist price-drop alert loop, emits `X-Request-ID`/`X-Process-Time-Ms` telemetry, and runs baseline evaluation & security scan on cold start. |
| **Configuration & Logging** | [config.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/config.py) | Loads typed Pydantic settings from `.env`, configures JSON-structured logging, and attaches `SensitiveLogFilter` to redact Gemini keys (`AIza...`, `AQ....`), `sk-*`, `Bearer` JWTs, and JSON password/key/secret fields. |
| **Cache & Telemetry** | [cache.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/cache.py), [metrics.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/metrics.py) | Provides thread-safe TTL `QueryCache` (`120s` TTL, `256` entries) invalidated on re-index, and `MetricsRegistry` tracking p50/p95 latencies, cache hit rate, LLM provider counts, and Prometheus exposition (`/api/metrics/prometheus`). |
| **Auth & Rate Limiting** | [security.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/security.py), [deps.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/api/deps.py) | Implements `bcrypt` password hashing, `HS256` JWT issuance/validation, `get_current_user` / `get_admin_user` RBAC dependencies, and sliding-window `RateLimiter` (Redis-backed with in-memory fallback). |
| **REST API Layer** | [routes.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/api/routes.py), [schemas.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/schemas/schemas.py) | Exposes 39 typed `/api/*` endpoints (plus `/` root health) across Auth, Shopping Assistant (REST + SSE), Products (including External URL Compare), RAG, Evaluation, Security, Admin, Wishlist/Alerts, Observability, and Data Science Lab. |
| **Ingestion Engine** | [ingestion.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/ingestion.py) | Validates `.csv`/`.json` uploads (extension, 10MB cap, UTF-8), normalizes prices/specs, detects duplicates, sanitizes untrusted text, and records `IngestionJob` rows. |
| **Hybrid RAG Engine** | [pipeline.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/pipeline.py) | Runs `QueryAnalyzer` (intent, category/brand/budget/spec/negation/superlative/small-talk extraction, query expansion), `EmbeddingEngine` (`all-MiniLM-L6-v2` + TF-IDF fallback), `BM25Index`, `FAISS`/`NumpyInnerProductIndex`, RRF, and domain reranking. |
| **Agentic Orchestrator** | [shopping_agent.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/agents/shopping_agent.py) | Compiles the 4-node LangGraph `StateGraph` (`security_gate` -> `retrieve_and_tool_route` -> `generate_grounded_response` -> `verify_grounding`), implements `ShoppingTools` (8 tools), and calls Google Gemini (`google-genai` / REST) with deterministic grounded fallback. |
| **External URL & Price Alerts** | [url_extractor.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/url_extractor.py), [price_alerts.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/price_alerts.py) | SSRF-guarded external webpage extractor (JSON-LD, OpenGraph, HTML spec tables) with indirect injection sanitization, and wishlist target-price drop evaluator. |
| **Evaluation Framework** | [evaluator.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/evaluation/evaluator.py), [ci_gate.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/evaluation/ci_gate.py) | Executes the 156-question benchmark (15 categories), computes retrieval & RAGAS-aligned generation metrics, stores `EvaluationRun`/`EvaluationResult`, exports CSV/JSON reports, and enforces CI thresholds. |
| **AI Security Layer** | [guardrails.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/security/guardrails.py), [scanner.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/security/scanner.py) | Enforces OWASP LLM01/02/05/06/07/09/10 input inspection, document sanitization, output grounding checks, secret redaction, and runs the 10-vector automated security suite. |
| **Data Science Engine** | [data_science.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/services/data_science.py) | Computes Empirical Bayes shrinkage ratings, category price Z-scores/IQRs, 384-D -> 2D PCA manifolds with K-Means clusters, 5-way retrieval ablation, and 400-iteration bootstrap 95% CIs. |
| **Relational Models** | [models.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/models/models.py) | Defines 13 SQLAlchemy 2.0 ORM tables with foreign keys, check constraints, unique constraints, and composite indexes. |
| **Frontend SPA** | [frontend/src/](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/App.tsx) | Provides 9 interactive routes (`/`, `/assistant`, `/explorer`, `/compare`, `/wishlist`, `/evaluation`, `/datascience`, `/security`, `/admin`) connected via typed Axios client & SSE streamer ([api.ts](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/services/api.ts)). |

---

## 4. Relational Database & Vector Store Separation

Relational state and vector embeddings are logically and physically separated:

- **Relational Store (PostgreSQL 16 / SQLite fallback)**:
  - `users`, `user_preferences`, `conversations`, `messages` (Auth, RBAC, and isolated multi-turn memory)
  - `wishlist_items`, `saved_comparisons` (Per-user persisted wishlist, target-price drop alert state, and comparison snapshots)
  - `product_categories`, `products` (Authoritative catalog source of truth with `CHECK price >= 0` and `CHECK rating >= 0 AND rating <= 5`)
  - `evaluation_runs`, `evaluation_results` (Benchmark telemetry and per-question audit history)
  - `security_events`, `ingestion_jobs`, `audit_logs` (Operational observability and compliance trails)
- **Vector Store (`data/vector_index/`)**:
  - `products.faiss` (or `products_vectors.npy` fallback) + `metadata.json` storing normalized 384-D embeddings synchronized with `products` via `rag_engine.ensure_initialized(db)` whenever database row count changes or admin triggers `/api/rag/reindex`.
