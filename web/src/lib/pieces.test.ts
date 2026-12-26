import { describe, expect, it } from 'vitest';
import { closet, glasses, jacket, jeans, makeItem, retired, tee, wanted } from '../test-utils.tsx';
import { brandLine, fullName, heading, label, ownershipNote, piecesOf, sortLayers, withAlwaysWorn } from './pieces.ts';

describe('names', () => {
  it('prefers the shop name to the type', () => {
    const piece = makeItem('x', 'shirts', { name: 'camp shirt', item: 'shirt' });
    expect(label(piece)).toBe('Demo camp shirt');
    expect(heading(piece)).toBe('Camp shirt');
    expect(fullName(piece)).toBe('Demo camp shirt, blue');
  });
  it('skips an unknown brand', () => {
    const piece = makeItem('x', 'shirts', { brand: 'unknown' });
    expect(label(piece)).toBe('x');
    expect(brandLine(piece, 'Shirts')).toBe('No brand');
    expect(brandLine({ ...piece, owned: false }, 'Shirts')).toBe('Shirts');
    expect(brandLine(jeans, '')).toBe('Demo');
  });
  it('notes pieces that are not in the closet', () => {
    expect([jeans, wanted, retired].map(ownershipNote)).toEqual(['', 'wishlist', 'retired']);
  });
});

describe('lists', () => {
  it('skips deleted ids', () => {
    expect(piecesOf(['jeans', 'deleted'], closet)).toEqual([jeans]);
  });
  it('sorts by layer', () => {
    expect(sortLayers([jeans, jacket, tee])).toEqual([tee, jacket, jeans]);
  });
  it('adds the pieces that are always worn once', () => {
    expect(withAlwaysWorn([jeans], closet)).toEqual([jeans, glasses]);
    expect(withAlwaysWorn([glasses], closet)).toEqual([glasses]);
  });
});
