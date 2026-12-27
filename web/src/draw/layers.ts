// Turn a list of garments into the layers of a figure.

import { BUTTONINGS } from './buttonings.ts';
import { garments } from './clean.ts';
import { ease, hang, hem, isJacket, waistY } from './measure.ts';
import { person } from './person.ts';
import type { Cover, Piece, Slot } from './types.ts';

/** How each top is worn, by id: 'out', 'full', 'front', 'half', 'roll', 'ralph', 'open' or 'mid'. '+collar' opens the top buttons,
 *  '+sleeves' rolls the sleeves, and '+bottom1', '+bottom2' or '+middle' opens some buttons of a cardigan. */
export type Tucks = Partial<Record<string, string>>;

type Extra = Partial<Record<Exclude<Slot, 'top'>, Piece>>;

/** A single garment without a person. */
export interface Empty {
  waist: number;
  /** Show the whole back of the neckline (true), only its band (false) or nothing (null). */
  back: boolean | null;
}

export interface Layers extends Extra {
  /** From the skin outward. */
  tops: Piece[];
  empty: Empty | undefined;
  waist: number;
  bareLegs: boolean;
  /** Sock color with bare legs. */
  sock: string | undefined;
}

export const isClosedDress = (it: Piece) => it.k === 'dress' && !it.open;

/** Tucked in all around. */
export const isTucked = (it: Piece) => it.tuck === 'full' || it.tuck === 'ralph';

const PALE = '#e6e6e6';

const plain = (item: Record<string, unknown>, worn: Partial<Piece>) =>
  garments([{ id: 'plain', col: PALE, ...item }]).map((it) => ({ ...it, ...worn }));

const plainTee = () => plain({ slot: 'top', k: 'tee', len: 26, cut: 'regular' }, {});
const plainTank = () => plain({ slot: 'top', k: 'tank', len: 26 }, { tuck: 'full' });
const plainShirt = () =>
  plain({ slot: 'top', k: 'shirt', len: 29, cut: 'regular', neck: 'point', long: true }, { tuck: 'full' });

function withTuck(it: Piece, tucks: Tucks): Piece {
  const [tuck, ...more] = (tucks[it.id] ?? 'out').split('+');
  return {
    ...it,
    tuck,
    open: tuck === 'open',
    undone: more.includes('collar'),
    rolled: it.long === true && more.includes('sleeves'),
    buttoning: tuck === 'out' ? BUTTONINGS.find((name) => more.includes(name)) : undefined,
  };
}

/** Add a plain top if there is none, or a tank below an open front on a curved body. */
function basics(tops: Piece[], tie?: Piece): Piece[] {
  const [first] = tops;
  if (!first) return tie ? plainShirt() : plainTee();
  const showsChest = first.tuck === 'open' || first.tuck === 'mid' || first.tuck === 'ralph';
  return person.curved && showsChest ? [...plainTank(), ...tops] : tops;
}

/** Make each layer narrower than the one over it. */
function nested(tops: Piece[]): Piece[] {
  return tops.reduceRight<Piece[]>((outer, it) => {
    const [next] = outer;
    return [next ? { ...it, e: Math.min(ease(it), Math.max(0, ease(next) - 3)) } : it, ...outer];
  }, []);
}

/** Where the tops hold in a skirt or dress. The tucked side of a front or half tuck ends just below the waistband. */
const coversOf = (layers: Piece[], waist: number): Cover[] =>
  layers
    .filter((it) => !isTucked(it))
    .flatMap((it) => {
      const half = 54 + ease(it) + (isJacket(it) ? hang(it).flare : 0);
      const short = { hem: Math.min(hem(it), waist + 26) - 10, half, leftOnly: false };
      const long = { hem: hem(it) - 10, half, leftOnly: it.tuck === 'half' };
      if (it.tuck === 'front') return [short];
      return it.tuck === 'half' ? [short, long] : [long];
    });

function worn(it: Piece, waist: number, { tie, bottom, belt }: Extra): Piece {
  const apart = it.open === true || it.tuck === 'ralph';
  // A half tuck of a shorter top looks the same on both sides.
  const hangs = hem(it) > waist + 20;
  return {
    ...it,
    apart,
    tied: Boolean(tie) && it.k === 'shirt' && !apart,
    front: it.tuck === 'front' || it.tuck === 'half' ? { style: hangs ? it.tuck : 'front', y: waist } : undefined,
    belted: it.k === 'dress' && Boolean(belt) && !bottom,
    ...(it.tuck === 'roll' && { rolledHem: Math.min(hem(it), waist + 13), hem: 'straight' }),
  };
}

export function arrange(items: Piece[], tucks: Tucks, empty?: Empty): Layers {
  const given = items.filter((it) => it.slot === 'top').map((it) => withTuck(it, tucks));
  const extra: Extra = Object.fromEntries(items.filter((it) => it.slot !== 'top').map((it) => [it.slot, it]));
  const dress = given.find(isClosedDress);
  if (!empty && !dress && !extra.bottom) [extra.bottom] = plain({ slot: 'bottom', k: 'chino' }, {});
  const { bottom } = extra;
  const waist = empty?.waist ?? (bottom ? waistY(bottom) : 306);

  const tops = nested((empty ? given : basics(given, extra.tie)).map((it) => worn(it, waist, extra)));
  const covered = tops.map((it, i) => {
    if (it.k === 'dress') return { ...it, covers: coversOf(tops.slice(i + 1), waist) };
    return { ...it, covered: isTucked(it) && i < tops.length - 1 };
  });
  const skirt = bottom?.k === 'skirt' ? { ...bottom, covers: coversOf(tops, waist) } : undefined;
  const bareLegs = Boolean(skirt) || (Boolean(dress) && !bottom);
  return {
    ...extra,
    bottom: skirt ?? bottom,
    tops: covered,
    empty,
    waist,
    bareLegs,
    sock: bareLegs ? (dress ?? skirt)?.sock : undefined,
  };
}
