import { isRecord } from './guards.ts';
import type { Around, Avatar, AvatarChoices, AvatarSettings, Frame } from './types.ts';

export type Measure = keyof Around;

/** The settings of the avatar form. A measure is null when it has the default size for the build. */
export interface AvatarLook {
  height_in: number;
  build: string;
  shape: string;
  chest_in: number | null;
  waist_in: number | null;
  hips_in: number | null;
  skin: string;
  hair_style: string;
  hair_color: string;
}

/** Own measures override the build, so a new build needs these to change the figure. */
export const DEFAULT_MEASURES = { chest_in: null, waist_in: null, hips_in: null };

/** The unsaved changes. */
export type AvatarDraft = Partial<AvatarLook>;

export function savedLook({ profile, settings }: Avatar): AvatarLook {
  return {
    height_in: profile.height_in,
    build: profile.build,
    shape: profile.shape,
    chest_in: settings.chest_in ?? null,
    waist_in: settings.waist_in ?? null,
    hips_in: settings.hips_in ?? null,
    skin: profile.skin,
    hair_style: profile.hair.style,
    hair_color: profile.hair.color,
  };
}

const TYPES: Record<string, string> = {
  height_in: 'number',
  build: 'string',
  shape: 'string',
  chest_in: 'number',
  waist_in: 'number',
  hips_in: 'number',
  skin: 'string',
  hair_style: 'string',
  hair_color: 'string',
};

/** Checks a draft from the browser storage. */
export function isAvatarDraft(value: unknown): value is AvatarDraft {
  const isValid = ([key, entry]: [string, unknown]) =>
    typeof entry === TYPES[key] || (entry === null && ['chest_in', 'waist_in', 'hips_in'].includes(key));
  return isRecord(value) && Object.entries(value).every(isValid);
}

/** Drops the values that are already saved. */
export function withoutSaved(draft: AvatarDraft, saved: AvatarLook): AvatarDraft {
  const savedValues = new Map(Object.entries(saved));
  return Object.fromEntries(Object.entries(draft).filter(([key, value]) => value !== savedValues.get(key)));
}

/** The request body for the server, which reads null as the default. */
export function toSettings({ hair_style, hair_color, ...rest }: AvatarLook): AvatarSettings {
  return { ...rest, hair: { style: hair_style, color: hair_color } };
}

/** The default measures in inches for a height, build, and shape. */
export function defaultMeasures({ height_in, build, shape }: AvatarLook, choices: AvatarChoices): Around {
  const base = choices.around[build]?.[shape] ?? { chest_in: 0, waist_in: 0, hips_in: 0 };
  const scale = (inches: number) => Math.round(((inches * height_in) / choices.frame_height_in) * 10) / 10;
  return { chest_in: scale(base.chest_in), waist_in: scale(base.waist_in), hips_in: scale(base.hips_in) };
}

/** The server computes the sizes of the figure. The colors and the hair need no request. */
export function withColors(frame: Frame, look: AvatarLook): Frame {
  return { ...frame, skin: look.skin, hair: look.hair_style, hairColor: look.hair_color };
}
