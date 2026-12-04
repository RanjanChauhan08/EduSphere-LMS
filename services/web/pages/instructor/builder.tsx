import { useState } from 'react';
import Layout from '../../components/Layout';
import { apiFetch } from '../../lib/apiClient';

// Instructor course builder: creates course + topic. Authorization (only
// course_author/administrator can actually create) is enforced server-side —
// this page just surfaces whatever error the API returns to a learner who
// somehow reaches it with a borrowed/expired token.
export default function CourseBuilder() {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    try {
      const course = await apiFetch('/api/v1/courses', { method: 'POST', body: JSON.stringify({ title, slug }) });
      setStatus(`Created course ${course.title} (${course.id})`);
    } catch (err: any) {
      setStatus(err.message);
    }
  }

  return (
    <Layout>
      <h1>Instructor Course Builder</h1>
      <form onSubmit={createCourse}>
        <label htmlFor="title">Course title</label>
        <input id="title" value={title} onChange={(e) => setTitle(e.target.value)} required />
        <label htmlFor="slug">Slug</label>
        <input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
        <button type="submit">Create course</button>
      </form>
      {status && <p role="status">{status}</p>}
    </Layout>
  );
}
