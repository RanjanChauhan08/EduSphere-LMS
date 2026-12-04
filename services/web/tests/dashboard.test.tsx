import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import Dashboard from '../pages/index';

describe('Dashboard page', () => {
  beforeEach(() => {
    (global as any).fetch = jest.fn();
    window.localStorage.setItem('token', 'test-token');
  });

  it('shows an empty state when the learner has no enrollments (boundary case)', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: true, json: async () => ({ data: [] }) });
    render(<Dashboard />);
    await waitFor(() => expect(screen.getByText(/not enrolled/i)).toBeInTheDocument());
  });

  it('renders enrollments on success (success path)', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [{ id: 'e1', course_title: 'Intro to SQL', status: 'active' }] }),
    });
    render(<Dashboard />);
    await waitFor(() => expect(screen.getByText(/Intro to SQL/)).toBeInTheDocument());
  });

  it('shows an error message when the API call fails (failure path)', async () => {
    (global.fetch as jest.Mock).mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({ error: { message: 'Server error' } }) });
    render(<Dashboard />);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Server error'));
  });
});
