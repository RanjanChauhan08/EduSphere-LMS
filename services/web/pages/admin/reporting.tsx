import { useEffect, useState } from 'react';
import Layout from '../../components/Layout';

const ANALYTICS_URL = process.env.NEXT_PUBLIC_ANALYTICS_URL || 'http://localhost:8000';

// Admin reporting: reads from the analytics (FastAPI) service, not the
// business API — a visible example of the service-boundary rule in the
// architecture doc (analytics/reporting is FastAPI's responsibility).
export default function AdminReporting() {
  const [cohort, setCohort] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${ANALYTICS_URL}/analytics/cohort`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ attempts: [] }),
    })
      .then((r) => r.json())
      .then(setCohort)
      .catch((e) => setError(String(e)));
  }, []);

  return (
    <Layout>
      <h1>Admin Reporting</h1>
      {error && <p className="error" role="alert">{error}</p>}
      {!cohort && !error && <p aria-busy="true">Loading report…</p>}
      {cohort && (
        <table>
          <caption>Cohort performance</caption>
          <tbody>
            <tr><th scope="row">Graded attempts</th><td>{cohort.count}</td></tr>
            <tr><th scope="row">Average score</th><td>{cohort.average ?? '—'}</td></tr>
            <tr><th scope="row">Median score</th><td>{cohort.median ?? '—'}</td></tr>
          </tbody>
        </table>
      )}
    </Layout>
  );
}
