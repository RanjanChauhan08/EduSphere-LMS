from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from . import grading, analytics, csv_import

app = FastAPI(title="EduSphere Analytics & Grading Service", version="1.0.0")

# The admin reporting page in the web frontend calls this service directly
# from the browser (see architecture doc: analytics/reporting is FastAPI's
# own responsibility, not proxied through the business API). Without CORS
# headers, the browser blocks the fetch before any response body is seen,
# which surfaces to the user as a bare "TypeError: Failed to fetch".
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/healthz")
def healthz():
    return {"status": "ok"}


@app.get("/readyz")
def readyz():
    return {"status": "ready"}


class GradeMcqRequest(BaseModel):
    questions: list[dict]
    answers: dict[str, str]


@app.post("/grade/mcq")
def grade_mcq(req: GradeMcqRequest):
    errors = grading.validate_questions(req.questions)
    if errors:
        raise HTTPException(status_code=400, detail={"code": "VALIDATION", "errors": errors})
    return grading.grade_mcq(req.questions, req.answers)


class RubricRequest(BaseModel):
    scores: list[dict]
    maxPoints: dict[str, float]


@app.post("/grade/rubric")
def grade_rubric(req: RubricRequest):
    if not req.scores:
        raise HTTPException(status_code=400, detail={"code": "VALIDATION", "message": "scores required"})
    return grading.aggregate_rubric_scores(req.scores, req.maxPoints)


class CsvImportRequest(BaseModel):
    content: str


@app.post("/import/learners")
def import_learners(req: CsvImportRequest):
    return csv_import.parse_learner_csv(req.content)


class CompletionRequest(BaseModel):
    enrollments: list[dict]


@app.post("/analytics/completion")
def completion(req: CompletionRequest):
    return analytics.course_completion_rate(req.enrollments)


class CohortRequest(BaseModel):
    attempts: list[dict]


@app.post("/analytics/cohort")
def cohort(req: CohortRequest):
    return analytics.cohort_performance(req.attempts)


class AtRiskRequest(BaseModel):
    learners: list[dict]


@app.post("/analytics/at-risk")
def at_risk(req: AtRiskRequest):
    return {"data": analytics.at_risk_learners(req.learners)}
