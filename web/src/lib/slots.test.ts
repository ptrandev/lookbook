import { describe, expect, it } from 'vitest';
import { boots, cardigan, dress, glasses, jacket, jeans, makeItem, shirt, tee } from '../test-utils.tsx';
import { accessoryRows, bottomRows, isSameSlot, slotName, topRows, type Row } from './slots.ts';

const owned = new Set(['tshirts', 'shirts', 'outerwear', 'trousers', 'skirts', 'footwear', 'hats']);
const names = (rows: Row[]) => rows.map((row) => (row.kind === 'piece' ? row.piece.id : row.text));

describe('slots', () => {
  it('lists the layers from the outside in with offers', () => {
    expect(names(topRows([shirt], owned))).toEqual(['Add jacket', 'shirt', 'Add T-shirt or polo']);
    expect(names(topRows([tee, shirt, jacket], owned))).toEqual(['jacket', 'shirt', 'tee']);
  });
  it('offers trousers and a skirt', () => {
    expect(names(bottomRows([], owned))).toEqual(['Add trousers', 'Add skirt', 'Add shoes']);
    expect(names(bottomRows([jeans, boots], owned))).toEqual(['jeans', 'boots']);
  });
  it('offers no bottom with a dress', () => {
    expect(names(bottomRows([dress], owned))).toEqual(['Add shoes']);
  });
  it('lists the accessories', () => {
    expect(names(accessoryRows([glasses], owned))).toEqual(['Add hat', 'glasses']);
  });
  it('names the slot of a piece', () => {
    expect(slotName(jeans)).toBe('Trousers');
    expect(slotName(cardigan)).toBe('Sweater or cardigan');
    expect(slotName(makeItem('new', 'capes'))).toBe('');
  });
  it('compares slots', () => {
    expect(isSameSlot(tee, makeItem('polo', 'polos'))).toBe(true);
    expect(isSameSlot(tee, shirt)).toBe(false);
  });
});
