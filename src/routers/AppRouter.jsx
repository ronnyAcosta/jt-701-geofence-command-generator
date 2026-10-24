import { useEffect, useState } from 'react'
import { Route, BrowserRouter as Router, Routes  } from 'react-router-dom';
import { useDispatch } from 'react-redux';

import PublicRoutes from './PublicRoutes';
import PrivateRoute from './PrivateRoute';

import LoginPage from '../pages/LoginPage';
import AppMainPage from '../pages/AppMainPage';
import RegisterPage from '../pages/RegisterPage';
import UpdateUserPage from '../pages/UpdateUserPage';
import RestorePasswordPage from '../pages/RestorePasswordPage';
import SetMapPage from '../pages/SetMapPage';
import Spinner from '../components/ui/Spinner';

import { auth } from '../firebase/config-firebase';
import { onAuthStateChanged } from 'firebase/auth';

import { login, clearAuth } from '../actions/authAction';
import { loadGeofences, clearGeofences } from '../actions/geofencesActions';
import { loadCenterPoint, clearCenterPoint } from '../actions/centerPointSetterAction';

const AppRouter = () => {
  const dispatch = useDispatch()

  const [log, setLog] = useState(false)
  // Routes are not resolved until Firebase restores the session, otherwise a
  // reload on a private route bounces through /login and loses the URL
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
  const unsubscribe = onAuthStateChanged(auth, (user) => {
    if (user) {
      dispatch(login(user.uid, user.displayName))
      dispatch(loadGeofences())
      dispatch(loadCenterPoint())
      setLog(true)
    } else {
      // Covers logout, account deletion and sessions revoked elsewhere
      dispatch(clearAuth())
      dispatch(clearGeofences())
      dispatch(clearCenterPoint())
      setLog(false);
    }
    setAuthReady(true)
  })

  return () => unsubscribe();
}, [dispatch])

  if (!authReady) {
    return (
      <div className="appLoading">
        <Spinner />
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path='/' element={<PrivateRoute log={log} component={AppMainPage} /> } />
        <Route path='/edit' element={<PrivateRoute log={log} component={UpdateUserPage} /> } />
        <Route path='/set-map-location' element={<PrivateRoute log={log} component={SetMapPage} /> } />
        <Route path='/login' element={<PublicRoutes log={log} component={LoginPage} /> } />
        <Route path='/register' element={<PublicRoutes log={log} component={RegisterPage} /> } />
        <Route path='/restore' element={<PublicRoutes log={log} component={RestorePasswordPage} /> } />
      </Routes>
    </Router>)


}
export default AppRouter;
