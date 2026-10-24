import { buildSlotArray } from './buildSlotArray';

const MAX = 10;

describe('buildSlotArray', () => {
  test('places geofences by their slot and leaves gaps as null', () => {
    const result = buildSlotArray([{ docId: 'a', slot: 0 }, { docId: 'b', slot: 2 }], MAX);
    expect(result).toEqual([{ docId: 'a', slot: 0 }, null, { docId: 'b', slot: 2 }]);
  });

  test('returns an empty array when there are no docs', () => {
    expect(buildSlotArray([], MAX)).toEqual([]);
  });

  test('moves docs without a slot to the first free slot', () => {
    const result = buildSlotArray([{ docId: 'a', slot: 1 }, { docId: 'legacy' }], MAX);
    expect(result.map((g) => g?.docId)).toEqual(['legacy', 'a']);
    expect(result[0].slot).toBe(0);
  });

  test('resolves duplicated slots without losing geofences', () => {
    const result = buildSlotArray([{ docId: 'a', slot: 0 }, { docId: 'b', slot: 0 }], MAX);
    expect(result.map((g) => g.docId)).toEqual(['a', 'b']);
    expect(result[1].slot).toBe(1);
  });

  test('ignores invalid slots instead of allocating huge arrays', () => {
    const docs = [{ docId: 'a', slot: 1e9 }, { docId: 'b', slot: -1 }, { docId: 'c', slot: 'x' }];
    const result = buildSlotArray(docs, MAX);
    expect(result).toHaveLength(3);
    expect(result.map((g) => g.slot)).toEqual([0, 1, 2]);
  });
});
