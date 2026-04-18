/* eslint-disable */
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { database } from "../firebase";
import { ref, set, onValue, push } from "firebase/database";

function interpolate(from, to, t) {
  return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
}
function haversine(a, b) {
  const R = 6371, dLat = (b[0]-a[0])*Math.PI/180, dLng = (b[1]-a[1])*Math.PI/180;
  const x = Math.sin(dLat/2)**2 + Math.cos(a[0]*Math.PI/180)*Math.cos(b[0]*Math.PI/180)*Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1-x));
}

const DEFAULT_STOPS = [
  { name: "Gandhipuram Bus Stand", lat: 11.0168, lng: 76.9558 },
  { name: "Town Hall",             lat: 11.0130, lng: 76.9620 },
  { name: "RS Puram",              lat: 10.9969, lng: 76.9532 },
  { name: "Peelamedu",             lat: 11.0220, lng: 77.0169 },
  { name: "Hopes College",         lat: 11.0165, lng: 77.0009 },
  { name: "Singanallur",           lat: 11.0021, lng: 77.0291 },
];

export default function DriverDashboard() {
  const navigate = useNavigate();
  const busId      = localStorage.getItem("driverBusId")    || "bus1";
  const busLabel   = localStorage.getItem("driverBusLabel") || "Bus 01";
  const driverName = localStorage.getItem("driverName")     || "Driver";

  const [gpsRunning,     setGpsRunning]     = useState(false);
  const [location,       setLocation]       = useState(null);
  const [speed,          setSpeed]          = useState(0);
  const [fakeDistance,   setFakeDistance]   = useState(0);
  const [currentStopIdx, setCurrentStopIdx] = useState(0);
  const [tripActive,     setTripActive]     = useState(false);
  const [tripStartTime,  setTripStartTime]  = useState(null);
  const [elapsed,        setElapsed]        = useState(0);
  const [tripId,         setTripId]         = useState(null);
  const [assignedRoute,  setAssignedRoute]  = useState(null);
  const [stops,          setStops]          = useState([]);
  const [passengers,     setPassengers]     = useState(0);
  const [notifications,  setNotifications]  = useState([]);
  const [unreadCount,    setUnreadCount]    = useState(0);
  const [showNotifs,     setShowNotifs]     = useState(false);
  const [tab,            setTab]            = useState("home");
  const [debugLog,       setDebugLog]       = useState([]);
  const [showDebug,      setShowDebug]      = useState(false);

  const simIntervalRef = useRef(null);
  const simStateRef    = useRef({ segmentIdx: 0, t: 0, forward: true });
  const passengersRef  = useRef(0);
  const tripActiveRef  = useRef(false);
  const stopsRef       = useRef([]);

  const log = (msg) => {
    console.log("[Driver]", msg);
    setDebugLog(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 29)]);
  };

  useEffect(() => { passengersRef.current = passengers; }, [passengers]);
  useEffect(() => { tripActiveRef.current = tripActive; }, [tripActive]);
  useEffect(() => { stopsRef.current      = stops;      }, [stops]);

  useEffect(() => {
    log(`Init → busId=${busId} | ${busLabel} | ${driverName}`);
    const unsub1 = onValue(ref(database, `driverAssignments/${busId}`), snap => {
      const data = snap.val();
      if (data && (data.routeName || data.name)) {
        log(`✅ Route: ${data.routeName || data.name}`);
        setAssignedRoute(data);
        const s = Array.isArray(data.stops) && data.stops.length >= 2 ? data.stops : DEFAULT_STOPS;
        setStops(s);
      } else {
        setStops(DEFAULT_STOPS);
      }
    });
    const unsub2 = onValue(ref(database, "routesV2"), snap => {
      const data = snap.val();
      if (!data) return;
      const all = Object.entries(data).map(([id, v]) => ({ id, ...v }));
      const found = all.find(r => r.assignedBus === busLabel) || all.find(r => r.assignedDriver === driverName);
      if (found) {
        log(`🔄 Route: ${found.name}`);
        setAssignedRoute(prev => prev || { ...found, routeName: found.name });
        const s = Array.isArray(found.stops) && found.stops.length >= 2 ? found.stops : DEFAULT_STOPS;
        setStops(prev => prev.length > 0 ? prev : s);
      }
    });
    const unsub3 = onValue(ref(database, `notifications/${busId}`), snap => {
      const data = snap.val();
      if (data) {
        const list = Object.entries(data).map(([id, v]) => ({ id, ...v })).sort((a, b) => new Date(b.sentAt||0) - new Date(a.sentAt||0));
        setNotifications(list);
        setUnreadCount(list.filter(n => !n.read).length);
      }
    });
    return () => { unsub1(); unsub2(); unsub3(); };
  }, [busId, busLabel, driverName]);

  useEffect(() => {
    let interval;
    if (tripActive && tripStartTime) interval = setInterval(() => setElapsed(Math.floor((Date.now() - tripStartTime) / 1000)), 1000);
    return () => clearInterval(interval);
  }, [tripActive, tripStartTime]);

  const startFakeGPS = () => {
    const routeStops = stopsRef.current.length >= 2 ? stopsRef.current : DEFAULT_STOPS;
    log(`🟢 Fake GPS → ${routeStops.length} stops`);
    simStateRef.current = { segmentIdx: 0, t: 0, forward: true, dwellTicks: 0 };
    setCurrentStopIdx(0);
    setFakeDistance(0);
  
    const TICK_MS    = 3000;  // update every 3 seconds
    const STEP       = 0.004; // fraction of segment per tick → ~250 ticks/segment ≈ ~12 min between stops
    const DWELL_TICKS = 5;    // pause at each stop for 5 ticks = 15 seconds
  
    simIntervalRef.current = setInterval(() => {
      const sim   = simStateRef.current;
      const stops = stopsRef.current.length >= 2 ? stopsRef.current : DEFAULT_STOPS;
      const total = stops.length;
  
      // ── Dwell at stop ──────────────────────────────────────────────────
      if (sim.dwellTicks > 0) {
        sim.dwellTicks--;
        setSpeed(0);
        const cur = stops[sim.segmentIdx];
        set(ref(database, `buses/${busId}`), {
          lat: cur.lat,
  lng: cur.lng,
distanceToNext: 0,
nextStop: stops[sim.segmentIdx]?.name || "Stop",speed: 0,
          busLabel, driverName,
          passengers: passengersRef.current,
          tripActive: tripActiveRef.current,
          updatedAt: Date.now(),
        }).catch(e => log(`❌ ${e.message}`));
        return;
      }
  
      const fromIdx = sim.segmentIdx;
      const toIdx   = sim.forward ? fromIdx + 1 : fromIdx - 1;
  
      if (toIdx < 0 || toIdx >= total) {
        sim.forward = !sim.forward;
        sim.t = 0;
        sim.dwellTicks = DWELL_TICKS;
        return;
      }
  
      const from = [stops[fromIdx].lat, stops[fromIdx].lng];
      const to   = [stops[toIdx].lat,   stops[toIdx].lng];
      sim.t = Math.min(sim.t + STEP + (Math.random() * 0.001 - 0.0005), 1);
  
      const pos       = interpolate(from, to, sim.t);
      const fakeSpeed = Math.round(Math.max(20, Math.min(35, 27 + Math.sin(Date.now()/8000)*6 + Math.random()*3)));
      const segDist   = haversine(from, to);
  
      setLocation({ lat: pos[0], lng: pos[1] });
      setSpeed(fakeSpeed);
      setFakeDistance(prev => parseFloat((prev + segDist * STEP).toFixed(3)));
  
      set(ref(database, `buses/${busId}`), {
        busLabel,
        speed: fakeSpeed,
        passengers: passengersRef.current,
      
        lat: pos[0],              // ✅ match UserDashboard
        lng: pos[1],
      
        distanceToNext: haversine(
          [pos[0], pos[1]],
          [stops[toIdx].lat, stops[toIdx].lng]
        ),                        // ✅ required for ETA
      
        nextStop: stops[toIdx]?.name || "Unknown", // ✅ required
      
        updatedAt: Date.now(),
      });
  
      if (sim.t >= 1) {
        sim.segmentIdx = toIdx;
        sim.t = 0;
        sim.dwellTicks = DWELL_TICKS;
        setCurrentStopIdx(toIdx);
        log(`📍 Arrived: ${stops[toIdx]?.name || `Stop ${toIdx}`} — dwelling ${DWELL_TICKS * TICK_MS / 1000}s`);
        setPassengers(prev => Math.max(0, Math.min(60, prev + Math.floor(Math.random()*5) - 2)));
      }
    }, TICK_MS);
    setGpsRunning(true);
  };

  const stopFakeGPS = () => {
    if (simIntervalRef.current) { clearInterval(simIntervalRef.current); simIntervalRef.current = null; }
    setGpsRunning(false); setSpeed(0);
    log("🔴 GPS stopped");
  };

  const startTrip = () => {
    if (!gpsRunning) startFakeGPS();
    const now = Date.now();
    setTripActive(true); setTripStartTime(now); setCurrentStopIdx(0);
    const routeName = assignedRoute?.routeName || assignedRoute?.name || "Demo Route";
    const newRef = push(ref(database, "tripHistory"), { busId, busLabel, driverName, routeName, startTime: new Date(now).toISOString(), status: "ongoing" });
    setTripId(newRef.key);
    set(ref(database, `trips/${busId}/current`), { busId, busLabel, driverName, routeName, startTime: new Date(now).toISOString(), status: "ongoing" });
    log(`🚌 Trip started`);
  };

  const endTrip = () => {
    stopFakeGPS(); setTripActive(false); setElapsed(0);
    const routeName = assignedRoute?.routeName || assignedRoute?.name || "Demo Route";
    const endTime   = new Date().toISOString();
    set(ref(database, `trips/${busId}/current`), { busId, busLabel, driverName, routeName, endTime, status: "completed" });
    if (tripId) { set(ref(database, `tripHistory/${tripId}/status`), "completed"); set(ref(database, `tripHistory/${tripId}/endTime`), endTime); }
    log("✅ Trip ended");
  };

  const handleLogout = () => { stopFakeGPS(); localStorage.clear(); navigate("/login"); };
  const formatTime = (s) => { const h=Math.floor(s/3600),m=Math.floor((s%3600)/60),sec=s%60; return h>0?`${h}h ${m}m`:`${m}m ${sec}s`; };
  const routeName   = assignedRoute?.routeName || assignedRoute?.name || null;
  const activeStops = stopsRef.current.length >= 2 ? stopsRef.current : DEFAULT_STOPS;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);--green:#44cc88;--red:#ff5c5c;--blue:#5b9cf6;--bg:#0a0a0f;--sur:rgba(255,255,255,0.03);--bdr:rgba(255,255,255,0.07);--muted:rgba(255,255,255,0.32)}
        body{background:var(--bg);font-family:'DM Sans',sans-serif}
        .dd{min-height:100vh;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto}
        .dd-grid{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.03) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none}
        @keyframes gm{100%{transform:translateY(60px)}}
        .orb{position:fixed;border-radius:50%;filter:blur(100px);pointer-events:none;z-index:0}
        .orb1{width:400px;height:400px;background:rgba(255,110,26,0.1);top:-100px;left:-100px}
        .orb2{width:300px;height:300px;background:rgba(68,204,136,0.06);bottom:-80px;right:-80px}
        .hdr{position:sticky;top:0;z-index:20;background:rgba(8,8,14,0.97);backdrop-filter:blur(16px);border-bottom:1px solid var(--bdr);padding:13px 16px;display:flex;align-items:center;justify-content:space-between}
        .hdr-l{display:flex;align-items:center;gap:10px}
        .av{width:36px;height:36px;background:linear-gradient(135deg,var(--or),var(--or2));border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 4px 12px rgba(255,100,30,0.4)}
        .dn{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff}
        .db{font-size:10px;color:var(--muted)}
        .hdr-r{display:flex;align-items:center;gap:7px}
        .nb{position:relative;width:34px;height:34px;background:var(--sur);border:1px solid var(--bdr);border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:15px}
        .nbc{position:absolute;top:-4px;right:-4px;width:15px;height:15px;background:var(--red);border-radius:50%;font-size:8px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
        .out{padding:6px 11px;background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.15);border-radius:7px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:rgba(255,100,100,0.7);cursor:pointer}
        .cnt{flex:1;padding:14px 14px 86px;position:relative;z-index:1;overflow-y:auto}
        .fake-banner{background:rgba(91,156,246,0.08);border:1px solid rgba(91,156,246,0.2);border-radius:10px;padding:8px 13px;margin-bottom:12px;font-size:11px;color:rgba(91,156,246,0.8);display:flex;align-items:center;gap:7px}
        .fake-dot{width:6px;height:6px;border-radius:50%;background:#5b9cf6;animation:lp 1s ease-in-out infinite;flex-shrink:0}
        @keyframes lp{0%,100%{opacity:1}50%{opacity:.3}}
        .rc{border-radius:14px;padding:14px 15px;margin-bottom:13px}
        .rc.assigned{background:rgba(68,204,136,0.07);border:1px solid rgba(68,204,136,0.22)}
        .rc.none{background:rgba(255,140,50,0.05);border:1px dashed rgba(255,140,50,0.2);text-align:center;padding:20px}
        .rc-top{display:flex;align-items:center;gap:8px;margin-bottom:8px}
        .rc-ic{width:28px;height:28px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:13px;background:rgba(68,204,136,0.15)}
        .rc-lbl{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:.07em}
        .rc-name{font-family:'Syne',sans-serif;font-size:17px;font-weight:800;color:#fff;margin-bottom:7px}
        .rc-tags{display:flex;gap:6px;flex-wrap:wrap}
        .rc-tag{font-size:11px;color:rgba(255,255,255,0.45);background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:100px;padding:3px 9px}
        .gps-card{background:var(--sur);border:1px solid var(--bdr);border-radius:17px;padding:18px;margin-bottom:13px;text-align:center}
        .gps-ring{width:96px;height:96px;border-radius:50%;margin:0 auto 13px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:transform .15s;position:relative}
        .gps-ring.off{background:rgba(255,255,255,0.04);border:2px solid rgba(255,255,255,0.1)}
        .gps-ring.on{background:rgba(68,204,136,0.1);border:2px solid rgba(68,204,136,0.35);box-shadow:0 0 0 8px rgba(68,204,136,0.06)}
        .gps-ring.on::before{content:'';position:absolute;inset:-8px;border-radius:50%;border:1px solid rgba(68,204,136,0.2);animation:gr 2s ease-out infinite}
        @keyframes gr{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.2)}}
        .gps-ring:hover{transform:scale(1.04)}
        .gps-ic{font-size:36px}
        .gps-st{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff;margin-bottom:2px}
        .gps-hint{font-size:11px;color:var(--muted)}
        .gps-path{font-family:monospace;font-size:10px;color:rgba(255,140,50,0.6);margin-top:5px}
        .gps-coord{font-family:monospace;font-size:10px;color:rgba(255,140,50,0.7);margin-top:7px;padding:5px 10px;background:rgba(255,140,50,0.06);border-radius:7px;display:inline-block}
        .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:13px}
        .sc{background:var(--sur);border:1px solid var(--bdr);border-radius:12px;padding:12px 8px;text-align:center}
        .sc-v{font-family:'Syne',sans-serif;font-size:20px;font-weight:800;color:#fff;line-height:1;margin-bottom:3px}
        .sc-v.g{color:var(--green)}.sc-v.o{color:var(--or)}.sc-v.b{color:var(--blue)}
        .sc-l{font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
        .tc{background:var(--sur);border:1px solid var(--bdr);border-radius:17px;padding:16px;margin-bottom:13px}
        .tc-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:11px}
        .tc-t{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff}
        .tc-tm{font-family:'Syne',sans-serif;font-size:11px;color:var(--green);background:rgba(68,204,136,0.1);border:1px solid rgba(68,204,136,0.2);border-radius:100px;padding:3px 9px}
        .tri{background:rgba(255,140,50,0.06);border:1px solid rgba(255,140,50,0.14);border-radius:8px;padding:8px 11px;font-size:12px;color:rgba(255,255,255,0.65);margin-bottom:10px}
        .tbtn{width:100%;padding:13px;border:none;border-radius:10px;font-family:'Syne',sans-serif;font-size:14px;font-weight:700;cursor:pointer;transition:transform .15s;display:flex;align-items:center;justify-content:center;gap:8px}
        .tbtn.s{background:linear-gradient(135deg,var(--green),#2eaa66);color:#fff;box-shadow:0 5px 18px rgba(68,204,136,0.3)}
        .tbtn.e{background:linear-gradient(135deg,var(--red),#cc3333);color:#fff;box-shadow:0 5px 18px rgba(255,92,92,0.3)}
        .tbtn:hover{transform:translateY(-1px)}
        .px{background:var(--sur);border:1px solid var(--bdr);border-radius:17px;padding:16px;margin-bottom:13px}
        .px-t{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:12px}
        .px-c{display:flex;align-items:center;justify-content:center;gap:16px}
        .px-b{width:44px;height:44px;border-radius:11px;border:none;font-size:22px;cursor:pointer;transition:transform .15s;display:flex;align-items:center;justify-content:center}
        .px-b.m{background:rgba(255,92,92,0.12);color:var(--red);border:1px solid rgba(255,92,92,0.2)}
        .px-b.p{background:rgba(68,204,136,0.12);color:var(--green);border:1px solid rgba(68,204,136,0.2)}
        .px-b:hover{transform:scale(1.08)}
        .px-n{font-family:'Syne',sans-serif;font-size:38px;font-weight:800;color:#fff;min-width:65px;text-align:center;line-height:1}
        .px-l{font-size:10px;color:var(--muted);text-align:center;margin-top:4px;text-transform:uppercase;letter-spacing:.06em}
        .stop-prog{background:var(--sur);border:1px solid var(--bdr);border-radius:17px;padding:16px;margin-bottom:13px}
        .sp-t{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:12px}
        .sp-list{display:flex;flex-direction:column}
        .sp-item{display:flex;align-items:center;gap:10px;padding:7px 0;position:relative}
        .sp-item:not(:last-child)::after{content:'';position:absolute;left:9px;top:26px;width:2px;height:calc(100% - 4px);background:rgba(255,255,255,0.07)}
        .sp-dot{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:8px;font-weight:800;flex-shrink:0;z-index:1;font-family:'Syne',sans-serif}
        .sp-dot.done{background:var(--green);color:#fff}
        .sp-dot.cur{background:var(--or);color:#fff;animation:pulse 1.5s ease-in-out infinite}
        @keyframes pulse{0%,100%{box-shadow:0 0 0 3px rgba(255,140,50,0.2)}50%{box-shadow:0 0 0 6px rgba(255,140,50,0.06)}}
        .sp-dot.up{background:rgba(255,255,255,0.07);color:var(--muted);border:1px solid var(--bdr)}
        .sp-name{font-size:12px}
        .sp-name.done{color:var(--muted);text-decoration:line-through}
        .sp-name.cur{color:#fff;font-weight:700}
        .sp-name.up{color:var(--muted)}
        .dbg{background:rgba(8,8,20,0.98);border:1px solid rgba(91,156,246,0.3);border-radius:14px;padding:14px;margin-bottom:13px}
        .dbg-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}
        .dbg-title{font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:var(--blue)}
        .dbg-log{font-family:monospace;font-size:10px;color:rgba(255,255,255,0.5);line-height:1.7;max-height:160px;overflow-y:auto}
        .dbg-log div{border-bottom:1px solid rgba(255,255,255,0.04);padding:2px 0}
        .dbg-log div:first-child{color:rgba(255,255,255,0.85)}
        .strow{display:flex;align-items:center;justify-content:space-between;background:var(--sur);border:1px solid var(--bdr);border-radius:10px;padding:12px 14px;margin-bottom:9px}
        .stl{display:flex;align-items:center;gap:8px;font-size:12px;color:var(--muted)}
        .stv{font-family:'Syne',sans-serif;font-size:12px;font-weight:700}
        .np{position:fixed;top:64px;right:12px;width:290px;background:rgba(14,14,22,0.98);border:1px solid var(--bdr);border-radius:14px;z-index:50;box-shadow:0 16px 48px rgba(0,0,0,0.6);backdrop-filter:blur(20px);max-height:65vh;overflow-y:auto;animation:npin .2s ease}
        @keyframes npin{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
        .np-h{padding:12px 14px;border-bottom:1px solid var(--bdr);font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;background:rgba(14,14,22,0.98)}
        .np-x{background:none;border:none;color:var(--muted);cursor:pointer;font-size:16px}
        .np-item{padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.04);display:flex;gap:8px}
        .np-msg{font-size:12px;color:rgba(255,255,255,0.7);line-height:1.5}
        .np-time{font-size:10px;color:var(--muted);margin-top:2px}
        .np-empty{padding:20px;text-align:center;color:var(--muted);font-size:12px}
        .bnav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:rgba(8,8,14,0.97);border-top:1px solid var(--bdr);display:flex;z-index:20}
        .bni{flex:1;padding:10px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;border:none;background:transparent}
        .bni-ic{font-size:18px;transition:transform .2s}
        .bni-l{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em}
        .bni.active .bni-ic{transform:scale(1.12)}
        .bni.active .bni-l{color:var(--or)}
        .sec-t{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:10px}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:3px}
      `}</style>

      <div className="dd">
        <div className="dd-grid"/>
        <div className="orb orb1"/><div className="orb orb2"/>

        <header className="hdr">
          <div className="hdr-l">
            <div className="av">🚌</div>
            <div><div className="dn">{driverName}</div><div className="db">{busLabel} · Driver</div></div>
          </div>
          <div className="hdr-r">
            <div className="nb" onClick={() => setShowNotifs(v => !v)}>
              🔔{unreadCount > 0 && <div className="nbc">{unreadCount}</div>}
            </div>
            <button className="nb" style={{fontSize:11,fontFamily:"'Syne',sans-serif",fontWeight:700,color:"rgba(255,140,50,0.7)",border:"1px solid rgba(255,140,50,0.2)",background:"rgba(255,140,50,0.08)"}} onClick={() => setShowDebug(v => !v)}>🔍</button>
            <button className="out" onClick={handleLogout}>⎋ Out</button>
          </div>
        </header>

        {showNotifs && (
          <div className="np">
            <div className="np-h">Notifications<button className="np-x" onClick={() => setShowNotifs(false)}>✕</button></div>
            {notifications.length === 0 ? <div className="np-empty">📭 No notifications</div>
              : notifications.map(n => (
                <div key={n.id} className="np-item">
                  <span style={{fontSize:16}}>📢</span>
                  <div><div className="np-msg">{n.message||"Admin message"}</div><div className="np-time">{n.time}</div></div>
                </div>
              ))}
          </div>
        )}

        <div className="cnt">
          {tab === "home" && (<>
            {gpsRunning && (
              <div className="fake-banner">
                <div className="fake-dot"/>
                <span>Simulation active · moving along {activeStops.length} stops · writing to <b>buses/{busId}</b></span>
              </div>
            )}
            {showDebug && (
              <div className="dbg">
                <div className="dbg-h"><span className="dbg-title">🔍 Debug — {busId}</span><span style={{fontSize:10,color:"var(--muted)"}}>buses/{busId}</span></div>
                <div className="dbg-log">{debugLog.length===0?<div>No logs...</div>:debugLog.map((l,i)=><div key={i}>{l}</div>)}</div>
              </div>
            )}
            {assignedRoute ? (
              <div className="rc assigned">
                <div className="rc-top"><div className="rc-ic">🗺</div><span className="rc-lbl">✅ Route Assigned</span></div>
                <div className="rc-name">{routeName}</div>
                <div className="rc-tags">
                  {assignedRoute.startStop&&<span className="rc-tag">🟢 {assignedRoute.startStop}</span>}
                  {assignedRoute.endStop&&<span className="rc-tag">🔴 {assignedRoute.endStop}</span>}
                  <span className="rc-tag">📍 {activeStops.length} stops</span>
                </div>
              </div>
            ) : (
              <div className="rc none">
                <div style={{fontSize:24,marginBottom:6}}>🗺</div>
                <div style={{fontSize:12,color:"rgba(255,255,255,0.4)",marginBottom:4}}>No route assigned</div>
                <div style={{fontSize:10,color:"rgba(255,140,50,0.4)",fontFamily:"monospace"}}>Using default Coimbatore route</div>
              </div>
            )}
            <div className="gps-card">
              <div className={`gps-ring ${gpsRunning?"on":"off"}`} onClick={gpsRunning?stopFakeGPS:startFakeGPS}>
                <span className="gps-ic">{gpsRunning?"📡":"📍"}</span>
              </div>
              <div className="gps-st">{gpsRunning?"Simulation Running":"GPS Stopped"}</div>
              <div className="gps-hint">{gpsRunning?"Bus moving along route — tap to stop":"Tap to start fake GPS movement"}</div>
              <div className="gps-path">→ Firebase: buses/{busId}</div>
              {location&&<div className="gps-coord">{location.lat.toFixed(5)}, {location.lng.toFixed(5)}</div>}
            </div>
            <div className="stats">
              <div className="sc"><div className={`sc-v ${speed>0?"g":""}`}>{speed}</div><div className="sc-l">km/h</div></div>
              <div className="sc"><div className="sc-v o">{passengers}</div><div className="sc-l">Passengers</div></div>
              <div className="sc"><div className="sc-v b">{fakeDistance.toFixed(1)}</div><div className="sc-l">km total</div></div>
            </div>
            <div className="tc">
              <div className="tc-h">
                <div className="tc-t">Trip Control</div>
                {tripActive&&<div className="tc-tm">⏱ {formatTime(elapsed)}</div>}
              </div>
              {assignedRoute&&<div className="tri">🗺 <b style={{color:"#fff"}}>{routeName}</b>{assignedRoute.startStop&&<> · {assignedRoute.startStop} → {assignedRoute.endStop}</>}</div>}
              <button className={`tbtn ${tripActive?"e":"s"}`} onClick={tripActive?endTrip:startTrip}>
                {tripActive?"🔴 End Trip":"🟢 Start Trip"}
              </button>
            </div>
            <div className="px">
              <div className="px-t">👥 Passenger Count</div>
              <div className="px-c">
                <button className="px-b m" onClick={()=>setPassengers(p=>Math.max(0,p-1))}>−</button>
                <div><div className="px-n">{passengers}</div><div className="px-l">on board</div></div>
                <button className="px-b p" onClick={()=>setPassengers(p=>p+1)}>+</button>
              </div>
            </div>
          </>)}

          {tab === "route" && (<>
            <div className="sec-t">Stop Progress</div>
            <div className="stop-prog">
              <div className="sp-t">{routeName||"Demo Route"} — {activeStops.length} stops</div>
              <div className="sp-list">
                {activeStops.map((stop,i)=>{
                  const isDone=gpsRunning&&i<currentStopIdx, isCur=gpsRunning&&i===currentStopIdx;
                  return (
                    <div key={i} className="sp-item">
                      <div className={`sp-dot ${isDone?"done":isCur?"cur":"up"}`}>{isDone?"✓":isCur?"▶":i+1}</div>
                      <span className={`sp-name ${isDone?"done":isCur?"cur":"up"}`}>{stop.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </>)}

          {tab === "status" && (<>
            <div className="sec-t">Live Status</div>
            {[
              {icon:"📡",label:"GPS Mode",     val:gpsRunning?"Simulation ✅":"Stopped",          col:gpsRunning?"var(--green)":"var(--red)"},
              {icon:"🔥",label:"Firebase Path",val:`buses/${busId}`,                               col:"rgba(255,140,50,0.7)"},
              {icon:"🚌",label:"Bus",           val:busLabel,                                      col:"#fff"},
              {icon:"👤",label:"Driver",        val:driverName,                                    col:"#fff"},
              {icon:"🗺", label:"Route",         val:routeName||"Default demo route",               col:routeName?"#fff":"var(--muted)"},
              {icon:"📌",label:"Current Stop",  val:activeStops[currentStopIdx]?.name||"—",        col:"var(--or)"},
              {icon:"🚦",label:"Trip",          val:tripActive?"Ongoing":"Not started",            col:tripActive?"var(--green)":"var(--muted)"},
              {icon:"⏱", label:"Duration",      val:tripActive?formatTime(elapsed):"—",            col:"#fff"},
              {icon:"💨",label:"Speed",         val:`${speed} km/h`,                               col:speed>0?"var(--green)":"var(--muted)"},
              {icon:"📏",label:"Distance",      val:`${fakeDistance.toFixed(2)} km`,               col:"var(--blue)"},
              {icon:"👥",label:"Passengers",    val:passengers,                                    col:"var(--or)"},
              {icon:"📌",label:"Coordinates",   val:location?`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`:"Not started",col:location?"#fff":"var(--muted)"},
            ].map((item,i)=>(
              <div key={i} className="strow">
                <div className="stl"><span style={{fontSize:16}}>{item.icon}</span>{item.label}</div>
                <span className="stv" style={{color:item.col,fontSize:item.label==="Firebase Path"?10:12}}>{String(item.val)}</span>
              </div>
            ))}
          </>)}
        </div>

        <nav className="bnav">
          {[{id:"home",icon:"🏠",label:"Home"},{id:"route",icon:"🗺",label:"Route"},{id:"status",icon:"📊",label:"Status"}].map(n=>(
            <button key={n.id} className={`bni ${tab===n.id?"active":""}`} onClick={()=>setTab(n.id)}>
              <span className="bni-ic">{n.icon}</span><span className="bni-l">{n.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}