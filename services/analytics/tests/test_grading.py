import time
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from app import grading


QUESTIONS = [
    {"id": "q1", "type": "mcq", "options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}], "correct_option_id": "a", "points": 60},
    {"id": "q2", "type": "mcq", "options": [{"id": "a", "text": "A"}, {"id": "b", "text": "B"}], "correct_option_id": "b", "points": 40},
]


def test_grade_mcq_all_correct_success_path():
    result = grading.grade_mcq(QUESTIONS, {"q1": "a", "q2": "b"})
    assert result["score"] == 100.0


def test_grade_mcq_partial_and_missing_answer_boundary_case():
    result = grading.grade_mcq(QUESTIONS, {"q1": "a"})  # q2 skipped entirely
    assert result["score"] == 60.0


def test_grade_mcq_invalid_answer_does_not_crash_failure_path():
    result = grading.grade_mcq(QUESTIONS, {"q1": "z", "q2": "z"})
    assert result["score"] == 0.0


def test_grade_mcq_empty_questions_invalid_input():
    result = grading.grade_mcq([], {})
    assert result["score"] == 0.0
    assert result["breakdown"] == []


def test_validate_questions_rejects_bad_correct_option_invalid_input():
    bad = [{"id": "q1", "type": "mcq", "options": [{"id": "a", "text": "A"}], "correct_option_id": "zzz"}]
    errors = grading.validate_questions(bad)
    assert len(errors) == 1


def test_grade_mcq_performance_benchmark():
    big = [{"id": f"q{i}", "type": "mcq", "options": [{"id": "a", "text": "A"}], "correct_option_id": "a", "points": 1} for i in range(5000)]
    answers = {f"q{i}": "a" for i in range(5000)}
    start = time.perf_counter()
    result = grading.grade_mcq(big, answers)
    elapsed = time.perf_counter() - start
    assert result["score"] == 100.0
    assert elapsed < 1.0  # 5k questions graded in under a second


def test_aggregate_rubric_scores_caps_at_max_success_path():
    scores = [{"criterion": "clarity", "points": 15}]
    result = grading.aggregate_rubric_scores(scores, {"clarity": 10})
    assert result["totalEarned"] == 10  # capped, not 15
