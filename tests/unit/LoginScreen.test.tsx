import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LoginScreen } from '../../src/components/LoginScreen';
import { auth } from '../../src/lib/firebase';

vi.mock('../../src/lib/firebase', () => {
  return {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
    },
  };
});

describe('LoginScreen', () => {
  it('submits form with correct credentials and calls onLoginSuccess', async () => {
    const user = userEvent.setup();
    const onLoginSuccess = vi.fn();
    vi.mocked(auth.signInWithPassword).mockResolvedValueOnce({ data: { user: {} }, error: null } as any);

    render(<LoginScreen onLoginSuccess={onLoginSuccess} />);

    await user.type(screen.getByPlaceholderText('your@email.com'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('••••••••'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'password123',
    }));
    expect(onLoginSuccess).toHaveBeenCalled();
  });

  it('displays error on failed login', async () => {
    const user = userEvent.setup();
    const onLoginSuccess = vi.fn();
    vi.mocked(auth.signInWithPassword).mockRejectedValueOnce(new Error('Invalid login credentials'));

    render(<LoginScreen onLoginSuccess={onLoginSuccess} />);

    await user.type(screen.getByPlaceholderText('your@email.com'), 'test@example.com');
    await user.type(screen.getByPlaceholderText('••••••••'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: 'Sign In' }));

    await waitFor(() => expect(screen.getByText('Incorrect email or password.')).toBeInTheDocument());
    expect(onLoginSuccess).not.toHaveBeenCalled();
  });
});
