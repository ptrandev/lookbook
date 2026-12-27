import { hat, scarf, tieBlade, tieKnot, watch } from './accessories.ts';
import { collar, insideBack, insideNeck, nape } from './collars.ts';
import { rolledEdge, spread, tuckShadow, withSlack } from './details.ts';
import { dress } from './dresses.ts';
import { alongArm, alongLegs, atFeet, bend, overBody, overTrunk } from './fit.ts';
import { openCardigan, openShirt } from './fronts.ts';
import { both } from './geometry.ts';
import { hair } from './hair.ts';
import { head } from './head.ts';
import { hood, outerwear } from './jackets.ts';
import { cardigan, sweater, vest } from './knits.ts';
import { isClosedDress, isTucked, type Layers } from './layers.ts';
import { printed } from './marks.ts';
import { crotchY, ease, hang, hasCollar, hem, isJacket, isKnit, neckline } from './measure.ts';
import { person } from './person.ts';
import { feet, shoes, socks } from './shoes.ts';
import { arm, chest, hand, legs } from './skin.ts';
import { shownCuff, sleeve } from './sleeves.ts';
import { skirt } from './skirts.ts';
import { lowered, newId } from './svg.ts';
import { polo, shirt, tank, tee } from './tops.ts';
import { trousers } from './trousers.ts';
import type { Kind, Piece, Pose } from './types.ts';
import { belt } from './waistband.ts';

const TOPS: Partial<Record<Kind, (it: Piece, tuck: number) => string>> = {
  tank,
  tee,
  shirt,
  polo,
  sweater,
  vest,
  cardigan,
  dress,
};

/** The left hand is in the pocket of the trousers. The right one shows the watch. */
const poseOf = ({ empty, bareLegs }: Layers, side: number): Pose => (empty || bareLegs || side > 0 ? 'down' : 'pocket');

const hasSleeves = (it: Piece) => !it.sleeveless && it.k !== 'tank' && it.k !== 'vest';

const arms = (layers: Layers) => {
  const bare = !layers.tops.some((it) => it.long && !it.rolled && hasSleeves(it));
  return both((s) => {
    const pose = poseOf(layers, s);
    return bend((bare ? arm : hand)(s, pose), alongArm(pose));
  });
};

const ground = () =>
  `<ellipse cx="180" cy="752" rx="${112 + Math.max(0, Math.round(person.hips * 0.7))}"` +
  ' ry="9" fill="#0b1020" opacity=".16"/>';

/** Everything behind the neck: the inside of open fronts, hoods and collars. */
function backs({ tops, empty }: Layers): string {
  const back = empty ? empty.back : true;
  const isOpen = (it: Piece) =>
    it.open === true || (Boolean(empty) && (Boolean(it.buttoning) || (isJacket(it) && hang(it).v > 0)));
  const insides = tops.filter(isOpen).map((it) => bend(insideBack(it, ease(it), hem(it)), overTrunk(it)));
  const hoods = tops.map((it) => (it.hood ? hood(it.col) : ''));
  const napes = back === null ? [] : tops.toReversed().map((it) => nape(it, !back));
  return [...(back ? insides : []), ...hoods, ...napes].join('');
}

function footwear({ shoes: pair, bareLegs, sock }: Layers): string {
  if (!pair) return feet(sock ?? '#dcdad4');
  if (!bareLegs) return socks('#f1efea') + shoes(pair);
  return (sock ? socks(sock) : '') + shoes({ ...pair, foot: sock ?? person.skin });
}

/** The trunk, cut off where a dress would leave skin beside the clothes. */
function trunk({ tops }: Layers): string {
  const dress = tops.find(isClosedDress);
  if (dress) {
    const e = ease(dress);
    return chest({ y: 248, chest: Math.min(61, 57 + e), waist: Math.min(60, 56 + e) });
  }
  return chest({ y: 330, chest: 61, waist: 51 });
}

const body = (layers: Layers) =>
  (layers.bareLegs ? bend(legs(), alongLegs(412)) : '') +
  lowered(26, bend(footwear(layers), atFeet)) +
  arms(layers) +
  bend(trunk(layers), overBody);

/** The inside of the innermost garment, in a picture without a person. */
function emptyNeck({ tops: [it], empty, waist }: Layers): string {
  if (!it || !empty?.back) return '';
  const color = it.lining ?? it.col;
  if (it.k === 'tank') return insideNeck(color, 198, 32);
  if (it.tuck === 'ralph' && (it.k === 'shirt' || it.k === 'cardigan')) return insideNeck(color, waist - 20, 25);
  return insideNeck(color, it.k === 'cardigan' ? (it.v ?? 238) : neckline(it), 25);
}

export const lower = (it: Piece) =>
  it.k === 'skirt' ? bend(skirt(it), overBody) : bend(trousers(it), alongLegs(crotchY(it)));

const beltOf = (layers: Layers) => (layers.belt ? bend(belt(layers.belt, layers.waist), overBody) : '');
const bottomOf = (layers: Layers) => (layers.bottom ? lower(layers.bottom) + beltOf(layers) : '');

