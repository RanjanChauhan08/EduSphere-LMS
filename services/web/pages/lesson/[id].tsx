import { useRouter } from 'next/router';
import { useState } from 'react';
import Layout from '../../components/Layout';
import { apiFetch } from '../../lib/apiClient';

// Lesson player: marking complete goes through the API, which is the only
// authority on prerequisite unlocking — this page just reflects the result.
export default function LessonPlayer() {
  const router = useRouter();
  const { id } = router.query;
  const [enrollmentId, setEnrollmentId] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function markComplete() {
    try {
      await apiFetch(`/api/v1/progress/${enrollmentId}/lessons/${id}/complete`, { method: 'POST' });
      setStatus('Marked complete.');
    } catch (e: any) {
      setStatus(e.message); // e.g. "Complete the required prior lesson first"
    }
  }

  return (
    <Layout>
      <h1>Lesson</h1>
      <label htmlFor="enr">Enrollment ID</label>
      <input id="enr" value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)} />
      <div className="card">
        <p>Lesson content for {id} renders here (text/video/file per contentType).</p>
        <button onClick={markComplete}>Mark lesson complete</button>
      </div>
      {status && <p role="status">{status}</p>}
    </Layout>
  );
}
