import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';

// Shared nav: semantic <nav>/<main> landmarks and visible focus order for
// keyboard navigation, as required by the accessibility non-functional spec.
export default function Layout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    setLoggedIn(!!window.localStorage.getItem('token'));
  }, [router.pathname]);

  function logout() {
    window.localStorage.removeItem('token');
    router.push('/login');
  }

  return (
    <div>
      <nav aria-label="Primary">
        <Link href="/">Dashboard</Link>
        <Link href="/catalog">Catalog</Link>
        <Link href="/instructor/builder">Instructor</Link>
        <Link href="/admin/reporting">Admin</Link>
        {loggedIn ? (
          <button type="button" onClick={logout}>Log out</button>
        ) : (
          <Link href="/login">Log in</Link>
        )}
      </nav>
      <main>{children}</main>
    </div>
  );
}
