import { getSlots } from './getSlots';

describe('getSlots', () => {
  test('returns the 1-based slot of a single geofence', () => {
    expect(getSlots([{ slot: 2 }])).toBe('3');
  });

  test('joins several slots with commas', () => {
    expect(getSlots([{ slot: 0 }, { slot: 3 }, { slot: 9 }])).toBe('1, 4, 10');
  });

  test('returns an empty string for no geofences', () => {
    expect(getSlots([])).toBe('');
  });
});
