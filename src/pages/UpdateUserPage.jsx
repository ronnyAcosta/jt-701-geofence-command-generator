import { useState } from 'react'
import { useDispatch } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';

import NavBar from '../components/layout/NavBar';
import FormField from '../components/input/FormField';

import { updateUserName } from '../actions/authAction';
import { getAuthErrorMessage, isPopupCancelled } from '../helpers/authErrors';

import { updateProfile, updatePassword, deleteUser, EmailAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } from 'firebase/auth';
import { auth, db, googleAuthProvider } from '../firebase/config-firebase';
import { collection, deleteDoc, getDocs } from 'firebase/firestore';
import { toast } from 'sonner';
import * as AlertDialog from '@radix-ui/react-alert-dialog';

const initialFieldState = { error: false, message: false };

// Must resolve before any sensitive call: reauthenticateWithPopup (unlike
// signInWithPopup) also rejects if a different Google account is chosen
const reauthenticateWithGoogle = async () => {
  try {
    await reauthenticateWithPopup(auth.currentUser, googleAuthProvider);
    return true;
  } catch (error) {
    if (!isPopupCancelled(error)) {
      toast.error(getAuthErrorMessage(error, "Could not verify your Google account"));
    }
    return false;
  }
}

const deleteUserData = async (uid) => {
  const [geofencesSnapshot, centerPointSnapshot] = await Promise.all([
    getDocs(collection(db, `users/${uid}/geofences`)),
    getDocs(collection(db, `users/${uid}/centerPoint`)),
  ]);

  await Promise.all([
    ...geofencesSnapshot.docs.map((docSnap) => deleteDoc(docSnap.ref)),
    ...centerPointSnapshot.docs.map((docSnap) => deleteDoc(docSnap.ref)),
  ]);
}

const UpdateUserPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const user = auth.currentUser;

  // currentUser becomes null for a moment after the account is deleted
  const hasPasswordProvider = (user?.providerData ?? []).some(
    (provider) => provider.providerId === 'password'
  );

  const [userInfo, setUserInfo] = useState({
    userName: user?.displayName ?? '',
    currentPassword: '',
    newPassword: '',
    confirmNewPassword: ''
  })
  const {userName, currentPassword, newPassword, confirmNewPassword} = userInfo;

  const [fields, setFields] = useState({
    userName: { ...initialFieldState },
    currentPassword: { ...initialFieldState },
    newPassword: { ...initialFieldState },
    confirmNewPassword: { ...initialFieldState },
  });

  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);


  const setFieldError = (name, error) =>
    setFields((prev) => ({ ...prev, [name]: { ...prev[name], error, message: error } }));

  const clearFieldErrorColor = (name) =>
    setFields((prev) => ({ ...prev, [name]: { ...prev[name], error: false } }));

  const clearFieldMessage = (name) =>
    setFields((prev) => ({ ...prev, [name]: { ...prev[name], message: false } }));

  const handleChange = (e) =>{
    clearFieldMessage(e.target.name);
    setUserInfo({
      ...userInfo,
      [e.target.name]: e.target.value
    })
  }

  const reauthenticateWithCurrentPassword = async () => {
    if(currentPassword.length === 0){
      setFieldError('currentPassword', true);
      return false;
    }

    const credential = EmailAuthProvider.credential(user.email, currentPassword);

    try {
      await reauthenticateWithCredential(auth.currentUser, credential);
      return true;
    } catch (error) {
      setFieldError('currentPassword', true);
      if (error.code !== 'auth/invalid-credential') {
        toast.error(getAuthErrorMessage(error, "Could not verify your password"));
      }
      return false;
    }
  }

  const reauthenticate = () =>
    hasPasswordProvider ? reauthenticateWithCurrentPassword() : reauthenticateWithGoogle();

  const handleSubmit = async (e) =>{
    e.preventDefault();

    const wantsPasswordChange = newPassword.length > 0 || confirmNewPassword.length > 0;
    let passwordFieldsValid = true;

    if(wantsPasswordChange){
      if(newPassword.length >= 8){
        if(confirmNewPassword !== newPassword){
          setFieldError('confirmNewPassword', true);
          passwordFieldsValid = false;
        }
      } else {
        setFieldError('newPassword', true);
        passwordFieldsValid = false;
      }
    }

    const userNameValid = userName.length >= 3 && userName.length <= 20;
    if(!userNameValid){
      setFieldError('userName', true);
    }

    if(!passwordFieldsValid || !userNameValid || isSaving) return;

    setIsSaving(true);
    try {
      const needsReauth = hasPasswordProvider || wantsPasswordChange;
      if(needsReauth && !(await reauthenticate())) return;

      if(wantsPasswordChange){
        try {
          await updatePassword(auth.currentUser, newPassword);
        } catch (error) {
          toast.error(getAuthErrorMessage(error, "Could not update the password"));
          return;
        }
      }

      const currentUser = auth.currentUser;

      try {
        await updateProfile(currentUser, {displayName: userName});
      } catch (error) {
        toast.error(getAuthErrorMessage(error, "Could not update the user name"));
        return;
      }

      dispatch(updateUserName(currentUser.uid, currentUser.displayName));

      setUserInfo({
        userName: currentUser.displayName ?? '',
        currentPassword: '',
        newPassword: '',
        confirmNewPassword: ''
      });

      toast.success('User data updated successfully');
    } finally {
      setIsSaving(false);
    }
  }

  const handleDelete = async () => {
    if (isDeleting) return;

    setIsDeleting(true);
    try {
      // Nothing is deleted unless reauthentication actually succeeded
      if (!(await reauthenticate())) return;

      const currentUser = auth.currentUser;

      try {
        await deleteUserData(currentUser.uid);
        await deleteUser(currentUser);
      } catch (error) {
        toast.error(getAuthErrorMessage(error, "Could not delete the account. Try again"));
        return;
      }

      // AppRouter clears the store when Firebase reports the signed-out user
      toast.success('Account deleted');
      navigate('/login', { replace: true });
    } finally {
      setIsDeleting(false);
    }
  }


  return (
    <>
      <NavBar />

      <div className="auth-page">
        <section className="auth-card" aria-labelledby="edit-user-heading">
          <h2 id="edit-user-heading" className="auth-heading">Update user info</h2>
          <p className="auth-subheading">Update your user name or choose a new password.</p>

          <form className="auth-form" method='post' onSubmit={handleSubmit}>
            <div className="row">
              <FormField
                icon="account_circle"
                id="userName"
                name="userName"
                label="User name"
                value={userName}
                onChange={handleChange}
                onBlurClearError={() => clearFieldErrorColor('userName')}
                hasError={fields.userName.error}
                showErrorMessage={fields.userName.message}
                errorMessage="Use between 3 and 20 characters"
                autoComplete="nickname"
              />
              {hasPasswordProvider && (
                <FormField
                  icon="vpn_key"
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  label="Current password"
                  value={currentPassword}
                  onChange={handleChange}
                  onBlurClearError={() => clearFieldErrorColor('currentPassword')}
                  hasError={fields.currentPassword.error}
                  showErrorMessage={fields.currentPassword.message}
                  errorMessage="Current password is required to save changes"
                  autoComplete="current-password"
                />
              )}
              <FormField
                icon="vpn_key"
                id="newPassword"
                name="newPassword"
                type="password"
                label="New password"
                value={newPassword}
                onChange={handleChange}
                onBlurClearError={() => clearFieldErrorColor('newPassword')}
                hasError={fields.newPassword.error}
                showErrorMessage={fields.newPassword.message}
                errorMessage="Use at least 8 characters"
                autoComplete="new-password"
              />
              <FormField
                icon="vpn_key"
                id="confirmNewPassword"
                name="confirmNewPassword"
                type="password"
                label="Confirm new password"
                value={confirmNewPassword}
                onChange={handleChange}
                onBlurClearError={() => clearFieldErrorColor('confirmNewPassword')}
                hasError={fields.confirmNewPassword.error}
                showErrorMessage={fields.confirmNewPassword.message}
                errorMessage="Passwords do not match"
                autoComplete="new-password"
              />
            </div>

            <button type='submit' className='btn auth-submit waves-effect waves-light' disabled={isSaving}>Save changes</button>
          </form>

          <div className="danger-zone">
            <h3 className="danger-zone-title">Delete account</h3>
            <p className="danger-zone-text">
              This permanently removes your account, geofences and map center. It can&apos;t be undone.
            </p>

            <AlertDialog.Root open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
              <AlertDialog.Trigger asChild>
                <button type="button" className="danger-btn" disabled={isDeleting}>Delete account</button>
              </AlertDialog.Trigger>

              <AlertDialog.Portal>
                <AlertDialog.Overlay className="dialog-overlay" />
                <AlertDialog.Content className="dialog-content">
                  <AlertDialog.Title className="dialog-title">Delete your account?</AlertDialog.Title>
                  <AlertDialog.Description className="dialog-description">
                    This permanently removes your account, geofences and map center. This action can&apos;t be undone.
                  </AlertDialog.Description>

                  <div className="dialog-actions">
                    <AlertDialog.Cancel asChild>
                      <button type="button" className="dialog-btn dialog-btn-cancel">Cancel</button>
                    </AlertDialog.Cancel>
                    <AlertDialog.Action asChild>
                      <button type="button" className="dialog-btn dialog-btn-danger" onClick={handleDelete}>
                        Delete account
                      </button>
                    </AlertDialog.Action>
                  </div>
                </AlertDialog.Content>
              </AlertDialog.Portal>
            </AlertDialog.Root>
          </div>

          <p className="auth-footer">
            <Link to="/" className="auth-link">Back to map</Link>
          </p>
        </section>
      </div>
    </>
  )
}

export default UpdateUserPage;
