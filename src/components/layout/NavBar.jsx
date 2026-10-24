import {useEffect, useRef} from 'react'
import M from 'materialize-css'
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'sonner';
import { logout } from '../../actions/authAction';
import ThemeToggle from '../ui/ThemeToggle';


const NavBar = () => {
  const dispatch = useDispatch();
  const user = useSelector((state)=> state.auth);

  const dropdownTriggerRef = useRef(null);

  // The store is cleared by AppRouter once Firebase reports the sign-out
  const handleLogout = () =>{
    dispatch(logout()).catch(() => toast.error("Error logging out"));
  }

  useEffect(() => {
    const dropdown = M.Dropdown.init(dropdownTriggerRef.current, {
      coverTrigger: false, 
      constrainWidth: false, 
    });
    M.updateTextFields();

    // Every page mounts its own NavBar: release Materialize's listeners on unmount
    return () => dropdown.destroy();
  }, []);

  return (
    <>
      <nav >
        <div className="nav-wrapper">
          <Link to='/'>
            <span className=" left app-title">JT701 - Geofence Command Generator</span>
          </Link>

          <Link
            ref={dropdownTriggerRef}
            data-target="dropdown1"
            className="dropdown-trigger right hide-on-large-only"
            aria-label="Open menu"
            aria-haspopup="true"
          >
            <i className="material-icons" aria-hidden="true">menu</i>
          </Link>

          <ul className="right hide-on-med-and-down">
            <li>
              <ThemeToggle variant="nav" />
            </li>

            <li>
              <Link to='/set-map-location'>Set Map</Link>
            </li>

            <li>
            <Link to='/edit' >{user.displayName}</Link>
            </li>

            <li>
              <button className="btn red waves-effect waves-light" onClick={handleLogout}>Logout</button>
            </li>
          </ul>

          <ul className="dropdown-content" id="dropdown1">
            <li>
            <Link className='waves-effect waves-red test' to='/edit' >{user.displayName}</Link>
            </li>

            <li>
              <Link to='/set-map-location'>Set Map</Link>
            </li>

            <li>
              <ThemeToggle variant="dropdown" />
            </li>

            <li>
              <Link className="red-text waves-effect waves-red" role="button" onClick={handleLogout}>Logout</Link>
            </li>
          </ul>
        </div>
      </nav>    
    </>
  )
}

export default NavBar;