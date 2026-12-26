import { at, both, left, path, right } from './geometry.ts';
import { hair } from './hair.ts';
import { person } from './person.ts';
import { blob, line, newId, outlined } from './svg.ts';
import type { Piece } from './types.ts';

export function glasses(it: Piece): string {
  const color = it.col || '#7d868f';
  const lenses = both((s) => {
    const x = (v: number) => at(s, v);
    const lens = path`M${x(4)} 85.5C${x(4)} 83.6 ${x(5.5)} 83 ${x(8)} 83H${x(21)}C${x(24)} 83 ${x(25)} 84 ${x(24.8)} 86.5
      L${x(23.4)} 97C${x(23)} 100 ${x(21.5)} 101 ${x(19)} 101H${x(9.5)}C${x(7)} 101 ${x(5.8)} 100 ${x(5.4)} 97.5Z`;
    return (
      `<path d="${lens}" fill="#fff" fill-opacity=".14" ${outlined(color, 1.5)} stroke-linejoin="round"/>` +
      line(`M${x(24.8)} 86.5L${x(31)} 87.5`, color, 1.4, 1)
    );
  });
  return (
    lenses +
    line(`M${left(4.2)} 88.5C179 86 181 86 ${right(4.2)} 88.5`, color, 1.4, 1) +
    line(`M${left(20)} 86.5L${left(16)} 86.5M${right(8)} 86.5L${right(12)} 86.5`, '#fff', 1.3, 0.9)
  );
}

const ears = () =>
  both((s) => {
    const x = (v: number) => at(s, v);
    const d = `M${x(28)} 86C${x(36)} 82 ${x(37)} 92 ${x(34)} 100C${x(32)} 105 ${x(28)} 104 ${x(27)} 100Z`;
    return `<path d="${d}" fill="${person.skin}" ${outlined(person.shadow, 1.1)}/>`;
  });

function face(id: string, bald: boolean): string {
  const top = bald ? `${right(34)} 34 ${left(34)} 34` : `${right(24)} 50 ${left(24)} 50`;
  const d = path`M${left(29)} 74C${left(30)} 94 ${left(28)} 108 ${left(19)} 121C${left(12)} 130 ${left(6)} 133 180 133
    C${right(6)} 133 ${right(12)} 130 ${right(19)} 121C${right(28)} 108 ${right(30)} 94 ${right(29)} 74
    C${top} ${left(29)} 74Z`;
  const [inner, outer] = person.faceSide;
  return (
    `<path d="${d}" fill="${person.skin}" ${outlined(person.shadow, 1.1)}/>` +
    `<linearGradient id="${id}"><stop offset=".55" stop-color="${inner}" stop-opacity="0"/>` +
    `<stop offset="1" stop-color="${outer}" stop-opacity=".38"/></linearGradient>` +
    blob(d, `url(#${id})`) +
    both((s) => `<ellipse cx="${at(s, 17)}" cy="107" rx="6" ry="3.4" fill="${person.cheek}" opacity=".28"/>`)
  );
}

const eyes = () =>
  both((s) => {
    const x = (v: number) => at(s, v);
    return (
      line(`M${x(21)} 81.5C${x(16)} 79 ${x(11)} 79.4 ${x(7)} 81`, person.brow, 2.3, 0.85) +
      `<ellipse cx="${x(13.5)}" cy="92.4" rx="3" ry="3.1" fill="${person.eye}"/>` +
      `<circle cx="${x(13.5) - 1}" cy="91.3" r=".9" fill="#fff"/>` +
      line(`M${x(19.5)} 91.4C${x(16)} 88.2 ${x(11)} 88.2 ${x(8)} 91`, person.lash, 1.7, 0.95)
    );
  });

const noseAndMouth = () =>
  line('M181 93C183 99 184 104 182.5 107C181 108.5 178 108.4 176.6 107.4', person.shadow, 1.5, 0.95) +
  line('M171.5 117.6C176 120.6 184 120.6 189 117.2', person.lips, 2, 0.9) +
  line('M176 124.4C179 125.6 182 125.6 184.5 124.4', person.shadow, 1.2, 0.7);

const brimShadow = () =>
  blob(
    path`M${left(29)} 70C${left(29)} 78 ${left(29)} 82 ${left(28.5)} 88C${left(14)} 79 ${right(14)} 79 ${right(28.5)} 88
    C${right(29)} 82 ${right(29)} 78 ${right(29)} 70Z`,
    person.underBrim,
    'opacity=".3"',
  );

function hatHair(hat: Piece): string {
  const { under, fringe } = hair();
  return (under?.() ?? '') + (hat.k === 'beanie' ? (fringe?.() ?? '') : brimShadow());
}

/** Draw the head without the hat, but with the hair that shows below it. */
export function head(hat?: Piece, eyewear?: Piece): string {
  const { back, tuft, front, hidesEars } = hair();
  const id = newId('c');
  return (
    ((hat ? tuft : back)?.() ?? '') +
    (hidesEars ? '' : ears()) +
    face(id, !hat && person.hair === 'none') +
    eyes() +
    noseAndMouth() +
    (eyewear ? glasses(eyewear) : '') +
    (hat ? hatHair(hat) : front())
  );
}
