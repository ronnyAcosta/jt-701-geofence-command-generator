// vite.config.mjs aliases 'leaflet-draw' to this file. The package is a plain
// script: it needs the global L to exist first and has no exports, while
// react-leaflet-draw imports a default from it.
import L from 'leaflet';
import 'leaflet-draw/dist/leaflet.draw.js';

export default L.Draw;
