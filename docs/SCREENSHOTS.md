# ShopMind AI — Visual Walkthrough & UI Showcase

This guide documents all **9 interactive frontend views** and the **Swagger/OpenAPI console** of ShopMind AI, along with instructions for viewing live telemetry and verifying the user interface.


---

## 1. Live Application Routes

| Route | Component | Purpose & Key UI Elements |
| :--- | :--- | :--- |
| `/` | [LandingPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/LandingPage.tsx) | Hero search bar, quick-start prompts, live KPI cards (indexed products, RAG overall score, hallucination rate, OWASP security status), and 4-column architecture overview. |
| `/assistant` | [AssistantPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/AssistantPage.tsx) | Multi-turn conversational UI with session sidebar, **Conversation State Constraints** card (`category`, `max_price`, `brand`, `spec_keywords`), OWASP & Grounding badges, inline comparison tables, grounded `ProductCard` grid, and Dense/BM25/Rerank citation scores. |
| `/explorer` | [ExplorerPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/ExplorerPage.tsx) | Searchable 11-category catalog (`Laptops`, `Smartphones`, `Headphones`, `Smartwatches`, `Tablets`, `Monitors`, `Accessories`, `Shoes`, `Clothing`, `Room Decor`, `Utensils`) with brand, max-budget slider, min-rating filter, sorting, and detail modal with RAG similar alternatives. |
| `/compare` | [ComparisonPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/ComparisonPage.tsx) | Side-by-side comparison matrix for 2–4 catalog products with one-click presets, dynamic specification rows, Pros/Cons, `0–100` Value-for-Money scores, AI-generated grounded comparison summary, **Save Comparison**, and **Universal External URL Comparison**. |
| `/wishlist` | [WishlistPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/WishlistPage.tsx) | Authenticated persisted wishlist and saved comparisons vault with inline `₹ INR` target-price drop alerts and Navbar notification bell integration. |
| `/evaluation` | [EvaluationPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/EvaluationPage.tsx) | Live "Run Full Evaluation Suite" trigger, PASS/FAIL threshold badges, latency & token/cost telemetry, Before-vs-After run comparison, Recharts bar/line charts, question-level failure inspector, and CSV/JSON report download buttons. |
| `/datascience` | [DataSciencePage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/DataSciencePage.tsx) | Interactive **2D PCA Embedding Manifold & K-Means Cluster Scatter Plot**, **5-Way Retrieval Ablation Bar Chart**, **Empirical Bayes & Price Z-Score Unicorn Deals Table**, **400-Iteration Bootstrap 95% CI Table**, and per-category $\mu/\text{Median}/\sigma/\text{IQR}$ distributions. |
| `/security` | [SecurityPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/SecurityPage.tsx) | One-click **10-Vector Automated Security Audit** table, OWASP LLM protections checklist, severity breakdown cards, and real-time blocked `SecurityEvent` audit stream. |
| `/admin` | [AdminPage.tsx](file:///c:/Users/Asus/OneDrive/Desktop/coding%20file/ShopMind%20AI%20%E2%80%94%20RAG-Based%20Intelligent%20Shopping%20Assistant/frontend/src/pages/AdminPage.tsx) | JWT RBAC-protected Admin Console with one-click Admin Architect login, `.csv`/`.json` dataset uploader, manual product creation form, vector store re-index button, system health cards, ingestion job history, and audit log viewer. |

---

## 2. Design System & Theme Specification

- **Palette**: Crisp light retail storefront canvas (`#F5F7FA`) with white commerce cards (`commerce-card`), dark graphite e-commerce navigation header (`#131921`, `#232F3E`, `#0D1117`), Orange/Amber (`#EA580C`, `#F59E0B`) & Teal (`#0D9488`) accents, per-category `commerceTheme` gradients, and `Plus Jakarta Sans` + `Inter` typography.
- **Interactive Telemetry**: Every recommendation card displays the verified `product_id` (`PROD-XXX-NNN`), discount badge, rating/review count, verified specifications, and a dedicated **Why Recommended (RAG Grounded)** explanation panel.

---

## 3. Verifying the Live Demo Locally

1. Start the Backend (`http://127.0.0.1:8000`) and Frontend (`http://localhost:5173`):
   ```powershell
   # Terminal 1
   $env:PYTHONPATH="backend"
   python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

   # Terminal 2
   cd frontend
   npm.cmd run dev
   ```
2. Open `http://localhost:5173` and explore:
   - **Conversational RAG**: Ask *"Recommend comfortable running shoes under ₹11,000."* on `/assistant`, then follow up with *"Compare the top two."*
   - **Evaluation & Data Science**: Inspect the 156-question benchmark (15 categories) on `/evaluation` and the 2D PCA embedding clusters on `/datascience`.
   - **Security & Admin**: Run the 10-vector security audit on `/security`, or sign in as `admin@shopmind.ai` on `/admin` to upload datasets or trigger `/api/rag/reindex`.
   - **Swagger API Explorer**: Open `http://127.0.0.1:8000/docs` to execute live REST requests directly against OpenAPI schemas.
