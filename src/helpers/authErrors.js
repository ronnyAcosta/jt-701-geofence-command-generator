// Popup errors caused by the user closing or re-opening the Google popup
const POPUP_CANCEL_CODES = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

const AUTH_ERROR_MESSAGES = {
  'auth/invalid-credential': 'Invalid email or password',
  'auth/email-already-in-use': 'Email already in use',
  'auth/too-many-requests': 'Too many attempts. Try again later',
  'auth/network-request-failed': 'Network error. Check your connection',
  'auth/user-disabled': 'This account has been disabled',
  'auth/popup-blocked': 'The sign-in popup was blocked by the browser',
};

export const isPopupCancelled = (error) => POPUP_CANCEL_CODES.includes(error?.code);

export const getAuthErrorMessage = (error, fallback = 'Something went wrong. Try again') =>
  AUTH_ERROR_MESSAGES[error?.code] ?? fallback;
