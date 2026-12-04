import { useEffect, useState } from 'react';
import Layout from '../components/Layout';
import { apiFetch } from '../lib/apiClient';

export default function Catalog() {
  const [courses, setCourses] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/v1/courses').then((d) => setCourses(d.data)).catch((e) => setError(e.message));
  }, []);

  async function enroll(courseId: string) {
    setEnrolling(courseId);
    try {
      await apiFetch('/api/v1/enrollments', { method: 'POST', body: JSON.stringify({ courseId }) });
      alert('Enrolled!');
    } catch (e: any) {
      alert(e.message); // server is the source of truth on duplicate/ineligible enrollment
    } finally {
      setEnrolling(null);
    }
  }

  return (
    <Layout>
      <h1>Course Catalog</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!error && courses === null && <p aria-busy="true">Loading courses…</p>}
      {courses?.length === 0 && <p>No published courses yet.</p>}
      {courses?.map((c) => (
        <div className="card" key={c.id}>
          <h2>{c.title}</h2>
          <p>{c.description}</p>
          <button onClick={() => enroll(c.id)} disabled={enrolling === c.id} aria-busy={enrolling === c.id}>
            {enrolling === c.id ? 'Enrolling…' : 'Enroll'}
          </button>
        </div>
      ))}
    </Layout>
  );
}