/** A shirt collar that lies over the sweater on top of it. */
function innerCollar(it: Piece | undefined, tie: Piece | undefined): string {
  if (!it || !hasCollar(it)) return '';
  return collar(it) + (it.tied && tie ? tieKnot(tie) : '');
}

function openTop(it: Piece, under: Piece | undefined, over: Piece | undefined, tie: Piece | undefined): string {
  const front = bend((it.k === 'cardigan' ? openCardigan : openShirt)(it, Boolean(over)), overTrunk(it));
  // A sweater lies closer to the shoulders than a jacket does.
  const placed = over && !isJacket(over) ? lowered(4, front) : front;
  return placed + (it.k === 'cardigan' ? innerCollar(under, tie) : '');
}

function closedTop(it: Piece, under: Piece | undefined, layers: Layers): string {
  const { tie, waist } = layers;
  const tuck = isTucked(it) ? waist : 0;
  const fit = overTrunk(it, tuck);
  const tied = it.tied ? tie : undefined;
  const { front } = it;
  const plain = (TOPS[it.k] ?? tee)(it, tuck);
  const hanging = tuck && !it.covered ? withSlack(it, tuck, plain) : plain;
  return (
    bend(front ? tuckShadow(it, front) + plain + spread(it, front) : hanging, fit) +
    (it.belted ? beltOf(layers) : '') +
    (tied ? tieBlade(tied, waist - 2) : '') +
    (it.tuck === 'roll' ? bend(rolledEdge(it), fit) : '') +
    (hasCollar(it) ? collar(it) : '') +
    (tied ? tieKnot(tied) : '') +
    (isKnit(it) ? innerCollar(under, tie) : '')
  );
}

/** Cut off the part of a drawing below y. */
function clippedAt(y: number, drawing: string): string {
  const id = newId('c');
  return `<clipPath id="${id}"><path d="M-200 0H560V${y}H-200Z"/></clipPath><g clip-path="url(#${id})">${drawing}</g>`;
}

function top(layers: Layers, i: number, it: Piece): string {
  const under = layers.tops[i - 1];
  if (isJacket(it)) return bend(outerwear(it, hang(it)), overTrunk(it, isTucked(it) ? layers.waist : 0));
  if (it.open) return openTop(it, under, layers.tops[i + 1], layers.tie);
  const drawing = closedTop(it, under, layers);
  return layers.tops.slice(i + 1).some(isClosedDress) ? clippedAt(248, drawing) : drawing;
}

/**
 * Tops from the skin outward, with the bottom drawn before the first one that hangs over it.
 * The outer top of a full tuck has some slack that hangs over the waistband too.
 */
function clothes(layers: Layers): string {
  const { tops } = layers;
  const firstOut = tops.findIndex((it) => !isTucked(it) || !it.covered);
  const split = firstOut < 0 ? tops.length : firstOut;
  const draw = (it: Piece, i: number) => top(layers, i, it);
  const tucked = tops.map((it, i) => (i < split ? draw(it, i) : ''));
  const bottom = bottomOf(layers);
  return tucked.join('') + bottom + tops.map((it, i) => (i < split ? '' : draw(it, i))).join('');
}

/** Hands and lower arms again, in front of a wide skirt. */
function armsOverSkirt(layers: Layers): string {
  if (!layers.bareLegs || layers.empty) return '';
  const id = newId('c');
  return `<clipPath id="${id}"><path d="M0 268H360V480H0Z"/></clipPath><g clip-path="url(#${id})">${arms(layers)}</g>`;
}

function sleeves(layers: Layers): string {
  const sleeved = layers.tops.filter(hasSleeves);
  const lastLong = sleeved.findLastIndex((it) => it.long);
  const shown = sleeved.slice(lastLong < 0 ? -1 : lastLong);
  const below = lastLong > 0 ? sleeved[lastLong - 1] : undefined;
  const outer = shown[0];
  const drawn = both((s) => {
    const pose = poseOf(layers, s);
    return bend(
      (layers.watch && s > 0 ? watch(layers.watch) : '') +
        (below?.long && hasCollar(below) && (outer?.rolled || !below.rolled) ? shownCuff(below, s, pose) : '') +
        shown.map((it) => sleeve(it, s, pose)).join(''),
      alongArm(pose),
    );
  });
  // Rolled sleeves cover the marks below the elbow.
  const print = (it: Piece) => (it.rolled ? clippedAt(294, printed(it, it.arm)) : printed(it, it.arm));
  return drawn + shown.map((it) => (it.arm ? print(it) : '')).join('');
}

export function figure(layers: Layers): string {
  const { empty } = layers;
  const { behind, locks } = hair();
  const hanging = (draw?: () => string) => (draw && !empty ? lowered(6, draw()) : '');
  return (
    (empty ? '' : ground()) +
    hanging(behind) +
    backs(layers) +
    (empty ? emptyNeck(layers) : body(layers)) +
    clothes(layers) +
    armsOverSkirt(layers) +
    sleeves(layers) +
    hanging(locks) +
    (layers.scarf ? scarf(layers.scarf) : '') +
    (empty ? '' : lowered(6, head(layers.hat, layers.eyewear) + (layers.hat ? hat(layers.hat) : '')))
  );
}
