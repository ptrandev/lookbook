import { mix } from './color.ts';
import { CENTER, at, both, fixed, left, path, repeat, right, rows } from './geometry.ts';
import { person } from './person.ts';
import { blob, line, outlined } from './svg.ts';
import type { HairStyle } from './types.ts';

interface Hair {
  /** Hangs behind the neck and shoulders. */
  behind?: () => string;
  /** Behind the ears. */
  back?: () => string;
  front: () => string;
  /** Lies over the clothes, below a scarf. */
  locks?: () => string;
  hidesEars?: true;
  // With a hat on, these replace `back` and `front`. Only a beanie shows the fringe.
  tuft?: () => string;
  under?: () => string;
  fringe?: () => string;
}

const lock = (d: string) => blob(d, person.hairColor);
const gleam = (d: string, width = 1.7, opacity = 0.85) => line(d, person.shine, width, opacity);

function curl(x: number, y: number, r: number): string {
  const shine = path`M${fixed(x - r * 0.5)} ${fixed(y + r * 0.25)}
    q${fixed(r * 0.1)} ${fixed(-r * 0.75)} ${fixed(r * 0.65)} ${fixed(-r * 0.55)}
    q${fixed(r * 0.4)} ${fixed(r * 0.35)} ${fixed(-r * 0.05)} ${fixed(r * 0.7)}`;
  return `<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${r}" fill="${person.hairColor}"/>${gleam(shine, 1.4, 0.7)}`;
}

/** Draw curls from a table of x (from the center), y, and radius. */
const curls = (table: string) =>
  rows(table)
    .map(([x, y, r]) => curl(CENTER + x, y, r))
    .join('');

const sideburns = () =>
  both((s) => {
    const x = (v: number) => at(s, v);
    return lock(
      path`M${x(25)} 66H${x(33)}C${x(33.5)} 76 ${x(32.5)} 82 ${x(30)} 90C${x(28.5)} 86 ${x(29)} 82 ${x(26)} 77Z`,
    );
  });

