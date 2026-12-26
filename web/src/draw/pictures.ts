import { flatScarf, hat, tieBlade, tieKnot, watch } from './accessories.ts';
import { garments } from './clean.ts';
import { figure, lower } from './figure.ts';
import { atFeet, bend, widerAtArm } from './fit.ts';
import { CENTER } from './geometry.ts';
import { glasses } from './head.ts';
import { arrange, type Tucks } from './layers.ts';
import { hem, waistY } from './measure.ts';
import { person } from './person.ts';
import { shoes } from './shoes.ts';
import { dressWidth, skirtHem, skirtWidth } from './skirts.ts';
import { lowered } from './svg.ts';
import type { Piece, Slot } from './types.ts';
import { belt } from './waistband.ts';

const svg = (inner: string, box: string, label: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="${label.replace(/[<>&"]/g, '')}"` +
  ` preserveAspectRatio="xMidYMid meet">${inner}</svg>`;

const centered = (half: number, y: number, height: number) => `${CENTER - half} ${y} ${2 * half} ${height}`;

/** The whole person. Wide bodies get a wider picture at the same scale. The photo view uses the same top and bottom. */
function portrait(items: Piece[], tucks: Tucks, label: string): string {
  const half = 146 + Math.max(0, Math.ceil(widerAtArm('down')(376) - 10));
  return svg(figure(arrange(items, tucks)), centered(half, 8, 762), label);
}

/**
 * Draw an outfit as [{ label, svg }].
 * With `each`, add a figure for every layer that comes off, starting with the full outfit.
 */
export function looks(given: readonly unknown[], tucks: Tucks = {}, each = false): { label: string; svg: string }[] {
  const items = garments(given);
  const tops = items.filter((it) => it.slot === 'top');
  const rest = items.filter((it) => it.slot !== 'top');
  const views = [{ worn: [...tops, ...rest], label: '' }];
  if (each && tops.length > 1) {
    // The scarf would hide the layers below the first one.
    const withoutScarf = rest.filter((it) => it.slot !== 'scarf');
    const inner = tops.slice(1).map((it, i) => ({
      worn: [...tops.slice(0, i + 1), ...withoutScarf],
      label: `${it.layer} off`,
    }));
    views.splice(0, 1, { worn: [...tops, ...rest], label: 'All layers' }, ...inner.reverse());
  }
  return views.map(({ worn, label }) => {
    const title = `${label || 'Drawing of the outfit'}: ${worn.map((it) => it.name).join('; ')}`;
    return { label, svg: portrait(worn, tucks, title) };
  });
}

/** Draw a garment where the figure wears it. Scarves, ties, belts and watches are laid flat. */
function placed(it: Piece, tuck = 'out', waist = 325, back: boolean | null = true): string {
  switch (it.slot) {
    case 'top':
      return figure(arrange([it], { [it.id]: tuck }, { waist, back }));
    case 'bottom':
      return lower(it);
    case 'shoes':
      return lowered(26, bend(shoes(it), atFeet));
    case 'hat':
      return lowered(6, hat(it));
    case 'eyewear':
      return lowered(6, glasses(it));
    case 'scarf':
      return flatScarf(it);
    case 'tie':
      return tieBlade(it) + tieKnot(it);
    case 'belt':
      return belt(it, 300);
    case 'watch':
      return watch(it, 180, 60);
  }
}

function topTile(it: Piece): [string, string] {
  const isDress = it.k === 'dress';
  const low = Math.max(hem(it), it.long ? 405 : 0);
  const y = it.hood ? 106 : 124;
  const arms = 136 + Math.max(0, Math.ceil(widerAtArm('down')(376)));
  const skirt = isDress ? Math.ceil(dressWidth(it)(low)) + 14 : 0;
  const half = Math.max(arms, skirt + Math.max(0, Math.ceil(person.hips)));
  return [placed(it), centered(half, y, low + (isDress ? 26 : 16) - y)];
}

function bottomTile(it: Piece): [string, string] {
  const hips = Math.max(0, Math.ceil(person.hips));
  if (it.k !== 'skirt') return [lower(it), centered(108 + hips, 300, 442)];
  const y = waistY(it) - 10;
  const low = skirtHem(it);
  const half = Math.ceil(Math.max(70, skirtWidth(it)(low))) + 12 + hips;
  return [lower(it), centered(half, y, low + 26 - y)];
}

/** Drawing and viewBox of a single garment. */
const TILES: Record<Slot, (it: Piece) => [string, string]> = {
  top: topTile,
  bottom: bottomTile,
  shoes: (it) => [shoes(it, -20), it.k === 'chelsea' ? '118 620 124 114' : '118 656 124 78'],
  hat: (it) => [hat(it), it.k === 'beanie' ? '132 8 96 66' : '132 20 96 72'],
  scarf: (it) => [placed(it), '136 122 90 196'],
  tie: (it) => [placed(it), '150 158 60 160'],
  belt: (it) => [belt(it, 300), '122 292 116 32'],
  watch: (it) => [placed(it), '162 48 36 24'],
  eyewear: (it) => [glasses(it), '144 78 72 28'],
};

/** Draw one garment, cropped to its size. */
export function piece(given: unknown): string {
  const [it] = garments([given]);
  if (!it) return '';
  const [drawing, box] = TILES[it.slot](it);
  return svg(drawing, box, `Drawing: ${it.name || it.id}`);
}

/** Draw one garment for the photo view, in a box around the whole figure. figure.py calls this. */
export const alone = (given: unknown, tuck?: string, waist?: number, back?: boolean | null) =>
  garments([given])
    .map((it) => svg(placed(it, tuck, waist, back), '-20 0 400 770', it.name))
    .join('');

/** Draw the current person's head and shoulders in a plain tee. */
export const portraitHead = () => svg(figure(arrange([], {})), '121 12 118 144', 'Drawing of the head');

const SIDE_SHADOW =
  '<linearGradient id="g-sh"><stop offset="0" stop-color="#fff" stop-opacity=".13"/>' +
  '<stop offset=".3" stop-color="#fff" stop-opacity="0"/>' +
  '<stop offset=".55" stop-color="#0b1030" stop-opacity=".02"/>' +
  '<stop offset="1" stop-color="#0b1030" stop-opacity=".25"/></linearGradient>';

/** Return the gradient that all drawings on a page share. Insert it once. */
export const defs = () => `<svg width="0" height="0" aria-hidden="true"><defs>${SIDE_SHADOW}</defs></svg>`;

/** Turn a drawing into a standalone SVG file. */
export const file = (drawing: string) => drawing.replace('>', `><defs>${SIDE_SHADOW}</defs>`);
