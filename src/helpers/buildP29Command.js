import { coordinatesFormatConverter, normalizeLongitude } from './formatters';

export const MAX_POINTS_PER_GEOFENCE = 10;

// Builds the P29 geofence command for a JT-701 lock.
// `index` is the geofence position in the sparse slot array (0-based).
export const buildP29Command = (geofence, index) => {
  const points = geofence.coordinates
    .map(({ lat, lng }) =>
      `${coordinatesFormatConverter(normalizeLongitude(lng))},${coordinatesFormatConverter(lat)}`
    )
    .join(',');

  return `(P29,1,${index},1,${geofence.coordinates.length},${points})`;
};
