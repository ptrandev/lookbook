import { panel, rib, shape } from './cloth.ts';
import { crease, mix } from './color.ts';
import { at, both, path, repeat } from './geometry.ts';
import { blob, dashed, line, outlined } from './svg.ts';
import type { Kind, Piece } from './types.ts';

/** One shoe. `x` takes a distance from the center line. */
interface Shoe {
  it: Piece;
  x: (distance: number) => number;
  /** y of the opening. */
  top: number;
  thick: number;
}

/** Colored socks worn with bare legs, up to the calf. */
export const socks = (color: string) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    return rib(`M${x(31)} 640L${x(33)} 700H${x(57)}L${x(60)} 640Z`, color);
  });

/** Feet in socks, without shoes. */
export const feet = (color: string) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const foot = path`M${x(33)} 660V694C${x(31)} 704 ${x(29)} 712 ${x(30)} 719
      C${x(32)} 728 ${x(60)} 728 ${x(63)} 718C${x(64)} 710 ${x(58)} 702 ${x(57)} 692V660Z`;
    const toes = `M${x(28)} 714C${x(38)} 708 ${x(54)} 708 ${x(66)} 713V730H${x(28)}Z`;
    const cuff = `M${x(31)} 640V690C${x(40)} 694 ${x(50)} 694 ${x(59)} 690V640Z`;
    return shape(foot, color, { inner: blob(toes, mix(color, -0.14)) }) + rib(cuff, color);
  });

function sole({ it, x, thick }: Shoe): string {
  const y = 718 - thick;
  const welt = (it.welt ?? []).map((color, i) => {
    const top = y + 4 + i * 3;
    const d = `M${x(25)} ${top + 1}C${x(38)} ${top + 8} ${x(58)} ${top + 8} ${x(74)} ${top}`;
    return line(d, color, 1.7, 1);
  });
  return shape(
    path`M${x(26)} ${y}C${x(27)} 700 ${x(70)} 700 ${x(73)} ${y}C${x(74)} 722 ${x(74)} 726 ${x(70)} 727
    C${x(56)} 731 ${x(36)} 731 ${x(29)} 727C${x(25)} 725 ${x(25)} 721 ${x(26)} ${y}Z`,
    it.sole ?? '#e9e4d8',
    { inner: welt.join('') },
  );
}

const highUpper = ({ x, top, thick }: Shoe) => {
  const low = 722 - thick * 0.5;
  return path`M${x(29)} ${top}H${x(61)}C${x(61)} 668 ${x(63)} 682 ${x(68)} 696
    C${x(72)} 708 ${x(68)} ${low} ${x(52)} ${low}C${x(34)} ${low} ${x(27)} 710 ${x(28)} 698
    C${x(30)} 682 ${x(29)} 668 ${x(29)} ${top}Z`;
};

const lowUpper = ({ x, thick }: Shoe) =>
  path`M${x(31)} 682C${x(38)} 678 ${x(52)} 678 ${x(58)} 682C${x(64)} 692 ${x(72)} 702 ${x(70)} 711
  C${x(66)} ${723 - thick * 0.5} ${x(38)} ${724 - thick * 0.5} ${x(30)} 713C${x(25)} 706 ${x(28)} 692 ${x(31)} 682Z`;

const laces = (x: Shoe['x'], color: string, y: number, count: number, width = 2) =>
  line(
    repeat(count, (i) => `M${x(39 + i * 0.4)} ${y + i * 5}L${x(54 + i * 0.6)} ${y + 1.5 + i * 5}`),
    color,
    width,
    1,
  );

const runner = ({ it, x, top }: Shoe) =>
  blob(
    `M${x(37)} ${top}H${x(55)}L${x(58)} 700C${x(50)} 703 ${x(44)} 703 ${x(38)} 700Z`,
    mix(it.col, 0.1),
    outlined(crease(it.col), '.8'),
  ) +
  laces(x, it.lace ?? mix(it.col, -0.2), top + 5, it.high ? 6 : 3, 2.2) +
  line(`M${x(32)} 708C${x(40)} 700 ${x(58)} 700 ${x(67)} 707`, crease(it.col), 1, 0.5);

