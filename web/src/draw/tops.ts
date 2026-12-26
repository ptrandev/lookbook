import { panel, shape } from './cloth.ts';
import { crease } from './color.ts';
import { armhole, buttons, chestPocket, crewRib, folds, gathers, ribBand } from './details.ts';
import { CENTER, WAIST, at, both, left, path, right } from './geometry.ts';
import { emblem } from './marks.ts';
import { ease, hem, neckline } from './measure.ts';
import { ralphTuck } from './ralph.ts';
import { blob, dot, line } from './svg.ts';
import { hemEdge, roundNeck, torso, vNeck } from './torso.ts';
import type { Piece } from './types.ts';

// `tuck` is the y of the waistband when the whole hem is tucked in, otherwise 0.

export function tank(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const stitch = crease(it.col);
  const side = (it.covered ? 48 : 56.5) + e; // see tuckedHem
  const end = it.covered ? WAIST - 6 : WAIST;
  const bottom = tuck
    ? path`C${left(side)} ${tuck - 42} ${left(side)} ${tuck - 18} ${left(end)} ${tuck + 8}
      L${right(end)} ${tuck + 8}C${right(side)} ${tuck - 18} ${right(side)} ${tuck - 42} ${right(56.5 + e)} 244`
    : path`C${left(54.5 + e)} 290 ${left(54.5 + e)} ${y - 50} ${left(55.5 + e)} ${y}
      C${left(30)} ${y + 5} ${right(30)} ${y + 5} ${right(55.5 + e)} ${y}
      C${right(54.5 + e)} ${y - 50} ${right(54.5 + e)} 290 ${right(56.5 + e)} 244`;
  const d = path`M${left(31)} 154L${left(45)} 159C${left(47)} 196 ${left(50)} 226 ${left(56.5 + e)} 244${bottom}
    C${right(50)} 226 ${right(47)} 196 ${right(45)} 159L${right(31)} 154C${right(27)} 208 ${left(27)} 208 ${left(31)} 154Z`;
  const binding =
    line(`M${left(35)} 155C${left(31)} 214 ${right(31)} 214 ${right(35)} 155`, stitch, 1, 0.7) +
    both((s) => line(`M${at(s, 41)} 158C${at(s, 43)} 198 ${at(s, 47)} 230 ${at(s, 54.5 + e)} 248`, stitch, 1, 0.7));
  return shape(d, it.col, {
    pat: 'finerib',
    inner: folds(it, tuck, e - 4) + binding + (tuck ? gathers(tuck, it.col) : ''),
  });
}

const hemStitch = (e: number, y: number) =>
  `M${left(72 + e * 0.6)} ${y - 6}C${left(30)} ${y - 1} ${right(30)} ${y - 1} ${right(72 + e * 0.6)} ${y - 6}`;

/** Gathers for a full tuck, nothing if the hem is hidden, otherwise the stitches. */
function hemFinish(it: Piece, tuck: number, stitches: () => string): string {
  if (tuck) return gathers(tuck, it.col);
  return it.tuck === 'roll' || it.front?.style === 'front' ? '' : stitches();
}

export function tee(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const n = neckline(it);
  const d = torso(e, roundNeck(n, 27), hemEdge(it, e, y, tuck), {
    width: 27,
    drop: it.shoulder === 'dropped' ? 6 : 3,
  });
  const inner =
    folds(it, tuck) + armhole(e, it.col) + hemFinish(it, tuck, () => line(hemStitch(e, y), crease(it.col), 1.1, 0.6));
  return panel(it, d, { inner }) + (it.pocket ? chestPocket(it) : '') + emblem(it) + crewRib(n, it.col, it.ribW ?? 5);
}

export function polo(it: Piece, tuck: number): string {
  const e = ease(it);
  const y = hem(it);
  const stitch = crease(it.col);
  const button = it.btn ?? '#e9e6dc';
  const top = it.undone ? 214 : 180;
  const sideSlits = `M${left(56.5 + e)} ${y - 22}V${y}M${right(56.5 + e)} ${y - 22}V${y}`;
  const inner =
    folds(it, tuck) +
    armhole(e, it.col) +
    line(`M${left(6)} ${top}V236H${right(6)}V${top}`, stitch, 1.3, 0.8) +
    hemFinish(it, tuck, () => line(sideSlits + hemStitch(e, y), stitch, 1.2, 0.7));
  return (
    panel(it, torso(e, vNeck(it.undone ? 218 : 188, 24), hemEdge(it, e, y, tuck)), { inner }) +
    (it.undone ? dot(CENTER, 228, 2.1, button) : buttons(202, 226, 2, button))
  );
}

function placket(it: Piece, n: number, y: number): string {
  const edges = `M${left(7)} 160V${y + 6}M${right(7)} 160V${y + 6}`;
  if (it.placket) {
    return blob(`M${left(7)} 150H${right(7)}V${y + 8}H${left(7)}Z`, it.placket) + line(edges, crease(it.col), 1.2, 0.8);
  }
  return line(it.neck === 'camp' ? `M${right(6)} ${n + 4}V${y + 6}` : edges, crease(it.col), 1.1, 0.65);
}

function shirtButtons(it: Piece, n: number, y: number, tuck: number): string {
  let end = y - 16;
  if (it.front) end = it.front.y - 12;
  if (tuck) end = tuck - 14;
  const count = it.nb ?? (tuck || it.front ? 5 : 7);
  return buttons(n + (it.neck === 'camp' ? 8 : 12), end, count, it.btn ?? '#fbfaf4', it.bq);
}

function shirtPocket(it: Piece): string {
  if (!it.pocket) return '';
  return it.neck === 'camp' ? chestPocket(it, 218, 36, 40) : chestPocket(it);
}

const ralphShirt = (it: Piece, tuck: number, drop: number) =>
  ralphTuck(it, tuck, {
    drop,
    band: (d) => panel(it, d),
    buttons: [198, 226, 254],
    color: it.btn ?? '#fbfaf4',
    radius: it.bq ?? 2,
  }) +
  shirtPocket(it) +
  emblem(it);

export function shirt(it: Piece, tuck: number): string {
  const drop = it.shoulder === 'dropped' ? 6 : 0;
  if (it.tuck === 'ralph') return ralphShirt(it, tuck, drop);
  const e = ease(it);
  const y = hem(it);
  const n = it.tied ? 168 : neckline(it);
  const ribbed = it.ribHem && !tuck && !it.front && it.tuck !== 'roll';
  const inner =
    folds(it, tuck) +
    armhole(e, it.col) +
    placket(it, n, it.front?.y ?? y) +
    shirtButtons(it, n, y, tuck) +
    (tuck ? gathers(tuck, it.col) : '');
  return (
    panel(it, torso(e, vNeck(n, 24), hemEdge(it, e, y, tuck, it.hem === 'curved'), { drop }), { inner }) +
    (ribbed ? ribBand(e, y, 14, it.col) : '') +
    shirtPocket(it) +
    emblem(it)
  );
}
