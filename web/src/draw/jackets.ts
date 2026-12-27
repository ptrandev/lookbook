import { panel, rib, shape } from './cloth.ts';
import { crease, lum, mix } from './color.ts';
import { armhole } from './details.ts';
import { halfFront } from './fronts.ts';
import { CENTER, at, both, left, path, right } from './geometry.ts';
import { emblem } from './marks.ts';
import type { Hang } from './measure.ts';
import { blob, dashed, dot, line, outlined } from './svg.ts';
import type { Kind, Piece } from './types.ts';

/** One half of a jacket front. `x` takes a distance from the center line. */
interface Half {
  it: Piece;
  hang: Hang;
  side: number;
  x: (distance: number) => number;
}

interface Jacket {
  /** Details on each half, below the zip and the collar. */
  half: (half: Half) => string;
  /** Zip, buttons, hem and collar. */
  front: (it: Piece, hang: Hang) => string;
}

/** The collar lies flat on the shoulders when the front is open. */
const isSpread = (hang: Hang) => Boolean(hang.chest || hang.mid);

function zip(it: Piece, { chest, gap, hem, mid }: Hang): string {
  const color = it.zip ?? '#8f949b';
  const teeth = dashed('2 1.4');
  if (chest) {
    return both((s) => {
      const x = (v: number) => at(s, v);
      const d = path`M${x(21.5)} 192C${x(21)} 230 ${x(chest)} 262 ${x(chest)} 290
        C${x(chest + 1)} 330 ${x(gap - 1)} 360 ${x(gap)} ${hem + 2}`;
      return line(d, color, 2.4, 0.95, teeth);
    });
  }
  const top = mid || 180;
  const openEdge = (s: number) =>
    line(`M${at(s, 25)} 150C${at(s, 27)} 166 ${at(s, 14)} 220 ${at(s, 0)} ${mid}`, color, 2.4, 0.95, teeth);
  return (
    (mid ? both(openEdge) : '') +
    line(`M180 ${top}V${hem + 3}`, color, 2.6, 0.95, teeth) +
    blob(`M178 ${top + 4}h4v9h-4z`, mix(color, 0.3), outlined('#0005', '.6'))
  );
}

const slantPocket = ({ it, x }: Half, y: number) =>
  blob(
    `M${x(44)} ${y}L${x(51)} ${y - 3}L${x(65)} ${y + 42}L${x(58)} ${y + 46}Z`,
    mix(it.col, lum(it.col) < 0.25 ? 0.06 : -0.05),
    `${outlined(crease(it.col), 1.3)} stroke-linejoin="round"`,
  );

const armholeAndFolds = ({ it, hang, x }: Half) => {
  const { ease: e, hem } = hang;
  const d = path`M${x(58.5 + e)} 274C${x(50)} 286 ${x(44)} 290 ${x(34)} 292
    M${x(62.5 + e)} ${hem - 46}C${x(56)} ${hem - 58} ${x(48)} ${hem - 60} ${x(36)} ${hem - 52}`;
  return armhole(e + 1, it.col) + line(d, crease(it.col), 1.6, 0.4);
};

/** Stitches along the hem. */
const hemStitch = ({ it, hang, x }: Half) => {
  const y = hang.hem - 8;
  return line(`M${x(hang.gap)} ${y}C${x(50)} ${y + 5} ${x(66)} ${y + 5} ${x(110)} ${y - 1}`, crease(it.col), 1.1, 0.8);
};

/** A turned-down collar that ends in a point, `reach` from the center. */
const foldedCollar = (it: Piece, hang: Hang, reach: number, y: number) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const [front, control, point] = isSpread(hang) ? [21, 25, 10] : [2, 12, 18];
    return panel(
      it,
      path`M${x(front)} ${y + 1}C${x(control)} ${y - 12} ${x(25)} 152 ${x(22)} 134
      C${x(32)} 136 ${x(reach - 7)} 149 ${x(reach - 3)} 164
      C${x(reach - 4)} 174 ${x(reach - 7)} ${y + 6} ${x(reach - point)} ${y + 17}Z`,
      { color: it.collar ?? mix(it.col, 0.05) },
    );
  });

const stripes = (color: string | undefined, d: string, width: number) => (color ? line(d, color, width, 1) : '');

function bomberHem(it: Piece, { ease: e, flare, gap, hem }: Hang): string {
  return both((s) => {
    const x = (v: number) => at(s, v);
    const outer = 58.5 + e + flare;
    const top = hem - 17;
    const stripe = (t: number) => {
      const y = hem - 17 * t;
      return stripes(
        it.stripes,
        `M${x(outer + 2)} ${y}C${x(60)} ${y + 5} ${x(gap + 14)} ${y + 5} ${x(gap - 2)} ${y + 3}`,
        2.4,
      );
    };
    return rib(
      path`M${x(outer)} ${top}C${x(60)} ${top + 5} ${x(gap + 14)} ${top + 5} ${x(gap)} ${top + 3}
      L${x(gap)} ${hem + 4}C${x(gap + 14)} ${hem + 7} ${x(60)} ${hem + 7} ${x(outer - 3)} ${hem + 2}Z`,
      it.trim ?? it.col,
      stripe(0.34) + stripe(0.66),
    );
  });
}

