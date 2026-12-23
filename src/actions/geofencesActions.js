import { actionType } from "../types/actionType";

import { auth, db } from "../firebase/config-firebase";
import { collection, deleteDoc, doc, getDocs, orderBy, query, setDoc, updateDoc, } from "firebase/firestore";
import { toast } from "sonner";
import { getSlots } from "../helpers/getSlots";
import { buildSlotArray } from "../helpers/buildSlotArray";
import { findFreeSlot } from "../helpers/findFreeSlot";
const MAX_GEOFENCES = 10;
// Mirrors the cap in firestore.rules (isValidCoordinates). The P29 command
// itself allows 10 points; the extra room lets a polygon be saved and edited down.
const MAX_STORED_POINTS = 30;
const TOO_MANY_POINTS_MESSAGE = `Geofences can have at most ${MAX_STORED_POINTS} points`;

const add = (data) =>{
  return {
    type: actionType.add,
    payload: data
  };
}

const edit = (data) => {
  return {
    type: actionType.edit,
    payload: data,
  };
};

const remove = (data) =>{
  return {
    type: actionType.delete,
    payload: data,
  };
}

const load = (data) =>{
  return {
    type: actionType.load,
    payload: data
  }
}

const geofencesCollection = (uid) => collection(db, `users/${uid}/geofences`);

const toCoordinates = (layer) =>
  layer.getLatLngs()[0].map(({ lat, lng }) => ({ lat, lng }));

const pluralize = (count) => (count === 1 ? "geofence" : "geofences");

// Resolves to true when the geofence was saved, false otherwise
const addGeofence = (e) => {
  return async (dispatch, getState) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return false;

    // Everything up to the first await runs synchronously, so the slot is
    // reserved in the store before another addGeofence can read it.
    const geofences = getState().geofences;

    const coordinates = toCoordinates(e.layer);
    if (coordinates.length > MAX_STORED_POINTS) {
      toast.error(`${TOO_MANY_POINTS_MESSAGE}.`);
      return false;
    }

    const slot = findFreeSlot(geofences, MAX_GEOFENCES);
    if (slot === -1) {
      toast.error("No free geofence slot. Delete a geofence first.");
      return false;
    }

    // The slot is the doc id: the rules allow only "0"-"9", one doc per slot
    const docId = String(slot);
    const docRef = doc(geofencesCollection(uid), docId);
    const data = {
      date: new Date(),
      docId,
      slot,
      coordinates,
    };

    e.layer.docId = docId;
    dispatch(add(data));

    try{
      await setDoc(docRef, data);
      toast.success(`Successfully added geofence ${getSlots([data])}.`);
      return true;
    } catch(_e){
      dispatch(remove([data]));
      toast.error("Error adding geofence");
      return false;
    }
  };
};

const editGeofence = (e) => {
  return async (dispatch, getState) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const storedById = new Map(
      getState().geofences.filter(Boolean).map((geofence) => [geofence.docId, geofence])
    );

    // Layers that are not stored (no matching docId) are ignored
    const edits = e.layers.getLayers().flatMap((layer) => {
      const stored = storedById.get(layer.docId);
      return stored ? [{ layer, stored, coordinates: toCoordinates(layer) }] : [];
    });

    if (edits.length === 0) return;

    // Polygons over the point cap would be rejected by the rules: revert them
    // without writing, like failed edits
    const oversized = edits.filter(({ coordinates }) => coordinates.length > MAX_STORED_POINTS);
    const writable = edits.filter(({ coordinates }) => coordinates.length <= MAX_STORED_POINTS);

    const results = await Promise.allSettled(
      writable.map(({ stored, coordinates }) =>
        updateDoc(doc(db, `users/${uid}/geofences/${stored.docId}`), { coordinates })
      )
    );

    const saved = writable.filter((_, i) => results[i].status === "fulfilled");
    const failed = writable.filter((_, i) => results[i].status === "rejected");

    // Put failed and oversized layers back to their stored shape so the map matches the DB
    [...failed, ...oversized].forEach(({ layer, stored }) => {
      layer.setLatLngs(stored.coordinates.map(({ lat, lng }) => [lat, lng]));
    });

    // Always dispatch: the new array re-runs MapComponent's sync effect, which
    // re-centers the labels of reverted layers too.
    dispatch(edit(saved.map(({ stored, coordinates }) => ({ docId: stored.docId, coordinates }))));

    if (saved.length > 0) {
      toast.success(`Successfully edited ${pluralize(saved.length)} ${getSlots(saved.map(({ stored }) => stored))}.`);
    }

    if (failed.length > 0) {
      toast.error(`Error editing ${pluralize(failed.length)} ${getSlots(failed.map(({ stored }) => stored))}.`);
    }

    if (oversized.length > 0) {
      toast.error(`${TOO_MANY_POINTS_MESSAGE}. Reverted ${pluralize(oversized.length)} ${getSlots(oversized.map(({ stored }) => stored))}.`);
    }
  }
}

const deleteGeofence = (e) => {
  return async (dispatch, getState) =>{
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    const layerDocIds = new Set(e.layers.getLayers().map((layer) => layer.docId));

    const deletedGeofences = getState().geofences.filter((geofence) =>
      geofence && layerDocIds.has(geofence.docId)
    );

    if (deletedGeofences.length === 0) return;

    const results = await Promise.allSettled(
      deletedGeofences.map((geofence) =>
        deleteDoc(doc(db, `users/${uid}/geofences/${geofence.docId}`))
      )
    );

    const removed = deletedGeofences.filter((_, i) => results[i].status === "fulfilled");
    const failed = deletedGeofences.filter((_, i) => results[i].status === "rejected");

    // Always dispatch: the new array re-runs MapComponent's sync effect, which
    // re-adds the layers of geofences that could not be deleted.
    dispatch(remove(removed));

    if (removed.length > 0) {
      toast.success(`Successfully deleted ${pluralize(removed.length)} ${getSlots(removed)}.`);
    }

    if (failed.length > 0) {
      toast.error(`Error deleting ${pluralize(failed.length)} ${getSlots(failed)}.`);
    }
  }
};

const clearGeofences = () =>{
  return(dispatch) =>{
    dispatch({type: actionType.clear,});
  }
}

const loadGeofences = () =>{
  return async(dispatch) =>{
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try {
      const response = await getDocs(query(geofencesCollection(uid), orderBy('date')));

      // The user may have signed out (or changed) while the request was in flight
      if (auth.currentUser?.uid !== uid) return;

      // Use the real doc id: older docs may lack the docId field
      const docs = response.docs.map((docSnap) => ({ ...docSnap.data(), docId: docSnap.id }));

      dispatch(load(buildSlotArray(docs, MAX_GEOFENCES)));
    } catch (_e) {
      toast.error("Error loading geofences");
    }
  }
}

export { addGeofence, editGeofence, deleteGeofence, loadGeofences, clearGeofences, MAX_GEOFENCES };
