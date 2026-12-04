"""Assessment 05 — certificate data preparation (serial generation, payload
assembly). Issuance authority itself stays in the API service; this module
only prepares the *data* for a certificate the API has already approved."""
import hashlib
from datetime import datetime, timezone


def build_certificate_payload(enrollment_id: str, learner_name: str, course_title: str) -> dict:
    issued_at = datetime.now(timezone.utc).isoformat()
    fingerprint = hashlib.sha256(f"{enrollment_id}{issued_at}".encode()).hexdigest()[:12].upper()
    return {
        "serialNo": f"EDU-{fingerprint}",
        "learnerName": learner_name,
        "courseTitle": course_title,
        "issuedAt": issued_at,
    }
