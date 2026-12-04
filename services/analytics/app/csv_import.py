"""Assessment 05 — CSV import utilities for bulk course/learner data loads."""
import csv
import io


REQUIRED_COLUMNS = {"email", "full_name"}


def parse_learner_csv(content: str) -> dict:
    """Parse a learner-roster CSV. Never raises on bad rows — collects errors
    per row so an operator can fix the source file instead of the whole
    import failing on row 1."""
    reader = csv.DictReader(io.StringIO(content))
    if reader.fieldnames is None or not REQUIRED_COLUMNS.issubset(set(reader.fieldnames)):
        return {"valid": [], "errors": [f"missing required columns: {REQUIRED_COLUMNS}"]}

    valid = []
    errors = []
    for i, row in enumerate(reader, start=2):  # row 1 is the header
        email = (row.get("email") or "").strip()
        name = (row.get("full_name") or "").strip()
        if not email or "@" not in email:
            errors.append(f"row {i}: invalid email '{email}'")
            continue
        if not name:
            errors.append(f"row {i}: missing full_name")
            continue
        valid.append({"email": email.lower(), "full_name": name})
    return {"valid": valid, "errors": errors}