const tousled: Hair = {
  back: () =>
    lock(path`M${left(35)} 104C${left(46)} 92 ${left(43)} 62 ${left(31)} 50C${left(18)} 36 ${right(16)} 34 ${right(31)} 49
      C${right(44)} 62 ${right(46)} 92 ${right(35)} 105C${right(28)} 112 ${left(28)} 112 ${left(35)} 104Z`),
  front: () =>
    lock(path`M${left(33)} 96C${left(41)} 88 ${left(37)} 76 ${left(43)} 68C${left(46)} 54 ${left(33)} 48 ${left(29)} 42
      C${left(20)} 32 ${left(6)} 36 ${right(2)} 33C${right(16)} 29 ${right(25)} 38 ${right(31)} 43
      C${right(43)} 49 ${right(45)} 60 ${right(43)} 69C${right(45)} 79 ${right(38)} 88 ${right(33)} 97
      C${right(29)} 90 ${right(33)} 83 ${right(27)} 75C${right(25)} 80 ${right(20)} 82 ${right(17)} 77
      C${right(14)} 71 ${right(12)} 70 ${right(9)} 67C${right(9)} 74 ${right(3)} 80 ${left(3)} 77
      C${left(6)} 73 ${left(4)} 70 ${left(6)} 66C${left(9)} 74 ${left(14)} 80 ${left(20)} 78
      C${left(22)} 76 ${left(23)} 73 ${left(25)} 71C${left(29)} 80 ${left(29)} 88 ${left(33)} 96Z`) +
    gleam(path`M${left(37)} 78C${left(28)} 74 ${left(36)} 64 ${left(26)} 60M${left(32)} 54
      C${left(22)} 52 ${left(20)} 64 ${left(12)} 62M${left(20)} 44C${left(10)} 42 ${left(8)} 54 ${right(1)} 52
      M${left(17)} 72C${left(14)} 66 ${left(18)} 62 ${left(13)} 57M${right(4)} 40
      C${right(16)} 38 ${right(12)} 52 ${right(23)} 50M${right(8)} 62C${right(16)} 56 ${right(20)} 66 ${right(27)} 60
      M${right(34)} 56C${right(28)} 62 ${right(38)} 68 ${right(33)} 76M${right(22)} 74
      C${right(24)} 70 ${right(20)} 66 ${right(24)} 63M${left(2)} 74C${right(3)} 70 ${left(1)} 64 ${right(4)} 60`),
  tuft: () =>
    both((s) => {
      const x = (v: number) => at(s, v);
      return lock(path`M${x(26)} 66H${x(34)}C${x(37)} 78 ${x(36)} 88 ${x(41)} 97C${x(38)} 97 ${x(37)} 97 ${x(36)} 96
        C${x(37)} 100 ${x(38)} 102 ${x(39)} 104C${x(34)} 106 ${x(30)} 104 ${x(27)} 100Z`);
    }),
  under: () =>
    both((s) => {
      const x = (v: number) => at(s, v);
      return (
        lock(path`M${x(25)} 66H${x(33)}C${x(34)} 76 ${x(33)} 84 ${x(29.5)} 95C${x(28)} 89 ${x(29)} 83 ${x(26)} 77Z`) +
        gleam(`M${x(30.5)} 74C${x(32)} 80 ${x(30)} 84 ${x(30)} 88`, 1.2, 0.8)
      );
    }),
  fringe: () =>
    lock(path`M${left(31)} 58C${left(32)} 70 ${left(31)} 77 ${left(28)} 84C${left(26)} 81 ${left(25)} 77 ${left(24)} 73
      C${left(22)} 80 ${left(17)} 84 ${left(11)} 82C${left(13)} 79 ${left(12)} 75 ${left(11)} 72
      C${left(8)} 80 ${left(2)} 84 ${right(4)} 81C${right(3)} 78 ${right(4)} 75 ${right(4)} 71
      C${right(8)} 79 ${right(13)} 83 ${right(19)} 81C${right(18)} 78 ${right(18)} 75 ${right(17)} 72
      C${right(20)} 77 ${right(24)} 81 ${right(28)} 85C${right(31)} 78 ${right(32)} 70 ${right(31)} 58Z`) +
    gleam(
      path`M${left(24)} 66C${left(23)} 72 ${left(20)} 76 ${left(17)} 78M${left(9)} 66
      C${left(8)} 72 ${left(5)} 76 ${left(1)} 78M${right(6)} 66C${right(8)} 72 ${right(12)} 76 ${right(15)} 78M${right(20)} 66
      C${right(21)} 71 ${right(24)} 75 ${right(26)} 78`,
      1.4,
      0.8,
    ),
};

const short: Hair = {
  back: () =>
    lock(path`M${left(33)} 92C${left(40)} 78 ${left(40)} 56 ${left(30)} 44C${left(18)} 33 ${right(18)} 33 ${right(30)} 44
      C${right(40)} 56 ${right(40)} 78 ${right(33)} 92Z`),
  front: () =>
    lock(path`M${left(31.5)} 91C${left(37)} 78 ${left(39)} 60 ${left(31)} 47C${left(22)} 33 ${right(8)} 30 ${right(22)} 37
      C${right(37)} 43 ${right(39)} 62 ${right(31.5)} 91C${right(29)} 84 ${right(29)} 78 ${right(27)} 71
      C${right(25)} 66 ${right(21)} 63 ${right(17)} 58C${right(6)} 67 ${left(10)} 69 ${left(22)} 66
      C${left(26)} 71 ${left(29)} 80 ${left(31.5)} 91Z`) +
    gleam(
      path`M${right(16)} 55C${right(4)} 62 ${left(10)} 63 ${left(22)} 61M${right(12)} 49
      C${right(0)} 55 ${left(14)} 56 ${left(26)} 54M${right(6)} 43C${left(6)} 47 ${left(16)} 48 ${left(25)} 48
      M${right(20)} 54C${right(27)} 58 ${right(31)} 66 ${right(32)} 76M${left(27)} 62
      C${left(31)} 68 ${left(32)} 74 ${left(32)} 80`,
      1.5,
      0.8,
    ),
  under: sideburns,
};

