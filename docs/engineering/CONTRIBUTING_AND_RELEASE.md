# Contributing, Migrations & Release Engineering

This guide defines the engineering workflow for making safe, verifiable changes to **ShopMind AI**.

---

## 1. Mandatory Pre-PR Verification Gates

Before opening a pull request or cutting a release, run the exact same checks enforced by [ci.yml](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/.github/workflows/ci.yml):

### Backend Tests & CI Quality Gate
```powershell
# Windows PowerShell
$env:PYTHONPATH="backend"
python -m pytest backend/tests -v
python -m app.evaluation.ci_gate
```
```bash
# macOS / Linux
PYTHONPATH=backend python3 -m pytest backend/tests -v
PYTHONPATH=backend python3 -m app.evaluation.ci_gate
```
All **66** tests (`test_shopmind.py` + `test_edge_cases_and_features.py`) and all 7 CI evaluation thresholds (`EVAL_MIN_PRECISION_AT_K`, `EVAL_MIN_RECALL_AT_K`, `EVAL_MIN_MRR`, `EVAL_MIN_NDCG`, `EVAL_MIN_FAITHFULNESS`, `EVAL_MIN_ANSWER_RELEVANCY`, `EVAL_MAX_HALLUCINATION_RATE`) must pass.

### Frontend Typecheck & Production Bundle
```powershell
cd frontend
npm.cmd run build
```

---

## 2. Database Schema Changes (Alembic)

Never modify tables in `models.py` without providing a corresponding Alembic migration in `backend/migrations/versions/`:

1. Update SQLAlchemy models in [models.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/models/models.py).
2. Create a new revision chained after `0002_wishlist_saved_cmp`:
   ```powershell
   cd backend
   alembic revision --autogenerate -m "describe_schema_change"
   ```
3. Review the generated `upgrade()` and `downgrade()` functions (keep idempotency guards like table/column existence checks where appropriate for SQLite local fallback compatibility).
4. Test both upgrade and downgrade locally:
   ```powershell
   cd backend
   alembic upgrade head
   ```

---

## 3. Guidelines for Extending RAG, Agent & Persona Logic

- **Adding a Product Category or Brand**:
  1. Add canonical category/brand keywords to `QueryAnalyzer.CATEGORIES` / `QueryAnalyzer.BRANDS` in [pipeline.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/rag/pipeline.py).
  2. Add frontend category theme styling in [commerceTheme.ts](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/utils/commerceTheme.ts).
  3. Add regression tests and benchmark queries in `backend/tests/` and `seed_generator.py`.
- **Modifying `docs/PERSONA_PROMPT.md`**:
  - `ShopMindAgent._load_persona_prompt()` reads [PERSONA_PROMPT.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/PERSONA_PROMPT.md) at runtime for `small_talk` and `out_of_scope` turns when Gemini is active. Verify all 12 `small_talk` tests in `test_edge_cases_and_features.py` after any edit.
- **Adding a Scoped Agent Tool**:
  - Implement new tools as static methods on `ShoppingTools` in [shopping_agent.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/agents/shopping_agent.py) with explicit parameter schemas—never expose raw SQL, shell, or arbitrary filesystem tools (`OWASP LLM06`).
- **Adding Security Guardrail Rules**:
  - Add patterns to `AISecurityGuard` (`guardrails.py`) and a corresponding regression vector in `SecurityScanner.run_security_test_suite()` (`scanner.py`).

---

## 4. Release Checklist

1. Bump `APP_VERSION` in [config.py](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/backend/app/core/config.py) and `version` in [frontend/package.json](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/package.json) following SemVer (`MAJOR.MINOR.PATCH`).
2. Confirm `data/evaluation_questions.json` and `backend/evaluation_dataset/evaluation_questions.json` are identical if benchmark questions changed.
3. Verify Docker Compose build succeeds (`docker compose build`) and health probes (`/api/health`, `/api/admin/system-health`, `/api/metrics/prometheus`) return `200 OK`.
4. Confirm all items in [PRODUCTION_READINESS_CHECKLIST.md](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/docs/engineering/PRODUCTION_READINESS_CHECKLIST.md) are satisfied for the target environment.
