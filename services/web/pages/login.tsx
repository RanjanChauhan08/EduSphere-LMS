import { useState } from 'react';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import { apiFetch } from '../lib/apiClient';

// The backend has always supported register/login (see services/api/src/routes/auth.ts)
// but the web frontend never had a page to reach it from — every other page
// assumes a bearer token already sits in localStorage. This is that missing
// entry point: toggles between register and login, stores the returned JWT,
// then sends the learner to the dashboard, which can now authenticate.
export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const path = mode === 'login' ? '/api/v1/auth/login' : '/api/v1/auth/register';
      const body: Record<string, string> = { email, password };
      if (mode === 'register') body.fullName = fullName;
      const data = await apiFetch(path, { method: 'POST', body: JSON.stringify(body) });
      window.localStorage.setItem('token', data.token);
      router.push('/');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout>
      <h1>{mode === 'login' ? 'Log in' : 'Create an account'}</h1>
      <form onSubmit={handleSubmit}>
        {mode === 'register' && (
          <p>
            <label>
              Full name
              <br />
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </label>
          </p>
        )}
        <p>
          <label>
            Email
            <br />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
        </p>
        <p>
          <label>
            Password
            <br />
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </label>
        </p>
        {error && <p className="error" role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Register'}
        </button>
      </form>
      <p>
        {mode === 'login' ? (
          <button type="button" onClick={() => setMode('register')}>Need an account? Register</button>
        ) : (
          <button type="button" onClick={() => setMode('login')}>Already have an account? Log in</button>
        )}
      </p>
    </Layout>
  );
}
