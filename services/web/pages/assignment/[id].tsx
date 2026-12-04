import { useRouter } from 'next/router';
import { useState } from 'react';
import Layout from '../../components/Layout';
import { apiFetch } from '../../lib/apiClient';

export default function AssignmentSubmission() {
  const router = useRouter();
  const { id } = router.query;
  const [enrollmentId, setEnrollmentId] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/api/v1/submissions', {
        method: 'POST',
        body: JSON.stringify({ assignmentId: id, enrollmentId, textContent: text }),
      });
      setStatus('Submitted for grading.');
    } catch (err: any) {
      setStatus(err.message); // e.g. "Already submitted for this assignment"
    }
  }

  return (
    <Layout>
      <h1>Submit Assignment</h1>
      <form onSubmit={submit}>
        <label htmlFor="enr3">Enrollment ID</label>
        <input id="enr3" value={enrollmentId} onChange={(e) => setEnrollmentId(e.target.value)} required />
        <label htmlFor="text">Your submission</label>
        <textarea id="text" value={text} onChange={(e) => setText(e.target.value)} rows={8} required />
        <button type="submit">Submit</button>
      </form>
      {status && <p role="status">{status}</p>}
    </Layout>
  );
}
