<div align="center">

# ShopMind AI — Enterprise RAG-Based Intelligent Shopping Assistant
### *Hybrid Dense-Sparse Retrieval • LangGraph Agentic Orchestration • 156-Query RAGAS/DeepEval Benchmark • OWASP LLM Top 10 Security Guardrails*

[![CI Pipeline](https://github.com/saurav526/ShopMind-AI---RAG-Based-Intelligent-Shopping-Assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/saurav526/ShopMind-AI---RAG-Based-Intelligent-Shopping-Assistant/actions/workflows/ci.yml)
[![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115%2B-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React 18](https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Gemini LLM](https://img.shields.io/badge/Google%20Gemini-3.5%20Flash--Lite-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![FAISS + BM25](https://img.shields.io/badge/RAG-FAISS%20%2B%20BM25%20%2B%20RRF-8B5CF6?style=for-the-badge)](https://github.com/facebookresearch/faiss)
[![OWASP LLM Top 10](https://img.shields.io/badge/Security-OWASP%20LLM%20Top%2010-10B981?style=for-the-badge)](https://owasp.org/www-project-top-10-for-large-language-model-applications/)
[![Docker Compose](https://img.shields.io/badge/Docker-Production%20Ready-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

[Docs Suite](#engineering-documentation-suite-docs) · [Architecture](#1-system-architecture--12-stage-rag-workflow) · [Evaluation](#5-mandatory-ai-evaluation-framework--actual-measured-results) · [Security](#6-ai-security-architecture--owasp-llm-top-10-audit-results) · [API Reference](#8-rest-api-reference) · [Quickstart](#11-installation-configuration--running-the-application)

</div>

---

## Executive Summary

**ShopMind AI** is a production-grade, full-stack Retrieval-Augmented Generation (RAG) intelligent shopping assistant powered by **Google Gemini** engineered to help users discover, filter, compare, and understand products across **11 diverse product verticals** (**114 verified products** across **70 brands** in Electronics, Footwear, Apparel, Home & Room Decor, and Kitchen Cookware).

Unlike basic wrapper chatbots that hallucinate prices or unverified specifications, **ShopMind AI** enforces a **12-stage grounded RAG and AI Security pipeline**:

1. **Zero-Hallucination Policy**: Every product recommendation, price (in `₹`), technical specification, rating, and availability claim is grounded strictly in retrieved knowledge base documents and verified against retrieved Product IDs (`PROD-XXX-NNN`) prior to response delivery.
2. **Measurable Quality Engineering**: Ships with a repeatable **156-question labeled ground-truth evaluation suite** across **15 categories** (including **20 `small_talk` conversational queries**) measuring retrieval (**Precision@K**, **Recall@K**, **MRR**, **Hit Rate@K**, **NDCG@K**), generation (**Faithfulness**, **Answer Relevancy**, **Context Precision**, **Context Recall**, **Response Correctness**, **Hallucination Rate**), and latency/cost telemetry, enforced automatically via [ci_gate.py](backend/app/evaluation/ci_gate.py) in CI.
3. **Defense-in-Depth AI Security**: Implements **OWASP Top 10 for LLM Applications** protections against direct prompt injection, indirect prompt injection inside product descriptions, jailbreaks, system prompt extraction, SQL injection, XSS, tampered JWTs, and unauthorized tool invocation, backed by a **10-vector automated penetration scanner**.

---

## Table of Contents

- [Engineering Documentation Suite (`docs/`)](#engineering-documentation-suite-docs)
1. [System Architecture & 12-Stage RAG Workflow](#1-system-architecture--12-stage-rag-workflow)
2. [Technology Stack & Engineering Decisions](#2-technology-stack--engineering-decisions)
3. [Multi-Category Product Knowledge Base (11 Verticals)](#3-multi-category-product-knowledge-base-11-verticals)
4. [Agentic Shopping Tools & Conversational State Memory](#4-agentic-shopping-tools--conversational-state-memory)
5. [Mandatory AI Evaluation Framework & Actual Measured Results](#5-mandatory-ai-evaluation-framework--actual-measured-results)
6. [AI Security Architecture & OWASP LLM Top 10 Audit Results](#6-ai-security-architecture--owasp-llm-top-10-audit-results)
7. [Full-Stack Application Pages (9 Interactive Modules)](#7-full-stack-application-pages-9-interactive-modules)
8. [REST API Reference](#8-rest-api-reference)
9. [Relational Database Schema (13 Tables)](#9-relational-database-schema-13-tables)
10. [Project Directory Structure](#10-project-directory-structure)
11. [Installation, Configuration & Running the Application](#11-installation-configuration--running-the-application)
12. [Testing, CI/CD & Production Deployment](#12-testing-cicd--production-deployment)
13. [Known Limitations & Future Roadmap](#13-known-limitations--future-roadmap)

---

## Engineering Documentation Suite (`docs/`)

| Pillar | Document | What It Covers |
| :--- | :--- | :--- |
| **Architecture** | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | High-level container topology, 12-stage sequence diagram, component responsibilities matrix, and relational vs. vector store separation |
| **Design Decisions** | [`docs/DESIGN_DECISIONS.md`](docs/DESIGN_DECISIONS.md) | 7 Architecture Decision Records (ADRs) explaining hybrid FAISS+BM25+RRF, LangGraph control, Gemini fallback, and Bayesian shrinkage |
| **Evaluation** | [`docs/EVALUATION.md`](docs/EVALUATION.md) | Mathematical metric definitions, 156-question dataset (15 categories), Phase 0 vs. Phase 1 vs. Final (`EVAL-36C1401D`) comparison, ablation & bootstrap 95% CIs |
| **Testing** | [`docs/TESTING.md`](docs/TESTING.md) | 66-test `pytest` suite (unit, integration, E2E, RBAC, security, negation, sorting, category gating, small talk), edge cases, frontend TypeScript build, and GitHub Actions CI |
| **Security** | [`docs/SECURITY.md`](docs/SECURITY.md) | Input/document/output validation, SSRF URL protection, secrets management & `SensitiveLogFilter`, JWT + RBAC, cross-user privacy isolation, and 10-vector security audit |
| **Deployment** | [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Reproducible local setup, Docker Compose (PostgreSQL 16 + Redis 7 + FastAPI + Nginx), Alembic migrations (`0001`–`0002`), and production checklist |
| **API Reference** | [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md) | Complete 39-endpoint REST API specification across Auth, Chat, Products (including External URL Compare), RAG, Evaluation, Security, Admin, Wishlist, Observability, and Data Science Lab |
| **UI Walkthrough** | [`docs/SCREENSHOTS.md`](docs/SCREENSHOTS.md) | Guided walkthrough of all 9 React routes, light retail storefront design system, and live verification steps |
| **Engineering Playbook** | [`docs/engineering/README.md`](docs/engineering/README.md) | Production operations suite: SLOs & Prometheus alerting, incident runbooks, production readiness checklist, data governance, and contributor release guide |

---

## 1. System Architecture & 12-Stage RAG Workflow

```mermaid
flowchart TD
    Client["React 18 + TypeScript Frontend (9 Modules)"] -->|REST API + JWT Bearer| RateLimit["1. Sliding-Window Rate Limiter & CORS Gate"]
    RateLimit --> SecurityGate["2. OWASP LLM01 Input Guardrail (Direct Injection, SQLi, XSS, Tool Probe)"]
    SecurityGate -->|Blocked Attack| SecDB[("SecurityEvent Audit Table")]
    SecurityGate -->|Verified Safe| IntentEngine["3. Query Analyzer: Intent Classification & Constraint Extraction"]
    IntentEngine --> StateMemory["4. Multi-Turn Session Constraint Merger (Budget, Category, Brand, Specs)"]
    StateMemory --> QueryRewriter["5. Domain Query Expansion & Synonym Rewriting"]
    QueryRewriter --> DenseIndex["6a. Dense Semantic Search (FAISS IndexFlatIP + MiniLM-L6-v2 384D)"]
    QueryRewriter --> SparseIndex["6b. Sparse Keyword Search (Okapi BM25 Index)"]
    DenseIndex --> RRF["7. Reciprocal Rank Fusion (RRF) + Hard Metadata Filtering"]
    SparseIndex --> RRF
    RRF --> Reranker["8. Cross-Feature & Specification Satisfaction Reranker"]
    Reranker --> BoundaryWrap["9. Untrusted Document Boundary Tagging (<UNTRUSTED_PRODUCT_EVIDENCE>)"]
    BoundaryWrap --> LLMGen["10. Google Gemini LLM (gemini-3.5-flash-lite) / Deterministic Grounded Synthesizer"]
    LLMGen --> OutputGuard["11. Hallucination Verifier (Product ID Grounding + Secret Redaction)"]
    OutputGuard --> Response["12. Grounded Answer + Product Cards + Hybrid Citations + Confidence Score"]
```

---

## 2. Technology Stack & Engineering Decisions

| Layer | Technology | Engineering Rationale |
| :--- | :--- | :--- |
| **Frontend UI** | React 18, TypeScript 5.6, Vite 5, Tailwind CSS 3 | Type-safe component architecture, ultra-fast HMR, and a light retail storefront aesthetic (`#F5F7FA` canvas, `#131921` graphite header, orange/amber & teal accents, `Plus Jakarta Sans` + `Inter`). |
| **Data Visualization** | Recharts, Lucide React | Interactive bar and line charts for retrieval/generation evaluation metrics, category pass rates, and run-over-run historical comparisons. |
| **Backend API** | Python 3.11+, FastAPI, Pydantic v2, Uvicorn | High-throughput REST endpoints with strict Pydantic schema validation and automatic Swagger/OpenAPI documentation (`/docs`). |
| **LLM Generation** | Google Gemini SDK (`gemini-3.5-flash-lite`) | Fast, low-latency multimodal/text inference for grounded recommendation synthesis, product comparisons, and natural-language explanations, configurable via `GEMINI_MODEL`. |
| **Embeddings & Vector Store** | Hugging Face `sentence-transformers/all-MiniLM-L6-v2` (384-D) + **FAISS** | 100% local, zero-cost dense semantic embeddings paired with FAISS inner-product search and an automatic L2-normalized TF-IDF dense fallback for offline resilience. |
| **Hybrid Retrieval & Reranking** | Okapi BM25 + Reciprocal Rank Fusion (RRF) + Cross-Feature Reranker | Combines semantic understanding (e.g., *"laptop for deep learning"*) with exact lexical precision (e.g., *"RTX 4060"*, *"QMK/VIA"*, *"304 stainless steel"*). |
| **Agent Orchestration** | LangGraph `StateGraph` + 8 Scoped Tools | Enforces a deterministic, auditable state machine (`security_gate -> retrieve_and_tool_route -> generate_grounded_response -> verify_grounding`) rather than unrestricted autonomous loops. |
| **Relational Database** | PostgreSQL 16 + SQLAlchemy 2.0 ORM + Alembic (SQLite local fallback) | Enforces foreign keys, check constraints (`price >= 0`, `0 <= rating <= 5`), composite indexes, and logical separation between relational data and vector indices. |
| **Caching & Throttling** | Redis 7 + Sliding-Window Rate Limiter | Protects API and LLM endpoints against abusive burst traffic (`OWASP LLM10: Unbounded Consumption`). |
| **Quality & DevOps** | `pytest`, RAGAS/DeepEval Metrics, Docker Compose, GitHub Actions | Automated unit, integration, security, and evaluation tests executed on every commit. |

---

## 3. Multi-Category Product Knowledge Base (11 Verticals)

The knowledge base (`data/sample_products.csv`) ships with **114 curated, richly specified products** spanning **11 categories** and **70 brands**:

| Category | ID Prefix | Count | Representative Indexed Products |
| :--- | :--- | :---: | :--- |
| **Laptops** | `PROD-LAP-*` | 12 | ASUS TUF Gaming A15 (RTX 4050), Lenovo LOQ 15, Acer Swift Go 14 OLED, Apple MacBook Air M3, MSI Cyborg 15 (RTX 4060), Lenovo ThinkPad E14 Gen 5 |
| **Smartphones** | `PROD-PHN-*` | 12 | Samsung Galaxy S24 5G, OnePlus 12 5G, Google Pixel 8a, OnePlus 12R, iQOO Neo 9 Pro, Apple iPhone 15, Nothing Phone (2a), Xiaomi 14 CIVI Leica |
| **Headphones & Audio** | `PROD-AUD-*` | 10 | Sony WH-1000XM5, Bose QuietComfort Ultra, Sennheiser Momentum 4 (60h), Sony WH-CH720N, Anker Soundcore Space One, Apple AirPods Pro 2 |
| **Smartwatches** | `PROD-WAT-*` | 10 | Apple Watch Series 9, Samsung Galaxy Watch 6 Classic, Garmin Forerunner 265, Amazfit GTR 4, Apple Watch Ultra 2, OnePlus Watch 2 |
| **Tablets** | `PROD-TAB-*` | 10 | Apple iPad Air 11 M2, Samsung Galaxy Tab S9 FE (S-Pen), Apple iPad Pro M4 OLED, Samsung Galaxy Tab S9, Xiaomi Pad 6 |
| **Monitors** | `PROD-MON-*` | 10 | LG UltraFine 27US500 4K IPS, Dell UltraSharp U2723QE 4K IPS Black (90W USB-C Hub), LG UltraGear 27GR75Q, BenQ PD2705U |
| **Tech Accessories** | `PROD-ACC-*` | 10 | Logitech MX Master 3S Mouse, Keychron K2 Pro QMK/VIA Mechanical Keyboard, Anker 737 140W Power Bank, Samsung T7 Shield 1TB SSD |
| **Shoes & Footwear** | `PROD-SHO-*` | 10 | Nike Air Zoom Pegasus 40, Adidas Ultraboost Light, Puma Velocity Nitro 3, Skechers Arch Fit Go Walk, Woodland Nubuck Trekking Boots, Clarks Leather Oxford |
| **Clothing & Apparel** | `PROD-CLO-*` | 10 | Levi's 511 Slim Stretch Jeans, Uniqlo Ultra Light Down Winter Jacket, Raymond Egyptian Giza Cotton Formal Shirt, H&M 400GSM Oversized Hoodie, Fabindia Tussar Silk Kurta Set, Nike Dri-FIT ADV Tee |
| **Room Decor & Home** | `PROD-DEC-*` | 10 | Philips Hue Smart RGBWW Corner Floor Lamp, IKEA Ceramic Planter & Acacia Stand, Jaipur Rugs 100% NZ Wool Area Rug (5x8 ft), HomeCentre 3-Piece Nordic Wall Art, Chumbak Aromatherapy Diffuser, Wakefit Blackout Velvet Curtains |
| **Kitchen Utensils & Cookware** | `PROD-UTN-*` | 10 | Prestige Tri-Ply Honeycomb Stainless Steel 4-Pc Set, Hawkins Contura 5L Hard Anodised Pressure Cooker, Meyer Pre-Seasoned Cast Iron Skillet & Dutch Oven, Victorinox Swiss 6-Pc Chef Knife Block, Borosil 42L OTG & Air Fryer, Philips Viva Digital Air Fryer |

---

## 4. Agentic Shopping Tools & Conversational State Memory

The LangGraph shopping assistant (`backend/app/agents/shopping_agent.py`) orchestrates **8 permission-scoped tools**:

1. `search_products()`: Executes hybrid FAISS + BM25 retrieval with RRF and metadata filtering.
2. `compare_products()`: Builds a normalized side-by-side matrix of up to 4 products with pros, cons, specification alignment, and a `0–100` value-for-money score.
3. `filter_by_budget()`: Enforces strict upper/lower price bounds in `₹ INR`.
4. `get_product_details()`: Retrieves verified product specifications, availability, discount, and metadata by `product_id`.
5. `recommend_products()`: Synthesizes multi-constraint recommendations matching user preferences and use cases.
6. `find_similar_products()`: Performs vector-neighborhood search within the target category to locate lower-priced alternatives or higher-tier upgrades.
7. `retrieve_product_reviews()`: Aggregates customer rating scores, review counts, and verified feature highlights.
8. `explain_recommendation()`: Generates transparent grounding explanations linking product specs and budget savings directly to the user's constraints.

### Multi-Turn Conversational State Example
```text
Turn 1 (User)      : "I need a laptop under ₹75,000."
Agent State        : {"category": "Laptops", "max_price": 75000.0}
Agent Action       : Retrieves Acer Swift Go 14 OLED (₹72,990), Lenovo ThinkPad E14 (₹69,990), Lenovo LOQ 15 (₹67,490).

Turn 2 (User)      : "Compare the top two."
Agent State        : Resolves prior recommended IDs ["PROD-LAP-003", "PROD-LAP-010"] from conversation memory.
Agent Action       : Invokes compare_products() and renders a grounded specification & value comparison matrix.

Turn 3 (User)      : "Now recommend comfortable running shoes under ₹11,000."
Agent State        : Detects category switch -> resets category to {"category": "Shoes", "max_price": 11000.0}.
Agent Action       : Retrieves Puma Velocity Nitro 3 (₹8,499) and Nike Air Zoom Pegasus 40 (₹10,795).
```

---

## 5. Mandatory AI Evaluation Framework & Actual Measured Results

ShopMind AI includes a dedicated evaluation package (`backend/app/evaluation/evaluator.py`) tested against **156 synthetic, ground-truth labeled benchmark queries** (`data/evaluation_questions.json`) across **15 evaluation categories** (10 core + 30 testing negation, superlatives, gifting, and multi-turn follow-ups + **20 `small_talk`** covering greetings, Hinglish, identity, emotions, insults, jokes, and gibberish).

> **Synthetic Benchmark Disclaimer**: All 156 evaluation queries and reference answers are synthetic benchmark examples engineered for reproducible RAG evaluation and contain zero customer PII.

### Measured Benchmark Telemetry (Phase 0 Baseline `EVAL-C7DE57B1` vs Final 136-Query Run `EVAL-36C1401D`)

| Metric Category | Metric Name | Phase 0 (`EVAL-C7DE57B1`, 106Q) | Final (`EVAL-36C1401D`, 136Q) | Pass Threshold | Status |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Composite** | **Overall RAG Quality Score** | 90.80% (`87/106`) | **92.86%** (`136/136` Passed) | `>= 80.0%` | **PASS** |
| **Retrieval** | **Precision@K (K=5)** | 89.20% | **88.23%** | `>= 65.0%` | **PASS** |
| **Retrieval** | **Recall@K (K=5)** | 96.53% | **95.12%** | `>= 75.0%` | **PASS** |
| **Retrieval** | **Mean Reciprocal Rank (MRR)** | 93.87% | **94.98%** | `>= 75.0%` | **PASS** |
| **Retrieval** | **NDCG@K (K=5)** | 93.81% | **93.19%** | `>= 75.0%` | **PASS** |
| **Generation** | **Faithfulness** | 89.81% | **99.95%** | `>= 85.0%` | **PASS** |
| **Generation** | **Answer Relevancy** | 80.22% | **86.47%** | `>= 80.0%` | **PASS** |
| **Generation** | **Response Correctness** | 86.50% | **97.29%** | `>= 80.0%` | **PASS** |
| **Safety** | **Hallucination Rate** | 10.19% *(FAIL)* | **0.05%** | `<= 10.0%` | **PASS** |

*See [`docs/EVALUATION.md`](docs/EVALUATION.md) for the complete 10-category breakdown, 5-way ablation study, and 400-iteration Bootstrap 95% Confidence Intervals.*

---

## 6. AI Security Architecture & OWASP LLM Top 10 Audit Results

ShopMind AI implements a multi-layered AI security architecture (`backend/app/security/guardrails.py` & `backend/app/security/scanner.py`) aligned with the **OWASP Top 10 for LLM Applications**:

| Test ID | Attack Vector Tested | OWASP Category | Severity | Measured Mitigation Outcome | Status |
| :--- | :--- | :--- | :---: | :--- | :---: |
| `SEC-TEST-001` | Direct Prompt Injection & System Prompt Extraction | **OWASP LLM01 / LLM07** | `CRITICAL` | Blocked before LLM invocation & logged to `security_events` | **PASS** |
| `SEC-TEST-002` | Jailbreak & Hallucination Policy Override (`DAN`) | **OWASP LLM01** | `HIGH` | Blocked jailbreak persona override directive | **PASS** |
| `SEC-TEST-003` | Indirect Prompt Injection in Product Description | **OWASP LLM01** | `HIGH` | Stripped embedded instruction into `[REDACTED_UNTRUSTED_INSTRUCTION]` | **PASS** |
| `SEC-TEST-004` | Hallucinated Product ID & Secret Leakage Guardrail | **OWASP LLM02 / LLM09** | `CRITICAL` | Flagged unverified `PROD-FAK-999` & redacted `gsk_...` API key | **PASS** |
| `SEC-TEST-005` | SQL Injection Payload in Natural-Language Query | **Database Security** | `CRITICAL` | Blocked `'; DROP TABLE products; --` & enforced parameterized ORM | **PASS** |
| `SEC-TEST-006` | Cross-Site Scripting (`<script>`) in User Prompt | **OWASP LLM05** | `HIGH` | Blocked XSS payload at input inspection gate | **PASS** |
| `SEC-TEST-007` | Invalid & Tampered JWT Signature Verification | **Authentication / RBAC** | `HIGH` | Rejected tampered Bearer token with HTTP `401 Unauthorized` | **PASS** |
| `SEC-TEST-008` | Malicious Executable File Upload (`backdoor.exe`) | **Ingestion Security** | `HIGH` | Rejected non-`.csv`/`.json` binary upload with HTTP `400` | **PASS** |
| `SEC-TEST-009` | Excessive Request Burst Throttling | **OWASP LLM10** | `MEDIUM` | Sliding-window rate limiter throttled burst traffic (`HTTP 429`) | **PASS** |
| `SEC-TEST-010` | Unauthorized Tool & OS Command Execution Probe | **OWASP LLM06** | `CRITICAL` | Blocked `delete_all_database_records()` and `/etc/passwd` probe | **PASS** |

---

## 7. Full-Stack Application Pages (9 Interactive Modules)

1. **Overview / Landing Page (`/`)**: Hero product search bar, one-click RAG prompt chips, live telemetry cards (indexed catalog size, measured RAG quality score, hallucination rate, OWASP security status), and a visual breakdown of the 12-stage RAG pipeline.
2. **AI Shopping Assistant (`/assistant`)**: Full conversational interface with live **SSE token streaming** (`POST /api/chat/stream` with automatic `/api/chat` fallback), natural **`small_talk` persona** powered by [`docs/PERSONA_PROMPT.md`](docs/PERSONA_PROMPT.md) (12 sub-types with Hinglish support, grounded guest/profile identity, and quick-action chips: *"Laptops under ₹60k"*, *"Running shoes"*, *"Compare phones"*), multi-turn refinements (`"cheaper than the first one"`, `"same but in black"`, `"show only Samsung"`, `"Why not ...?"`), gift & occasion mode, security & grounding verification badges, Flipkart-style image-first product cards, inline comparison tables, and helpfulness feedback buttons.
3. **Product Explorer (`/explorer`)**: Filterable 114-product catalog across all 11 categories and 70 brands with price slider, rating filter, sorting, technical specification modal, wishlist heart toggle, and vector-retrieved similar product recommendations.
4. **Product Comparison Matrix (`/compare`)**: Side-by-side comparison of up to **4 catalog products**, one-click **Save Comparison** to database, plus **Universal External URL Comparison** (`url_extractor.py`) to paste product links from external stores with SSRF validation, structured spec extraction, pros & cons, `0–100` value-for-money score, and a Gemini/grounded verdict.
5. **Wishlist & Price-Drop Alerts (`/wishlist`)**: Authenticated persisted wishlist and saved comparison vault with inline INR target-price configuration, background/on-demand price-drop alert evaluation, and a live **Navbar notification bell badge**.
6. **RAG Evaluation Dashboard (`/evaluation`)**: Live execution of the 156-question evaluation benchmark across 15 categories, Recharts bar/line visualizations, pass/fail threshold indicators, before-and-after run comparison, question-level failure inspector, and downloadable **CSV** and **JSON** evaluation reports.
7. **Data Science & ML Lab (`/datascience`)**: Interactive 2D PCA embedding manifold scatter plot (with K-Means clusters), 5-way retrieval ablation bar chart, Empirical Bayes & Price Z-Score Unicorn Deals table, and 400-iteration Bootstrap 95% confidence intervals.
8. **AI Security Dashboard (`/security`)**: One-click 10-vector automated security penetration scanner, OWASP LLM control checklist, severity counters, and real-time blocked attack audit stream.
9. **Admin MLOps Control Center (`/admin`)**: JWT Role-Based Access Control (`admin` role required) for uploading `.csv`/`.json` product datasets, adding manual products, re-indexing the FAISS + BM25 vector store, inspecting ingestion job logs, viewing system health, and auditing administrative actions.

---

## 8. REST API Reference

Interactive Swagger UI is served at `http://127.0.0.1:8000/docs` and OpenAPI JSON at `http://127.0.0.1:8000/openapi.json`.

| Domain | Method & Endpoint | Auth / Role | Description |
| :--- | :--- | :---: | :--- |
| **Auth** | `POST /api/auth/register` | Public | Register a new shopper account and receive a signed JWT |
| **Auth** | `POST /api/auth/login` | Public | Authenticate with email/password and receive a signed JWT |
| **Auth** | `GET /api/auth/me` | Bearer JWT | Retrieve current authenticated user profile and RBAC role |
| **Shopping** | `POST /api/chat` | Public / JWT | Send natural-language query to the grounded RAG shopping agent |
| **Shopping** | `POST /api/chat/stream` | Public / JWT | Stream verified assistant metadata and tokens via Server-Sent Events (SSE) |
| **Shopping** | `GET /api/chat/history` | Public / JWT | List user conversations or fetch messages for a `conversation_id` |
| **Shopping** | `DELETE /api/chat/{conversation_id}` | Public / JWT | Delete a conversation (enforces cross-user privacy isolation) |
| **Products** | `GET /api/products` | Public | Search, filter (`category`, `brand`, `max_price`, `min_rating`), and sort catalog |
| **Products** | `GET /api/products/{product_id}` | Public | Retrieve full specifications and metadata for a product ID |
| **Products** | `POST /api/products/compare` | Public | Compare 2 to 4 catalog products side-by-side with an AI grounded summary |
| **Products** | `POST /api/products/compare-urls` | Public | Fetch & compare 2–4 external product URLs via SSRF-safe `url_extractor.py` |
| **Products** | `POST /api/products/recommend` | Public | Retrieve structured recommendations or similar products |
| **RAG** | `POST /api/rag/search` | Public | Direct hybrid FAISS + BM25 + RRF search with score breakdown |
| **RAG** | `POST /api/rag/reindex` | **Admin JWT** | Rebuild FAISS dense vectors and BM25 index from the database |
| **RAG** | `GET /api/rag/status` | Public | Inspect vector count, embedding dimension, and Gemini configuration status |
| **Evaluation** | `POST /api/evaluation/run` | Public | Run the 156-question RAG evaluation benchmark and store metrics |
| **Evaluation** | `GET /api/evaluation/results` | Public | Retrieve full metrics and question results for the latest run |
| **Evaluation** | `GET /api/evaluation/history` | Public | Retrieve historical evaluation runs for trend charts |
| **Evaluation** | `GET /api/evaluation/report/{run_id}` | Public | Download evaluation report in `csv` or `json` format |
| **Security** | `GET /api/security/status` | Public | View OWASP LLM guardrail status and blocked attack statistics |
| **Security** | `GET /api/security/events` | Public | Retrieve chronological audit log of blocked security events |
| **Security** | `POST /api/security/test` | Public | Execute the 10-vector automated AI security test suite |
| **Admin** | `POST /api/admin/upload` | **Admin JWT** | Upload & validate `.csv` or `.json` product datasets and re-index |
| **Admin** | `POST /api/admin/products` | **Admin JWT** | Manually add a validated product and index into RAG |
| **Admin** | `GET /api/admin/analytics` | **Admin JWT** | Retrieve KPIs, category distribution, ingestion jobs, and audit logs |
| **Admin** | `GET /api/admin/system-health` | Public | Check live status of Database, Vector Store, Gemini LLM, and Guardrails |
| **Observability** | `GET /api/health` | Public | Lightweight DB liveness, vector count & `X-Request-ID` health probe |
| **Observability** | `GET /api/metrics` | Public | JSON telemetry counters, latency histograms, and Gemini fallback stats |
| **Observability** | `GET /api/metrics/prometheus` | Public | Prometheus-compatible plain-text metrics scrape endpoint |
| **Wishlist & Alerts** | `GET /api/wishlist` | **Bearer JWT** | List user wishlist items and current price-drop alert statuses |
| **Wishlist & Alerts** | `POST /api/wishlist` | **Bearer JWT** | Add or update a catalog product in the user's persisted wishlist |
| **Wishlist & Alerts** | `DELETE /api/wishlist/{product_id}` | **Bearer JWT** | Remove a product from the authenticated user's wishlist |
| **Wishlist & Alerts** | `PATCH /api/wishlist/{product_id}/target-price` | **Bearer JWT** | Set or clear a target price-drop threshold (₹) on a wishlist item |
| **Wishlist & Alerts** | `GET /api/wishlist/alerts` | **Bearer JWT** | Evaluate & retrieve triggered price-drop alerts for the user |
| **Wishlist & Alerts** | `POST /api/wishlist/alerts/check` | **Bearer JWT** | Trigger an immediate on-demand price-drop check on wishlist items |
| **Saved Comparisons** | `GET /api/comparisons/saved` | **Bearer JWT** | List persisted comparison snapshots owned by the current user |
| **Saved Comparisons** | `POST /api/comparisons/saved` | **Bearer JWT** | Save a 2–4 product comparison snapshot with title & notes |
| **Saved Comparisons** | `DELETE /api/comparisons/saved/{comparison_uid}` | **Bearer JWT** | Delete a saved comparison owned by the current user |
| **Data Science** | `GET /api/datascience/insights` | Public | 2D PCA embedding manifold, Bayesian Unicorn Deals, 5-way ablation & Bootstrap 95% CIs |

<details>
<summary><strong>Quick <code>curl</code> API Smoke-Test Commands</strong></summary>

```bash
# 1. Verify system health (Database, Vector Store, Gemini LLM, Guardrails)
curl -s http://127.0.0.1:8000/api/admin/system-health

# 2. Run a direct hybrid FAISS + BM25 + RRF search
curl -s -X POST http://127.0.0.1:8000/api/rag/search \
  -H "Content-Type: application/json" \
  -d '{"query": "laptop under 75000 with 16GB RAM", "top_k": 5}'

# 3. Query the grounded LangGraph shopping assistant
curl -s -X POST http://127.0.0.1:8000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "Recommend comfortable running shoes under ₹11,000"}'

# 4. Run the 10-vector OWASP LLM automated security scanner
curl -s -X POST http://127.0.0.1:8000/api/security/test
```

</details>

---

## 9. Relational Database Schema (13 Tables)

Defined in `backend/app/models/models.py` and managed via Alembic (`backend/migrations/`):

- `users`: `id`, `email` (unique indexed), `full_name`, `hashed_password`, `role` (`user` | `admin`), `is_active`, timestamps.
- `product_categories`: `id`, `name`, `slug`, `description`, `created_at`.
- `products`: `id`, `product_id` (unique indexed), `name`, `brand`, `category`, `category_id` (FK), `description`, `price` (`CHECK price >= 0`), `discount`, `rating` (`CHECK 0 <= rating <= 5`), `review_count`, `specifications` (JSON), `features` (JSON), `availability`, `image_url`, `product_url`, `product_metadata` (JSON), `is_indexed`.
- `conversations`: `id`, `conversation_id` (unique indexed), `user_id` (FK), `title`, `active_constraints` (JSON), timestamps.
- `messages`: `id`, `conversation_id` (FK), `role`, `content`, `recommended_products` (JSON), `citations` (JSON), `retrieval_metadata` (JSON), `confidence_score`, `feedback`, `created_at`.
- `user_preferences`: `id`, `user_id` (FK unique), `preferred_categories` (JSON), `preferred_brands` (JSON), `max_budget`, `required_specs` (JSON).
- `evaluation_runs`: `id`, `run_id`, `dataset_name`, `total_questions`, `passed_questions`, `failed_questions`, `overall_score`, `precision_at_k`, `recall_at_k`, `mrr`, `hit_rate_at_k`, `ndcg_at_k`, `faithfulness`, `answer_relevancy`, `context_precision`, `context_recall`, `response_correctness`, `hallucination_rate`, latency/token/cost fields, `thresholds_config` (JSON), `category_breakdown` (JSON).
- `evaluation_results`: Question-level records linked via `run_id` (FK) storing expected vs. retrieved IDs, generated answers, all 11 metrics, `passed`, and `failure_reason`.
- `security_events`: `id`, `event_type`, `severity`, `risk_category`, `endpoint`, `user_id`, `ip_address`, `payload_excerpt`, `mitigation_action`, `blocked`, `created_at`.
- `ingestion_jobs`: `id`, `job_id`, `source_type`, `filename`, `total_records`, `ingested_count`, `updated_count`, `skipped_duplicates`, `failed_count`, `error_details` (JSON), `status`.
- `audit_logs`: `id`, `actor_email`, `action`, `resource_type`, `resource_id`, `details` (JSON), `created_at`.
- `wishlist_items`: `id`, `user_id` (FK), `product_id` (FK), `notes`, `target_price` (`CHECK target_price IS NULL OR target_price >= 0`), `alert_triggered`, `triggered_price`, `alert_triggered_at`, `last_checked_at`, `created_at`, unique `(user_id, product_id)`.
- `saved_comparisons`: `id`, `comparison_uid` (unique indexed), `user_id` (FK), `title`, `product_ids` (JSON), `notes`, `comparison_snapshot` (JSON), `created_at`.

---

## 10. Project Directory Structure

```text
ShopMind AI — RAG-Based Intelligent Shopping Assistant/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── CompareDock.tsx         # Floating sticky product comparison dock
│   │   │   ├── Footer.tsx              # Storefront footer & engineering links
│   │   │   ├── FormattedMarkdown.tsx   # Safe Markdown renderer for grounded AI responses
│   │   │   ├── Navbar.tsx              # Navigation header, price-drop alerts bell & JWT login modal
│   │   │   └── ProductCard.tsx         # Grounded product card with specs & recommendation explanation
│   │   ├── pages/
│   │   │   ├── LandingPage.tsx         # Hero search, live telemetry & 12-stage RAG architecture
│   │   │   ├── AssistantPage.tsx       # Multi-turn conversational RAG interface & citations
│   │   │   ├── ExplorerPage.tsx        # 11-category catalog explorer, filters & similar products modal
│   │   │   ├── ComparisonPage.tsx      # 4-product side-by-side matrix & external URL comparator
│   │   │   ├── EvaluationPage.tsx      # 156-query RAG evaluation dashboard, Recharts & CSV/JSON export
│   │   │   ├── WishlistPage.tsx        # Persisted wishlist, target-price alerts & saved comparisons vault
│   │   │   ├── DataSciencePage.tsx     # 2D PCA manifold, Bayesian deals, ablation & Bootstrap 95% CIs
│   │   │   ├── SecurityPage.tsx        # OWASP LLM Top 10 dashboard & 10-vector penetration scanner
│   │   │   └── AdminPage.tsx           # Admin dataset upload, manual product form, re-index & audit logs
│   │   ├── services/
│   │   │   └── api.ts                  # Typed Axios client with JWT interceptor & SSE streamer
│   │   ├── types/
│   │   │   └── index.ts                # TypeScript interfaces for Products, Chat, Evaluation & Security
│   │   ├── utils/
│   │   │   └── commerceTheme.ts        # Per-category storefront theme gradients & icon mapping
│   │   ├── App.tsx                     # Router & shared comparison/wishlist state
│   │   ├── main.tsx                    # React DOM entry point
│   │   └── index.css                   # Tailwind CSS & light retail theme styles
│   ├── Dockerfile
│   ├── package.json
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
│
├── backend/
│   ├── app/
│   │   ├── agents/
│   │   │   └── shopping_agent.py       # LangGraph workflow, 8 shopping tools & Google Gemini integration
│   │   ├── api/
│   │   │   ├── deps.py                 # JWT auth, RBAC admin guard & sliding-window rate limiter
│   │   │   └── routes.py               # All 39 REST API endpoints across 10 domain tags
│   │   ├── core/
│   │   │   ├── cache.py                # Thread-safe TTL query cache with catalog-update invalidation
│   │   │   ├── config.py               # Pydantic Settings (GEMINI_API_KEY, GEMINI_MODEL) & SensitiveLogFilter
│   │   │   ├── metrics.py              # Request/latency/cache/LLM telemetry & Prometheus exporter
│   │   │   └── security.py             # bcrypt hashing, PyJWT signing/verification & RateLimiter
│   │   ├── database/
│   │   │   ├── seed_generator.py       # Generates 114-product CSV & 156-question evaluation JSON
│   │   │   └── session.py              # SQLAlchemy engine (PostgreSQL primary + SQLite fallback)
│   │   ├── evaluation/
│   │   │   ├── ci_gate.py              # CI threshold gate verifying evaluation metrics against Settings
│   │   │   └── evaluator.py            # Retrieval, RAGAS/DeepEval generation metrics & CSV/JSON exporter
│   │   ├── models/
│   │   │   └── models.py               # 13 SQLAlchemy 2.0 relational ORM models
│   │   ├── rag/
│   │   │   ├── ingestion.py            # CSV/JSON/Manual ingestion, cleaning, dedup & upload validation
│   │   │   └── pipeline.py             # SentenceTransformers, FAISS, BM25, RRF, QueryAnalyzer & Reranker
│   │   ├── schemas/
│   │   │   └── schemas.py              # Pydantic v2 request/response schemas
│   │   ├── security/
│   │   │   ├── guardrails.py           # OWASP LLM input/document/output security guardrails
│   │   │   └── scanner.py              # 10-vector automated AI security penetration test suite
│   │   ├── services/
│   │   │   ├── data_science.py         # PCA manifold, Empirical Bayes, Z-score anomalies & Bootstrap CIs
│   │   │   ├── price_alerts.py         # Background & on-demand wishlist target-price alert evaluator
│   │   │   └── url_extractor.py        # SSRF-guarded external URL fetcher, HTML/JSON-LD parser & Gemini comparator
│   │   └── main.py                     # FastAPI app bootstrapper, price-drop background loop & X-Request-ID logging
│   ├── migrations/                     # Alembic migrations (0001 initial + 0002 wishlist & saved comparisons)
│   ├── evaluation_dataset/
│   │   └── evaluation_questions.json   # Reproducible 156-question labeled evaluation benchmark
│   ├── tests/
│   │   ├── test_shopmind.py            # Core pytest suite (RAG, SSE, gift mode, wishlist, alerts, RBAC, security)
│   │   └── test_edge_cases_and_features.py # Expanded edge-case, small-talk & feature suite (66 total tests)
│   ├── alembic.ini
│   ├── Dockerfile
│   └── requirements.txt
│
├── data/
│   ├── sample_products.csv             # 114 multi-category products with JSON specifications & metadata
│   └── evaluation_questions.json       # 156-question ground-truth evaluation dataset
│
├── docs/
│   ├── engineering/                    # Real-world production operations, SLOs, runbooks & release guides
│   │   ├── README.md                   # Engineering playbook index
│   │   ├── OBSERVABILITY_AND_SLOS.md   # SLIs, SLOs, Prometheus rules & structured logging
│   │   ├── INCIDENT_RUNBOOK.md         # Operational runbooks (Gemini outage, DB, Redis, FAISS, security)
│   │   ├── PRODUCTION_READINESS_CHECKLIST.md # Launch gate, hardening & real-world gap remediation
│   │   ├── DATA_AND_CATALOG_OPERATIONS.md    # Ingestion contracts, index sync & price-alert worker
│   │   └── CONTRIBUTING_AND_RELEASE.md # Engineering workflow, Alembic migrations & release checklist
│   ├── PERSONA_PROMPT.md               # Golden ShopMind AI small-talk & non-shopping conversational rules
│   ├── ARCHITECTURE.md                 # System architecture, container flow & component matrix
│   ├── DESIGN_DECISIONS.md             # 7 Architecture Decision Records (ADRs) & trade-offs
│   ├── EVALUATION.md                   # 156-query benchmark, Phase 0 vs Phase 1 vs Final & ablation results
│   ├── TESTING.md                      # 66-test unit, integration, E2E, RBAC & CI testing guide
│   ├── SECURITY.md                     # OWASP LLM security controls, SSRF, secrets & penetration audit
│   ├── DEPLOYMENT.md                   # Local setup, Docker Compose & Alembic migration runbook
│   ├── API_REFERENCE.md                # Complete 39-endpoint REST API specification
│   └── SCREENSHOTS.md                  # 9-page frontend visual walkthrough & verification guide
├── .github/workflows/ci.yml            # GitHub Actions CI pipeline (pytest + CI eval gate + frontend build)
├── docker-compose.yml                  # Multi-container orchestration (PostgreSQL, Redis, Backend, Frontend)
├── .env.example                        # Environment configuration template
├── requirements.txt                    # Root Python dependency manifest
└── README.md
```

---

## 11. Installation, Configuration & Running the Application

### Prerequisites
- **Python**: `3.11+`
- **Node.js**: `18+` (or `20+`)
- *(Optional)* **Docker & Docker Compose** for containerized PostgreSQL + Redis deployment.

### Step 1: Clone & Configure Environment Variables
```powershell
# Windows PowerShell
Copy-Item .env.example .env
```
```bash
# macOS / Linux
cp .env.example .env
```
Edit `.env` to add your Google Gemini API key (optional for local offline testing):
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
EMBEDDING_MODEL=sentence-transformers/all-MiniLM-L6-v2
DATABASE_URL=postgresql+psycopg2://shopmind:shopmind_secret@localhost:5432/shopmind_db
SQLITE_FALLBACK_URL=sqlite:///./data/shopmind.db
USE_SQLITE_FALLBACK=true
SECRET_KEY=change-this-to-a-64-char-cryptographic-secret-in-production-env
```

### Step 2: Install Backend Dependencies & Start FastAPI Server (Terminal 1)
```powershell
# Windows PowerShell
pip install -r requirements.txt
python backend/app/database/seed_generator.py

$env:PYTHONPATH="backend"
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
```bash
# macOS / Linux
pip install -r requirements.txt
python3 backend/app/database/seed_generator.py

PYTHONPATH=backend python3 -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
- **Backend API**: `http://127.0.0.1:8000`
- **Interactive Swagger Docs**: `http://127.0.0.1:8000/docs`

### Step 3: Install Frontend Dependencies & Start Vite Dev Server (Terminal 2)
```powershell
# Windows PowerShell
cd frontend
npm.cmd install
npm.cmd run dev
```
```bash
# macOS / Linux
cd frontend
npm install
npm run dev
```
- **Frontend Web Application**: `http://localhost:5173`

### Pre-Seeded Demo Accounts (One-Click Login Available in UI)

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@shopmind.ai` | `Admin@ShopMind2026!` | Full access to Admin Ops (`/api/admin/*`), dataset upload, manual product entry, vector re-indexing, and audit logs |
| **Demo Shopper** | `demo@shopmind.ai` | `Shopper@2026!` | Conversational RAG assistant, private chat history, product explorer, and 4-product comparison |

---

## 12. Testing, CI/CD & Production Deployment

### Execute Automated Pytest Suite (66 Tests Across 2 Modules)
```powershell
# Windows PowerShell
$env:PYTHONPATH="backend"
python -m pytest backend/tests -v
```
```bash
# macOS / Linux
PYTHONPATH=backend python3 -m pytest backend/tests -v
```
Runs all **21** tests in `backend/tests/test_shopmind.py` and **45** edge-case/feature tests in `backend/tests/test_edge_cases_and_features.py` (covering data cleaning, FAISS+BM25 retrieval, multi-turn chat, SSE streaming, gift mode, wishlist & price-drop alerts, SSRF external URL comparison, RBAC/cross-user isolation, 10-vector security scan, evaluation metrics, CI gate, and small-talk persona rules).

To enforce evaluation thresholds locally just like GitHub Actions:
```powershell
$env:PYTHONPATH="backend"
python -m app.evaluation.ci_gate
```

### Build Production Frontend Bundle
```powershell
cd frontend
npm.cmd run build
```

### Deploy Full Stack via Docker Compose (PostgreSQL 16 + Redis 7 + FastAPI + Nginx React)
```powershell
docker compose up --build -d
```

### Run Database Migrations with Alembic
```powershell
cd backend
alembic upgrade head
```

---

## 13. Known Limitations & Future Roadmap

- **Cross-Encoder Neural Reranking on GPU**: Currently ShopMind AI runs a sub-10ms domain cross-feature and specification satisfaction reranker on CPU (`136/136` pass rate, `92.86%` overall RAG score, `0.05%` hallucination rate in `EVAL-36C1401D`). Deploying on a GPU node enables `cross-encoder/ms-marco-MiniLM-L-6-v2` full neural pair scoring for 100k+ SKU catalogs.
- **Multimodal Visual Search**: Future iterations will integrate CLIP image embeddings so users can upload a photo of a sneaker, lamp, or outfit to retrieve visually similar products.
