/* eslint-disable */
import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  MapContainer, TileLayer, Marker, Popup, Polyline, useMap, Circle
} from "react-leaflet";
import { Link, useLocation } from "react-router-dom";
import { ref, onValue, push } from "firebase/database";
import { database } from "../firebase";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser, FiBell, FiBellOff } from "react-icons/fi";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// ── Fix default leaflet icon ──
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:       "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:     "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ── Haversine distance in km ──
function haversine(a, b) {
  if (!a || !b) return Infinity;
  const R = 6371;
  const dLat = (b[0] - a[0]) * Math.PI / 180;
  const dLng = (b[1] - a[1]) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * Math.PI / 180) * Math.cos(b[0] * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// ── ETA using real speed from Firebase ──
function calcEta(busPos, targetPos, speedKmh) {
  if (!busPos || !targetPos) return null;
  const dist = haversine(busPos, targetPos);
  const speed = speedKmh > 2 ? speedKmh : 25; // fallback 25km/h if idle
  const mins = Math.round((dist / speed) * 60);
  if (dist < 0.05) return "Arriving now";
  if (mins <= 1)   return "~1 min";
  return `~${mins} min`;
}

// ── Smooth animated bus marker using useEffect on position change ──
function AnimatedBusMarker({ busId, position, label, color, speed, driver, passengers, tripActive, userPosition, onSelect }) {
  const markerRef = useRef(null);
  const prevPos   = useRef(position);

  const icon = L.divIcon({
    className: "",
    html: `<div style="
      background:${color};color:#fff;font-family:sans-serif;font-size:10px;font-weight:700;
      border-radius:8px;padding:4px 8px;white-space:nowrap;
      box-shadow:0 4px 16px rgba(0,0,0,0.5);border:2px solid rgba(255,255,255,0.3);
      transition:transform 0.3s ease;
    ">🚌 ${label}</div>`,
    iconAnchor: [30, 16],
  });

  // Smoothly animate marker to new position
  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;
    const [lat, lng] = position;
    const [pLat, pLng] = prevPos.current;
    if (lat === pLat && lng === pLng) return;

    // Interpolate over 1s
    const steps = 20;
    const dLat = (lat - pLat) / steps;
    const dLng = (lng - pLng) / steps;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      marker.setLatLng([pLat + dLat * step, pLng + dLng * step]);
      if (step >= steps) {
        clearInterval(interval);
        prevPos.current = position;
      }
    }, 50);
    return () => clearInterval(interval);
  }, [position[0], position[1]]);

  const eta = calcEta(position, userPosition, speed);

  return (
    <Marker
      ref={markerRef}
      position={position}
      icon={icon}
      eventHandlers={{ click: () => onSelect({ busId, position, label, color, speed, driver, passengers, tripActive, eta }) }}
    >
      <Popup>
        <div style={{ minWidth: 165, fontFamily: "sans-serif" }}>
          <b style={{ fontSize: 14 }}>🚌 {label}</b><br/>
          <span style={{ fontSize: 11, color: "#888" }}>Driver: {driver}</span><br/>
          <span style={{ fontSize: 11, color: "#888" }}>Speed: {speed} km/h</span><br/>
          <span style={{ fontSize: 11, color: "#888" }}>Passengers: {passengers}</span><br/>
          {eta && <span style={{ fontSize: 12, color: "#ff8c32", fontWeight: 700 }}>ETA to you: {eta}</span>}
        </div>
      </Popup>
    </Marker>
  );
}

// ── Auto re-center helper ──
function MapRecenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo(position, map.getZoom(), { animate: true, duration: 1 });
  }, [position?.[0], position?.[1]]);
  return null;
}

const BUS_COLORS = ["#ff8c32", "#44cc88", "#5b9cf6", "#e05cf6", "#f6c55c"];
const BUS_IDS    = ["bus1", "bus2", "bus3", "bus4", "bus5"];

// ── Notification proximity threshold in km ──
const NOTIF_THRESHOLD_KM = 0.5; // alert when bus is within 500m

const userIcon = new L.Icon({
  iconUrl:    "https://cdn-icons-png.flaticon.com/512/64/64113.png",
  iconSize:   [30, 30], iconAnchor: [15, 30],
});