const buzz: Hair = {
  back: () =>
    blob(
      `M${left(31.5)} 82C${left(35)} 30 ${right(35)} 30 ${right(31.5)} 82Z`,
      person.skin,
      outlined(person.shadow, 1.1),
    ),
  front: () =>
    blob(
      path`M${left(31.8)} 84C${left(35)} 29 ${right(35)} 29 ${right(31.8)} 84C${right(29)} 80 ${right(28)} 74 ${right(26)} 69
      C${right(20)} 60 ${left(20)} 60 ${left(26)} 69C${left(28)} 74 ${left(29)} 80 ${left(31.8)} 84Z`,
      person.hairColor,
      'opacity=".86"',
    ) +
    line(
      repeat(34, (i) => {
        const reach = Math.sqrt(i / 34);
        const x = CENTER + Math.cos(i * 2.4) * 24 * reach;
        return `M${fixed(x)} ${fixed(54 + Math.sin(i * 2.4) * 6 * reach)}v1.6`;
      }),
      person.shine,
      1,
      0.5,
    ),
  under: () =>
    both((s) => {
      const x = (v: number) => at(s, v);
      const d = `M${x(26)} 66H${x(32.5)}L${x(31.5)} 84C${x(29)} 80 ${x(28.5)} 77 ${x(26)} 74Z`;
      return blob(d, person.hairColor, 'opacity=".86"');
    }),
};

const curly: Hair = {
  back: () =>
    curls(
      '-31,86,9 31,86,9 -36,92,9 36,92,9 -41,78,10 41,78,10 -41,62,11 41,62,11 ' +
        '-33,48,12 33,48,12 -18,39,12 18,39,12 0,36,12',
    ),
  front: () =>
    lock(
      `M${left(33)} 80C${left(36)} 44 ${right(36)} 44 ${right(33)} 80C${right(24)} 58 ${left(24)} 58 ${left(33)} 80Z`,
    ) + curls('-33,74,7 33,74,7 -28,62,8.5 28,62,8.5 -15,54,9 14,53,9 0,47,9 -20,67,6.5 -7,65,7.5 7,66,7 20,65,7'),
  tuft: () => curls('-35,80,7 35,80,7 -38,91,8 38,91,8 -34,101,7 34,101,7'),
  under: () => curls('-30,80,5.5 30,80,5.5'),
  fringe: () => curls('-22,78,6 -11,79,6.5 1,78,6.5 12,79,6.5 23,78,6'),
};

/** Lower end of straight hair at height y, between `inner` and `outer` from the center. */
const straightEnd = (x: (v: number) => number, y: number, outer: number, inner: number) =>
  path`${x(outer)} 104 ${x(outer)} ${y - 9}C${x(outer - 1)} ${y + 1} ${x(outer - 6)} ${y + 3} ${x((outer + inner) / 2)} ${y + 3}
    C${x(inner + 3)} ${y + 3} ${x(inner)} ${y} ${x(inner)} ${y - 6}C${x(29)} 112 ${x(31)} 98 ${x(29)} 86`;

/** Straight hair with a middle part. */
function curtain(y: number, outer: number, inner: number): string {
  const hair = both((s) => {
    const x = (v: number) => at(s, v);
    return lock(path`M${x(-7)} 38C${x(12)} 33 ${x(36)} 38 ${x(42)} 66C${x(45)} 86 ${straightEnd(x, y, outer, inner)}
      C${x(28)} 72 ${x(12)} 66 ${x(-7)} 46Z`);
  });
  const shine = both((s) => {
    const x = (v: number) => at(s, v);
    return path`M${x(4)} 45C${x(22)} 50 ${x(34)} 62 ${x(36)} 86C${x(37)} 100 ${x(outer - 6)} 110 ${x(outer - 7)} ${y - 10}
      M${x(16)} 43C${x(30)} 50 ${x(38)} 64 ${x(39)} 80`;
  });
  return hair + gleam(shine, 1.4, 0.7);
}

/** The part of straight hair that shows below a hat. */
const strands = (y: number, outer: number, inner: number) =>
  both((s) => {
    const x = (v: number) => at(s, v);
    return (
      lock(`M${x(25)} 66H${x(37)}C${x(41)} 84 ${straightEnd(x, y, outer, inner)}Z`) +
      gleam(`M${x(34)} 78C${x(35)} 96 ${x(outer - 6)} 108 ${x(outer - 7)} ${y - 10}`, 1.3, 0.7)
    );
  });

const straightBack = () =>
  lock(`M${left(39)} 96C${left(48)} 60 ${left(34)} 34 180 34C${right(34)} 34 ${right(48)} 60 ${right(39)} 96Z`);

