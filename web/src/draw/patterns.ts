import { lum, mix } from './color.ts';
import { CENTER, fixed, path, repeat, rows } from './geometry.ts';
import { blob, line } from './svg.ts';
import type { Piece, Point } from './types.ts';

/** A repeating tile. `x` is the start of the first one. */
export type Tile = readonly [width: number, height: number, shapes: string, x?: number];

const flecks = (color: string, opacity: number, places: string) => {
  const all = rows(places).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx=".9" ry=".45"/>`);
  return `<g fill="${color}" opacity="${opacity}">${all.join('')}</g>`;
};

// Weaves and knits only lighten and darken the cloth, so they work on any color.
const WEAVES: Record<string, Tile> = {
  linen: [
    9,
    7,
    path`<path d="M0 2h6M3 5h6M2 0v5M7 3v4" stroke="#fff" stroke-width=".7" opacity=".2"/>
      <path d="M4 3.4h5M5 0v3" stroke="#0b1030" stroke-width=".5" opacity=".07"/>`,
  ],
  crepe: [5, 5, '<path d="M-1 6L6 -1" stroke="#fff" stroke-width=".8" opacity=".14"/>'],
  denim: [4, 4, '<path d="M-1 5L5 -1" stroke="#fff" stroke-width=".8" opacity=".17"/>'],
  knit: [
    6,
    5,
    path`<path d="M0 0L3 3.4L6 0" fill="none" stroke="#0b1030" stroke-width=".9" opacity=".17"/>
      <path d="M0 1.4L3 4.8L6 1.4" fill="none" stroke="#fff" stroke-width=".7" opacity=".14"/>`,
  ],
  rib: [
    4.4,
    8,
    path`<path d="M0 0h1.5v8H0z" fill="#0b1030" opacity=".22"/>
      <path d="M2.4 0h1v8h-1z" fill="#fff" opacity=".16"/>`,
  ],
  finerib: [3, 8, '<path d="M0 0h1v8H0z" fill="#0b1030" opacity=".12"/>'],
  waffle: [
    6,
    6,
    path`<path d="M0 0h6v1.5H0zM0 0h1.5v6H0z" fill="#0b1030" opacity=".16"/>
      <path d="M2.4 2.4h2.4v2.4H2.4z" fill="#fff" opacity=".13"/>`,
  ],
  mesh: [
    7,
    7,
    path`<path d="M0 0h1.6v7H0z" fill="#fff" opacity=".13"/>
      <ellipse cx="4.4" cy="2" rx="1.2" ry="1.5" fill="#0b1030" opacity=".45"/>
      <ellipse cx="4.4" cy="5.6" rx="1.2" ry="1.1" fill="#0b1030" opacity=".3"/>`,
  ],
  pointelle: [
    13,
    9,
    path`<path d="M0 0h3v9H0z" fill="#fff" opacity=".07"/>
      <path d="M8 0v9" stroke="#000" stroke-width="1.1" stroke-dasharray="2 1.6" opacity=".45"/>`,
  ],
  heather: [
    23,
    19,
    flecks('#fff', 0.16, '2,3 9,1 16,5 21,11 5,9 12,12 18,16 3,16 9,17') +
      flecks('#0b1030', 0.17, '6,5 13,3 20,2 1,12 8,13 15,10 22,7 12,18 19,13'),
  ],
  herringbone: [
    10,
    6,
    '<path d="M0 6L5 0L10 6M0 9L5 3L10 9M0 3L5 -3L10 3" fill="none" stroke="#fff" stroke-width=".9" opacity=".17"/>',
  ],
  pique: [
    4,
    4,
    path`<circle cx="1" cy="1" r=".7" fill="#fff" opacity=".13"/>
      <circle cx="3" cy="3" r=".7" fill="#fff" opacity=".13"/>`,
  ],
  seersucker: [
    5,
    9,
    path`<path d="M0 0h2v9H0z" fill="#fff" opacity=".06"/>
      <path d="M0 2.4h2M0 6.8h2" stroke="#0b1030" stroke-width=".7" opacity=".3"/>`,
  ],
  crinkle: [
    14,
    6,
    '<path d="M0 2q3.5 -2 7 0t7 0M-3 5q3.5 -2 7 0t7 0t7 0" fill="none" stroke="#0b1030" stroke-width=".7" opacity=".22"/>',
  ],
  cable: [
    17,
    14,
    path`<path d="M0 0h1v14H0zM15 0h1v14h-1z" fill="#0b1030" opacity=".22"/>
      <path d="M4 0C4 5 12 5 12 9.5S9 14 8 14M12 0C12 3 9.6 4 8.6 5M7 7.6
      C5 9 4 10.5 4 14" fill="none" stroke="#fff" stroke-width="1.5" opacity=".2"/>
      <path d="M5.6 0C5.6 5 13.6 5 13.6 9.5" fill="none" stroke="#0b1030" stroke-width=".9" opacity=".22"/>`,
  ],
  aran: [
    46,
    28,
    path`<path d="M0 0h1.4v28H0zM11 0h1.2v28h-1.2zM34 0h1.2v28h-1.2z" fill="#5b4a2c" opacity=".26"/>
      <path d="M23 0L32 14L23 28L14 14Z" fill="none" stroke="#5b4a2c" stroke-width="1.5" opacity=".42"/>
      <path d="M23 7L27.5 14L23 21L18.5 14Z" fill="#5b4a2c" opacity=".14"/>
      <path d="M4 0C4 5 9 5 9 9.5S4 14 4 14S9 19 9 23.5S4 28 4 28M9 0C9 5 4 5 4 9.5S9 14 9 14S4 19 4 23.5S9 28 9 28M39 0
      C39 5 44 5 44 9.5S39 14 39 14S44 19 44 23.5S39 28 39 28" fill="none" stroke="#5b4a2c" stroke-width="1.1" opacity=".4"/>`,
  ],
};

