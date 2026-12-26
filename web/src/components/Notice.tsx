import { Link } from 'react-router';
import { timeOf } from '../lib/dates.ts';
import { useCloset } from '../store/ClosetContext.tsx';

/** Error bar for a lost connection, an expired login, or a server error. */
export function Notice() {
  const { syncError, refresh } = useCloset();
  if (!syncError) return null;
  if (syncError.kind === 'problem') {
    return (
      <div className="notice" role="alert">
        {syncError.text}
      </div>
    );
  }
  if (syncError.kind === 'logged out') {
    return (
      <div className="notice" role="alert">
        <span>You’re logged out. Your outfit is still here.</span>
        <Link to="/login">Log in</Link>
      </div>
    );
  }
  const since = syncError.since ? ` Closet last checked at ${timeOf(syncError.since)}.` : '';
  return (
    <div className="notice" role="alert">
      <span>The server isn’t answering.{since} We’ll retry every 15 seconds.</span>
      <button type="button" onClick={() => void refresh()}>
        Retry now
      </button>
    </div>
  );
}
