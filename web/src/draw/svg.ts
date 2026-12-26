import { fixed } from './geometry.ts';

let count = 0;
/** Return an id for a pattern or clip path. All drawings share one page, so ids can't repeat. */
export const newId = (prefix: string) => prefix + String(++count);

export const line = (d: string, color: string, width = 1.4, opacity = 0.7, more = '') =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}" ` +
  `stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

export const blob = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;

export const dot = (x: number, y: number, radius: number, fill: string) =>
  `<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${radius}" fill="${fill}" stroke="#0004" stroke-width=".6"/>`;

export const lowered = (y: number, inner: string) => `<g transform="translate(0 ${y})">${inner}</g>`;

export const dashed = (dash: string) => `stroke-dasharray="${dash}"`;
export const outlined = (color: string, width: number | string) => `stroke="${color}" stroke-width="${width}"`;
