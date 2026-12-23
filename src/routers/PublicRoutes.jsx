import { Navigate } from 'react-router'

const PublicRoutes = ({log, component: Component}) => {
  return log?  <Navigate to='/' replace /> : <Component />
}

export default PublicRoutes;