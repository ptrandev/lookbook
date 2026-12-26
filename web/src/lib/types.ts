// The API types under the names that the page uses. `npm run types` generates api-types.ts from the server.

import type { components } from './api-types.ts';

type Schema = components['schemas'];

export type Tucks = Record<string, string>;

/** The input of the drawing engine for one piece. Each kind (`k`) has more fields than these. */
export interface Part {
  [key: string]: unknown;
  id: string;
  slot: string;
  k: string;
  col?: string;
}

export type Item = Omit<Schema['Item'], 'part'> & { part: Part };
export type ClosetState = Omit<Schema['State'], 'items'> & { items: Item[] };
export type AvatarPreview = Omit<Schema['Preview'], 'parts'> & { parts: Record<string, Part> };

export type Frame = Schema['Frame'];
export type SavedOutfit = Schema['Outfit'];
export type WornPhoto = Schema['WornPhoto'];
export type ActivityEntry = Schema['Activity'];
export type Session = Schema['Session'];
export type Version = Schema['Version'];
export type Avatar = Schema['Avatar'];
export type AvatarChoices = Schema['Choices'];
export type AvatarSettings = Schema['BodySettings'];
export type Around = Schema['Around'];
