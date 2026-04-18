/* eslint-disable */
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { database } from "../firebase";
import { ref, set, onValue, remove, push } from "firebase/database";
import L from "leaflet";
import { useMap } from "react-leaflet";

function MapFitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    if (!positions || positions.length === 0) return;
    if (positions.length === 1) {
      map.flyTo(positions[0], 14, { animate: true, duration: 1 });
    } else {
      map.flyToBounds(L.latLngBounds(positions), { padding: [50, 50], animate: true, duration: 1 });
    }
  }, [JSON.stringify(positions)]);
  return null;
}

function MapClickHandler({ onMapClick, active }) {
  useMapEvents({ click(e) { if (active) onMapClick(e.latlng); } });
  return null;
}

// Flies map to a searched location
function MapFlyToLocation({ target }) {
  const map = useMap();
  useEffect(() => {
    if (!target) return;
    map.flyTo([target.lat, target.lon], 15, { animate: true, duration: 1.2 });
  }, [target]);
  return null;
}

const BUS_COLORS = ["#ff8c32", "#44cc88", "#5b9cf6", "#e05cf6", "#f6c55c"];

// ✅ Single source of truth — busLabel ↔ busId mapping
const BUS_LABEL_TO_ID = { "Bus 01": "bus1", "Bus 02": "bus2", "Bus 03": "bus3", "Bus 04": "bus4", "Bus 05": "bus5" };
const BUS_IDS_TO_LABEL = { "bus1": "Bus 01", "bus2": "Bus 02", "bus3": "Bus 03", "bus4": "Bus 04", "bus5": "Bus 05" };
const ALL_BUS_IDS = ["bus1", "bus2", "bus3", "bus4", "bus5"];

const makeBusIcon = (color, label) => L.divIcon({
  className: "",
  html: `<div style="background:${color};color:#fff;font-family:sans-serif;font-size:10px;font-weight:700;border-radius:8px;padding:4px 8px;white-space:nowrap;box-shadow:0 4px 12px rgba(0,0,0,0.4);border:2px solid rgba(255,255,255,0.25);">🚌 ${label}</div>`,
  iconAnchor: [30, 16],
});

const makeStopIcon = (i, isStart, isEnd) => {
  const color = isStart ? "#44cc88" : isEnd ? "#ff5c5c" : "#ff8c32";
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};color:#fff;font-family:sans-serif;font-size:10px;font-weight:800;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.4);border:2px solid rgba(255,255,255,0.4);">${isStart ? "S" : isEnd ? "E" : i + 1}</div>`,
    iconAnchor: [13, 13],
  });
};

