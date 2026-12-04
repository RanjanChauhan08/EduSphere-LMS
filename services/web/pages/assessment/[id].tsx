import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import { apiFetch } from '../../lib/apiClient';

// Assessment UI: the question list never includes correct answers (API
// strips them for learners), and the result shown is whatever the server
// graded — the client cannot self-report a score.
export default function AssessmentPlayer() {
  const router = useRouter();
  const { id } = router.query;
  const [attemptId, setAttemptId] = useState('');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [questions, setQuestions] = useState<any[] | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiFetch(`/api/v1/assessments/${id}`).then((d) => setQuestions(d.questions || [])).catch((e) => setError(e.message));
  }, [id]);

  async function startAttempt() {
    try {
      const attempt = await apiFetch('/api/v1/attempts', { method: 'POST', body: JSON.stringify({ enrollmentId, assessmentId: id }) });
      setAttemptId(attempt.id);
      setResult(null);
    } catch (e: any) { setError(e.message); }
  }

  async function submit() {
    try {
      const graded = await apiFetch(`/api/v1/attempts/${attemptId}/submit`, {
        method: 'POST',
        headers: { 'Idempotency-Key': `${attemptId}-submit` },
        body: JSON.stringify({ answers }),
      });
      setResult(graded);
      setError(null);
    } catch (e: any) { setError(e.message); }
  }

  return (
    <Layout>
      <h1>Assessment</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <label htmlFor="enr2">Enrollment ID</label>
      <input id="enr2" value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)} />
      <button onClick={startAttempt}>Start attempt</button>
      {questions === null && <p aria-busy="true">Loading questions…</p>}
      <fieldset>
        <legend>Questions</legend>
        {questions?.map((q) => (
          <div className="card" key={q.id}>
            <p>{q.prompt}</p>
            {q.options?.map((o: any) => (
              <label key={o.id} style={{ display: 'block' }}>
                <input
                  type="radio"
                  name={q.id}
                  value={o.id}
                  onChange={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                />{' '}
                {o.text}
              </label>
            ))}
          </div>
        ))}
      </fieldset>
      <button onClick={submit} disabled={!attemptId}>Submit attempt</button>
      {result && (
        <p role="status">
          Score: {result.score}% — {result.passed ? 'Passed' : 'Not passed'}
        </p>
      )}
    </Layout>
  );
}
