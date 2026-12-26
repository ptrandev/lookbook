import { dayName } from './dates.ts';
import type { ActivityEntry, SavedOutfit } from './types.ts';

export interface ActivityDay {
  name: string;
  entries: ActivityEntry[];
}

const isDate = (date: Date) => !Number.isNaN(date.getTime());

/** The time of an entry, or undefined if it's invalid. */
export function timeOfEntry(entry: ActivityEntry): Date | undefined {
  const date = new Date(entry.at);
  return isDate(date) ? date : undefined;
}

export function byDay(entries: ActivityEntry[], today = new Date()): ActivityDay[] {
  const days: ActivityDay[] = [];
  for (const entry of entries) {
    const date = timeOfEntry(entry);
    const name = date ? dayName(date, today) : 'Earlier';
    const last = days.at(-1);
    if (last?.name === name) last.entries.push(entry);
    else days.push({ name, entries: [entry] });
  }
  return days;
}

const ACTORS: Record<string, string> = { agent: 'Your agent', page: 'You' };

export const actorOf = (entry: ActivityEntry) => ACTORS[entry.by] ?? entry.by;

/** The outfit that an entry refers to, if it hasn't changed since. */
export function outfitOf(entry: ActivityEntry, outfits: SavedOutfit[]): SavedOutfit | undefined {
  if (entry.did !== 'outfit saved') return undefined;
  return outfits.find((outfit) => outfit.ids.join() === entry.ids.join());
}
