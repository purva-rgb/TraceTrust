import { useEffect, useMemo, useState } from "react";
import { captureGps, gpsSummary, reversePlace, searchPlaces } from "../gps.js";
import { gpsLabel } from "../labels.js";
import GpsMap from "./GpsMap.jsx";

export default function GpsField({ value, onChange, auto = true }) {
  const [busy, setBusy] = useState(false);
  const [hint, setHint] = useState("");
  const [placeLabel, setPlaceLabel] = useState("");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const denied = value?.gps_status === "DENIED" || value?.gps_status === "UNAVAILABLE";
  const mapPoints = useMemo(() => {
    if (value?.gps_status !== "CAPTURED" || value.latitude == null || value.longitude == null) return [];
    return [
      {
        lat: Number(value.latitude),
        lng: Number(value.longitude),
        seq: 0,
        event_type: "Shared location",
        gps_source: "CLIENT_REPORTED",
      },
    ];
  }, [value?.gps_status, value?.latitude, value?.longitude]);

  useEffect(() => {
    if (!auto || value?.gps_status === "CAPTURED") return undefined;
    let cancelled = false;
    (async () => {
      setBusy(true);
      setHint("Your browser may ask for permission.");
      const next = await captureGps();
      if (cancelled) return;
      onChange(next);
      if (next.gps_status === "CAPTURED") {
        setHint("");
        reversePlace(next.latitude, next.longitude)
          .then((label) => {
            if (!cancelled && label) setPlaceLabel(label);
          })
          .catch(() => {});
      } else if (next.gps_status === "DENIED") {
        setHint("Your browser blocked the location. Search for a place instead.");
      } else {
        setHint("Your location could not be found. Search for a place instead.");
      }
      setBusy(false);
    })();
    return () => {
      cancelled = true;
    };
    // Auto-detect once when the field mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  useEffect(() => {
    if (!denied) return undefined;
    const text = query.trim();
    if (text.length < 2) {
      setResults([]);
      return undefined;
    }
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        setResults(await searchPlaces(text));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 400);
    return () => window.clearTimeout(timer);
  }, [denied, query]);

  function pickPlace(place) {
    setQuery(place.label);
    setPlaceLabel(place.label);
    setResults([]);
    setHint("");
    onChange({
      gps_status: "CAPTURED",
      latitude: place.latitude,
      longitude: place.longitude,
    });
  }

  async function retryGps() {
    setBusy(true);
    setHint("");
    const next = await captureGps();
    onChange(next);
    if (next.gps_status === "CAPTURED") {
      setHint("");
      setPlaceLabel((await reversePlace(next.latitude, next.longitude).catch(() => "")) || "");
    } else if (next.gps_status === "DENIED") {
      setHint("Your browser blocked the location. Search for a place instead.");
    } else {
      setHint("Your location could not be found. Search for a place instead.");
    }
    setBusy(false);
  }

  return (
    <div className="gps-field">
      <div className="gps-line">
        <p>
          <strong>Your location</strong>
          <span>{busy ? "Finding your location…" : placeLabel || (value?.gps_status === "CAPTURED" ? gpsSummary(value) : gpsLabel(value?.gps_status))}</span>
        </p>
        {denied && !busy ? (
          <button type="button" className="btn small-btn" onClick={retryGps}>
            Use my location
          </button>
        ) : null}
      </div>
      {mapPoints.length ? <GpsMap points={mapPoints} showTable={false} /> : null}
      {hint ? <p className="small">{hint}</p> : null}
      {denied && !busy ? (
        <div className="place-search">
          <label className="field">
            Search for a place
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="City, area or landmark"
              autoComplete="off"
            />
          </label>
          {searching ? <p className="small">Searching…</p> : null}
          {results.length ? (
            <ul className="place-suggest">
              {results.map((place) => (
                <li key={`${place.latitude}-${place.longitude}-${place.label}`}>
                  <button type="button" onClick={() => pickPlace(place)}>
                    {place.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
