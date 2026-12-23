import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { setCenterPoint, editCenterPoint, deleteCenterPoint, DEFAULT_CENTER_POINT } from '../../actions/centerPointSetterAction';
import { MapContainer, TileLayer, FeatureGroup, useMap } from "react-leaflet";
import { EditControl } from 'react-leaflet-draw';
import { useDispatch, useSelector } from 'react-redux';
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import osm from '../../map-providers';
import { MARKER_STYLE } from '../../utils/drawStyles';
import DrawEvents from './DrawEvents';
import Spinner from '../ui/Spinner';

const ZoomCapture = ({ mapRef }) => {
  const map = useMap();

  useEffect(() => {
    mapRef.current = map;
  }, [map, mapRef]);

  return null;
};

const isDefaultCenterPoint = ({ coordinates }) =>
  coordinates.lat === DEFAULT_CENTER_POINT.coordinates.lat &&
  coordinates.lng === DEFAULT_CENTER_POINT.coordinates.lng;

const CenterPointSetterMap = () => {
  const dispatch = useDispatch();
  const centerPoint = useSelector(state => state.centerPoint);

  const mapRef = useRef(null);
  const [featureGroupNode, setFeatureGroupNode] = useState(null);
  // Mirror of featureGroupNode so the EditControl handlers keep a stable identity
  const featureGroupNodeRef = useRef(null);
  const featureGroupRef = useCallback((node) => {
    if (node) {
      featureGroupNodeRef.current = node;
      setFeatureGroupNode(node);
    }
  }, []);

  const handleCreate = useCallback((e) => {
    const featureGroup = featureGroupNodeRef.current;

    if (featureGroup) {
      featureGroup.eachLayer((layer) => {
        if (layer !== e.layer) {
          featureGroup.removeLayer(layer);
        }
      });
    }

    const { lat, lng } = e.layer.getLatLng();

    dispatch(setCenterPoint({ coordinates: { lat, lng }, zoom: mapRef.current?.getZoom() ?? null }));
  }, [dispatch]);

  const handleEdit = useCallback((e) => {
    const [marker] = e.layers.getLayers();
    if (!marker) return;

    const { lat, lng } = marker.getLatLng();

    dispatch(editCenterPoint({ coordinates: { lat, lng }, zoom: mapRef.current?.getZoom() ?? null }));
  }, [dispatch]);

  const handleDelete = useCallback(() => {dispatch(deleteCenterPoint())}, [dispatch]);

  const hasCenterPoint = Boolean(centerPoint?.coordinates);

  useEffect(() => {
    // centerPoint is {} while loading and right after logout
    if (!featureGroupNode || !hasCenterPoint) return;

    // The group holds at most one layer: the center point marker
    const [marker] = featureGroupNode.getLayers();

    if (isDefaultCenterPoint(centerPoint)) {
      if (marker) featureGroupNode.removeLayer(marker);
      return;
    }

    const { lat, lng } = centerPoint.coordinates;

    if (marker) {
      marker.setLatLng([lat, lng]);
    } else {
      
      L.circleMarker([lat, lng], MARKER_STYLE).addTo(featureGroupNode);
    }
  }, [centerPoint, featureGroupNode, hasCenterPoint]);

  if (!hasCenterPoint) {
    return (
      <div className="centerPointMapWrapper mapLoadingPlaceholder">
        <Spinner />
      </div>
    );
  }

  return (
    <>
      <MapContainer className='centerPointMapWrapper' center={centerPoint.coordinates} zoom={centerPoint.zoom}>
        <ZoomCapture mapRef={mapRef} />
        <FeatureGroup ref={featureGroupRef}>
          <EditControl
            position="topright"
            onCreated={handleCreate}
            draw={{
              circlemarker: MARKER_STYLE,
              rectangle: false,
              circle: false,
              marker: false,
              polyline: false,
              polygon: false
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

export default CenterPointSetterMap