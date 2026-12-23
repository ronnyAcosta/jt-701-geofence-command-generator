// Returns the first slot where a new geofence can be stored, or -1 if none.
// New geofence docs use their slot as the doc id ("0"-"9"), so a slot is only
// free if it is empty in the sparse array AND no stored geofence already uses
// that id (buildSlotArray can move a doc away from its own slot when two docs
// claimed the same slot).
export const findFreeSlot = (geofences, maxSlots) => {
  const usedIds = new Set(geofences.filter(Boolean).map((geofence) => geofence.docId));

  for (let slot = 0; slot < maxSlots; slot++) {
    if (geofences[slot] == null && !usedIds.has(String(slot))) return slot;
  }

  return -1;
};