function gat({ it, x }: Shoe): string {
  const edge = crease(it.col);
  const suede = it.toe ?? it.col;
  return (
    blob(
      `M${x(29)} 712C${x(33)} 700 ${x(62)} 699 ${x(70)} 709C${x(66)} 722 ${x(34)} 722 ${x(29)} 712Z`,
      suede,
      outlined(edge, '.9'),
    ) +
    blob(`M${x(45)} 712L${x(46)} 698H${x(52)}L${x(55)} 712Z`, suede, outlined(edge, '.8')) +
    blob(
      `M${x(37)} 682H${x(55)}L${x(57)} 698C${x(50)} 700 ${x(44)} 700 ${x(38)} 698Z`,
      mix(it.col, 0.2),
      outlined(edge, '.8'),
    ) +
    laces(x, it.lace ?? it.col, 686, 3, 2.1) +
    line(`M${x(61)} 688L${x(66)} 701M${x(65)} 691L${x(69)} 702`, suede, 2, 1)
  );
}

const derby = ({ it, x }: Shoe) =>
  line(`M${x(37)} 683L${x(38)} 699C${x(44)} 703 ${x(52)} 703 ${x(59)} 699L${x(56)} 683`, crease(it.col), 1.5, 0.95) +
  laces(x, it.lace ?? mix(it.col, -0.4), 686, 3) +
  line(`M${x(31)} 710C${x(40)} 703 ${x(58)} 703 ${x(68)} 709`, crease(it.col), 1, 0.5);

const boat = ({ it, x }: Shoe) =>
  line(
    path`M${x(34)} 707C${x(37)} 696 ${x(58)} 695 ${x(64)} 703C${x(68)} 712 ${x(60)} 716 ${x(49)} 716
    C${x(37)} 716 ${x(32)} 713 ${x(34)} 707Z`,
    it.stitch ?? crease(it.col),
    2,
    0.95,
    dashed('2.4 1.5'),
  ) +
  `<ellipse cx="${x(45)}" cy="683" rx="11.5" ry="3.2" fill="${it.foot ?? mix(it.col, -0.55)}"/>` +
  line(
    path`M${x(30)} 692L${x(38)} 694M${x(54)} 693L${x(62)} 692M${x(46)} 697
    C${x(38)} 690 ${x(36)} 698 ${x(46)} 698C${x(56)} 690 ${x(58)} 698 ${x(46)} 698
    L${x(41)} 706M${x(46)} 698L${x(52)} 705`,
    it.lace ?? mix(it.col, 0.3),
    1.7,
    1,
  );

function chelsea({ it, x }: Shoe): string {
  // Elastic panels, given as the four corners at the top and the bottom.
  const elastic = ([a, b, lowA, lowB]: readonly [number, number, number, number]) => {
    const middle = x((a + b) / 2);
    return rib(`M${x(a)} 630H${x(b)}L${x(lowB)} 678C${middle} 692 ${middle} 692 ${x(lowA)} 678Z`, mix(it.col, -0.35));
  };
  return (
    elastic([29, 40, 29, 38]) +
    elastic([51, 61, 53, 61]) +
    line(`M${x(33)} 708C${x(42)} 699 ${x(58)} 699 ${x(67)} 706`, crease(it.col), 1.2, 0.6)
  );
}

const DETAILS: Partial<Record<Kind, (shoe: Shoe) => string>> = { runner, gat, derby, boat, chelsea };

function pullTabs({ it, x, top }: Shoe): string {
  const { tab } = it;
  return tab ? both((s) => shape(`M${x(45 + s * 9) - 3} 638V${top - 12}q3 -4 6 0V638Z`, tab)) : '';
}

const soleSeam = ({ it, x, thick }: Shoe) =>
  line(
    `M${x(26)} ${720 - thick}C${x(38)} ${727 - thick} ${x(58)} ${727 - thick} ${x(73)} ${719 - thick}`,
    mix(it.sole ?? '#e9e4d8', 0.25),
    1,
    0.9,
  );

function openingY(it: Piece): number {
  if (it.k === 'chelsea') return 636;
  return it.high ? 664 : 682;
}

/** Draw a pair of shoes. `apart` moves them away from the center. */
export const shoes = (it: Piece, apart = 0) =>
  both((s) => {
    const shoe: Shoe = { it, x: (v) => at(s, v + apart), top: openingY(it), thick: it.thick ?? 8 };
    const outline = shoe.top === 682 ? lowUpper(shoe) : highUpper(shoe);
    const base = sole(shoe);
    return (
      pullTabs(shoe) +
      base +
      panel(it, outline, { inner: DETAILS[it.k]?.(shoe) ?? '' }) +
      (it.k === 'chelsea' ? soleSeam(shoe) : '')
    );
  });
