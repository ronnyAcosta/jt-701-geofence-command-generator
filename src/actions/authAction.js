import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile } from "firebase/auth";
import { auth, googleAuthProvider } from "../firebase/config-firebase";
import { authType } from "../types/authType";

const login = (uid, displayName) =>{
  return {
    type: authType.login,
    payload: {
      uid,
      displayName
    }
  }
}

const updateUserName = (uid, displayName) =>{
  return {
    type: authType.update,
    payload: {
      uid,
      displayName
    }
  }
}

// Rejects when the popup is closed or blocked; callers handle the error
const googleLoginWithPopUp = () =>{
  return async (dispatch) =>{
    const { user } = await signInWithPopup(auth, googleAuthProvider);
    dispatch(login(user.uid, user.displayName));
  }
}

const loginWithEmail = (email, password) =>{
  return async (dispatch) =>{
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    dispatch(login(user.uid, user.displayName));
  }
}

// Clears the auth slice; dispatched by AppRouter whenever Firebase reports no user
const clearAuth = () => ({ type: authType.logout });

// Store cleanup happens in AppRouter's onAuthStateChanged listener
const logout = () =>{
  return async () =>{
    await signOut(auth);
  }
}

const register = (userName, email, password) =>{
  return async (dispatch) =>{
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName: userName });
    dispatch(login(user.uid, user.displayName));
  }
}

export {login, loginWithEmail, googleLoginWithPopUp, logout, clearAuth, register, updateUserName}