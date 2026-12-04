import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { apiFetch } from '../lib/apiClient';

// Learner dashboard: shows enrollments with explicit loading/empty/error
// states (never a blank screen while data is in flight or missing).
export default function Dashboard() {
  const [enrollments, setEnrollments] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/v1/enrollments/me')
      .then((data) => setEnrollments(data.data))
      .catch((e) => setError(e.message));
  }, []);

  return (
    <Layout>
      <h1>My Learning</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && enrollments === null && <p aria-busy="true">Loading your courses…</p>}
      {enrollments?.length === 0 && <p>You are not enrolled in any courses yet. Visit the catalog to get started.</p>}
      <ul>
        {enrollments?.map((e) => (
          <li className="card" key={e.id}>
            <strong>{e.course_title}</strong> — status: {e.status}
          </li>
        ))}
      </ul>
    </Layout>
  );
}
