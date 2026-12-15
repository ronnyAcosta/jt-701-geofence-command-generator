import { geofencesReducer } from './geofencesReducer';
import { actionType } from '../types/actionType';

const a = { docId: 'a', slot: 0, coordinates: [] };
const b = { docId: 'b', slot: 1, coordinates: [] };

describe('geofencesReducer', () => {
  test('adds a geofence in its slot without mutating the state', () => {
    const state = [a, null];
    const next = geofencesReducer(state, { type: actionType.add, payload: b });
    expect(next).toEqual([a, b]);
    expect(state).toEqual([a, null]);
  });

  test('deleting leaves null in the slot', () => {
    const next = geofencesReducer([a, b], { type: actionType.delete, payload: [{ docId: 'a' }] });
    expect(next).toEqual([null, b]);
  });

  test('delete always returns a new array, even when nothing matches', () => {
    const state = [a, b];
    const next = geofencesReducer(state, { type: actionType.delete, payload: [] });
    expect(next).not.toBe(state);
    expect(next).toEqual(state);
  });

  test('edit replaces only the coordinates of matching geofences', () => {
    const coordinates = [{ lat: 1, lng: 2 }];
    const next = geofencesReducer([a, null, b], { type: actionType.edit, payload: [{ docId: 'b', coordinates }] });
    expect(next).toEqual([a, null, { ...b, coordinates }]);
  });

  test('clear empties the list', () => {
    expect(geofencesReducer([a, b], { type: actionType.clear })).toEqual([]);
  });
});
