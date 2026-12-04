"""
Assessment 05 — Python grading and content utilities.
Pure, deterministic functions: same input always produces the same output,
which is what makes grading auditable and testable (no hidden state, no RNG).
"""
from typing import Any


def grade_mcq(questions: list[dict], answers: dict[str, str]) -> dict:
    """Score a set of multiple-choice answers against question definitions.

    questions: [{id, correct_option_id, points}, ...]
    answers:   {question_id: chosen_option_id}
    Unknown/missing answers count as wrong, never as an error — a learner who
    skips a question should get 0 for it, not a 500.
    """
    total_points = sum(q.get("points", 0) for q in questions)
    if total_points == 0:
        return {"score": 0.0, "breakdown": []}

    earned = 0.0
    breakdown = []
    for q in questions:
        qid = q["id"]
        chosen = answers.get(qid)
        correct = chosen is not None and chosen == q.get("correct_option_id")
        points = q.get("points", 0) if correct else 0
        earned += points
        breakdown.append({"questionId": qid, "correct": correct, "pointsAwarded": points})
    score = round((earned / total_points) * 100, 2)
    return {"score": score, "breakdown": breakdown}


def aggregate_rubric_scores(scores: list[dict], max_points: dict[str, float]) -> dict:
    """Aggregate per-criterion rubric scores into a single percentage.
    scores: [{criterion, points}], max_points: {criterion: max}
    """
    total_max = sum(max_points.values()) or 1
    total_earned = 0.0
    for s in scores:
        criterion = s["criterion"]
        cap = max_points.get(criterion, s["points"])
        total_earned += min(s["points"], cap)
    return {"percentage": round((total_earned / total_max) * 100, 2), "totalEarned": total_earned, "totalMax": total_max}


def validate_questions(questions: list[dict]) -> list[str]:
    """Return a list of validation error strings (empty = valid)."""
    errors = []
    if not isinstance(questions, list) or len(questions) == 0:
        return ["questions must be a non-empty list"]
    for i, q in enumerate(questions):
        if "id" not in q:
            errors.append(f"question[{i}] missing id")
        if q.get("type") == "mcq":
            if "correct_option_id" not in q:
                errors.append(f"question[{i}] missing correct_option_id")
            option_ids = {o["id"] for o in q.get("options", [])}
            if q.get("correct_option_id") not in option_ids:
                errors.append(f"question[{i}] correct_option_id not among its own options")
    return errors
