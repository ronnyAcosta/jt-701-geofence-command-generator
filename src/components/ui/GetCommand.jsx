import { IonIcon } from "@ionic/react";
import { copyOutline } from "ionicons/icons";

import { buildP29Command, MAX_POINTS_PER_GEOFENCE } from "../../helpers/buildP29Command";
import { toast } from "sonner";

const copyToClipboard = async (content) => {
  try {
    await navigator.clipboard.writeText(content);
    toast.info("Copied to clipboard");
  } catch (_error) {
    toast.error("Could not copy to clipboard");
  }
};

const GetCommand = ({ geofence, index }) => {
  if (geofence.coordinates.length > MAX_POINTS_PER_GEOFENCE) {
    return (
      <span className="command">
        Coordinates limit exceeded. Edit geofence. Maximum {MAX_POINTS_PER_GEOFENCE} points.
      </span>
    );
  }

  const command = buildP29Command(geofence, index);

  return (
    <span className="command">
      {command}
      <button
        type="button"
        className="copy"
        aria-label={`Copy command for geofence ${index + 1}`}
        onClick={() => copyToClipboard(command)}
      >
        <IonIcon icon={copyOutline} aria-hidden="true" />
      </button>
    </span>
  );
};

export default GetCommand;
