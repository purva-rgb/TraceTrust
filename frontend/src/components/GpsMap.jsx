import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { eventLabel } from "../labels.js";

export default function GpsMap({ points, showTable = true }) {
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [tilesFailed, setTilesFailed] = useState(false);

  useEffect(() => {
    if (!points?.length || tilesFailed) return undefined;
    const map = L.map(mapRef.current, { scrollWheelZoom: false });
    const tiles = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    });
    tiles.on("tileerror", () => setTilesFailed(true));
    tiles.addTo(map);
    const group = L.featureGroup(
      points.map((point) =>
        L.circleMarker([point.lat, point.lng], {
          radius: 8,
          color: "#17191b",
          weight: 2,
          fillColor: "#ffcf24",
          fillOpacity: 1,
        }).bindPopup(
          `${eventLabel(point.event_type)}<br/>${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`,
        ),
      ),
    ).addTo(map);
    map.fitBounds(group.getBounds().pad(0.35));
    layerRef.current = map;
    return () => {
      map.remove();
      layerRef.current = null;
    };
  }, [points, tilesFailed]);

  if (!points?.length) {
    return <p className="muted">No location recorded.</p>;
  }

  return (
    <div>
      {!tilesFailed ? <div ref={mapRef} className="map" /> : null}
      {tilesFailed ? <p className="muted">The map could not load.</p> : null}
      {showTable ? <table className="list compact">
        <thead>
          <tr>
            <th>Event</th>
            <th>Latitude</th>
            <th>Longitude</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={`${point.seq}-${point.event_type}`}>
              <td data-label="Event">{eventLabel(point.event_type)}</td>
              <td data-label="Latitude">{point.lat.toFixed(6)}</td>
              <td data-label="Longitude">{point.lng.toFixed(6)}</td>
            </tr>
          ))}
        </tbody>
      </table> : null}
    </div>
  );
}
