import Command from './Command'
import CommandLimitError from '../ui/CommandLimitError'

const CommandsCointainer = ({geofences, COMMANDS_QTY}) => {
  return (
    <div className='commandsBox'>
      {geofences.map((geofence, index) => {
        if (!geofence) return null;

        if (index < COMMANDS_QTY) {
          return(
            <Command 
              key = {geofence.docId}
              index = {index}
              geofence = {geofence}
            />)
        } else {
          return(
            <CommandLimitError 
            key = {geofence.docId}
            index = {index}
            />)
          }
      })}
    </div>         
  )
}

export default CommandsCointainer;