/** Draw a shape on all sides of its tile, so the parts that cross an edge line up. */
const tiled = (shape: string, x: number, y: number, [w, h]: Point) =>
  [-w, 0, w]
    .map((dx) => [-h, 0, h].map((dy) => `<g transform="translate(${x + dx} ${y + dy})">${shape}</g>`).join(''))
    .join('');

const leaf = (x: number, y: number, size: number, angle: number, color: string) =>
  path`<path d="M${x} ${y}q${size * 0.5} ${-size * 0.45} ${size} 0
    q${-size * 0.5} ${size * 0.45} ${-size} 0z" fill="${color}" transform="rotate(${angle} ${x} ${y})"/>`;

function flower(x: number, y: number, size: number, color: string, middle: string): string {
  const petal = (i: number) =>
    path`<ellipse cx="${x}" cy="${y - size * 0.62}" rx="${size * 0.42}"
      ${' '}ry="${size * 0.6}" fill="${color}" transform="rotate(${i * 72} ${x} ${y})"/>`;
  return `${repeat(5, petal)}<circle cx="${x}" cy="${y}" r="${size * 0.24}" fill="${middle}"/>`;
}

/** One camouflage blob: a closed curve through nine points. */
function puddle(size: number, seed: number, color: string): string {
  const corner = (i: number): Point => {
    const n = i % 9;
    const angle = (n / 9) * 6.2832;
    const reach = size * (0.62 + 0.38 * Math.sin(n * 2.4 + seed) * Math.cos(n * 1.3 + seed * 2));
    return [Math.cos(angle) * (size * 0.7 + reach * 0.9), Math.sin(angle) * (size * 0.3 + reach * 0.45)];
  };
  const middle = (i: number) => {
    const a = corner(i);
    const b = corner(i + 1);
    return `${fixed((a[0] + b[0]) / 2)} ${fixed((a[1] + b[1]) / 2)}`;
  };
  return blob(`M${middle(8)}${repeat(9, (i) => `Q${corner(i).map(fixed).join(' ')} ${middle(i)}`)}Z`, color);
}

const thistle = (petal: string, pale: string, cup: string, size: number, angle: number) =>
  `<g transform="rotate(${angle}) scale(${size})">` +
  repeat(5, (i) => {
    const turn = (i - 2) * 32;
    const look = `fill="${turn % 64 ? petal : pale}" stroke="${mix(petal, -0.35)}" stroke-width=".6"`;
    return `<path d="M0 6C-5 -4 -4 -14 0 -20C4 -14 5 -4 0 6Z" ${look} transform="rotate(${turn})"/>`;
  }) +
  `<path d="M-10 3C-9 13 9 13 10 3C5 7 -5 7 -10 3Z" fill="${cup}"/>` +
  line('M-5 6v3M0 7v3M5 6v3', pale, 1, 1) +
  '</g>';

const tulip = (cup: string, pale: string, angle: number) =>
  path`<g transform="rotate(${angle})">
    <path d="M0 6C-7 4 -6 -4 -5 -8L-2 -4L0 -9L2 -4L5 -8C6 -4 7 4 0 6Z" fill="${cup}"/>
    <path d="M0 5C-2 1 -1 -3 0 -7C1 -3 2 1 0 5Z" fill="${pale}"/></g>`;