function bomberCollar(it: Piece, hang: Hang): string {
  const shift = isSpread(hang) ? 0 : -8;
  return both((s) => {
    const x = (v: number) => at(s, v);
    const inner = path`M${x(23)} 130C${x(30)} 148 ${x(29)} 168 ${x(19 + shift)} 185
      M${x(28)} 133C${x(35)} 148 ${x(34)} 170 ${x(20 + shift)} 190`;
    return rib(
      path`M${x(21.5)} 132C${x(29)} 134 ${x(37)} 145 ${x(37.5)} 157C${x(38)} 170 ${x(32 + shift)} 183 ${x(21 + shift)} 193
      L${x(19 + shift)} 180C${x(23 + shift)} 167 ${x(24.5)} 154 ${x(21.5)} 132Z`,
      it.trim ?? it.col,
      stripes(it.stripes, inner, 2),
    );
  });
}

const bomber: Jacket = {
  half: (half) => armholeAndFolds(half) + slantPocket(half, 312),
  front: (it, hang) => bomberHem(it, hang) + zip(it, hang) + bomberCollar(it, hang),
};

const jacket: Jacket = {
  half: (half) => {
    const { it, hang, side, x } = half;
    const y = hang.hem - 13;
    const stitch = crease(it.col);
    const hemBand = `M${x(hang.gap)} ${y}C${x(50)} ${y + 4} ${x(66)} ${y + 4} ${x(110)} ${y - 2}`;
    return (
      armholeAndFolds(half) +
      slantPocket(half, 316) +
      line(hemBand, stitch, 1.5, 0.8) +
      (side > 0 ? blob(`M${x(34)} 232h32v6h-32z`, mix(it.col, 0.07), outlined(stitch, 1.2)) : '')
    );
  },
  front: (it, hang) => zip(it, hang) + foldedCollar(it, hang, 58, 178),
};

function coachButtons(it: Piece, { chest, mid, hem }: Hang): string {
  const x = (y: number) => {
    if (chest) return right(chest + 6);
    return mid && y < mid ? right(23 * (1 - (y - 190) / (mid - 190)) ** 0.8 + 5) : CENTER;
  };
  return [206, 246, 286, 326, 366]
    .filter((y) => y < hem - 14)
    .map((y) => dot(x(y), y, 2.6, mix(it.col, -0.35)))
    .join('');
}

const coach: Jacket = {
  half: (half) => armholeAndFolds(half) + slantPocket(half, 320) + hemStitch(half),
  front: (it, hang) => coachButtons(it, hang) + foldedCollar(it, hang, 50, 172),
};

const puffer: Jacket = {
  half: ({ it, hang, x }) => {
    const step = it.quilt ?? 18;
    let seams = '';
    let shine = '';
    for (let y = 172; y < hang.hem - 4; y += step) {
      seams += `M${x(0)} ${y + 3}C${x(40)} ${y + 6} ${x(70)} ${y + 3} ${x(112)} ${y - 5}`;
      const low = y + step * 0.4;
      shine += blob(
        path`M${x(0)} ${y + 4}C${x(40)} ${y + 7} ${x(70)} ${y + 4} ${x(112)} ${y - 4}V${y + step * 0.28 - 4}
        C${x(70)} ${low + 4} ${x(40)} ${low + 7} ${x(0)} ${low + 4}Z`,
        '#fff',
        'opacity=".07"',
      );
    }
    const stitch = crease(it.col);
    return (
      shine +
      line(seams, stitch, 1.5, 0.8) +
      armhole(hang.ease + 1, it.col) +
      line(`M${x(52)} 306L${x(64)} 352`, stitch, 1.8, 0.9)
    );
  },
  front: (it, hang) => {
    const shift = isSpread(hang) ? 0 : -10;
    return (
      zip(it, hang) +
      both((s) => {
        const x = (v: number) => at(s, v);
        const quilting = `M${x(20)} 146C${x(32)} 150 ${x(36)} 156 ${x(42)} 158M${x(18)} 162C${x(28)} 166 ${x(32)} 168 ${x(40)} 172`;
        return shape(
          path`M${x(22)} 125C${x(33)} 128 ${x(42)} 150 ${x(35)} 168L${x(21 + shift)} 190
          C${x(23 + shift)} 172 ${x(25)} 150 ${x(22)} 125Z`,
          it.col,
          { inner: line(quilting, crease(it.col), 1.3, 0.8) },
        );
      })
    );
  },
};

