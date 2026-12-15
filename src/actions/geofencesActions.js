import { actionType } from "../types/actionType";

import { auth, db } from "../firebase/config-firebase";
import { collection, deleteDoc, doc, getDocs, orderBy, query, setDoc, updateDoc, } from "firebase/firestore";
import { toast } from "sonner";
import { getSlots } from "../helpers/getSlots";
import { buildSlotArray } from "../helpers/buildSlotArray";
const MAX_GEOFENCES = 10;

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

    const activeGeofences = geofences.filter((geofence) => geofence != null).length;
    if (activeGeofences >= MAX_GEOFENCES) return false;

    let slot = geofences.findIndex((geofence) => geofence == null);
    if (slot === -1) slot = geofences.length;

    const docRef = doc(geofencesCollection(uid));
    const data = {
      date: new Date(),
      docId: docRef.id,
      slot,
      coordinates: toCoordinates(e.layer),
    };

    e.layer.docId = docRef.id;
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

    const results = await Promise.allSettled(
      edits.map(({ stored, coordinates }) =>
        updateDoc(doc(db, `users/${uid}/geofences/${stored.docId}`), { coordinates })
      )
    );

    const saved = edits.filter((_, i) => results[i].status === "fulfilled");
    const failed = edits.filter((_, i) => results[i].status === "rejected");

    // Put failed layers back to their stored shape so the map matches the DB
    failed.forEach(({ layer, stored }) => {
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
