-- EduSphere LMS — core schema (Assessment 03: Learning data model)
-- System of record: PostgreSQL. All authoritative business data lives here.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE user_role AS ENUM ('learner','instructor','course_author','assessor','administrator');
CREATE TYPE enrollment_status AS ENUM ('active','completed','dropped','suspended');
CREATE TYPE attempt_status AS ENUM ('in_progress','submitted','graded','expired','void');
CREATE TYPE assignment_status AS ENUM ('submitted','grading','graded','returned');
CREATE TYPE job_status AS ENUM ('pending','processing','succeeded','failed','dead_letter');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'learner',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id UUID NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  is_published BOOLEAN NOT NULL DEFAULT false,
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  UNIQUE (course_id, position)
);

CREATE TABLE lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'text', -- text | video | file
  content_url TEXT,
  position INTEGER NOT NULL,
  UNIQUE (topic_id, position)
);

-- A lesson may require another lesson (in the same course) to be completed first.
CREATE TABLE lesson_prerequisites (
  lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  prerequisite_lesson_id UUID NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  PRIMARY KEY (lesson_id, prerequisite_lesson_id),
  CHECK (lesson_id <> prerequisite_lesson_id)
);

CREATE TABLE enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES users(id),
  course_id UUID NOT NULL REFERENCES courses(id),
  status enrollment_status NOT NULL DEFAULT 'active',
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  UNIQUE (learner_id, course_id) -- prevents duplicate enrollment
);

CREATE TABLE lesson_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES lessons(id),
  completed_at TIMESTAMPTZ,
  UNIQUE (enrollment_id, lesson_id)
);

-- Assessments are versioned: editing a published assessment creates a new version,
-- so past attempts remain scored against the version the learner actually took.
CREATE TABLE assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  max_attempts INTEGER NOT NULL DEFAULT 1 CHECK (max_attempts > 0),
  pass_score NUMERIC(5,2) NOT NULL DEFAULT 70.0,
  deadline TIMESTAMPTZ
);

CREATE TABLE assessment_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  version_no INTEGER NOT NULL,
  questions JSONB NOT NULL, -- [{id, type: 'mcq', prompt, options:[{id,text}], correct_option_id, points}]
  is_current BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assessment_id, version_no)
);

CREATE TABLE attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL REFERENCES enrollments(id),
  assessment_version_id UUID NOT NULL REFERENCES assessment_versions(id),
  attempt_no INTEGER NOT NULL,
  status attempt_status NOT NULL DEFAULT 'in_progress',
  answers JSONB,
  score NUMERIC(5,2),
  passed BOOLEAN,
  idempotency_key TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  submitted_at TIMESTAMPTZ,
  UNIQUE (enrollment_id, assessment_version_id, attempt_no),
  UNIQUE (enrollment_id, assessment_version_id, idempotency_key)
);

CREATE TABLE assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  rubric JSONB NOT NULL DEFAULT '[]', -- [{criterion, max_points}]
  deadline TIMESTAMPTZ
);

CREATE TABLE assignment_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES assignments(id),
  enrollment_id UUID NOT NULL REFERENCES enrollments(id),
  file_url TEXT,
  text_content TEXT,
  status assignment_status NOT NULL DEFAULT 'submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (assignment_id, enrollment_id)
);

CREATE TABLE rubric_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES assignment_submissions(id) ON DELETE CASCADE,
  assessor_id UUID NOT NULL REFERENCES users(id),
  criterion TEXT NOT NULL,
  points NUMERIC(5,2) NOT NULL,
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (submission_id, criterion)
);

CREATE TABLE certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id UUID NOT NULL UNIQUE REFERENCES enrollments(id), -- one certificate per enrollment
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  serial_no TEXT UNIQUE NOT NULL,
  issued_by TEXT NOT NULL DEFAULT 'system' -- 'system' or admin user id, never client-supplied
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}',
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Audit history for important state changes (grades, certificates, role changes).
CREATE TABLE audit_log (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES users(id),
  entity TEXT NOT NULL,
  entity_id UUID NOT NULL,
  action TEXT NOT NULL,
  before JSONB,
  after JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Background job queue — retry-safe, idempotent processing (Assessment 07/08/09).
CREATE TABLE background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type TEXT NOT NULL,
  payload JSONB NOT NULL,
  idempotency_key TEXT UNIQUE NOT NULL,
  status job_status NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_enrollments_learner ON enrollments(learner_id);
CREATE INDEX idx_enrollments_course ON enrollments(course_id);
CREATE INDEX idx_lesson_progress_enrollment ON lesson_progress(enrollment_id);
CREATE INDEX idx_attempts_enrollment ON attempts(enrollment_id);
CREATE INDEX idx_topics_course ON topics(course_id);
CREATE INDEX idx_lessons_topic ON lessons(topic_id);
CREATE INDEX idx_jobs_status ON background_jobs(status);
CREATE INDEX idx_audit_entity ON audit_log(entity, entity_id);
