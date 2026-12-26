import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { timeOf } from '../lib/dates.ts';
import { useCloset } from '../store/ClosetContext.tsx';
import { Button, buttonVariants } from './ui/button.tsx';

function Bar({ children }: { children: ReactNode }) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-6 flex flex-wrap items-center gap-x-5.5 bg-foreground px-4.5 py-2 text-background *:outline-background lg:px-7"
      role="alert"
    >
      {children}
    </div>
  );
}

/** Error bar for a lost connection, an expired login, or a server error. */
export function Notice() {
  const { syncError, refresh } = useCloset();
  if (!syncError) return null;
  if (syncError.kind === 'problem') {
    return <Bar>{syncError.text}</Bar>;
  }
  if (syncError.kind === 'logged out') {
    return (
      <Bar>
        <span>You’re logged out. Your outfit is still here.</span>
        <Link className={buttonVariants({ variant: 'link', size: 'text' })} to="/login">
          Log in
        </Link>
      </Bar>
    );
  }
  const since = syncError.since ? ` Closet last checked at ${timeOf(syncError.since)}.` : '';
  return (
    <Bar>
      <span>The server isn’t answering.{since} We’ll retry every 15 seconds.</span>
      <Button type="button" variant="link" size="text" onClick={() => void refresh()}>
        Retry now
      </Button>
    </Bar>
  );
}