const bob: Hair = {
  hidesEars: true,
  behind: () =>
    lock(path`M${left(42)} 80C${left(47)} 100 ${left(46)} 124 ${left(40)} 139C${left(20)} 145 ${right(20)} 145 ${right(40)} 139
      C${right(46)} 124 ${right(47)} 100 ${right(42)} 80Z`),
  back: straightBack,
  front: () => curtain(134, 45, 26),
  under: () => strands(134, 45, 26),
};

const long: Hair = {
  hidesEars: true,
  behind: () =>
    lock(path`M${left(42)} 80C${left(48)} 110 ${left(54)} 150 ${left(50)} 200H${right(50)}
      C${right(54)} 150 ${right(48)} 110 ${right(42)} 80Z`),
  back: straightBack,
  front: () => curtain(144, 48, 27),
  under: () => strands(144, 48, 27),
  locks: () =>
    both((s) => {
      const x = (v: number) => at(s, v);
      return (
        lock(path`M${x(28)} 116C${x(30)} 140 ${x(24)} 160 ${x(25)} 186C${x(26)} 206 ${x(27)} 220 ${x(31)} 234
          C${x(34)} 241 ${x(41)} 241 ${x(44)} 233C${x(49)} 218 ${x(53)} 202 ${x(53)} 178
          C${x(53)} 152 ${x(49)} 136 ${x(47)} 116Z`) +
        gleam(
          path`M${x(40)} 120C${x(41)} 146 ${x(33)} 168 ${x(35)} 194C${x(36)} 208 ${x(37)} 218 ${x(39)} 226
          M${x(45)} 128C${x(47)} 150 ${x(44)} 168 ${x(45)} 190M${x(34)} 130C${x(34)} 148 ${x(29)} 164 ${x(30)} 184`,
          1.5,
          0.7,
        )
      );
    }),
};

const bun: Hair = {
  back: () =>
    lock(path`M${left(33)} 88C${left(40)} 72 ${left(38)} 52 ${left(29)} 43C${left(17)} 34 ${right(17)} 34 ${right(29)} 43
      C${right(38)} 52 ${right(40)} 72 ${right(33)} 88Z`) +
    lock(path`M${left(16)} 30C${left(18)} 14 ${left(8)} 9 180 9C${right(8)} 9 ${right(18)} 14 ${right(16)} 30
      C${right(12)} 42 ${left(12)} 42 ${left(16)} 30Z`) +
    gleam(
      `M${left(11)} 29C${left(10)} 18 ${left(2)} 14 ${right(5)} 15M${left(3)} 31C${left(1)} 23 ${right(5)} 20 ${right(11)} 23`,
      1.5,
      0.8,
    ),
  front: () =>
    lock(path`M${left(31.5)} 90C${left(38)} 74 ${left(36)} 54 ${left(28)} 45C${left(16)} 35 ${right(16)} 35 ${right(28)} 45
      C${right(36)} 54 ${right(38)} 74 ${right(31.5)} 90C${right(30)} 78 ${right(26)} 64 180 59
      C${left(26)} 64 ${left(30)} 78 ${left(31.5)} 90Z`) +
    line(`M${left(15)} 37C${left(8)} 40 ${right(8)} 40 ${right(15)} 37`, mix(person.hairColor, -0.4), 1.8, 0.6) +
    gleam(
      path`M${left(7)} 56C${left(8)} 50 ${left(6)} 45 ${left(4)} 42M${right(7)} 56C${right(8)} 50 ${right(6)} 45 ${right(4)} 42
      M${left(20)} 62C${left(21)} 54 ${left(17)} 47 ${left(12)} 43M${right(20)} 62
      C${right(21)} 54 ${right(17)} 47 ${right(12)} 43M${left(30)} 74C${left(31)} 64 ${left(27)} 54 ${left(21)} 47
      M${right(30)} 74C${right(31)} 64 ${right(27)} 54 ${right(21)} 47`,
      1.4,
      0.75,
    ),
  under: sideburns,
};

const none: Hair = {
  front: () => line(`M${left(15)} 52C${left(10)} 48 ${left(4)} 47 ${right(1)} 47`, '#fff', 2.2, 0.3),
};

const STYLES: Record<HairStyle, Hair> = { tousled, short, buzz, curly, bob, long, bun, none };

export const hair = () => STYLES[person.hair];
