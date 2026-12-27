/** Ways to button a cardigan part of the way: the last button open, the last two, or only the middle ones closed. */
export const BUTTONINGS = ['bottom1', 'bottom2', 'middle'] as const;
export type Buttoning = (typeof BUTTONINGS)[number];
