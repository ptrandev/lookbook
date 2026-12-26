import { describe, expect, it } from 'vitest';
import { avatar, makeState } from '../test-utils.tsx';
import { defaultMeasures, isAvatarDraft, savedLook, toSettings, withColors, withoutSaved } from './avatar.ts';

const saved = savedLook(avatar);

describe('savedLook', () => {
  it('reads default measures as null', () => {
    expect(saved).toMatchObject({ height_in: 68, build: 'regular', chest_in: null, hair_style: 'short' });
    expect(savedLook({ ...avatar, settings: { chest_in: 41 } }).chest_in).toBe(41);
  });
});

describe('draft', () => {
  it('drops saved values', () => {
    expect(withoutSaved({ build: 'broad', shape: 'straight', chest_in: null }, saved)).toEqual({ build: 'broad' });
  });
  it('validates stored data', () => {
    expect(isAvatarDraft({ height_in: 70, waist_in: null, skin: '#fff' })).toBe(true);
    expect(isAvatarDraft({ height_in: '70' })).toBe(false);
    expect(isAvatarDraft({ height_in: null })).toBe(false);
    expect(isAvatarDraft({ unknown: 1 })).toBe(false);
    expect(isAvatarDraft([])).toBe(false);
  });
});

describe('sizes', () => {
  it('scales the default measures with the height', () => {
    const look = { ...saved, height_in: 74.8, build: 'broad', shape: 'curved' };
    expect(defaultMeasures(look, avatar.choices)).toEqual({ chest_in: 45.1, waist_in: 36.8, hips_in: 48.4 });
  });
  it('returns zeros for an unknown build', () => {
    expect(defaultMeasures({ ...saved, build: 'new' }, avatar.choices).chest_in).toBe(0);
  });
});

describe('conversion', () => {
  it('nests the hair for the server', () => {
    expect(toSettings(saved)).toMatchObject({ chest_in: null, hair: { style: 'short', color: '#3a271d' } });
  });
  it('replaces the colors of a frame', () => {
    const frame = withColors(makeState().body, { ...saved, skin: '#111111', hair_style: 'long' });
    expect(frame).toMatchObject({ chest: 38, skin: '#111111', hair: 'long' });
  });
});
