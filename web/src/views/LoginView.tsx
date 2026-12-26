import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { getSession, login, errorMessage } from '../lib/api.ts';
import { isRecord } from '../lib/guards.ts';

/** The page to open after the login. */
function useReturnAddress(): string {
  const location = useLocation();
  const state: unknown = location.state;
  return isRecord(state) && typeof state.from === 'string' ? state.from : '/closet';
}

export function LoginView() {
  const back = useReturnAddress();
  const navigate = useNavigate();
  const field = useRef<HTMLInputElement>(null);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    field.current?.focus();
    getSession().then(
      (session) => {
        if (session.logged_in) void navigate(back, { replace: true });
      },
      () => undefined, // submitting the form shows the error
    );
  }, [navigate, back]);

  const logIn = async () => {
    try {
      await login(password);
      void navigate(back, { replace: true });
    } catch (error) {
      setMessage(errorMessage(error));
      field.current?.select();
    }
  };
  const submit = (event: SyntheticEvent) => {
    event.preventDefault();
    void logIn();
  };
  return (
    <main className="login">
      <h1>Lookbook</h1>
      <form onSubmit={submit}>
        <label>
          Password
          <input
            ref={field}
            className="field"
            type="password"
            autoComplete="current-password"
            aria-describedby="login-message"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="solid">Log in</button>
      </form>
      <p id="login-message" className="message bad" role="alert">
        {message}
      </p>
    </main>
  );
}