const NAV = [
  { id: "dashboard", icon: "⬡",  label: "Dashboard" },
  { id: "map",       icon: "📡", label: "Live Map" },
  { id: "routes",    icon: "🗺",  label: "Routes" },
  { id: "buses",     icon: "🚌", label: "Bus Management" },
  { id: "drivers",   icon: "👤", label: "Drivers" },
  { id: "history",   icon: "📋", label: "Trip History" },
  { id: "notifs",    icon: "📢", label: "Notifications" },
];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [activeNav, setActiveNav] = useState("dashboard");

  // All buses live from Firebase — keyed by busId
  const [busPositions, setBusPositions] = useState({});

  // Fleet & Routes
  const [buses,  setBuses]  = useState([]);
  const [routes, setRoutes] = useState([]);
  const [trips,  setTrips]  = useState([]);

  // Drivers — stored in Firebase now, not hardcoded
  const [drivers, setDrivers] = useState([]);

  // Route builder
  const [showRouteBuilder, setShowRouteBuilder] = useState(false);
  const [editingRoute,     setEditingRoute]     = useState(null);
  const [routeForm,        setRouteForm]        = useState({ name: "", assignedBus: "", assignedDriver: "" });
  const [stops,            setStops]            = useState([]);
  const [pendingStop,      setPendingStop]      = useState(null);
  const [stopName,         setStopName]         = useState("");
  const [clickMode,        setClickMode]        = useState(false);

  // Bus form
  const [busForm,     setBusForm]     = useState({ name: "", number: "", capacity: "", assignedRoute: "", assignedDriver: "" });
  const [editingBus,  setEditingBus]  = useState(null);
  const [showBusForm, setShowBusForm] = useState(false);

  // Driver form
  const [newDriver,     setNewDriver]     = useState({ name: "", phone: "", busId: "", busLabel: "" });
  const [showAddDriver, setShowAddDriver] = useState(false);

  // Notifications
  const [notifMsg,    setNotifMsg]    = useState("");
  const [notifTarget, setNotifTarget] = useState("all");
  const [sentNotifs,  setSentNotifs]  = useState([]);

  const [toast,      setToast]      = useState(null);
  const [tripFilter, setTripFilter] = useState("all");

  // Route search
  const [routeSearch, setRouteSearch] = useState("");

  // Map location search (for route builder)
  const [locationSearch,        setLocationSearch]        = useState("");
  const [locationResults,       setLocationResults]       = useState([]);
  const [locationSearchLoading, setLocationSearchLoading] = useState(false);
  const [mapFlyTo,              setMapFlyTo]              = useState(null);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(null), 3500); };

  // Search for a place using OpenStreetMap Nominatim (free, no API key needed)
  const searchLocation = async (query) => {
    if (!query.trim()) { setLocationResults([]); return; }
    setLocationSearchLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5&countrycodes=in`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await res.json();
      setLocationResults(data);
    } catch (e) {
      console.error("Location search failed:", e);
    } finally {
      setLocationSearchLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // FIREBASE LISTENERS
  // ══════════════════════════════════════════════════════════════
  useEffect(() => {

    // ✅ Listen to ALL 5 bus GPS paths simultaneously
    // Each driver writes to their OWN buses/${busId} path
    const unsubs = ALL_BUS_IDS.map((busId, i) =>
      onValue(ref(database, `buses/${busId}`), snap => {
        const d = snap.val();
        if (d?.latitude && d?.longitude) {
          // ✅ Bus is live — show on map
          setBusPositions(prev => ({
            ...prev,
            [busId]: {
              position:   [d.latitude, d.longitude],
              label:      BUS_IDS_TO_LABEL[busId] || `Bus 0${i + 1}`,
              color:      BUS_COLORS[i],
              speed:      d.speed      || 0,
              driver:     d.driverName || "—",
              passengers: d.passengers || 0,
              tripActive: d.tripActive || false,
              updatedAt:  d.updatedAt  || null,
              updated:    new Date().toLocaleTimeString(),
            }
          }));

          // Auto-mark driver as online if GPS updated within last 30s
          if (d.updatedAt && Date.now() - d.updatedAt < 30000) {
            setDrivers(prev => prev.map(dr =>
              dr.busId === busId ? { ...dr, status: "online" } : dr
            ));
          }
        } else {
          // No GPS data — remove from map (bus offline)
          setBusPositions(prev => {
            const next = { ...prev };
            delete next[busId];
            return next;
          });
        }
      })
    );

    // Fleet
    onValue(ref(database, "fleet"), snap => {
      const d = snap.val();
      setBuses(d ? Object.entries(d).map(([id, v]) => ({ id, ...v })) : []);
    });

    // Routes — live updates
    onValue(ref(database, "routesV2"), snap => {
      const d = snap.val();
      setRoutes(d ? Object.entries(d).map(([id, v]) => ({ id, ...v })) : []);
    });

    // Drivers from Firebase (persisted)
    onValue(ref(database, "drivers"), snap => {
      const d = snap.val();
      if (d) {
        setDrivers(Object.entries(d).map(([id, v]) => ({ id, ...v })));
      } else {
        // Seed default drivers if none in Firebase yet
        const defaults = [
          { name: "Rajan K.",  busId: "bus1", busLabel: "Bus 01", status: "offline", phone: "+91 98001 11111" },
          { name: "Suresh M.", busId: "bus2", busLabel: "Bus 02", status: "offline", phone: "+91 98001 22222" },
          { name: "Arjun P.",  busId: "bus3", busLabel: "Bus 03", status: "offline", phone: "+91 98001 33333" },
          { name: "Vikram S.", busId: "",     busLabel: "—",      status: "offline", phone: "+91 98001 44444" },
        ];
        defaults.forEach((dr, i) => set(ref(database, `drivers/d${i + 1}`), dr));
      }
    });

    // Trip history
    onValue(ref(database, "tripHistory"), snap => {
      const d = snap.val();
      if (d) {
        const list = Object.entries(d)
          .map(([id, v]) => ({
            id, ...v,
            startFmt: v.startTime ? new Date(v.startTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "—",
            endFmt:   v.endTime   ? new Date(v.endTime).toLocaleTimeString([],   { hour: "2-digit", minute: "2-digit" }) : "—",
            dateFmt:  v.startTime ? new Date(v.startTime).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—",
          }))
          .sort((a, b) => new Date(b.startTime || 0) - new Date(a.startTime || 0));
        setTrips(list);
      }
    });

    // Sent notifications log
    onValue(ref(database, "adminNotifications"), snap => {
      const d = snap.val();
      if (d) setSentNotifs(Object.entries(d).map(([id, v]) => ({ id, ...v })).reverse().slice(0, 20));
    });

    return () => unsubs.forEach(u => u());
  }, []);

  // ══════════════════════════════════════════════════════════════
  // ✅ WRITE DRIVER ASSIGNMENT — this is what driver app listens to
  // Driver app: onValue(ref(database, `driverAssignments/${busId}`), ...)
  // ══════════════════════════════════════════════════════════════
  const writeDriverAssignment = async (busId, busLabel, routeData, driverName) => {
    if (!busId) { console.warn("writeDriverAssignment: no busId"); return; }
    const payload = {
      busId,
      busLabel,
      driverName:  driverName            || "",
      routeId:     routeData?.id         || "",
      routeName:   routeData?.name       || "",
      startStop:   routeData?.startStop  || routeData?.stops?.[0]?.name || "",
      endStop:     routeData?.endStop    || routeData?.stops?.[routeData?.stops?.length - 1]?.name || "",
      stopCount:   routeData?.stopCount  || routeData?.stops?.length || 0,
      stops:       routeData?.stops      || [],
      assignedAt:  new Date().toISOString(),
    };
    try {
      await set(ref(database, `driverAssignments/${busId}`), payload);
      console.log(`✅ driverAssignments/${busId} → ${payload.routeName}`);
    } catch (e) {
      console.error(`❌ driverAssignments/${busId} failed:`, e.message);
      throw e;
    }
  };

  // ══════════════════════════════════════════════════════════════
  // SAVE ROUTE — saves to routesV2 + instantly syncs to driver
  // ══════════════════════════════════════════════════════════════
  const saveRoute = async () => {
    if (!routeForm.name.trim() || stops.length < 2) {
      showToast("⚠️ Add route name + at least 2 stops!");
      return;
    }
    const id = editingRoute || "route_" + Date.now();
    const cleanStops = stops.map(s => ({
      name: s.name || "Stop",
      lat:  parseFloat(s.lat),
      lng:  parseFloat(s.lng),
    }));
    const routeData = {
      name:           routeForm.name,
      assignedBus:    routeForm.assignedBus    || "",
      assignedDriver: routeForm.assignedDriver || "",
      stops:          cleanStops,
      startStop:      cleanStops[0].name,
      endStop:        cleanStops[cleanStops.length - 1].name,
      stopCount:      cleanStops.length,
      updatedAt:      new Date().toISOString(),
    };
    if (!editingRoute) routeData.createdAt = new Date().toISOString();

    try {
      // 1. Save route
      await set(ref(database, `routesV2/${id}`), routeData);

      // 2. ✅ Instantly push assignment to driver app
      const busId = BUS_LABEL_TO_ID[routeForm.assignedBus] || "";
      if (busId) {
        await writeDriverAssignment(busId, routeForm.assignedBus, { id, ...routeData }, routeForm.assignedDriver);
        showToast(`🗺 Route saved! ${routeForm.assignedBus} driver notified instantly ✅`);
      } else {
        showToast("🗺 Route saved! Assign a bus to notify the driver.");
      }

      setRouteForm({ name: "", assignedBus: "", assignedDriver: "" });
      setStops([]); setShowRouteBuilder(false); setEditingRoute(null); setClickMode(false);
    } catch (e) {
      showToast("❌ Save failed: " + e.message);
    }
  };

  // ══════════════════════════════════════════════════════════════
  // SAVE BUS — saves fleet + syncs driver assignment
  // ══════════════════════════════════════════════════════════════
  const saveBus = async () => {
    if (!busForm.name.trim()) { showToast("⚠️ Enter bus name!"); return; }
    const id = editingBus || "bus_" + Date.now();
    try {
      await set(ref(database, `fleet/${id}`), {
        name:           busForm.name,
        number:         busForm.number         || "",
        capacity:       busForm.capacity       || "",
        assignedRoute:  busForm.assignedRoute  || "",
        assignedDriver: busForm.assignedDriver || "",
      });
      if (busForm.assignedRoute && busForm.assignedDriver) {
        const busId = BUS_LABEL_TO_ID[busForm.name] || "";
        const route = routes.find(r => r.name === busForm.assignedRoute);
        if (busId && route) {
          await writeDriverAssignment(busId, busForm.name, route, busForm.assignedDriver);
          showToast(editingBus ? "🚌 Bus updated! Driver synced ✅" : "🚌 Bus added! Driver synced ✅");
        } else {
          showToast(editingBus ? "🚌 Bus updated!" : "🚌 Bus added!");
        }
      } else {
        showToast(editingBus ? "🚌 Bus updated!" : "🚌 Bus added!");
      }
      setBusForm({ name: "", number: "", capacity: "", assignedRoute: "", assignedDriver: "" });
      setEditingBus(null); setShowBusForm(false);
    } catch (e) { showToast("❌ Failed: " + e.message); }
  };

  const deleteBus = (id) => { remove(ref(database, `fleet/${id}`)); showToast("Bus removed."); };

  // ✅ Delete route AND clear driver assignment
  const deleteRoute = (id) => {
    const route = routes.find(r => r.id === id);
    if (route?.assignedBus) {
      const busId = BUS_LABEL_TO_ID[route.assignedBus] || "";
      if (busId) { remove(ref(database, `driverAssignments/${busId}`)); }
    }
    remove(ref(database, `routesV2/${id}`));
    showToast("Route removed. Driver notified.");
  };

  const startEditRoute = (route) => {
    setRouteForm({ name: route.name, assignedBus: route.assignedBus || "", assignedDriver: route.assignedDriver || "" });
    setStops(route.stops || []); setEditingRoute(route.id); setShowRouteBuilder(true); setActiveNav("routes");
  };
  const startEditBus = (bus) => {
    setBusForm({ name: bus.name, number: bus.number || "", capacity: bus.capacity || "", assignedRoute: bus.assignedRoute || "", assignedDriver: bus.assignedDriver || "" });
    setEditingBus(bus.id); setShowBusForm(true);
  };

  const handleMapClick = useCallback((latlng) => { setPendingStop({ lat: latlng.lat, lng: latlng.lng }); setStopName(""); }, []);
  const confirmStop    = () => {
    if (!pendingStop) return;
    setStops(prev => [...prev, { ...pendingStop, name: stopName || `Stop ${prev.length + 1}` }]);
    setPendingStop(null); setStopName("");
  };
  const removeStop = (i) => setStops(prev => prev.filter((_, idx) => idx !== i));

  // ✅ Add driver — saved to Firebase so it persists
  const addDriver = async () => {
    if (!newDriver.name.trim()) return;
    const busLabel = newDriver.busId ? BUS_IDS_TO_LABEL[newDriver.busId] || "—" : "—";
    const driverData = { ...newDriver, busLabel, status: "offline" };
    try {
      await push(ref(database, "drivers"), driverData);
      setNewDriver({ name: "", phone: "", busId: "", busLabel: "" });
      setShowAddDriver(false);
      showToast("👤 Driver added!");
    } catch (e) { showToast("❌ Failed: " + e.message); }
  };

  // ✅ Re-assign route to driver from Drivers page
  const assignRouteToDriver = async (driver) => {
    if (!driver.busId) { showToast("⚠️ Driver has no bus assigned."); return; }
    const route = routes.find(r => r.assignedBus === driver.busLabel || r.assignedDriver === driver.name);
    if (!route) { showToast("⚠️ No route found for this driver. Assign a route first."); return; }
    await writeDriverAssignment(driver.busId, driver.busLabel, route, driver.name);
    showToast(`✅ Route re-synced to ${driver.name}!`);
  };

  // Send notification
  const sendNotification = async () => {
    if (!notifMsg.trim()) { showToast("⚠️ Enter a message!"); return; }
    const notifData = {
      message: notifMsg, title: "Message from Admin", icon: "📢",
      time:    new Date().toLocaleTimeString(),
      sentAt:  new Date().toISOString(),
      target:  notifTarget, read: false,
    };
    try {
      if (notifTarget === "all") {
        for (const busId of ALL_BUS_IDS) await push(ref(database, `notifications/${busId}`), notifData);
        await push(ref(database, "userNotifications"), { ...notifData, unread: true });
        showToast("📢 Broadcast sent to all drivers & users!");
      } else {
        await push(ref(database, `notifications/${notifTarget}`), notifData);
        showToast(`📢 Sent to ${BUS_IDS_TO_LABEL[notifTarget] || notifTarget}!`);
      }
      await push(ref(database, "adminNotifications"), notifData);
      setNotifMsg("");
    } catch (e) { showToast("❌ Failed: " + e.message); }
  };

  const allPositions  = Object.values(busPositions).map(b => b.position);
  const activeBuses   = Object.keys(busPositions).length;
  const onlineDrivers = drivers.filter(d => d.status === "online").length;
  const stopPositions = stops.map(s => [s.lat, s.lng]);
  const filteredTrips = tripFilter === "all" ? trips : trips.filter(t => t.status === tripFilter);
  const filteredRoutes = routeSearch.trim() === "" ? routes : routes.filter(r =>
    r.name?.toLowerCase().includes(routeSearch.toLowerCase()) ||
    r.assignedBus?.toLowerCase().includes(routeSearch.toLowerCase()) ||
    r.assignedDriver?.toLowerCase().includes(routeSearch.toLowerCase()) ||
    r.startStop?.toLowerCase().includes(routeSearch.toLowerCase()) ||
    r.endStop?.toLowerCase().includes(routeSearch.toLowerCase())
  );

  const PAGE_TITLES = {
    dashboard: "Dashboard", map: "Live Map", routes: "Route Management",
    buses: "Bus Management", drivers: "Driver Management",
    history: "Trip History", notifs: "Notifications",
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);--green:#44cc88;--red:#ff5c5c;--blue:#5b9cf6;--bg:#0a0a0f;--sur:rgba(255,255,255,0.03);--bdr:rgba(255,255,255,0.07);--muted:rgba(255,255,255,0.32)}
        body{background:var(--bg)}
        .root{display:flex;min-height:100vh;background:var(--bg);font-family:'DM Sans',sans-serif}
        .bg-grid{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.03) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none}
        @keyframes gm{100%{transform:translateY(60px)}}
        .orb{position:fixed;border-radius:50%;filter:blur(120px);pointer-events:none;z-index:0}
        .orb1{width:500px;height:500px;background:rgba(255,110,26,0.07);top:-150px;right:-100px}
        .orb2{width:400px;height:400px;background:rgba(255,149,0,0.05);bottom:-100px;left:-80px}
        .sidebar{width:228px;min-height:100vh;background:rgba(8,8,14,0.98);border-right:1px solid var(--bdr);display:flex;flex-direction:column;position:fixed;top:0;left:0;bottom:0;z-index:20}
        .sb-logo{padding:22px 18px 18px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;gap:10px}
        .sb-logo-icon{width:34px;height:34px;background:linear-gradient(135deg,var(--or),var(--or2));border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;box-shadow:0 4px 14px rgba(255,100,30,0.4)}
        .sb-logo-name{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:#fff;line-height:1.1}
        .sb-logo-name small{display:block;font-size:9px;font-weight:500;color:var(--muted);letter-spacing:.07em;text-transform:uppercase}
        .sb-nav{flex:1;padding:12px 9px;display:flex;flex-direction:column;gap:2px;overflow-y:auto}
        .nav-item{display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:9px;cursor:pointer;color:var(--muted);font-size:13px;font-weight:500;border:1px solid transparent;transition:all .15s}
        .nav-item:hover{background:rgba(255,255,255,0.04);color:rgba(255,255,255,0.65)}
        .nav-item.active{background:var(--og);border-color:rgba(255,140,50,0.2);color:var(--or)}
        .nav-icon{font-size:14px;width:20px;text-align:center;flex-shrink:0}
        .nav-div{height:1px;background:var(--bdr);margin:8px 2px}
        .sb-foot{padding:12px 13px 20px;border-top:1px solid var(--bdr)}
        .sb-admin{display:flex;align-items:center;gap:9px;padding:9px 11px;background:var(--sur);border:1px solid var(--bdr);border-radius:9px;margin-bottom:9px}
        .sb-av{width:28px;height:28px;background:linear-gradient(135deg,var(--or),var(--or2));border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0}
        .sb-aname{font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:rgba(255,255,255,0.8)}
        .sb-arole{font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
        .btn-logout{width:100%;padding:9px;background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.14);border-radius:8px;font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:rgba(255,100,100,0.7);cursor:pointer;transition:all .2s;display:flex;align-items:center;justify-content:center;gap:6px}
        .btn-logout:hover{background:rgba(255,60,60,0.15);color:#ff8080}
        .main{flex:1;margin-left:228px;min-height:100vh;position:relative;z-index:1;display:flex;flex-direction:column;overflow-y:auto}
        .top-bar{padding:18px 24px 14px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;justify-content:space-between;background:rgba(8,8,14,0.85);backdrop-filter:blur(10px);position:sticky;top:0;z-index:10}
        .top-bar h1{font-family:'Syne',sans-serif;font-size:18px;font-weight:800;color:#fff;letter-spacing:-.02em}
        .top-bar p{font-size:11px;color:var(--muted);margin-top:2px}
        .live-pill{display:flex;align-items:center;gap:6px;background:var(--og);border:1px solid rgba(255,140,50,0.2);border-radius:100px;padding:5px 14px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:var(--or);letter-spacing:.1em;text-transform:uppercase}
        .live-dot{width:6px;height:6px;border-radius:50%;background:var(--or);box-shadow:0 0 6px var(--or);animation:lp 1.5s ease-in-out infinite}
        @keyframes lp{0%,100%{opacity:1}50%{opacity:.3}}
        .content{padding:20px 24px 40px}
        .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:20px}
        .stat{background:var(--sur);border:1px solid var(--bdr);border-radius:14px;padding:16px;display:flex;align-items:center;gap:10px;transition:border-color .2s}
        .stat:hover{border-color:rgba(255,140,50,0.15)}
        .stat-ic{width:38px;height:38px;background:var(--og);border:1px solid rgba(255,140,50,0.18);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0}
        .stat-v{font-family:'Syne',sans-serif;font-size:22px;font-weight:800;color:#fff;line-height:1}
        .stat-l{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin-top:2px}
        .panel{background:var(--sur);border:1px solid var(--bdr);border-radius:16px;overflow:hidden;margin-bottom:16px}
        .ph{padding:15px 20px;border-bottom:1px solid var(--bdr);display:flex;align-items:center;justify-content:space-between}
        .ph-l{display:flex;align-items:center;gap:8px}
        .ph-ic{width:30px;height:30px;background:var(--og);border:1px solid rgba(255,140,50,0.18);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:13px}
        .ph-t{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff}
        .ph-s{font-size:11px;color:var(--muted);margin-top:1px}
        .map-wrap .leaflet-container{height:460px}
        .map-mini .leaflet-container{height:260px}
        .map-builder .leaflet-container{height:380px}
        .bus-leg{display:flex;flex-wrap:wrap;gap:6px;padding:10px 20px;border-top:1px solid var(--bdr)}
        .bli{display:flex;align-items:center;gap:5px;background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:100px;padding:4px 10px;font-size:11px;color:rgba(255,255,255,0.55)}
        .bld{width:7px;height:7px;border-radius:50%;flex-shrink:0}
        .tbl{width:100%;border-collapse:collapse}
        .tbl th{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;padding:9px 12px;text-align:left;border-bottom:1px solid var(--bdr)}
        .tbl td{padding:11px 12px;font-size:13px;color:rgba(255,255,255,0.7);border-bottom:1px solid rgba(255,255,255,0.04)}
        .tbl tr:last-child td{border-bottom:none}
        .tbl tr:hover td{background:rgba(255,255,255,0.015)}
        .badge{display:inline-flex;align-items:center;gap:4px;border-radius:100px;padding:3px 8px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em}
        .bg{background:rgba(68,204,136,0.12);color:var(--green);border:1px solid rgba(68,204,136,0.2)}
        .br{background:rgba(255,92,92,0.1);color:var(--red);border:1px solid rgba(255,92,92,0.18)}
        .bo{background:var(--og);color:var(--or);border:1px solid rgba(255,140,50,0.22)}
        .bb{background:rgba(91,156,246,0.1);color:var(--blue);border:1px solid rgba(91,156,246,0.18)}
        .bdot{width:5px;height:5px;border-radius:50%;background:currentColor}
        .inp{flex:1;background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:9px;padding:10px 12px;font-size:13px;font-family:'DM Sans',sans-serif;color:#fff;outline:none;transition:border-color .2s;width:100%}
        .inp::placeholder{color:rgba(255,255,255,0.18)}
        .inp:focus{border-color:rgba(255,140,50,.45);box-shadow:0 0 0 3px rgba(255,140,50,.07)}
        .sel{background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:9px;padding:10px 12px;font-size:13px;font-family:'DM Sans',sans-serif;color:#fff;outline:none;cursor:pointer;width:100%}
        .sel option{background:#1a1a24;color:#fff}
        textarea.inp{resize:vertical;min-height:80px}
        .btn-p{padding:10px 16px;background:linear-gradient(135deg,var(--or),var(--or2));border:none;border-radius:9px;font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:#fff;cursor:pointer;white-space:nowrap;box-shadow:0 5px 16px rgba(255,100,30,0.3);transition:transform .15s;display:inline-flex;align-items:center;gap:5px}
        .btn-p:hover{transform:translateY(-1px)}
        .btn-s{padding:6px 13px;font-size:11px;background:var(--og);border:1px solid rgba(255,140,50,0.2);border-radius:7px;font-family:'Syne',sans-serif;font-weight:700;color:var(--or);cursor:pointer;transition:background .2s;display:inline-flex;align-items:center;gap:4px}
        .btn-s:hover{background:rgba(255,140,50,0.22)}
        .btn-d{padding:6px 13px;font-size:11px;background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.15);border-radius:7px;font-family:'Syne',sans-serif;font-weight:700;color:rgba(255,100,100,0.7);cursor:pointer}
        .btn-d:hover{background:rgba(255,60,60,0.15)}
        .btn-ghost{padding:6px 13px;font-size:11px;background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:7px;font-family:'Syne',sans-serif;font-weight:700;color:var(--muted);cursor:pointer}
        .fg3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:12px}
        .fg4{display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:10px;margin-bottom:12px}
        .fg2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
        .flabel{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.07em;margin-bottom:5px;display:block}
        .form-box{background:rgba(255,140,50,0.04);border:1px solid rgba(255,140,50,0.14);border-radius:14px;padding:16px;margin-bottom:16px}
        .form-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:13px}
        .assign-banner{background:rgba(68,204,136,0.07);border:1px solid rgba(68,204,136,0.2);border-radius:9px;padding:9px 13px;margin-bottom:12px;font-size:12px;color:#44cc88;display:flex;align-items:center;gap:7px}
        .rb{background:rgba(255,140,50,0.04);border:1px solid rgba(255,140,50,0.14);border-radius:16px;padding:18px;margin-bottom:16px}
        .rb-title{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:#fff;margin-bottom:14px}
        .click-hint{background:rgba(255,140,50,0.08);border:1px dashed rgba(255,140,50,0.3);border-radius:9px;padding:9px 13px;font-size:12px;color:rgba(255,140,50,0.8);margin-bottom:11px}
        .click-hint.on{background:rgba(68,204,136,0.08);border-color:rgba(68,204,136,0.3);color:#44cc88}
        .stop-list{display:flex;flex-direction:column;gap:5px;margin-bottom:11px;max-height:180px;overflow-y:auto}
        .stop-item{display:flex;align-items:center;gap:9px;background:rgba(255,255,255,0.03);border:1px solid var(--bdr);border-radius:8px;padding:8px 11px}
        .sn{width:20px;height:20px;border-radius:50%;background:var(--or);color:#fff;font-family:'Syne',sans-serif;font-size:9px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0}
        .sn.s{background:var(--green)}.sn.e{background:var(--red)}
        .pending-stop{background:rgba(91,156,246,0.08);border:1px solid rgba(91,156,246,0.2);border-radius:9px;padding:11px;margin-bottom:10px;display:flex;align-items:center;gap:9px}
        .route-cards{display:grid;grid-template-columns:repeat(2,1fr);gap:13px}
        .rc{background:rgba(255,255,255,0.03);border:1px solid var(--bdr);border-radius:13px;padding:14px;transition:border-color .2s}
        .rc:hover{border-color:rgba(255,140,50,0.18)}
        .rc-name{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff;margin-bottom:2px}
        .rc-path{font-size:11px;color:var(--muted);margin-bottom:8px}
        .rc-tags{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px}
        .rc-tag{font-size:11px;color:rgba(255,255,255,0.45);background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:100px;padding:3px 9px}
        .rc-stop{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);padding:2px 0}
        .rc-dot{width:5px;height:5px;border-radius:50%;background:var(--or);flex-shrink:0}
        .rc-dot.s{background:var(--green)}.rc-dot.e{background:var(--red)}
        .rc-acts{display:flex;gap:6px;margin-top:10px;flex-wrap:wrap}
        .bus-cards{display:grid;grid-template-columns:repeat(2,1fr);gap:13px}
        .bc{background:rgba(255,255,255,0.03);border:1px solid var(--bdr);border-radius:13px;padding:14px;transition:border-color .2s}
        .bc:hover{border-color:rgba(255,140,50,0.18)}
        .bc-head{display:flex;align-items:center;gap:10px;margin-bottom:9px}
        .bc-ic{width:38px;height:38px;background:var(--og);border:1px solid rgba(255,140,50,0.2);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
        .bc-name{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff}
        .bc-num{font-size:11px;color:var(--muted);margin-top:1px}
        .bc-info{display:flex;flex-direction:column;gap:4px;margin-bottom:9px;font-size:12px;color:var(--muted)}
        .bc-acts{display:flex;gap:6px;flex-wrap:wrap}
        .dr-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}
        .dr{background:rgba(255,255,255,0.03);border:1px solid var(--bdr);border-radius:13px;padding:14px;display:flex;gap:10px;transition:border-color .2s}
        .dr:hover{border-color:rgba(255,140,50,0.15)}
        .dr-av{width:38px;height:38px;border-radius:10px;background:linear-gradient(135deg,rgba(255,140,50,0.14),rgba(255,80,26,0.07));border:1px solid rgba(255,140,50,0.18);display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
        .dr-name{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:2px}
        .dr-meta{font-size:11px;color:var(--muted);margin-bottom:5px}
        .dr-acts{display:flex;gap:6px;margin-top:7px;flex-wrap:wrap}
        .notif-composer{background:rgba(255,255,255,0.03);border:1px solid var(--bdr);border-radius:14px;padding:18px;margin-bottom:16px}
        .notif-target-row{display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap}
        .ntarget{padding:7px 14px;border-radius:100px;border:1px solid var(--bdr);font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--muted);cursor:pointer;background:transparent;transition:all .15s}
        .ntarget.active{background:var(--og);border-color:rgba(255,140,50,0.25);color:var(--or)}
        .notif-log{display:flex;flex-direction:column;gap:8px;max-height:300px;overflow-y:auto}
        .nlog-item{background:var(--sur);border:1px solid var(--bdr);border-radius:10px;padding:11px 13px}
        .nlog-msg{font-size:13px;color:rgba(255,255,255,0.8);margin-bottom:4px}
        .nlog-meta{font-size:10px;color:var(--muted);display:flex;gap:8px}
        .fps{display:flex;gap:6px;margin-bottom:13px}
        .fp{padding:6px 14px;border-radius:100px;border:1px solid var(--bdr);font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--muted);cursor:pointer;background:transparent;transition:all .15s}
        .fp.active{background:var(--og);border-color:rgba(255,140,50,.25);color:var(--or)}
        .sec-t{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:12px}
        .empty{text-align:center;padding:32px 20px;color:var(--muted);font-size:13px}
        .empty div{font-size:28px;margin-bottom:8px}
        .toast{position:fixed;bottom:22px;right:22px;background:rgba(14,14,22,0.97);border:1px solid rgba(68,204,136,0.3);border-radius:11px;padding:12px 18px;display:flex;align-items:center;gap:9px;z-index:999;box-shadow:0 8px 28px rgba(0,0,0,0.5);animation:ti .3s cubic-bezier(.34,1.3,.64,1);font-size:13px;color:var(--green);font-weight:500}
        .search-bar{position:relative;margin-bottom:14px}
        .search-bar input{width:100%;background:rgba(255,255,255,0.05);border:1px solid rgba(255,140,50,0.25);border-radius:10px;padding:10px 14px 10px 38px;font-size:13px;font-family:'DM Sans',sans-serif;color:#fff;outline:none;transition:border-color .2s}
        .search-bar input:focus{border-color:rgba(255,140,50,0.55);box-shadow:0 0 0 3px rgba(255,140,50,0.08)}
        .search-bar input::placeholder{color:rgba(255,255,255,0.22)}
        .search-icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);font-size:14px;pointer-events:none}
        .search-clear{position:absolute;right:10px;top:50%;transform:translateY(-50%);background:none;border:none;color:var(--muted);cursor:pointer;font-size:14px;padding:2px 4px}
        .loc-results{position:absolute;top:calc(100% + 4px);left:0;right:0;background:rgba(14,14,22,0.98);border:1px solid rgba(255,140,50,0.2);border-radius:10px;z-index:50;box-shadow:0 8px 28px rgba(0,0,0,0.5);max-height:220px;overflow-y:auto}
        .loc-item{padding:10px 14px;cursor:pointer;font-size:12px;color:rgba(255,255,255,0.75);border-bottom:1px solid rgba(255,255,255,0.04);display:flex;align-items:center;gap:8px;transition:background .15s}
        .loc-item:hover{background:rgba(255,140,50,0.1);color:#fff}
        .loc-item:last-child{border-bottom:none}
        .loc-item-name{font-weight:600;color:#fff;margin-bottom:1px}
        .loc-item-addr{font-size:10px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .route-count{font-size:11px;color:var(--muted);margin-bottom:10px}
        @keyframes ti{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:translateY(0)}}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:4px}
        @media(max-width:900px){.sidebar{display:none}.main{margin-left:0}.stats{grid-template-columns:1fr 1fr}.route-cards,.bus-cards,.dr-grid{grid-template-columns:1fr}.fg2,.fg3,.fg4{grid-template-columns:1fr}}
      `}</style>

      <div className="root">
        <div className="bg-grid"/><div className="orb orb1"/><div className="orb orb2"/>
        {toast && <div className="toast">✓ {toast}</div>}

        {/* SIDEBAR */}
        <aside className="sidebar">
          <div className="sb-logo">
            <div className="sb-logo-icon">🚌</div>
            <div className="sb-logo-name">BusTrack <small>Admin Panel</small></div>
          </div>
          <nav className="sb-nav">
            {NAV.map(n => (
              <div key={n.id} className={`nav-item ${activeNav === n.id ? "active" : ""}`} onClick={() => setActiveNav(n.id)}>
                <span className="nav-icon">{n.icon}</span>{n.label}
              </div>
            ))}
            <div className="nav-div"/>
          </nav>
          <div className="sb-foot">
            <div className="sb-admin">
              <div className="sb-av">👤</div>
              <div><div className="sb-aname">Admin</div><div className="sb-arole">Administrator</div></div>
            </div>
            <button className="btn-logout" onClick={() => { localStorage.clear(); navigate("/login"); }}>⎋ Logout</button>
          </div>
        </aside>

        {/* MAIN */}
        <main className="main">
          <header className="top-bar">
            <div><h1>{PAGE_TITLES[activeNav]}</h1><p>BusTrack Admin · {new Date().toDateString()}</p></div>
            <div className="live-pill"><div className="live-dot"/>Live</div>
          </header>

          <div className="content">

            {/* ══ DASHBOARD ══ */}
            {activeNav === "dashboard" && (<>
              <div className="stats">
                <div className="stat"><div className="stat-ic">📡</div><div><div className="stat-v">{activeBuses}</div><div className="stat-l">Active Buses</div></div></div>
                <div className="stat"><div className="stat-ic">👤</div><div><div className="stat-v">{onlineDrivers}</div><div className="stat-l">Online Drivers</div></div></div>
                <div className="stat"><div className="stat-ic">🗺</div><div><div className="stat-v">{routes.length}</div><div className="stat-l">Routes</div></div></div>
                <div className="stat"><div className="stat-ic">📋</div><div><div className="stat-v">{trips.filter(t => t.status === "ongoing").length}</div><div className="stat-l">Live Trips</div></div></div>
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ph-l"><div className="ph-ic">📡</div><div><div className="ph-t">Live Fleet — All Buses</div><div className="ph-s">{activeBuses} transmitting</div></div></div>
                  <button className="btn-s" onClick={() => setActiveNav("map")}>Full Map →</button>
                </div>
                <div className="map-mini">
                  <MapContainer center={[11.0, 77.0]} zoom={12} style={{ height: "260px" }}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
                    {allPositions.length > 0 && <MapFitBounds positions={allPositions}/>}
                    {Object.entries(busPositions).map(([id, bus]) => (
                      <Marker key={id} position={bus.position} icon={makeBusIcon(bus.color, bus.label)}>
                        <Popup>
                          <b>{bus.label}</b><br/>
                          Driver: {bus.driver}<br/>
                          Speed: {bus.speed} km/h<br/>
                          Passengers: {bus.passengers}<br/>
                          Updated: {bus.updated}
                        </Popup>
                      </Marker>
                    ))}
                    {routes.map(r => r.stops?.length > 1 && (
                      <Polyline key={r.id} positions={r.stops.map(s => [s.lat, s.lng])} pathOptions={{ color: "#ff8c32", weight: 2, opacity: 0.4, dashArray: "6 4" }}/>
                    ))}
                  </MapContainer>
                </div>
                {activeBuses === 0 && <div className="empty"><div>📡</div>No buses transmitting yet. Drivers need to start GPS.</div>}
                {activeBuses > 0 && (
                  <div className="bus-leg">
                    {Object.entries(busPositions).map(([id, bus]) => (
                      <div key={id} className="bli">
                        <div className="bld" style={{ background: bus.color }}/>
                        {bus.label} · {bus.speed} km/h · {bus.passengers} pax
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="panel">
                <div className="ph">
                  <div className="ph-l"><div className="ph-ic">📋</div><div><div className="ph-t">Recent Trips</div><div className="ph-s">From Firebase</div></div></div>
                  <button className="btn-s" onClick={() => setActiveNav("history")}>View All →</button>
                </div>
                {trips.length === 0
                  ? <div className="empty"><div>📋</div>No trips yet. Drivers need to start trips.</div>
                  : <table className="tbl">
                      <thead><tr><th>Bus</th><th>Route</th><th>Driver</th><th>Start</th><th>Status</th></tr></thead>
                      <tbody>
                        {trips.slice(0, 5).map(t => (
                          <tr key={t.id}>
                            <td><b style={{ color: "#fff" }}>{t.busLabel || t.bus || "—"}</b></td>
                            <td>{t.routeName || t.route || "—"}</td>
                            <td>{t.driverName || t.driver || "—"}</td>
                            <td style={{ fontFamily: "monospace", fontSize: 11 }}>{t.startFmt}</td>
                            <td><span className={`badge ${t.status === "ongoing" ? "bg" : "bb"}`}><span className="bdot"/>{t.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                }
              </div>
            </>)}

            {/* ══ LIVE MAP ══ */}
            {activeNav === "map" && (
              <div className="panel">
                <div className="ph">
                  <div className="ph-l">
                    <div className="ph-ic">📡</div>
                    <div>
                      <div className="ph-t">All Buses — Live GPS Map</div>
                      <div className="ph-s">{activeBuses} / 5 buses transmitting · Firebase realtime</div>
                    </div>
                  </div>
                </div>
                <div className="map-wrap">
                  <MapContainer center={[11.0, 77.0]} zoom={13} style={{ height: "460px" }}>
                    <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
                    {allPositions.length > 0 && <MapFitBounds positions={allPositions}/>}
                    {Object.entries(busPositions).map(([id, bus]) => (
                      <Marker key={id} position={bus.position} icon={makeBusIcon(bus.color, bus.label)}>
                        <Popup>
                          <div style={{ minWidth: 170, fontFamily: "sans-serif" }}>
                            <b style={{ fontSize: 14 }}>🚌 {bus.label}</b><br/>
                            <span style={{ fontSize: 11, color: "#888" }}>Driver: {bus.driver}</span><br/>
                            <span style={{ fontSize: 11, color: "#888" }}>Speed: {bus.speed} km/h</span><br/>
                            <span style={{ fontSize: 11, color: "#888" }}>Passengers: {bus.passengers}</span><br/>
                            <span style={{ fontSize: 11, color: "#888" }}>Trip: {bus.tripActive ? "Active ✅" : "Idle"}</span><br/>
                            <span style={{ fontSize: 11, color: "#aaa" }}>Updated: {bus.updated}</span>
                          </div>
                        </Popup>
                      </Marker>
                    ))}
                    {routes.map(r => r.stops?.length > 1 && (
                      <Polyline key={r.id} positions={r.stops.map(s => [s.lat, s.lng])} pathOptions={{ color: "#ff8c32", weight: 3, opacity: 0.5, dashArray: "6 4" }}/>
                    ))}
                  </MapContainer>
                </div>
                {activeBuses === 0 && <div className="empty"><div>📡</div>No buses transmitting yet. Drivers must tap GPS button.</div>}
                {activeBuses > 0 && (
                  <div className="bus-leg">
                    {Object.entries(busPositions).map(([id, bus]) => (
                      <div key={id} className="bli">
                        <div className="bld" style={{ background: bus.color }}/>
                        {bus.label} · {bus.position[0].toFixed(4)}°N {bus.position[1].toFixed(4)}°E
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ══ ROUTES ══ */}
            {activeNav === "routes" && (<>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div className="sec-t" style={{ margin: 0 }}>Routes ({routes.length})</div>
                <button className="btn-p" onClick={() => { setShowRouteBuilder(v => !v); setStops([]); setEditingRoute(null); setRouteForm({ name: "", assignedBus: "", assignedDriver: "" }); setClickMode(false); setLocationSearch(""); setLocationResults([]); }}>
                  {showRouteBuilder ? "✕ Cancel" : "+ New Route"}
                </button>
              </div>

              {/* ROUTE SEARCH BAR */}
              {!showRouteBuilder && routes.length > 0 && (
                <div className="search-bar">
                  <span className="search-icon">🔍</span>
                  <input
                    placeholder="Search routes by name, bus, driver, stop..."
                    value={routeSearch}
                    onChange={e => setRouteSearch(e.target.value)}
                  />
                  {routeSearch && (
                    <button className="search-clear" onClick={() => setRouteSearch("")}>✕</button>
                  )}
                </div>
              )}
              {!showRouteBuilder && routeSearch && (
                <div className="route-count">
                  {filteredRoutes.length === 0 ? "No routes match your search" : `${filteredRoutes.length} of ${routes.length} routes`}
                </div>
              )}

              {showRouteBuilder && (
                <div className="rb">
                  <div className="rb-title">🗺 {editingRoute ? "Edit" : "Build New"} Route</div>
                  {routeForm.assignedBus && routeForm.assignedDriver && (
                    <div className="assign-banner">✅ Will sync to {routeForm.assignedDriver} on {routeForm.assignedBus} the moment you save</div>
                  )}
                  <div className="fg3" style={{ marginBottom: 12 }}>
                    <div>
                      <span className="flabel">Route Name</span>
                      <input className="inp" placeholder="e.g. Route 42" value={routeForm.name} onChange={e => setRouteForm(p => ({ ...p, name: e.target.value }))}/>
                    </div>
                    <div>
                      <span className="flabel">Assign Bus</span>
                      <select className="sel" value={routeForm.assignedBus} onChange={e => setRouteForm(p => ({ ...p, assignedBus: e.target.value }))}>
                        <option value="">— Select Bus —</option>
                        {["Bus 01", "Bus 02", "Bus 03", "Bus 04", "Bus 05"].map(b => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </div>
                    <div>
                      <span className="flabel">Assign Driver</span>
                      <select className="sel" value={routeForm.assignedDriver} onChange={e => setRouteForm(p => ({ ...p, assignedDriver: e.target.value }))}>
                        <option value="">— Select Driver —</option>
                        {drivers.map(d => <option key={d.id} value={d.name}>{d.name}</option>)}
                      </select>
                    </div>
                  </div>

                  {/* ✅ MAP LOCATION SEARCH */}
                  <div className="search-bar" style={{ marginBottom: 10 }}>
                    <span className="search-icon">🔍</span>
                    <input
                      placeholder="Search a place to navigate map (e.g. Coimbatore Bus Stand)..."
                      value={locationSearch}
                      onChange={e => {
                        setLocationSearch(e.target.value);
                        if (e.target.value.length > 2) searchLocation(e.target.value);
                        else setLocationResults([]);
                      }}
                    />
                    {locationSearch && (
                      <button className="search-clear" onClick={() => { setLocationSearch(""); setLocationResults([]); }}>✕</button>
                    )}
                    {locationResults.length > 0 && (
                      <div className="loc-results">
                        {locationSearchLoading && <div style={{ padding: "10px 14px", fontSize: 12, color: "var(--muted)" }}>Searching...</div>}
                        {locationResults.map((r, i) => (
                          <div key={i} className="loc-item" onClick={() => {
                            setMapFlyTo(r);
                            setLocationSearch(r.display_name.split(",")[0]);
                            setLocationResults([]);
                          }}>
                            <span style={{ fontSize: 16, flexShrink: 0 }}>📍</span>
                            <div style={{ overflow: "hidden" }}>
                              <div className="loc-item-name">{r.display_name.split(",").slice(0, 2).join(", ")}</div>
                              <div className="loc-item-addr">{r.display_name}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className={`click-hint ${clickMode ? "on" : ""}`}>
                    {clickMode ? "✅ Click mode ON — click anywhere on map to drop a stop" : "👆 Enable click mode, then click map to add stops"}
                  </div>

                  <div className="map-builder" style={{ borderRadius: 12, overflow: "hidden", marginBottom: 11 }}>
                    <MapContainer center={[11.0, 77.0]} zoom={13} style={{ height: "380px" }}>
                      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>
                      <MapClickHandler onMapClick={handleMapClick} active={clickMode}/>
                      {mapFlyTo && <MapFlyToLocation target={mapFlyTo}/>}
                      {stopPositions.length > 0 && <MapFitBounds positions={stopPositions}/>}
                      {stops.map((s, i) => (
                        <Marker key={i} position={[s.lat, s.lng]} icon={makeStopIcon(i, i === 0, i === stops.length - 1)}>
                          <Popup>{i === 0 ? "🟢 Start" : i === stops.length - 1 ? "🔴 End" : `Stop ${i + 1}`}: {s.name}</Popup>
                        </Marker>
                      ))}
                      {pendingStop && (
                        <Marker position={[pendingStop.lat, pendingStop.lng]}
                          icon={L.divIcon({ className: "", html: `<div style="background:#5b9cf6;color:#fff;font-size:16px;border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;box-shadow:0 3px 10px rgba(0,0,0,0.4);">+</div>`, iconAnchor: [13, 13] })}>
                          <Popup>Name this stop below</Popup>
                        </Marker>
                      )}
                      {stops.length > 1 && <Polyline positions={stopPositions} pathOptions={{ color: "#ff8c32", weight: 3, dashArray: "6 4" }}/>}
                    </MapContainer>
                  </div>

                  {pendingStop && (
                    <div className="pending-stop">
                      <span>📍</span>
                      <input className="inp" style={{ flex: 1 }} placeholder="Name this stop (e.g. Main Bus Stand)" value={stopName} onChange={e => setStopName(e.target.value)} onKeyDown={e => e.key === "Enter" && confirmStop()} autoFocus/>
                      <button className="btn-p" style={{ padding: "8px 13px" }} onClick={confirmStop}>Add Stop</button>
                      <button className="btn-ghost" onClick={() => setPendingStop(null)}>✕</button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8, marginBottom: 11 }}>
                    <button className="btn-p" style={clickMode ? { background: "linear-gradient(135deg,#44cc88,#2eaa66)" } : {}} onClick={() => setClickMode(v => !v)}>
                      {clickMode ? "🟢 Click ON" : "📍 Enable Click Mode"}
                    </button>
                    {stops.length > 0 && <button className="btn-ghost" onClick={() => setStops([])}>Clear All Stops</button>}
                  </div>

                  {stops.length > 0 && (
                    <div style={{ marginBottom: 13 }}>
                      <span className="flabel">Stops ({stops.length}) — {stops[0]?.name} → {stops[stops.length - 1]?.name}</span>
                      <div className="stop-list">
                        {stops.map((s, i) => (
                          <div key={i} className="stop-item">
                            <div className={`sn ${i === 0 ? "s" : i === stops.length - 1 ? "e" : ""}`}>
                              {i === 0 ? "S" : i === stops.length - 1 ? "E" : i + 1}
                            </div>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.75)" }}>{s.name}</div>
                              <div style={{ fontSize: 10, color: "var(--muted)", fontFamily: "monospace" }}>{s.lat.toFixed(5)}, {s.lng.toFixed(5)}</div>
                            </div>
                            <button className="btn-d" style={{ padding: "3px 8px", fontSize: 10 }} onClick={() => removeStop(i)}>✕</button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn-p" onClick={saveRoute}>
                      💾 {editingRoute ? "Update Route" : "Save Route"} → Notify Driver
                    </button>
                    <button className="btn-ghost" onClick={() => { setShowRouteBuilder(false); setStops([]); setEditingRoute(null); setClickMode(false); }}>Cancel</button>
                  </div>
                </div>
              )}

              {routes.length === 0 && !showRouteBuilder
                ? <div className="empty"><div>🗺</div>No routes yet. Click "+ New Route" to build one.</div>
                : filteredRoutes.length === 0 && routeSearch
                ? <div className="empty"><div>🔍</div>No routes match "{routeSearch}". Try a different search.</div>
                : <div className="route-cards">
                    {filteredRoutes.map(r => (
                      <div key={r.id} className="rc">
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <div>
                            <div className="rc-name">{r.name}</div>
                            <div className="rc-path">{r.startStop} → {r.endStop}</div>
                          </div>
                          <span className="badge bo"><span className="bdot"/>{r.stopCount} stops</span>
                        </div>
                        <div className="rc-tags">
                          {r.assignedBus    && <span className="rc-tag">🚌 {r.assignedBus}</span>}
                          {r.assignedDriver && <span className="rc-tag">👤 {r.assignedDriver}</span>}
                        </div>
                        {r.stops?.slice(0, 3).map((s, i) => (
                          <div key={i} className="rc-stop">
                            <div className={`rc-dot ${i === 0 ? "s" : i === r.stops.length - 1 ? "e" : ""}`}/>
                            {s.name}
                          </div>
                        ))}
                        {r.stops?.length > 3 && <div className="rc-stop" style={{ color: "var(--or)" }}>+{r.stops.length - 3} more stops</div>}
                        <div className="rc-acts">
                          <button className="btn-s" onClick={() => startEditRoute(r)}>✏️ Edit</button>
                          <button className="btn-s" onClick={async () => {
                            const busId = BUS_LABEL_TO_ID[r.assignedBus] || "";
                            if (busId) { await writeDriverAssignment(busId, r.assignedBus, r, r.assignedDriver); showToast(`✅ Re-synced to ${r.assignedBus} driver!`); }
                            else showToast("⚠️ No bus assigned to this route.");
                          }}>📡 Re-sync</button>
                          <button className="btn-d" onClick={() => deleteRoute(r.id)}>🗑</button>
                        </div>
                      </div>
                    ))}
                  </div>
              }
            </>)}

            {/* ══ BUS MANAGEMENT ══ */}
            {activeNav === "buses" && (<>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div className="sec-t" style={{ margin: 0 }}>Fleet ({buses.length})</div>
                <button className="btn-p" onClick={() => { setShowBusForm(v => !v); setBusForm({ name: "", number: "", capacity: "", assignedRoute: "", assignedDriver: "" }); setEditingBus(null); }}>
                  {showBusForm ? "✕ Cancel" : "+ Add Bus"}
                </button>
              </div>
              {showBusForm && (
                <div className="form-box">
                  <div className="form-title">{editingBus ? "Edit Bus" : "Register New Bus"}</div>
                  {busForm.assignedRoute && busForm.assignedDriver && <div className="assign-banner">✅ Assignment will sync to driver dashboard instantly</div>}
                  <div className="fg4">
                    <div><span className="flabel">Bus Name</span><input className="inp" placeholder="Bus 01" value={busForm.name} onChange={e => setBusForm(p => ({ ...p, name: e.target.value }))}/></div>
                    <div><span className="flabel">Reg. Number</span><input className="inp" placeholder="TN33 AB 1234" value={busForm.number} onChange={e => setBusForm(p => ({ ...p, number: e.target.value }))}/></div>
                    <div><span className="flabel">Capacity</span><input className="inp" placeholder="52" value={busForm.capacity} onChange={e => setBusForm(p => ({ ...p, capacity: e.target.value }))}/></div>
                    <div>
                      <span className="flabel">Assign Route</span>
                      <select className="sel" value={busForm.assignedRoute || ""} onChange={e => setBusForm(p => ({ ...p, assignedRoute: e.target.value }))}>
                        <option value="">— None —</option>
                        {routes.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div style={{ marginBottom: 13 }}>
                    <span className="flabel">Assign Driver</span>
                    <select className="sel" value={busForm.assignedDriver || ""} onChange={e => setBusForm(p => ({ ...p, assignedDriver: e.target.value }))}>
                      <option value="">— None —</option>
                      {drivers.map(d => <option key={d.id} value={d.name}>{d.name} ({d.status})</option>)}
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn-p" onClick={saveBus}>💾 {editingBus ? "Update" : "Save"} → Sync Driver</button>
                    <button className="btn-ghost" onClick={() => setShowBusForm(false)}>Cancel</button>
                  </div>
                </div>
              )}
              {buses.length === 0 && !showBusForm
                ? <div className="empty"><div>🚌</div>No buses registered.</div>
                : <div className="bus-cards">
                    {buses.map((bus, i) => {
                      const busId = BUS_LABEL_TO_ID[bus.name] || `bus${i + 1}`;
                      const live  = busPositions[busId];
                      return (
                        <div key={bus.id} className="bc">
                          <div className="bc-head">
                            <div className="bc-ic">🚌</div>
                            <div>
                              <div className="bc-name">{bus.name}</div>
                              <div className="bc-num">{bus.number || "No reg."} · {bus.capacity || "?"} seats</div>
                            </div>
                            <span className={`badge ${live ? "bg" : "br"}`} style={{ marginLeft: "auto" }}>
                              <span className="bdot"/>{live ? "Live" : "Offline"}
                            </span>
                          </div>
                          <div className="bc-info">
                            <div>🗺 <b style={{ color: bus.assignedRoute ? "rgba(255,255,255,0.8)" : "var(--muted)" }}>{bus.assignedRoute || "No route"}</b></div>
                            <div>👤 <b style={{ color: bus.assignedDriver ? "rgba(255,255,255,0.8)" : "var(--muted)" }}>{bus.assignedDriver || "No driver"}</b></div>
                            {live && <div style={{ fontFamily: "monospace", fontSize: 10 }}>📍 {live.position[0].toFixed(5)}, {live.position[1].toFixed(5)}</div>}
                            {live && <div style={{ fontSize: 10, color: "var(--green)" }}>🚀 {live.speed} km/h · {live.passengers} pax</div>}
                          </div>
                          <div className="bc-acts">
                            <button className="btn-s" onClick={() => startEditBus(bus)}>✏️ Edit</button>
                            <button className="btn-d" onClick={() => deleteBus(bus.id)}>🗑</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
              }
            </>)}

            {/* ══ DRIVERS ══ */}
            {activeNav === "drivers" && (<>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div className="sec-t" style={{ margin: 0 }}>Drivers ({drivers.length})</div>
                <button className="btn-p" onClick={() => setShowAddDriver(v => !v)}>
                  {showAddDriver ? "✕ Cancel" : "+ Add Driver"}
                </button>
              </div>
              {showAddDriver && (
                <div className="form-box">
                  <div className="form-title">New Driver</div>
                  <div className="fg3">
                    <div>
                      <span className="flabel">Full Name</span>
                      <input className="inp" placeholder="Driver name" value={newDriver.name} onChange={e => setNewDriver(p => ({ ...p, name: e.target.value }))}/>
                    </div>
                    <div>
                      <span className="flabel">Phone</span>
                      <input className="inp" placeholder="+91 98000 00000" value={newDriver.phone} onChange={e => setNewDriver(p => ({ ...p, phone: e.target.value }))}/>
                    </div>
                    <div>
                      <span className="flabel">Assign Bus</span>
                      <select className="sel" value={newDriver.busId} onChange={e => setNewDriver(p => ({ ...p, busId: e.target.value }))}>
                        <option value="">— Select Bus —</option>
                        {ALL_BUS_IDS.map((b, i) => <option key={b} value={b}>Bus 0{i + 1}</option>)}
                      </select>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="btn-p" onClick={addDriver}>Save Driver</button>
                    <button className="btn-ghost" onClick={() => setShowAddDriver(false)}>Cancel</button>
                  </div>
                </div>
              )}
              <div className="dr-grid">
                {drivers.map(d => {
                  const live = d.busId ? busPositions[d.busId] : null;
                  return (
                    <div key={d.id} className="dr">
                      <div className="dr-av">👤</div>
                      <div style={{ flex: 1 }}>
                        <div className="dr-name">{d.name}</div>
                        <div className="dr-meta">📞 {d.phone || "—"} · 🚌 {d.busLabel || BUS_IDS_TO_LABEL[d.busId] || "Unassigned"}</div>
                        <span className={`badge ${d.status === "online" || live ? "bg" : "br"}`}>
                          <span className="bdot"/>{d.status === "online" || live ? "online" : "offline"}
                        </span>
                        {live && <div style={{ fontSize: 10, color: "var(--green)", marginTop: 4 }}>📡 {live.speed} km/h · {live.passengers} pax</div>}
                        <div className="dr-acts">
                          <button className="btn-s" onClick={() => assignRouteToDriver(d)}>📡 Sync Route</button>
                          <button className="btn-d" onClick={() => { remove(ref(database, `drivers/${d.id}`)); showToast("Driver removed."); }}>Remove</button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>)}

            {/* ══ TRIP HISTORY ══ */}
            {activeNav === "history" && (<>
              <div className="fps">
                {["all", "ongoing", "completed"].map(f => (
                  <button key={f} className={`fp ${tripFilter === f ? "active" : ""}`} onClick={() => setTripFilter(f)}>
                    {f === "all" ? "All" : f === "ongoing" ? "● Live" : "✓ Done"}
                    <span style={{ marginLeft: 4, opacity: .6 }}>
                      ({f === "all" ? trips.length : trips.filter(t => t.status === f).length})
                    </span>
                  </button>
                ))}
              </div>
              <div className="panel">
                <div className="ph">
                  <div className="ph-l"><div className="ph-ic">📋</div><div><div className="ph-t">Real Trip Logs</div><div className="ph-s">{filteredTrips.length} trips from Firebase</div></div></div>
                </div>
                {filteredTrips.length === 0
                  ? <div className="empty"><div>📋</div>No trips recorded yet.</div>
                  : <table className="tbl">
                      <thead><tr><th>Bus</th><th>Route</th><th>Driver</th><th>Date</th><th>Start</th><th>End</th><th>Status</th></tr></thead>
                      <tbody>
                        {filteredTrips.map(t => (
                          <tr key={t.id}>
                            <td><b style={{ color: "#fff" }}>{t.busLabel || t.bus || "—"}</b></td>
                            <td>{t.routeName || t.route || "—"}</td>
                            <td>{t.driverName || t.driver || "—"}</td>
                            <td style={{ fontSize: 11, color: "var(--muted)" }}>{t.dateFmt}</td>
                            <td style={{ fontFamily: "monospace", fontSize: 11 }}>{t.startFmt}</td>
                            <td style={{ fontFamily: "monospace", fontSize: 11, color: t.endFmt !== "—" ? "inherit" : "var(--muted)" }}>{t.endFmt}</td>
                            <td><span className={`badge ${t.status === "ongoing" ? "bg" : "bb"}`}><span className="bdot"/>{t.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                }
              </div>
            </>)}

            {/* ══ NOTIFICATIONS ══ */}
            {activeNav === "notifs" && (<>
              <div className="notif-composer">
                <div className="form-title" style={{ marginBottom: 12 }}>📢 Send Notification</div>
                <div style={{ marginBottom: 10 }}>
                  <span className="flabel">Send To</span>
                  <div className="notif-target-row">
                    <button className={`ntarget ${notifTarget === "all" ? "active" : ""}`} onClick={() => setNotifTarget("all")}>
                      📢 All Drivers & Users
                    </button>
                    {ALL_BUS_IDS.map((b, i) => (
                      <button key={b} className={`ntarget ${notifTarget === b ? "active" : ""}`} onClick={() => setNotifTarget(b)}>
                        🚌 Bus 0{i + 1}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <span className="flabel">Message</span>
                  <textarea className="inp" placeholder="Type your message to driver/users..." value={notifMsg} onChange={e => setNotifMsg(e.target.value)}/>
                </div>
                <button className="btn-p" onClick={sendNotification}>
                  📢 Send {notifTarget === "all" ? "to Everyone" : `to ${BUS_IDS_TO_LABEL[notifTarget] || notifTarget}`}
                </button>
              </div>

              <div style={{ marginBottom: 12 }}>
                <div className="sec-t">Sent Notifications ({sentNotifs.length})</div>
                {sentNotifs.length === 0
                  ? <div className="empty"><div>📭</div>No notifications sent yet.</div>
                  : <div className="notif-log">
                      {sentNotifs.map(n => (
                        <div key={n.id} className="nlog-item">
                          <div className="nlog-msg">{n.message}</div>
                          <div className="nlog-meta">
                            <span>📡 {n.target === "all" ? "Everyone" : BUS_IDS_TO_LABEL[n.target] || n.target}</span>
                            <span>🕐 {n.time}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                }
              </div>
            </>)}

          </div>
        </main>
      </div>
    </>
  );
}