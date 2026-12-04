-- Minimal synthetic seed data for local dev / demos / analytics benchmarks.
INSERT INTO users (id, email, password_hash, full_name, role) VALUES
 ('00000000-0000-0000-0000-000000000001','admin@edusphere.test','$2b$10$abcdefghijklmnopqrstuvQe3a1b1c1d1c1d1c1d1c1d1c1d1c1d1','Admin One','administrator'),
 ('00000000-0000-0000-0000-000000000002','author@edusphere.test','$2b$10$abcdefghijklmnopqrstuvQe3a1b1c1d1c1d1c1d1c1d1c1d1c1d1','Author One','course_author'),
 ('00000000-0000-0000-0000-000000000003','instructor@edusphere.test','$2b$10$abcdefghijklmnopqrstuvQe3a1b1c1d1c1d1c1d1c1d1c1d1c1d1','Instructor One','instructor'),
 ('00000000-0000-0000-0000-000000000004','learner@edusphere.test','$2b$10$abcdefghijklmnopqrstuvQe3a1b1c1d1c1d1c1d1c1d1c1d1c1d1','Learner One','learner');

INSERT INTO courses (id, author_id, title, slug, description, is_published) VALUES
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Intro to SQL','intro-to-sql','Learn relational databases from scratch.', true);

INSERT INTO topics (id, course_id, title, position) VALUES
 ('20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Getting Started',1);

INSERT INTO lessons (id, topic_id, title, content_type, position) VALUES
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','What is a database?','text',1),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000001','Writing your first SELECT','video',2);

INSERT INTO lesson_prerequisites (lesson_id, prerequisite_lesson_id) VALUES
 ('30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001');

INSERT INTO assessments (id, topic_id, title, max_attempts, pass_score) VALUES
 ('40000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','Module 1 Quiz',3,70.0);

INSERT INTO assessment_versions (id, assessment_id, version_no, questions, is_current) VALUES
 ('50000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000001',1,
  '[{"id":"q1","type":"mcq","prompt":"What does SQL stand for?","options":[{"id":"a","text":"Structured Query Language"},{"id":"b","text":"Simple Question Language"}],"correct_option_id":"a","points":100}]'::jsonb,
  true);
