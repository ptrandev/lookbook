// All shapes are drawn for one reference body: chest 34, waist 26, hips 34.5 inches.
// A Person stores the difference from it, and fit.ts warps the shapes by that difference.

import { isColor, isRecord, numbers } from './checks.ts';
import { lighten, lum, mix, tint } from './color.ts';
import { along } from './geometry.ts';
import { HAIR_STYLES, type Frame, type HairStyle } from './types.ts';

interface Person {
  curved: boolean;
  /** Extra width per side, compared with the reference body. */
  chest: number;
  waist: number;
  hips: number;
  shoulder: number;
  foot: number;
  arm: number;
  /** Extra width of the trunk at height y. */
  widerAt: (y: number) => number;
  hair: HairStyle;
  hairColor: string;
  shine: string;
  brow: string;
  lash: string;
  skin: string;
  shadow: string;
  lips: string;
  cheek: string;
  eye: string;
  faceSide: readonly [string, string];
  underBrim: string;
}

// Same values as DEFAULT in body.py.
const USUAL = { chest: 38, waist: 32, hips: 38.5 };
const LIMITS = { chest: [20, 80], waist: [16, 80], hips: [20, 85] } as const;
/** An extra inch around adds 0.32 inches of width seen from the front, half of it per side. */
const WIDTH_PER_INCH = 1.6;

function sizes(given: Record<string, unknown>) {
  const curved = given.shape === 'curved';
  const around = { ...USUAL, ...numbers(given, LIMITS) };
  const chest = WIDTH_PER_INCH * (around.chest - (curved ? 37 : 34)); // a bust adds depth, not width
  const waist = WIDTH_PER_INCH * (around.waist - 26);
  const hips = WIDTH_PER_INCH * (around.hips - 34.5);
  const shoulder = chest * 0.5 - (curved ? 4.5 : 0);
  const widerAt = along([150, 0], [180, shoulder], [246, chest], [308, waist], [388, hips]);
  return { curved, chest, waist, hips, shoulder, foot: hips * 0.32, arm: chest * 0.14 - (curved ? 1 : 0), widerAt };
}

/** Derive face colors from the skin. Darker skin gets a stronger shadow and redder lips to stay visible. */
function face(skin: string) {
  const deep = Math.min(1, Math.max(0, (0.853 - lum(skin)) / 0.6));
  return {
    skin,
    shadow: tint(skin, [0.8893, 0.8009, 0.7348], 1 + deep),
    lips: mix(tint(skin, [0.742, 0.46, 0.4365]), deep * 0.75, '#9c4a44'),
    cheek: mix('#ee9f86', deep, '#b04a35'),
    eye: mix('#3a2418', deep, '#160d0a'),
    faceSide: [tint(skin, [0.8525, 0.673, 0.5746]), tint(skin, [0.8033, 0.6161, 0.5083])] as const,
    underBrim: tint(skin, [0.5, 0.3507, 0.2818]),
  };
}

function hairColors(color: string) {
  const light = lum(color) > 0.3;
  return {
    hairColor: color,
    shine: lum(color) > 0.42 ? mix(color, -0.2) : lighten(color, [0.2775, 0.2522, 0.2632]),
    brow: light ? mix(color, -0.42) : color,
    lash: light ? '#2e211c' : color,
  };
}

function describe(frame: unknown): Person {
  const given = isRecord(frame) ? frame : {};
  return {
    ...sizes(given),
    ...face(isColor(given.skin) ? given.skin : '#f4d3b5'),
    ...hairColors(isColor(given.hairColor) ? given.hairColor : '#3a271d'),
    hair: HAIR_STYLES.find((style) => style === given.hair) ?? 'short',
  };
}

/** The person for the next drawing. */
export let person = describe({});

/** Set the person for the following drawings. Invalid values fall back to the defaults. */
export function body(frame?: Frame): void {
  person = describe(frame);
}
