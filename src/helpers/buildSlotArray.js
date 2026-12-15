const isValidSlot = (slot, maxSlots) => Number.isInteger(slot) && slot >= 0 && slot < maxSlots;

// Rebuilds the sparse slot array from Firestore docs. Docs without a valid slot,
// or whose slot is already taken, go to the first free slot.
export const buildSlotArray = (docs, maxSlots) => {
  const data = [];
  const unplaced = [];

  for (const geofence of docs) {
    if (isValidSlot(geofence.slot, maxSlots) && data[geofence.slot] == null) {
      data[geofence.slot] = geofence;
    } else {
      unplaced.push(geofence);
    }
  }

  for (const geofence of unplaced) {
    let slot = 0;
    while (data[slot] != null) slot++;
    data[slot] = { ...geofence, slot };
  }

  return Array.from(data, (geofence) => geofence ?? null);
};
