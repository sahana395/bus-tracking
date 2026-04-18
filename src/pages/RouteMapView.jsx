/* eslint-disable */
import React, { useEffect, useState, useRef } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Polyline,
  Popup,
  useMap,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import L from "leaflet";

import { database } from "../firebase";
import { ref, onValue } from "firebase/database";

// 🧭 Smooth zoom
function FitBounds({ stops }) {
  const map = useMap();
  useEffect(() => {
    if (!stops.length) return;
    map.flyToBounds(stops.map(s => [s.lat, s.lng]), {
      padding: [60, 60],
      duration: 1.5,
    });
  }, [stops]);
  return null;
}

// 📍 Numbered marker
const markerIcon = (num, color = "orange") =>
  new L.DivIcon({
    html: `<div style="
      background:${color};
      color:white;
      width:26px;height:26px;
      border-radius:50%;
      display:flex;
      align-items:center;
      justify-content:center;
      font-size:12px;
      font-weight:bold;
      border:2px solid white;">
      ${num}
    </div>`,
    className: "",
  });

// 🛰️ Bus arrow icon
const busIcon = (angle = 0) =>
  new L.DivIcon({
    html: `<div style="
      transform: rotate(${angle}deg);
      font-size:20px;">
      🚌
    </div>`,
    className: "",
  });

export default function RouteMapView({ routeId, onClose, mode }) {
  const [stops, setStops] = useState([]);
  const [busPosition, setBusPosition] = useState(null);
  const [angle, setAngle] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(null);

  const prevPos = useRef(null);

  // ✅ Load route
  useEffect(() => {
    const routeRef = ref(database, `routesV2/${routeId}`);
    onValue(routeRef, (snap) => {
      const d = snap.val();
      if (d?.stops) setStops(Object.values(d.stops));
    });
  }, [routeId]);

  // 🛰️ Live bus + direction
  useEffect(() => {
    if (mode !== "live") return;

    const busRef = ref(database, "buses/bus1");

    onValue(busRef, (snap) => {
      const d = snap.val();
      if (d?.latitude && d?.longitude) {
        const newPos = [d.latitude, d.longitude];

        // calculate direction angle
        if (prevPos.current) {
          const dx = newPos[1] - prevPos.current[1];
          const dy = newPos[0] - prevPos.current[0];
          const theta = Math.atan2(dy, dx) * (180 / Math.PI);
          setAngle(theta);
        }

        prevPos.current = newPos;
        setBusPosition(newPos);
      }
    });
  }, [mode]);

  // ⏱️ ETA calculation
  const getETA = (bus, stop) => {
    if (!bus) return "-";
    const dist = Math.sqrt(
      Math.pow(bus[0] - stop.lat, 2) +
      Math.pow(bus[1] - stop.lng, 2)
    );
    const speed = 30; // avg km/h
    const time = (dist * 111) / speed * 60;
    return Math.round(time) + " min";
  };

  const routePath = stops.map(s => [s.lat, s.lng]);

  // 🎯 Segment highlight
  const getSegment = () => {
    if (selectedIndex === null || selectedIndex === 0) return [];
    return [
      [stops[selectedIndex - 1].lat, stops[selectedIndex - 1].lng],
      [stops[selectedIndex].lat, stops[selectedIndex].lng],
    ];
  };

  return (
    <div style={{
      position: "fixed",
      inset: 0,
      background: "#000000cc",
      zIndex: 9999,
    }}>
      
      {/* CLOSE */}
      <button
        onClick={onClose}
        style={{
          position: "absolute",
          top: 20,
          right: 20,
          zIndex: 1000,
          padding: "10px",
          background: "red",
          color: "#fff",
          borderRadius: "8px",
        }}
      >
        Close
      </button>

      <MapContainer center={[11.5, 77.0]} zoom={13} style={{ height: "100%" }}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />

        <FitBounds stops={stops} />

        {/* 📍 Stops */}
        {stops.map((s, i) => {
          let color = "orange";
          if (i === 0) color = "green";
          if (i === stops.length - 1) color = "red";

          return (
            <Marker
              key={i}
              position={[s.lat, s.lng]}
              icon={markerIcon(i + 1, color)}
              eventHandlers={{
                click: () => setSelectedIndex(i),
              }}
            >
              <Popup>
                {s.name} <br />
                ETA: {getETA(busPosition, s)}
              </Popup>
            </Marker>
          );
        })}

        {/* 🛣️ Full route */}
        <Polyline positions={routePath} color="orange" />

        {/* 🎯 Highlight segment */}
        {selectedIndex !== null && (
          <Polyline positions={getSegment()} color="yellow" weight={6} />
        )}

        {/* 🛰️ Bus */}
        {mode === "live" && busPosition && (
          <Marker position={busPosition} icon={busIcon(angle)}>
            <Popup>🚌 Moving Bus</Popup>
          </Marker>
        )}
      </MapContainer>
    </div>
  );
}