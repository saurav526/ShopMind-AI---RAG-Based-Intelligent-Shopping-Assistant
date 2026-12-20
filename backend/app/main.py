"""Main FastAPI application entry point with lifespan initialization, seeding, indexing, and baseline evaluation."""

# This is the main entry point for the ShopMind AI backend application. It initializes the FastAPI app, sets up the database, seeds default users and products, builds the FAISS+BM25 hybrid vector index, and runs baseline evaluations and security tests.

import asyncio
import json
import time
import uuid
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.api.routes import api_router
from app.core.config import BACKEND_DIR, DATA_DIR, IS_VERCEL, logger, settings
from app.core.metrics import metrics_registry
from app.core.security import hash_password
from app.database.seed_generator import generate_datasets
from app.database.session import Base, SessionLocal, engine
from app.evaluation.evaluator import RAGEvaluator
from app.models.models import AuditLog, EvaluationRun, Product, SecurityEvent, User
from app.rag.ingestion import ingest_from_csv_path
from app.rag.pipeline import rag_engine
from app.security.scanner import SecurityScanner
from app.services.price_alerts import check_price_drop_alerts


def initialize_system(db: Session) -> None:
    """Seeds default admin/demo users, product catalog, FAISS+BM25 vector store, baseline evaluation, and security scan."""
    Base.metadata.create_all(bind=engine)

    # 1. Ensure datasets exist on disk (supports both repo root data/ and serverless backend/evaluation_dataset/)
    csv_candidates = [
        DATA_DIR / "sample_products.csv",
        BACKEND_DIR / "evaluation_dataset" / "sample_products.csv",
    ]
    eval_candidates = [
        DATA_DIR / "evaluation_questions.json",
        BACKEND_DIR / "evaluation_dataset" / "evaluation_questions.json",
    ]
    csv_path = next((p for p in csv_candidates if p.exists()), csv_candidates[0])
    eval_path = next((p for p in eval_candidates if p.exists()), eval_candidates[0])
    if not csv_path.exists() or not eval_path.exists():
        generate_datasets()
        csv_path = next((p for p in csv_candidates if p.exists()), csv_candidates[0])

    # 2. Seed default admin and demo shopper accounts if not present
    admin = db.query(User).filter(User.email == "admin@shopmind.ai").first()
    if not admin:
        admin = User(
            email="admin@shopmind.ai",
            full_name="ShopMind Lead Architect (Admin)",
            hashed_password=hash_password("Admin@ShopMind2026!"),
            role="admin",
            is_active=True,
        )
        db.add(admin)

    shopper = db.query(User).filter(User.email == "demo@shopmind.ai").first()
    if not shopper:
        shopper = User(
            email="demo@shopmind.ai",
            full_name="Aarav Sharma (Demo Shopper)",
            hashed_password=hash_password("Shopper@2026!"),
            role="user",
            is_active=True,
        )
        db.add(shopper)
    db.commit()

    # 3. Seed or sync products from sample_products.csv whenever new products exist in CSV
    product_count = db.query(Product).count()
    with open(csv_path, mode="r", encoding="utf-8") as f_csv:
        csv_row_count = max(0, sum(1 for _ in f_csv) - 1)
    if product_count < csv_row_count:
        job_info = ingest_from_csv_path(db, csv_path)
        db.add(
            AuditLog(
                actor_email="system@shopmind.ai",
                action="BOOTSTRAP_SEED_CATALOG",
                resource_type="INGESTION_JOB",
                resource_id=job_info["job_id"],
                details=job_info,
            )
        )
        db.commit()
        logger.info(f"Seeded/synced {job_info['ingested_count']} new products from {csv_path.name}")

    # 4. Build FAISS + BM25 Hybrid Vector Index
    rag_engine.build_index_from_db(db)

    # 5. Run baseline RAG Evaluation & Security Test Suite if database has no evaluation runs yet
    # (Skip blocking 156-question evaluation during serverless cold starts; users run on-demand or use seeded Supabase)
    if db.query(EvaluationRun).count() == 0 and not IS_VERCEL:
        logger.info("Running initial baseline RAG evaluation on ground-truth dataset...")
        RAGEvaluator.run_evaluation(db=db)
    if db.query(SecurityEvent).count() == 0:
        SecurityScanner.run_security_test_suite(db=db)


async def _price_drop_background_loop() -> None:
    """Periodic background task checking wishlist target prices against current catalog prices."""
    while True:
        try:
            await asyncio.sleep(300)
            with SessionLocal() as bg_db:
                check_price_drop_alerts(bg_db)
        except asyncio.CancelledError:
            break
        except Exception as exc:
            logger.warning(f"Background price-drop check skipped due to error: {exc}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    db = SessionLocal()
    try:
        initialize_system(db)
        check_price_drop_alerts(db)
    finally:
        db.close()
    bg_task = None if IS_VERCEL else asyncio.create_task(_price_drop_background_loop())
    try:
        yield
    finally:
        if bg_task is not None:
            bg_task.cancel()
            try:
                await bg_task
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Production-grade RAG-Based Intelligent Shopping Assistant with Hybrid FAISS+BM25 Retrieval, "
        "Cross-Feature Reranking, LangGraph Agentic Tools, Google Gemini LLM Integration, 136-Question RAG Evaluation Benchmark, "
        "and OWASP Top 10 for LLM Applications Security Layer."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def observability_middleware(request: Request, call_next):
    t0 = time.perf_counter()
    incoming_id = (request.headers.get("X-Request-ID") or "").strip()
    request_id = incoming_id[:64] if incoming_id else uuid.uuid4().hex[:12]
    request.state.request_id = request_id
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Process-Time-Ms"] = str(elapsed_ms)
    metrics_registry.record_request(request.url.path, response.status_code, elapsed_ms)
    logger.info(
        json.dumps(
            {
                "event": "http_request",
                "request_id": request_id,
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "latency_ms": elapsed_ms,
                "client_ip": request.client.host if request.client else "127.0.0.1",
            }
        )
    )
    return response


app.include_router(api_router)


@app.get("/", tags=["Root"])
def root_health():
    return {
        "application": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "OPERATIONAL",
        "docs_url": "/docs",
        "openapi_url": "/openapi.json",
    }
