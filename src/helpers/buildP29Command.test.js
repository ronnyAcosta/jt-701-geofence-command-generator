import { buildP29Command } from './buildP29Command';

const triangle = {
  coordinates: [
    { lat: 18.5, lng: -69.9 },
    { lat: 18.5, lng: -69.8 },
    { lat: 18.4, lng: -69.8 },
  ],
};

describe('buildP29Command', () => {
  test('builds the command with lng/lat pairs in degrees + minutes', () => {
    expect(buildP29Command(triangle, 0)).toBe(
      '(P29,1,0,1,3,-6954.0000,1830.0000,-6948.0000,1830.0000,-6948.0000,1824.0000)'
    );
  });

  test('uses the slot index as the geofence number', () => {
    expect(buildP29Command(triangle, 4)).toMatch(/^\(P29,1,4,1,3,/);
  });

  test('normalizes longitudes drawn on another world copy', () => {
    const wrapped = {
      coordinates: triangle.coordinates.map(({ lat, lng }) => ({ lat, lng: lng + 360 })),
    };
    expect(buildP29Command(wrapped, 0)).toBe(buildP29Command(triangle, 0));
  });
});
