import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from app import analytics, csv_import


def test_course_completion_rate_success_path():
    enrollments = [{"status": "completed"}, {"status": "completed"}, {"status": "active"}]
    result = analytics.course_completion_rate(enrollments)
    assert result["completionRate"] == 66.67


def test_course_completion_rate_empty_boundary_case():
    result = analytics.course_completion_rate([])
    assert result["completionRate"] == 0.0


def test_at_risk_flags_inactive_and_failing_learners():
    learners = [
        {"learnerId": "l1", "daysSinceLastActivity": 20, "percentComplete": 10, "totalGradedAttempts": 0, "passedAttempts": 0},
        {"learnerId": "l2", "daysSinceLastActivity": 1, "percentComplete": 90, "totalGradedAttempts": 4, "passedAttempts": 4},
    ]
    flagged = analytics.at_risk_learners(learners)
    assert len(flagged) == 1
    assert flagged[0]["learnerId"] == "l1"


def test_csv_import_rejects_invalid_rows_invalid_input():
    content = "email,full_name\nnot-an-email,Bob\nok@test.com,Alice\n"
    result = csv_import.parse_learner_csv(content)
    assert len(result["valid"]) == 1
    assert len(result["errors"]) == 1


def test_csv_import_missing_columns_failure_path():
    result = csv_import.parse_learner_csv("foo,bar\n1,2\n")
    assert result["valid"] == []
    assert len(result["errors"]) == 1
