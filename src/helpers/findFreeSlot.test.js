import { findFreeSlot } from './findFreeSlot';

const MAX = 10;

describe('findFreeSlot', () => {
  test('returns 0 when there are no geofences', () => {
    expect(findFreeSlot([], MAX)).toBe(0);
  });

  test('returns the first gap left by a deleted geofence', () => {
    const geofences = [{ docId: '0' }, null, { docId: '2' }];
    expect(findFreeSlot(geofences, MAX)).toBe(1);
  });

  test('returns the next index when the array has no gaps', () => {
    expect(findFreeSlot([{ docId: '0' }, { docId: '1' }], MAX)).toBe(2);
  });

  test('skips a free slot whose doc id is used by a geofence stored elsewhere', () => {
    // Doc "1" was moved to slot 2 when the slot array was rebuilt; creating
    // doc "1" again would collide with it.
    const geofences = [{ docId: 'legacyA' }, null, { docId: '1' }];
    expect(findFreeSlot(geofences, MAX)).toBe(3);
  });

  test('only looks at the first maxSlots slots of a longer array', () => {
    // More than 10 legacy docs: buildSlotArray puts the extras past index 9
    const geofences = Array.from({ length: MAX + 2 }, (_, i) => ({ docId: `legacy${i}` }));
    geofences[MAX + 1] = null;
    expect(findFreeSlot(geofences, MAX)).toBe(-1);
  });

  test('returns -1 when every slot is taken', () => {
    const geofences = Array.from({ length: MAX }, (_, i) => ({ docId: String(i) }));
    expect(findFreeSlot(geofences, MAX)).toBe(-1);
  });

  test('returns -1 when the only free slots have colliding doc ids', () => {
    const geofences = [
      ...Array.from({ length: MAX - 1 }, (_, i) => ({ docId: `legacy${i}` })),
      { docId: '9' },
    ];
    geofences[3] = null;
    geofences[9] = { docId: '3' };
    expect(findFreeSlot(geofences, MAX)).toBe(-1);
  });
});
