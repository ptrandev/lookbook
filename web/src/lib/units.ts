// The server stores inches. The page converts them for display.

export type Unit = 'in' | 'cm';
export type Range = [number, number];

const CM = 2.54;

export const isUnit = (value: unknown): value is Unit => value === 'in' || value === 'cm';

export const toUnit = (inches: number, unit: Unit) =>
  unit === 'cm' ? Math.round(inches * CM) : Math.round(inches * 2) / 2;

/** Two decimals are enough for `toUnit` to return the same centimeters again. */
export const fromUnit = (value: number, unit: Unit) => (unit === 'cm' ? Math.round((value / CM) * 100) / 100 : value);

export function rangeInUnit([low, high]: Range, unit: Unit): Range {
  return unit === 'cm' ? [Math.ceil(low * CM), Math.floor(high * CM)] : [low, high];
}

export function heightText(inches: number, unit: Unit): string {
  const height = toUnit(inches, unit);
  return unit === 'cm' ? `${height} cm` : `${Math.floor(height / 12)} ft ${height % 12} in`;
}

export interface HeightOption {
  inches: number;
  text: string;
}

/** One option per inch or centimeter. The current height is always in the list, even if it is between two steps. */
export function heightOptions(range: Range, unit: Unit, current: number): HeightOption[] {
  const [low, high] = rangeInUnit(range, unit);
  const steps = Array.from({ length: high - low + 1 }, (_, n) => fromUnit(low + n, unit));
  const currentText = heightText(current, unit);
  return [...steps.filter((inches) => heightText(inches, unit) !== currentText), current]
    .toSorted((a, b) => a - b)
    .map((inches) => ({ inches, text: heightText(inches, unit) }));
}
