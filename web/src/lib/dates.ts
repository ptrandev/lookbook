const DAY = 24 * 60 * 60 * 1000;

const midnight = (date: Date) => new Date(date).setHours(0, 0, 0, 0);

/** "Today", "Yesterday", or "Friday, December 25". */
export function dayName(date: Date, today = new Date()): string {
  const ago = Math.round((midnight(today) - midnight(date)) / DAY);
  if (ago === 0) return 'Today';
  if (ago === 1) return 'Yesterday';
  if (ago === -1) return 'Tomorrow';
  const year = ago > 300 ? 'numeric' : undefined;
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year });
}

/** Formats a date such as "2026-12-25" in local time. */
export const dayNameOf = (day: string, today?: Date) => dayName(new Date(`${day}T12:00`), today);

export const timeOf = (date: Date) => date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
