import PropTypes from 'prop-types'
const CommandLimitError = ({ index }) => {
  return(
    <div className='commandContainer'>
      Geofence {index + 1}: <span className='error' >Commands limit exceeded. Remove unnecessary geofences.</span>
    </div>
  )
}
CommandLimitError.propTypes = {
  index: PropTypes.number
}

export default CommandLimitError;
