export type Limits = readonly [number, number];

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
export const isColor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
export const isNumber = (v: unknown): v is number => Number.isFinite(v);
export const within = (v: number, [low, high]: Limits) => Math.min(high, Math.max(low, v));
/** Return the matching word, or undefined. */
export const oneOf = <T>(words: readonly T[], v: unknown): T | undefined => words.find((word) => word === v);

/** Read the given keys and drop those where `read` returns undefined. */
export function pick<K extends string, V>(
  from: Record<string, unknown>,
  keys: readonly K[],
  read: (v: unknown, key: K) => V | undefined,
): Partial<Record<K, V>> {
  const found: Partial<Record<K, V>> = {};
  for (const key of keys) {
    const value = read(from[key], key);
    if (value !== undefined) found[key] = value;
  }
  return found;
}

/** Read the numbers named in `limits`, clamped to their range. */
export function numbers<K extends string>(
  from: Record<string, unknown>,
  limits: Record<K, Limits>,
): Partial<Record<K, number>> {
  const keys = Object.keys(limits).filter((key): key is K => key in limits);
  return pick(from, keys, (v, key) => (isNumber(v) ? within(v, limits[key]) : undefined));
}
