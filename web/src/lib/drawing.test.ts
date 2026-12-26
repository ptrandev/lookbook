import { describe, expect, it } from 'vitest';
import { closet, jeans, makeState, shirt, tee } from '../test-utils.tsx';
import { parseCloset } from './closet.ts';
import { drawHead, drawOutfit, drawPiece, sharedDefinitions } from './drawing.ts';

const look = { frame: makeState().body, marks: {} };

describe('drawing', () => {
  it('draws the figure with the names of the pieces', () => {
    expect(drawOutfit(look, [tee, jeans], {}, closet)).toMatch(/^<svg/);
  });
  it('draws with other parts', () => {
    const red = drawOutfit(look, [tee], {}, closet, { tee: { ...tee.part, col: '#ff0000' } });
    expect(red).toContain('#ff0000');
    expect(drawOutfit(look, [tee], {}, closet)).not.toContain('#ff0000');
  });
  it('restores the body after a head', () => {
    expect(drawHead({ ...look.frame, skin: '#112233' })).toContain('#112233');
    expect(drawOutfit(look, [], {}, closet)).not.toContain('#112233');
  });
  it('has no style attributes in the shared definitions', () => {
    expect(sharedDefinitions()).not.toContain('style=');
  });
  it('draws a single piece', () => {
    expect(drawPiece(look, shirt.part)).toMatch(/^<svg/);
  });
});

describe('parseCloset', () => {
  it('separates owned and wanted pieces', () => {
    const { owned, wanted, pieces, categories } = parseCloset(makeState());
    expect(owned).toHaveLength(10);
    expect(wanted.map(({ id }) => id)).toEqual(['scarf']);
    expect(pieces.has('old-tee')).toBe(true);
    expect(categories.has('scarves')).toBe(false);
  });
});