const makeStopIcon = (isNearest) => L.divIcon({
  className: "",
  html: `<div style="
    background:${isNearest ? "#44cc88" : "#ff8c32"};
    color:#fff;font-family:sans-serif;font-size:9px;font-weight:800;
    border-radius:50%;width:${isNearest ? 22 : 16}px;height:${isNearest ? 22 : 16}px;
    display:flex;align-items:center;justify-content:center;
    box-shadow:0 2px 8px rgba(0,0,0,0.4);border:2px solid rgba(255,255,255,0.4);
    ${isNearest ? "animation:pulse 1.5s ease-in-out infinite;" : ""}
  ">${isNearest ? "📍" : "•"}</div>`,
  iconAnchor: [isNearest ? 11 : 8, isNearest ? 11 : 8],
});

export default function MapPage() {
  const [allBuses,      setAllBuses]      = useState({});
  const [userPosition,  setUserPosition]  = useState(null);
  const [routeStops,    setRouteStops]    = useState([]);
  const [routeLines,    setRouteLines]    = useState([]);
  const [selectedBus,   setSelectedBus]  = useState(null);
  const [nearestStop,   setNearestStop]  = useState(null); // ✅ nearest stop detection
  const [nearestBus,    setNearestBus]   = useState(null); // ✅ nearest bus
  const [notifications, setNotifications] = useState([]); // ✅ in-app notifs
  const [notifEnabled,  setNotifEnabled]  = useState(true);
  const [showNotifPanel,setShowNotifPanel]= useState(false);
  const [centerOnUser,  setCenterOnUser]  = useState(false);
  const [mapCenter,     setMapCenter]     = useState([11.0, 77.0]);

  // ✅ Read navigation state from StopsPage
  const location = useLocation();
  const navState = location.state || {};
  // navState.mode = "stop" | "route" | undefined
  // navState.stopName, stopLat, stopLng, routeName (for stop mode)
  // navState.routeName, stops[] (for route mode)

  // Track which buses have already triggered a "arriving soon" notification
  const notifiedBuses = useRef(new Set());

  // ── Live bus GPS from Firebase ──
  useEffect(() => {
    BUS_IDS.forEach((busId, i) => {
      onValue(ref(database, `buses/${busId}`), (snap) => {
        const d = snap.val();
        if (d?.latitude && d?.longitude) {
          setAllBuses(prev => ({
            ...prev,
            [busId]: {
              position:   [d.latitude, d.longitude],
              label:      d.busLabel    || `Bus 0${i + 1}`,
              speed:      d.speed       || 0,
              driver:     d.driverName  || "—",
              passengers: d.passengers  || 0,
              tripActive: d.tripActive  || false,
              color:      BUS_COLORS[i],
              updatedAt:  d.updatedAt   || null,
              updated:    new Date().toLocaleTimeString(),
            },
          }));
        } else {
          setAllBuses(prev => {
            const next = { ...prev };
            delete next[busId];
            return next;
          });
        }
      });
    });

    // ── User GPS ──
    navigator.geolocation.getCurrentPosition(
      (pos) => setUserPosition([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { enableHighAccuracy: true }
    );
    // Watch position for continuous updates
    const watchId = navigator.geolocation.watchPosition(
      (pos) => setUserPosition([pos.coords.latitude, pos.coords.longitude]),
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 }
    );

    // ── Routes & stops from Firebase ──
    onValue(ref(database, "routesV2"), (snap) => {
      const data = snap.val();
      if (!data) return;
      const allStops = [], allLines = [];
      Object.values(data).forEach(route => {
        if (route.stops?.length > 0) {
          route.stops.forEach(s => allStops.push({ ...s, routeName: route.name }));
          allLines.push(route.stops.map(s => [s.lat, s.lng]));
        }
      });
      setRouteStops(allStops);
      setRouteLines(allLines);
    });

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // ✅ Filter stops and lines based on navigation state from StopsPage
  const displayStops = navState.mode === "stop"
    ? routeStops.filter(s => s.name === navState.stopName || s.routeName === navState.routeName)
    : navState.mode === "route"
    ? routeStops.filter(s => s.routeName === navState.routeName)
    : routeStops;

  const displayLines = navState.mode === "route" && navState.stops?.length > 1
    ? [navState.stops.map(s => [s.lat, s.lng])]
    : navState.mode === "stop"
    ? routeLines.filter((_, i) => {
        const route = Object.values({}).find?.(() => false); // handled via displayStops
        return true; // show all lines in stop mode but only filtered stops
      }).slice(0, 0) // hide lines in stop-only mode, just show the stop marker
    : routeLines;

  // ── ✅ NEAREST STOP DETECTION — recalculate whenever user moves ──
  useEffect(() => {
    if (!userPosition || routeStops.length === 0) return;
    let minDist = Infinity, closest = null;
    routeStops.forEach(stop => {
      const d = haversine(userPosition, [stop.lat, stop.lng]);
      if (d < minDist) { minDist = d; closest = { ...stop, distKm: d }; }
    });
    setNearestStop(closest);
  }, [userPosition, routeStops]);

  // ── ✅ NEAREST BUS — recalculate whenever buses move ──
  useEffect(() => {
    if (!userPosition || Object.keys(allBuses).length === 0) return;
    let minDist = Infinity, closest = null, closestId = null;
    Object.entries(allBuses).forEach(([id, bus]) => {
      const d = haversine(userPosition, bus.position);
      if (d < minDist) { minDist = d; closest = bus; closestId = id; }
    });
    setNearestBus(closest ? { ...closest, id: closestId, distKm: minDist } : null);
  }, [userPosition, allBuses]);

  // ── ✅ NOTIFICATION SYSTEM — trigger when bus within threshold ──
  useEffect(() => {
    if (!notifEnabled || !userPosition) return;
    Object.entries(allBuses).forEach(([busId, bus]) => {
      const dist = haversine(userPosition, bus.position);
      if (dist < NOTIF_THRESHOLD_KM && !notifiedBuses.current.has(busId)) {
        notifiedBuses.current.add(busId);
        const msg = {
          id:      Date.now() + busId,
          busId,
          label:   bus.label,
          message: `${bus.label} is arriving soon — ${Math.round(dist * 1000)}m away!`,
          eta:     calcEta(bus.position, userPosition, bus.speed),
          time:    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          color:   bus.color,
        };
        // In-app notification
        setNotifications(prev => [msg, ...prev.slice(0, 9)]);

        // Browser notification (if permission granted)
        if (Notification.permission === "granted") {
          new Notification(`🚌 ${bus.label} arriving soon!`, {
            body: `About ${Math.round(dist * 1000)}m away from you. ETA: ${msg.eta}`,
            icon: "https://cdn-icons-png.flaticon.com/512/3448/3448339.png",
          });
        }

        // Write to Firebase userNotifications so other pages can see it
        push(ref(database, "userNotifications"), {
          ...msg, unread: true, sentAt: new Date().toISOString(),
        }).catch(() => {});

        // Clear the "notified" flag after 3 minutes so it can re-notify
        setTimeout(() => notifiedBuses.current.delete(busId), 3 * 60 * 1000);
      }
    });
  }, [allBuses, userPosition, notifEnabled]);

  // Request browser notification permission once
  useEffect(() => {
    if (Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
  }, []);

  const activeBusCount = Object.keys(allBuses).length;
  const unreadCount    = notifications.length;

  const handleSelectBus = useCallback((bus) => {
    setSelectedBus(prev => prev?.busId === bus.busId ? null : bus);
  }, []);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: "#0a0a0f", fontFamily: "'DM Sans',sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@700;800&family=DM+Sans:wght@300;400;500&display=swap');
        @keyframes pulse{0%,100%{box-shadow:0 0 0 0 rgba(68,204,136,0.4)}50%{box-shadow:0 0 0 8px rgba(68,204,136,0)}}
        @keyframes lp{0%,100%{opacity:1}50%{opacity:.3}}
        @keyframes slideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes notifIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:translateX(0)}}

        .map-hdr{padding:13px 16px 10px;background:rgba(8,8,14,0.97);border-bottom:1px solid rgba(255,255,255,0.07);display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;z-index:30}
        .map-hdr h3{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:#fff}
        .map-hdr p{font-size:10px;color:rgba(255,255,255,0.3);margin-top:1px}
        .hdr-actions{display:flex;align-items:center;gap:7px}
        .active-pill{display:flex;align-items:center;gap:5px;background:rgba(255,140,50,0.12);border:1px solid rgba(255,140,50,0.22);border-radius:100px;padding:4px 11px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:#ff9d54;letter-spacing:.08em;text-transform:uppercase}
        .active-dot{width:6px;height:6px;border-radius:50%;background:#ff8c32;box-shadow:0 0 5px #ff8c32;animation:lp 1.5s ease-in-out infinite}
        .icon-btn{width:32px;height:32px;background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.08);border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative;color:rgba(255,255,255,0.5);transition:all .2s}
        .icon-btn:hover{background:rgba(255,140,50,0.1);border-color:rgba(255,140,50,0.2);color:var(--or)}
        .icon-btn.active{background:rgba(255,140,50,0.12);border-color:rgba(255,140,50,0.25);color:#ff8c32}
        .notif-badge{position:absolute;top:-4px;right:-4px;width:14px;height:14px;background:#ff5c5c;border-radius:50%;font-size:8px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid #0a0a0f}

        /* BUS CHIPS */
        .bus-bar{padding:8px 14px;background:rgba(10,10,18,0.97);border-bottom:1px solid rgba(255,255,255,0.05);display:flex;gap:7px;overflow-x:auto;scrollbar-width:none}
        .bus-bar::-webkit-scrollbar{display:none}
        .bus-chip{display:flex;align-items:center;gap:6px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.07);border-radius:100px;padding:5px 11px;white-space:nowrap;cursor:pointer;transition:all .2s;flex-shrink:0}
        .bus-chip:hover,.bus-chip.sel{border-color:rgba(255,140,50,0.35);background:rgba(255,140,50,0.07)}
        .chip-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
        .chip-name{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:rgba(255,255,255,0.75)}
        .chip-eta{font-size:10px;color:rgba(255,140,50,0.8);font-weight:700}
        .chip-speed{font-size:10px;color:rgba(255,255,255,0.3)}

        /* NEAREST STOP BANNER */
        .nearest-banner{padding:9px 14px;background:rgba(68,204,136,0.07);border-bottom:1px solid rgba(68,204,136,0.15);display:flex;align-items:center;gap:8px;animation:fadeIn .3s ease}
        .nb-icon{font-size:16px;flex-shrink:0}
        .nb-label{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:rgba(68,204,136,0.7);text-transform:uppercase;letter-spacing:.06em}
        .nb-name{font-size:12px;color:#44cc88;font-weight:600}
        .nb-dist{font-size:10px;color:rgba(68,204,136,0.6);margin-left:auto;white-space:nowrap}

        /* SELECTED BUS PANEL */
        .bus-panel{position:absolute;bottom:68px;left:10px;right:10px;z-index:25;background:rgba(12,12,20,0.98);border:1px solid rgba(255,255,255,0.1);border-radius:18px;padding:16px;backdrop-filter:blur(24px);box-shadow:0 -4px 40px rgba(0,0,0,0.6);animation:slideUp .25s ease}
        .bp-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
        .bp-name{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:#fff}
        .bp-driver{font-size:11px;color:rgba(255,255,255,0.3);margin-top:2px}
        .bp-close{background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);border-radius:7px;color:rgba(255,255,255,0.4);cursor:pointer;font-size:14px;padding:4px 8px}
        .bp-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:12px}
        .bp-stat{background:rgba(255,255,255,0.04);border-radius:10px;padding:10px 6px;text-align:center}
        .bp-val{font-family:'Syne',sans-serif;font-size:16px;font-weight:800}
        .bp-lbl{font-size:8px;color:rgba(255,255,255,0.3);text-transform:uppercase;letter-spacing:.06em;margin-top:3px}
        .bp-eta-bar{background:rgba(255,140,50,0.08);border:1px solid rgba(255,140,50,0.18);border-radius:10px;padding:10px 13px;display:flex;align-items:center;justify-content:space-between}
        .bp-eta-label{font-size:11px;color:rgba(255,255,255,0.4)}
        .bp-eta-val{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:#ff8c32}

        /* NOTIFICATIONS PANEL */
        .notif-panel{position:absolute;top:54px;right:10px;width:280px;z-index:40;background:rgba(12,12,20,0.98);border:1px solid rgba(255,255,255,0.1);border-radius:14px;backdrop-filter:blur(20px);box-shadow:0 8px 32px rgba(0,0,0,0.6);max-height:340px;overflow-y:auto;animation:slideUp .2s ease}
        .np-hdr{padding:11px 13px;border-bottom:1px solid rgba(255,255,255,0.06);font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;background:rgba(12,12,20,0.98)}
        .np-clear{background:none;border:none;font-size:10px;color:rgba(255,140,50,0.6);cursor:pointer;font-family:'Syne',sans-serif;font-weight:700}
        .np-item{padding:10px 13px;border-bottom:1px solid rgba(255,255,255,0.04);animation:notifIn .3s ease}
        .np-item:last-child{border-bottom:none}
        .np-bus{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;margin-bottom:2px}
        .np-msg{font-size:11px;color:rgba(255,255,255,0.6);line-height:1.4;margin-bottom:3px}
        .np-time{font-size:10px;color:rgba(255,255,255,0.25)}
        .np-empty{padding:20px;text-align:center;font-size:12px;color:rgba(255,255,255,0.25)}

        /* NO BUS */
        .no-bus{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);background:rgba(14,14,22,0.95);border:1px solid rgba(255,255,255,0.08);border-radius:14px;padding:20px 24px;text-align:center;z-index:10;backdrop-filter:blur(16px)}
        .no-bus div{font-size:28px;margin-bottom:6px}
        .no-bus p{font-size:12px;color:rgba(255,255,255,0.35)}

        /* ARRIVING TOAST */
        .arrive-toast{position:absolute;top:12px;left:50%;transform:translateX(-50%);z-index:35;background:rgba(68,204,136,0.12);border:1px solid rgba(68,204,136,0.35);border-radius:100px;padding:8px 18px;display:flex;align-items:center;gap:8px;backdrop-filter:blur(16px);animation:slideUp .3s ease;white-space:nowrap}
        .at-dot{width:7px;height:7px;border-radius:50%;background:#44cc88;animation:lp 1s infinite}
        .at-text{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:#44cc88}

        /* BOTTOM NAV */
        .bnav{display:flex;background:rgba(8,8,14,0.97);border-top:1px solid rgba(255,255,255,0.07);position:sticky;bottom:0;z-index:20}
        .bni{flex:1;display:flex;flex-direction:column;align-items:center;gap:3px;padding:10px 4px 8px;text-decoration:none;color:rgba(255,255,255,0.3);font-size:9px;font-family:'Syne',sans-serif;font-weight:700;letter-spacing:.05em;text-transform:uppercase;transition:color .2s}
        .bni:hover,.bni.active{color:#ff8c32}

        ::-webkit-scrollbar{width:3px}
        ::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:3px}
      `}</style>

      {/* ── FILTER BANNER — shown when coming from StopsPage ── */}
      {navState.mode && (
        <div style={{
          padding: "8px 16px",
          background: navState.mode === "route" ? "rgba(91,156,246,0.1)" : "rgba(255,140,50,0.1)",
          borderBottom: `1px solid ${navState.mode === "route" ? "rgba(91,156,246,0.2)" : "rgba(255,140,50,0.2)"}`,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          fontFamily: "'Syne',sans-serif", fontSize: 11, fontWeight: 700,
          color: navState.mode === "route" ? "#5b9cf6" : "#ff8c32",
          position: "sticky", top: 0, zIndex: 35,
          backdropFilter: "blur(16px)",
        }}>
          <span>
            {navState.mode === "route" ? `🗺 Showing: ${navState.routeName}` : `📍 Showing: ${navState.stopName}`}
          </span>
          <Link to="/user/stops" style={{ color: "inherit", textDecoration: "none", opacity: 0.7 }}>
            ← Back to all
          </Link>
        </div>
      )}

      {/* ── HEADER ── */}
      <div className="map-hdr">
        <div>
          <h3>🗺 Live Bus Map</h3>
          <p>Real-time GPS · {activeBusCount} bus{activeBusCount !== 1 ? "es" : ""} active</p>
        </div>
        <div className="hdr-actions">
          <div className="active-pill">
            <div className="active-dot"/>
            {activeBusCount} Live
          </div>
          {/* Notifications toggle */}
          <div
            className={`icon-btn ${notifEnabled ? "active" : ""}`}
            onClick={() => setNotifEnabled(v => !v)}
            title={notifEnabled ? "Notifications ON" : "Notifications OFF"}
          >
            {notifEnabled ? <FiBell size={14}/> : <FiBellOff size={14}/>}
          </div>
          {/* Notification panel toggle */}
          <div className="icon-btn" onClick={() => setShowNotifPanel(v => !v)}>
            🔔
            {unreadCount > 0 && <div className="notif-badge">{unreadCount > 9 ? "9+" : unreadCount}</div>}
          </div>
        </div>
      </div>

      {/* ── BUS CHIPS with real ETA ── */}
      {activeBusCount > 0 && (
        <div className="bus-bar">
          {Object.entries(allBuses).map(([id, bus]) => {
            const eta = calcEta(bus.position, userPosition, bus.speed);
            return (
              <div
                key={id}
                className={`bus-chip ${selectedBus?.busId === id ? "sel" : ""}`}
                onClick={() => handleSelectBus({ busId: id, ...bus, eta })}
              >
                <div className="chip-dot" style={{ background: bus.color }}/>
                <span className="chip-name">{bus.label}</span>
                {eta && <span className="chip-eta">{eta}</span>}
                {bus.speed > 0 && <span className="chip-speed">{bus.speed}km/h</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* ── ✅ NEAREST STOP BANNER ── */}
      {nearestStop && userPosition && (
        <div className="nearest-banner">
          <span className="nb-icon">📍</span>
          <div>
            <div className="nb-label">Nearest Stop</div>
            <div className="nb-name">{nearestStop.name} · {nearestStop.routeName}</div>
          </div>
          <div className="nb-dist">
            {nearestStop.distKm < 1
              ? `${Math.round(nearestStop.distKm * 1000)}m away`
              : `${nearestStop.distKm.toFixed(1)}km away`}
          </div>
        </div>
      )}

      {/* ── MAP ── */}
      <div style={{ flex: 1, position: "relative" }}>

        {/* ✅ Arriving soon toast */}
        {nearestBus && nearestBus.distKm < NOTIF_THRESHOLD_KM && (
          <div className="arrive-toast">
            <div className="at-dot"/>
            <span className="at-text">
              🚌 {nearestBus.label} arriving — {Math.round(nearestBus.distKm * 1000)}m away
            </span>
          </div>
        )}

        {/* ✅ Notifications panel */}
        {showNotifPanel && (
          <div className="notif-panel">
            <div className="np-hdr">
              🔔 Alerts ({notifications.length})
              <button className="np-clear" onClick={() => setNotifications([])}>Clear all</button>
            </div>
            {notifications.length === 0 ? (
              <div className="np-empty">📭 No alerts yet.<br/>You'll be notified when a bus is within 500m.</div>
            ) : (
              notifications.map(n => (
                <div key={n.id} className="np-item">
                  <div className="np-bus" style={{ color: n.color }}>🚌 {n.label}</div>
                  <div className="np-msg">{n.message}</div>
                  <div className="np-time">🕐 {n.time} · ETA: {n.eta}</div>
                </div>
              ))
            )}
          </div>
        )}

        <MapContainer
          center={mapCenter}
          zoom={15}
          style={{ height: "100%", width: "100%" }}
          zoomControl={false}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>

          {/* Auto-center on nearest bus when selected */}
          {selectedBus && <MapRecenter position={selectedBus.position}/>}
          {/* ✅ Auto-center on specific stop when coming from StopsPage */}
          {navState.mode === "stop" && navState.stopLat && navState.stopLng && (
            <MapRecenter position={[navState.stopLat, navState.stopLng]}/>
          )}
          {/* ✅ Auto-center on route midpoint when coming from StopsPage */}
          {navState.mode === "route" && navState.stops?.length > 0 && (
            <MapRecenter position={[
              navState.stops[Math.floor(navState.stops.length / 2)].lat,
              navState.stops[Math.floor(navState.stops.length / 2)].lng,
            ]}/>
          )}

          {/* ✅ Animated bus markers */}
          {Object.entries(allBuses).map(([id, bus]) => (
            <AnimatedBusMarker
              key={id}
              busId={id}
              position={bus.position}
              label={bus.label}
              color={bus.color}
              speed={bus.speed}
              driver={bus.driver}
              passengers={bus.passengers}
              tripActive={bus.tripActive}
              userPosition={userPosition}
              onSelect={handleSelectBus}
            />
          ))}

          {/* User location with pulse circle */}
          {userPosition && (<>
            <Marker position={userPosition} icon={userIcon}>
              <Popup>📍 You are here</Popup>
            </Marker>
            {/* 500m notification radius ring */}
            <Circle
              center={userPosition}
              radius={500}
              pathOptions={{ color: "#5b9cf6", fillColor: "#5b9cf6", fillOpacity: 0.05, weight: 1, dashArray: "4 6" }}
            />
          </>)}

          {/* Route stops — highlight nearest (filtered by navState) */}
          {displayStops.map((stop, i) => {
            const isNearest = nearestStop?.name === stop.name && nearestStop?.routeName === stop.routeName;
            return (
              <Marker key={i} position={[stop.lat, stop.lng]} icon={makeStopIcon(isNearest)}>
                <Popup>
                  <div style={{ fontFamily: "sans-serif", minWidth: 130 }}>
                    <b>{isNearest ? "📍 Nearest: " : "🚏 "}{stop.name}</b><br/>
                    <span style={{ fontSize: 11, color: "#888" }}>{stop.routeName}</span>
                    {isNearest && nearestStop?.distKm && (
                      <div style={{ fontSize: 11, color: "#44cc88", fontWeight: 700, marginTop: 3 }}>
                        {Math.round(nearestStop.distKm * 1000)}m from you
                      </div>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Route polylines (filtered by navState) */}
          {displayLines.map((line, i) => (
            <Polyline key={i} positions={line}
              pathOptions={{ color: BUS_COLORS[i % BUS_COLORS.length], weight: 3, opacity: 0.55, dashArray: "6 4" }}/>
          ))}

          {/* Dashed line: user → nearest bus */}
          {userPosition && nearestBus && (
            <Polyline
              positions={[userPosition, nearestBus.position]}
              pathOptions={{ color: "#5b9cf6", weight: 2, opacity: 0.5, dashArray: "5 7" }}/>
          )}
        </MapContainer>

        {/* No buses */}
        {activeBusCount === 0 && (
          <div className="no-bus">
            <div>🚌</div>
            <p>No buses active right now.<br/>Drivers need to start GPS.</p>
          </div>
        )}

        {/* ✅ Selected bus detail panel with real ETA */}
        {selectedBus && (
          <div className="bus-panel">
            <div className="bp-head">
              <div>
                <div className="bp-name">🚌 {selectedBus.label}</div>
                <div className="bp-driver">Driver: {selectedBus.driver} · {selectedBus.updated}</div>
              </div>
              <button className="bp-close" onClick={() => setSelectedBus(null)}>✕</button>
            </div>
            <div className="bp-stats">
              <div className="bp-stat">
                <div className="bp-val" style={{ color: "#ff8c32" }}>{selectedBus.speed}</div>
                <div className="bp-lbl">km/h</div>
              </div>
              <div className="bp-stat">
                <div className="bp-val" style={{ color: "#44cc88" }}>{selectedBus.passengers}</div>
                <div className="bp-lbl">Aboard</div>
              </div>
              <div className="bp-stat">
                <div className="bp-val" style={{ color: "#5b9cf6", fontSize: 12, marginTop: 3 }}>
                  {selectedBus.tripActive ? "On Trip" : "Idle"}
                </div>
                <div className="bp-lbl">Status</div>
              </div>
              <div className="bp-stat">
                <div className="bp-val" style={{ color: "#e05cf6", fontSize: 11, marginTop: 4 }}>
                  {selectedBus.distKm != null
                    ? selectedBus.distKm < 1
                      ? `${Math.round(selectedBus.distKm * 1000)}m`
                      : `${selectedBus.distKm.toFixed(1)}km`
                    : "—"
                  }
                </div>
                <div className="bp-lbl">Away</div>
              </div>
            </div>
            {/* ✅ Accurate ETA bar */}
            {userPosition && (
              <div className="bp-eta-bar">
                <div>
                  <div className="bp-eta-label">⏱ ETA to your location</div>
                  {selectedBus.speed > 0
                    ? <div style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", marginTop: 2 }}>
                        Based on {selectedBus.speed} km/h · {haversine(selectedBus.position, userPosition).toFixed(2)} km distance
                      </div>
                    : <div style={{ fontSize: 10, color: "rgba(255,255,255,0.25)", marginTop: 2 }}>Bus idle — using avg 25 km/h</div>
                  }
                </div>
                <div className="bp-eta-val">
                  {calcEta(selectedBus.position, userPosition, selectedBus.speed)}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── BOTTOM NAV ── */}
      <nav className="bnav">
        <Link to="/user/dashboard" className="bni"><FiHome size={18}/>Home</Link>
        <Link to="/user/map"       className="bni active"><FiMap size={18}/>Map</Link>
        <Link to="/user/stops"     className="bni"><FiMapPin size={18}/>Stops</Link>
        <Link to="/user/history"   className="bni"><FiClock size={18}/>History</Link>
        <Link to="/user/profile"   className="bni"><FiUser size={18}/>Profile</Link>
      </nav>
    </div>
  );
}