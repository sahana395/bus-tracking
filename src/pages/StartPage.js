/* eslint-disable */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser, FiSearch } from "react-icons/fi";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { useUser } from "../context/UserContext";
import RouteMapView from "./RouteMapView";

export default function StopsPage() {
  const { t, darkMode } = useUser();

  const [search, setSearch] = useState("");
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState({});
  const [tab, setTab] = useState("stops");
  const [loading, setLoading] = useState(true);

  // ✅ NEW STATES
  const [mapOpen, setMapOpen] = useState(false);
  const [selectedRouteId, setSelectedRouteId] = useState(null);

  useEffect(() => {
    onValue(ref(database, "routesV2"), snap => {
      setLoading(false);
      const d = snap.val();
      if (d) setRoutes(Object.entries(d).map(([id, v]) => ({ id, ...v })));
      else setRoutes([]);
    });

    ["bus1", "bus2", "bus3", "bus4", "bus5"].forEach((busId, i) => {
      onValue(ref(database, `buses/${busId}`), snap => {
        const d = snap.val();
        if (d?.latitude && d?.longitude) {
          setBuses(prev => ({
            ...prev,
            [busId]: {
              label: d.busLabel || `Bus 0${i + 1}`,
              position: [d.latitude, d.longitude],
              speed: d.speed || 0,
              driver: d.driverName || "—",
              tripActive: d.tripActive || false,
            }
          }));
        }
      });
    });
  }, []);

  const distKm = (p1, p2) => {
    if (!p1 || !p2) return 999;
    const R = 6371,
      dLat = (p2[0] - p1[0]) * Math.PI / 180,
      dLng = (p2[1] - p1[1]) * Math.PI / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(p1[0] * Math.PI / 180) *
        Math.cos(p2[0] * Math.PI / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const nearestBus = (lat, lng) => {
    const stopPos = [lat, lng];
    let nearest = null,
      minDist = 999;
    Object.values(buses).forEach(bus => {
      if (!bus.tripActive) return;
      const d = distKm(bus.position, stopPos);
      if (d < minDist) {
        minDist = d;
        nearest = { ...bus, dist: d };
      }
    });
    return nearest;
  };

  const etaText = d => {
    const mins = Math.round((d / 30) * 60);
    if (mins <= 1) return "Arriving";
    if (mins > 60) return "—";
    return `${mins} min`;
  };

  const allStops = routes.flatMap(route =>
    (route.stops || []).map((stop, idx) => ({
      key: `${route.id}_${idx}`,
      name: stop.name,
      lat: stop.lat,
      lng: stop.lng,
      routeName: route.name,
      routeId: route.id,
      assignedBus: route.assignedBus || "—",
      assignedDriver: route.assignedDriver || "—",
      isStart: idx === 0,
      isEnd: idx === route.stops.length - 1,
      stopNum: idx + 1,
      totalStops: route.stops.length
    }))
  );

  const filteredStops = allStops.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.routeName.toLowerCase().includes(search.toLowerCase())
  );

  const filteredRoutes = routes.filter(r =>
    !search || r.name?.toLowerCase().includes(search.toLowerCase())
  );

  const bg = darkMode ? "#0a0a0f" : "#f0f0f5";
  const text = darkMode ? "#fff" : "#000";

  return (
    <>
      <div style={{ background: bg, minHeight: "100vh", paddingBottom: "80px" }}>
        
        {/* HEADER */}
        <h2 style={{ color: text, padding: "15px" }}>
          {t.busStops}
        </h2>

        {/* SEARCH */}
        <div style={{ padding: "0 15px" }}>
          <FiSearch />
          <input
            placeholder={t.searchPlaceholder}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        {/* TABS */}
        <div style={{ display: "flex", padding: "10px" }}>
          <button onClick={() => setTab("stops")}>Stops</button>
          <button onClick={() => setTab("routes")}>Routes</button>
        </div>

        {/* CONTENT */}
        {tab === "stops" &&
          filteredStops.map(stop => {
            const nearby = nearestBus(stop.lat, stop.lng);
            return (
              <div key={stop.key} style={{ border: "1px solid gray", margin: 10, padding: 10 }}>
                <h4>{stop.name}</h4>
                <p>{stop.routeName}</p>

                {nearby ? (
                  <p>🚌 {nearby.label} - {etaText(nearby.dist)}</p>
                ) : (
                  <p>No bus nearby</p>
                )}

                {/* ✅ UPDATED BUTTON */}
                <button
                  onClick={() => {
                    setSelectedRouteId(stop.routeId);
                    setMapOpen(true);
                  }}
                >
                  View Map
                </button>
              </div>
            );
          })}

        {tab === "routes" &&
          filteredRoutes.map(route => (
            <div key={route.id} style={{ border: "1px solid gray", margin: 10, padding: 10 }}>
              <h4>{route.name}</h4>

              {/* ✅ UPDATED BUTTON */}
              <button
                onClick={() => {
                  setSelectedRouteId(route.id);
                  setMapOpen(true);
                }}
              >
                View Map
              </button>
            </div>
          ))}

        {/* ✅ MAP POPUP */}
        {mapOpen && selectedRouteId && (
          <RouteMapView
            routeId={selectedRouteId}
            onClose={() => setMapOpen(false)}
          />
        )}

        {/* BOTTOM NAV */}
        <nav style={{ position: "fixed", bottom: 0, width: "100%", background: "#eee", display: "flex", justifyContent: "space-around", padding: 10 }}>
          <Link to="/user/dashboard"><FiHome /></Link>
          <Link to="/user/map"><FiMap /></Link>
          <Link to="/user/stops"><FiMapPin /></Link>
          <Link to="/user/history"><FiClock /></Link>
          <Link to="/user/profile"><FiUser /></Link>
        </nav>
      </div>
    </>
  );
}