const PRINTS: Record<string, (it: Piece) => Tile> = {
  oxford: ({ col }) => [
    4,
    4,
    `<path d="M0 0h2v2H0zM2 2h2v2H2z" fill="#fff" opacity="${lum(col) < 0.5 ? 0.08 : 0.22}"/>`,
  ],

  stripe: ({ c: [color], sw = 1.3, sg = 4 }) => [sg, 10, `<path d="M0 0h${sw}v10H0z" fill="${color}"/>`],

  hoops: ({ c: [color], sw = 5, sg = 14 }) => [10, sg, `<path d="M0 0h10v${sw}H0z" fill="${color}"/>`],

  tartan: ({ c: [band, dark] }) => [
    34,
    34,
    path`<path d="M0 0h13v34H0zM0 0h34v13H0z" fill="${band}" opacity=".62"/>
      <path d="M15 0h3v34h-3zM29 0h3v34h-3zM0 15h34v3H0zM0 29h34v3H0z" fill="${dark}" opacity=".7"/>`,
  ],

  argyle: ({ c: [upper, lower, thin], aw: w = 54, ah: h = 80 }) => {
    const diamond = (x: number, y: number, color: string) =>
      `<path d="M${x} ${y - h / 4}L${x + w / 4} ${y}L${x} ${y + h / 4}L${x - w / 4} ${y}Z" fill="${color}"/>`;
    const pair = (y: number, color: string) => diamond(w / 4, y, color) + diamond(w * 0.75, y, color);
    const lines = path`<path d="M0 0L${w / 2} ${h / 2}L0 ${h}M${w / 2} 0L0 ${h / 2}L${w / 2} ${h}
      M${w / 2} 0L${w} ${h / 2}L${w / 2} ${h}M${w} 0L${w / 2} ${h / 2}
      L${w} ${h}" fill="none" stroke="${thin}" stroke-width=".9" stroke-dasharray="2 1.5"/>`;
    return [w, h, pair(h / 4, upper) + pair(h * 0.75, lower) + lines, CENTER];
  },

  fairisle: ({ c: [dark, light] }) => [
    24,
    46,
    path`<g fill="${dark}"><path d="M0 3h24v1.6H0zM0 21h24v1.6H0zM0 27h24v1.2H0zM0 42h24v1.2H0z"/>
      <path d="M12 6l2.5 4 4 2.5-4 2.5-2.5 4-2.5-4-4-2.5 4-2.5zM0 10l2 2.5-2 2.5zM24 10l-2 2.5 2 2.5z"/>
      <path d="M2 31l3 4-3 4-3-4zM10 31l3 4-3 4-3-4zM18 31l3 4-3 4-3-4zM26 31l3 4-3 4-3-4z"/></g>
      <g fill="${light}"><circle cx="12" cy="12.5" r="1.5"/>
      <path d="M4 24.5h2v1H4zM12 24.5h2v1h-2zM20 24.5h2v1h-2zM2 0h2v1.2H2zM10 0h2v1.2h-2zM18 0h2v1.2h-2z"/></g>`,
    CENTER,
  ],

  blockprint: ({ c: [petal, pale, cup, vine] }) => {
    const size = [92, 100] as const;
    const stem = line('M0 0C20 14 -4 30 14 50S-6 84 0 100M46 0C30 18 58 34 44 52S62 82 46 100', vine, 1.8, 1);
    const leaves = rows('20,22,18,-40 8,60,17,200 66,12,18,20 52,66,19,150 84,48,16,-70 30,88,17,10 74,86,15,-30');
    const thistles = rows('28,40,0.95,-20 74,30,0.85,35 60,84,1,8');
    const tulips = rows('8,14,20 48,14,-30 86,66,40 14,82,-15 44,58,60');
    return [
      ...size,
      tiled(stem, 6, 0, size) +
        leaves.map(([x, y, long, angle]) => tiled(leaf(0, 0, long, angle, vine), x, y, size)).join('') +
        thistles.map(([x, y, scale, angle]) => tiled(thistle(petal, pale, cup, scale, angle), x, y, size)).join('') +
        tulips.map(([x, y, angle]) => tiled(tulip(cup, pale, angle), x, y, size)).join(''),
    ];
  },

  hibiscus: ({ c: [middle, light, pale] }) => {
    const plants = rows('4,6,30 30,4,100 46,24,200 10,34,-40 34,40,40 20,20,160 48,46,-70 2,50,80');
    const leaves = plants.map(
      ([x, y, angle]) =>
        leaf(x, y, 17, angle, middle) + leaf(x, y, 15, angle + 32, light) + leaf(x, y, 13, angle - 34, middle),
    );
    const flowers =
      flower(15, 14, 10, pale, light) + flower(40, 33, 11, pale, light) + flower(12, 45, 8, mix(pale, 0.1), light);
    return [52, 56, leaves.join('') + flowers];
  },

  camo: ({ c: [dark, middle, light] }) => {
    const size = [96, 104] as const;
    const layer = (color: string, places: string) =>
      rows(places)
        .map(([x, y, reach, seed]) => tiled(puddle(reach, seed, color), x, y, size))
        .join('');
    return [
      ...size,
      layer(light, '18,14,15,1 66,40,17,3 22,74,16,5 80,92,14,2') +
        layer(middle, '48,12,12,4 6,46,13,7 56,72,14,9 86,22,10,6 34,98,9,8') +
        layer(dark, '30,36,11,8 78,62,10,12 66,6,9,11 6,90,9,13 52,40,6,5'),
    ];
  },
};

export const isPattern = (name: string) => Object.hasOwn(WEAVES, name) || Object.hasOwn(PRINTS, name);

/** Return the tile for a pattern name. Prints need the piece for their colors. */
export function pattern(name: string, it?: Piece): Tile | undefined {
  return isPattern(name) ? (WEAVES[name] ?? (it && PRINTS[name]?.(it))) : undefined;
}
