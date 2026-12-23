import { centerPointSetterType } from "../types/centerPointSetterType";

import { auth, db } from "../firebase/config-firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { toast } from "sonner";

const DEFAULT_CENTER_POINT = {
  coordinates: {
    lat: 26.752697611779812,
    lng: -18.96302324800705,
  },
  zoom: 2
}

const CENTER_POINT_DOC_ID = "default";

const getCenterPointDocRef = (uid) =>
  doc(db, `users/${uid}/centerPoint/${CENTER_POINT_DOC_ID}`);

const set = (data) => {
  return {
    type: centerPointSetterType.set,
    payload: data
  };
}

const edit = (data) => {
  return {
    type: centerPointSetterType.edit,
    payload: data,
  };
};

const defaultPoint = () => {
  return {
    type: centerPointSetterType.default,
  };
}

const load = (data) => {
  return {
    type: centerPointSetterType.load,
    payload: data
  }
}

const setCenterPoint = (centerPoint) => {
  return async (dispatch) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try{
      await setDoc(getCenterPointDocRef(uid), centerPoint);

      toast.success("Center point setted successfully");

      dispatch(set(centerPoint));
    } catch (e) {
      toast.error("Error setting center point");
    }
  };
};

const editCenterPoint = (centerPoint) => {
  return async (dispatch) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try{
      await setDoc(getCenterPointDocRef(uid), centerPoint, { merge: true });

      toast.success("Center point setted successfully");
      dispatch(edit(centerPoint))

    }catch(e){
      toast.error("Error setting center point");
    }
  }
}

const deleteCenterPoint = () => {
  return async (dispatch) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try{
      await setDoc(getCenterPointDocRef(uid), DEFAULT_CENTER_POINT);

      toast.success("Center point setted to default");
      dispatch(defaultPoint());

    } catch(e){
      toast.error("Error deleting center point");
    }

  }
};

const clearCenterPoint = () => {
  return (dispatch) => {
    dispatch({ type: centerPointSetterType.clear, });
  }
}

const loadCenterPoint = () => {
  return async (dispatch) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;

    try {
      const centerPointSnapshot = await getDoc(getCenterPointDocRef(uid));

      // The user may have signed out (or changed) while the request was in flight
      if (auth.currentUser?.uid !== uid) return;

      if (centerPointSnapshot.exists()) {
        dispatch(load(centerPointSnapshot.data()));
      } else {
        await setDoc(getCenterPointDocRef(uid), DEFAULT_CENTER_POINT);
        dispatch(defaultPoint());
      }
    } catch (error) {
      // Fall back to the default view so the map does not spin forever
      if (auth.currentUser?.uid === uid) dispatch(defaultPoint());
      toast.error("Error loading map center point");
    }
  };
};

export { setCenterPoint, editCenterPoint, deleteCenterPoint, loadCenterPoint, clearCenterPoint, DEFAULT_CENTER_POINT };
