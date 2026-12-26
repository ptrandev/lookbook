export const STEEL = '#b9bec4';

type Rgb = readonly [number, number, number];

const channels = (color: string): Rgb => [
  parseInt(color.slice(1, 3), 16),
  parseInt(color.slice(3, 5), 16),
  parseInt(color.slice(5, 7), 16),
];

const toHex = (...rgb: number[]) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

/** Mix a color with `target`. The default is white, or dark blue for a negative amount. */
export function mix(color: string, amount: number, target?: string): string {
  const [r, g, b] = channels(color);
  const [r2, g2, b2] = channels(target ?? (amount < 0 ? '#0c0e1e' : '#ffffff'));
  const part = Math.abs(amount);
  return toHex(r + (r2 - r) * part, g + (g2 - g) * part, b + (b2 - b) * part);
}

/** Multiply each channel. A higher `power` gives a stronger tint. */
export function tint(color: string, [fr, fg, fb]: Rgb, power = 1): string {
  const [r, g, b] = channels(color);
  return toHex(r * fr ** power, g * fg ** power, b * fb ** power);
}

/** Move each channel toward white by its own factor. */
export function lighten(color: string, [fr, fg, fb]: Rgb): string {
  const [r, g, b] = channels(color);
  return toHex(r + (255 - r) * fr, g + (255 - g) * fg, b + (255 - b) * fb);
}

/** Perceived lightness from 0 to 1. */
export function lum(color: string): number {
  const [r, g, b] = channels(color);
  return (r * 0.3 + g * 0.59 + b * 0.11) / 255;
}

/** Color for folds and seams. */
export const crease = (color: string) => (lum(color) < 0.27 ? mix(color, 0.2) : mix(color, -0.3));

/** Color for outlines. */
export const edge = (color: string) => (lum(color) < 0.2 ? mix(color, -0.6) : mix(color, -0.42));
