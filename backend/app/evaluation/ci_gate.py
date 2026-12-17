"""CI Quality Gate CLI that executes the RAG evaluation benchmark and fails if any configured metric threshold is breached."""

import sys
from typing import Dict, List, Tuple

from app.core.config import settings
from app.database.session import SessionLocal
from app.evaluation.evaluator import RAGEvaluator
from app.main import initialize_system


def evaluate_thresholds(run_metrics: Dict[str, float]) -> Tuple[bool, List[str]]:
    """Compare measured evaluation run metrics against configured Settings thresholds."""
    breaches: List[str] = []
    min_checks = [
        ("precision_at_k", settings.EVAL_MIN_PRECISION_AT_K),
        ("recall_at_k", settings.EVAL_MIN_RECALL_AT_K),
        ("mrr", settings.EVAL_MIN_MRR),
        ("ndcg_at_k", settings.EVAL_MIN_NDCG),
        ("faithfulness", settings.EVAL_MIN_FAITHFULNESS),
        ("answer_relevancy", settings.EVAL_MIN_ANSWER_RELEVANCY),
    ]
    for metric_name, min_val in min_checks:
        actual = float(run_metrics.get(metric_name, 0.0))
        if actual < min_val:
            breaches.append(f"{metric_name}={actual:.4f} < min {min_val:.4f}")

    max_halluc = settings.EVAL_MAX_HALLUCINATION_RATE
    actual_halluc = float(run_metrics.get("hallucination_rate", 1.0))
    if actual_halluc > max_halluc:
        breaches.append(f"hallucination_rate={actual_halluc:.4f} > max {max_halluc:.4f}")

    return len(breaches) == 0, breaches


def main() -> int:
    with SessionLocal() as db:
        initialize_system(db)
        run = RAGEvaluator.run_evaluation(db)
        metrics_map = {
            "precision_at_k": run.precision_at_k,
            "recall_at_k": run.recall_at_k,
            "mrr": run.mrr,
            "ndcg_at_k": run.ndcg_at_k,
            "faithfulness": run.faithfulness,
            "answer_relevancy": run.answer_relevancy,
            "hallucination_rate": run.hallucination_rate,
        }
        passed, breaches = evaluate_thresholds(metrics_map)
        print(
            f"[CI Eval Gate] Run {run.run_id}: {run.passed_questions}/{run.total_questions} passed | "
            f"Overall={run.overall_score:.4f} | P@5={run.precision_at_k:.4f} | R@5={run.recall_at_k:.4f} | "
            f"MRR={run.mrr:.4f} | NDCG={run.ndcg_at_k:.4f} | Faithfulness={run.faithfulness:.4f} | "
            f"AnswerRel={run.answer_relevancy:.4f} | Hallucination={run.hallucination_rate:.4f}"
        )
        if not passed:
            print("[CI Eval Gate] FAILED threshold checks:")
            for b in breaches:
                print(f"  - {b}")
            return 1
        print("[CI Eval Gate] PASSED all configured evaluation thresholds.")
        return 0


if __name__ == "__main__":
    sys.exit(main())
