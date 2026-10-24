// Returns the 1-based slot numbers of the given geofences, e.g. "1, 3, 4"
export const getSlots = (geofences) =>
  geofences.map((geofence) => geofence.slot + 1).join(', ');
