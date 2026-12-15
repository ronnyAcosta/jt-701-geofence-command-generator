import { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';

import { MapContainer, TileLayer, FeatureGroup } from "react-leaflet";
import { EditControl } from 'react-leaflet-draw';
import L from 'leaflet';
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import osm from '../../map-providers';

import Spinner from '../ui/Spinner';
import { DRAW_STYLE } from '../../utils/drawStyles';

import { addGeofence, editGeofence, deleteGeofence } from '../../actions/geofencesActions';

import '../../utils/leafletDrawPatch';
import DrawEvents from './DrawEvents';

const MapComponent = ({geofences}) => {
  const dispatch = useDispatch();
  const centerPoint = useSelector(state => state.centerPoint);
  
  const [featureGroupNode, setFeatureGroupNode] = useState(null);
  // Mirror of featureGroupNode for handlers that must keep a stable identity
  const featureGroupNodeRef = useRef(null);
  const featureGroupRef = useCallback((node) => {
    if (node) {
      featureGroupNodeRef.current = node;
      setFeatureGroupNode(node);
    }
  }, []);

  const handleCreate = useCallback(async (e) => {
    const saved = await dispatch(addGeofence(e));
    // Unsaved polygons (limit reached or write failed) must not stay on the map
    if (!saved) featureGroupNodeRef.current?.removeLayer(e.layer);
  }, [dispatch]);

  const handleEdit = useCallback((e) => dispatch(editGeofence(e)), [dispatch]);

  const handleDelete = useCallback((e) => dispatch(deleteGeofence(e)), [dispatch]);


  useEffect(() => {
    const featureGroup = featureGroupNode;
    if (!featureGroup) return;
    
    // Add a layer for every stored geofence that is not on the map yet. Freshly
    // drawn polygons already carry their docId, so they are skipped here.
    geofences.forEach((geofence) => {
      if (!geofence) return;

      let alreadyAdded = false;
      featureGroup.eachLayer((layer) => {
        if (layer.docId === geofence.docId) alreadyAdded = true;
      });
      if (alreadyAdded) return;

      const latlngs = geofence.coordinates.map((c) => [c.lat, c.lng]);
      
      const polygon = L.polygon(latlngs, DRAW_STYLE);
      polygon.docId = geofence.docId;
      polygon.addTo(featureGroup);
    });

    featureGroup.eachLayer((layer) => {
      if (!layer.docId) return;

      const index = geofences.findIndex((geofence) => geofence?.docId === layer.docId);
      if (index === -1) return;

      const label = String(index + 1);
      const tooltip = layer.getTooltip();
      if (tooltip) {
        layer.setTooltipContent(label);
        tooltip.setLatLng(layer.getBounds().getCenter());
      } else {
        layer.bindTooltip(label, { permanent: true, direction: 'center', className: 'geofence-label' });
      }
    });
  }, [geofences, featureGroupNode]);

  if (!centerPoint?.coordinates) {
  return (
    <div className="mapLoadingPlaceholder">
      <Spinner />
    </div>
  );
}

  return(
    <>
      <MapContainer center={centerPoint.coordinates} zoom={centerPoint.zoom} >
        <FeatureGroup ref={featureGroupRef}>
          <EditControl 
            position="topright" 
            onCreated={handleCreate}
            draw={{
              polygon: { shapeOptions: DRAW_STYLE },
              rectangle: false,
              circle: false,
              circlemarker: false,
              marker: false,
              polyline: false
            }}
          />  
        </FeatureGroup>
        <DrawEvents onEdited={handleEdit} onDeleted={handleDelete} />
        <TileLayer 
          url={osm.maptiler.url}
          attribution={osm.maptiler.attribution}
        />
      </MapContainer>
    </>
  );
}

export default MapComponent