function parkaFlap(it: Piece, { chest, gap, hem, mid }: Hang): string {
  const color = mix(it.col, 0.04);
  if (!chest) return shape(`M${left(7)} ${mid || 176}H${right(8)}V${hem + 4}H${left(7)}Z`, color);
  return shape(
    path`M${right(18)} 178C${right(20)} 220 ${right(chest - 1)} 262 ${right(chest - 1)} 300
    C${right(chest)} 360 ${right(gap - 2)} 420 ${right(gap - 1)} ${hem + 3}L${right(gap + 10)} ${hem + 3}
    C${right(gap + 9)} 400 ${right(chest + 11)} 340 ${right(chest + 10)} 262
    C${right(chest + 9)} 220 ${right(30)} 190 ${right(26)} 172Z`,
    color,
  );
}

const parka: Jacket = {
  half: (half) => {
    const { it, side, x } = half;
    const stitch = crease(it.col);
    return (
      armholeAndFolds(half) +
      line(`M${x(16)} 206C${x(44)} 212 ${x(70)} 208 ${x(100)} 200`, stitch, 1.3, 0.8) +
      blob(`M${x(34)} 372h${side * 46}v12h${-side * 46}z`, mix(it.col, 0.07), outlined(stitch, 1.2)) +
      line(`M${x(35)} 384v44h${side * 44}v-44`, stitch, 1.2, 0.8) +
      line(`M${x(40)} 262L${x(50)} 304`, stitch, 1.6, 0.8) +
      hemStitch(half)
    );
  },
  front: (it, hang) => {
    const shift = isSpread(hang) ? 0 : -10;
    return (
      parkaFlap(it, hang) +
      both((s) => {
        const x = (v: number) => at(s, v);
        return shape(
          path`M${x(22)} 125C${x(41)} 129 ${x(49)} 160 ${x(34)} 176L${x(21 + shift)} 192
          C${x(24 + shift)} 172 ${x(25)} 150 ${x(22)} 125Z`,
          mix(it.col, 0.04),
        );
      })
    );
  },
};

const blazer: Jacket = {
  half: (half) => {
    const { it, side, x } = half;
    const stitch = crease(it.col);
    const seam = armholeAndFolds(half);
    const pocket = path`M${x(32)} 344h${side * 42}v40q0 6 ${-side * 6} 6h${-side * 30}
      q${-side * 6} 0 ${-side * 6} -6z`;
    return (
      seam +
      panel(it, pocket) +
      (side > 0 ? line(`M${x(40)} 236L${x(64)} 230`, stitch, 3.2, 0.8) : '') +
      line(`M${x(46)} 250C${x(44)} 290 ${x(45)} 320 ${x(46)} 344`, stitch, 1, 0.5)
    );
  },
  front: (it, { chest }) => {
    // A lapel is the front folded back, so its inner edge follows the edge of `halfFront` down to the top button.
    const roll = (x: Half['x']) =>
      chest
        ? `C${x(23)} 160 ${x(chest - 0.5)} 215 ${x(chest)} 262V272C${x(chest + 7)} 250`
        : `C${x(27)} 166 ${x(14)} 220 ${x(0)} 286C${x(26)} 246`;
    const lapels = both((s) => {
      const x = (v: number) => at(s, v);
      const d = path`M${x(22.5)} 141${roll(x)} ${x(42)} 216 ${x(48)} 198L${x(38)} 190L${x(46)} 181
        C${x(42)} 166 ${x(33)} 145 ${x(22.5)} 141Z`;
      const seam = line(`M${x(18)} 166.7L${x(38)} 190`, crease(it.col), 1.3, 0.9);
      return panel(it, d, { color: mix(it.col, 0.04), inner: seam });
    });
    const button = (y: number) => dot(chest ? left(chest + 6) : CENTER, chest ? y : y + 6, 3, it.btn ?? '#2a2320');
    return lapels + button(286) + button(322);
  },
};

const JACKETS: Partial<Record<Kind, Jacket>> = { bomber, jacket, coach, puffer, parka, blazer };

export function outerwear(it: Piece, hang: Hang): string {
  const kind = JACKETS[it.k] ?? jacket;
  const half = (side: number) => {
    const inner = kind.half({ it, hang, side, x: (v) => at(side, v) });
    return panel(it, halfFront(side, hang), { inner });
  };
  return both(half) + kind.front(it, hang) + emblem(it);
}

/** Hood behind the head. */
export const hood = (color: string) =>
  shape(
    `M${left(50)} 170C${left(62)} 134 ${left(46)} 112 180 112C${right(46)} 112 ${right(62)} 134 ${right(50)} 170Z`,
    mix(color, -0.2),
  ) +
  blob(
    `M${left(38)} 166C${left(46)} 138 ${left(34)} 122 180 122C${right(34)} 122 ${right(46)} 138 ${right(38)} 166Z`,
    mix(color, -0.5),
  );
