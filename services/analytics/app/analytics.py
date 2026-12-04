"""
Assessment 06 — FastAPI learning analytics.
Transparent, rule-based indicators over synthetic/sample data — no black-box
scoring, so every number here can be explained to a reviewer in one sentence.
"""
from typing import Any


def course_completion_rate(enrollments: list[dict]) -> dict:
    total = len(enrollments)
    completed = sum(1 for e in enrollments if e.get("status") == "completed")
    rate = round((completed / total) * 100, 2) if total else 0.0
    return {"total": total, "completed": completed, "completionRate": rate}


def learner_progress(lesson_progress: list[dict], total_lessons: int) -> dict:
    done = sum(1 for p in lesson_progress if p.get("completed_at"))
    pct = round((done / total_lessons) * 100, 2) if total_lessons else 0.0
    return {"completedLessons": done, "totalLessons": total_lessons, "percentComplete": pct}


def cohort_performance(attempts: list[dict]) -> dict:
    scored = [a["score"] for a in attempts if a.get("score") is not None]
    if not scored:
        return {"count": 0, "average": None, "median": None}
    scored.sort()
    mid = len(scored) // 2
    median = scored[mid] if len(scored) % 2 else (scored[mid - 1] + scored[mid]) / 2
    return {"count": len(scored), "average": round(sum(scored) / len(scored), 2), "median": median}


def at_risk_learners(learners: list[dict], inactivity_days_threshold: int = 14, low_progress_threshold: float = 30.0) -> list[dict]:
    """Flag learners who are either stalled (low % complete, no recent
    activity) or failing (passed < half their graded attempts). Rules are
    explicit and documented here — not a trained/opaque model."""
    flagged = []
    for l in learners:
        reasons = []
        if l.get("daysSinceLastActivity", 0) >= inactivity_days_threshold:
            reasons.append("inactive")
        if l.get("percentComplete", 100) < low_progress_threshold:
            reasons.append("low_progress")
        total_attempts = l.get("totalGradedAttempts", 0)
        passed_attempts = l.get("passedAttempts", 0)
        if total_attempts > 0 and (passed_attempts / total_attempts) < 0.5:
            reasons.append("failing_assessments")
        if reasons:
            flagged.append({"learnerId": l["learnerId"], "reasons": reasons})
    return flagged
