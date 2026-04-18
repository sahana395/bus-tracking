import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { database } from "../firebase";
import { ref, set, onValue, push } from "firebase/database";

export default function DriverDashboard() {
  const navigate = useNavigate();

  // ── Read driver info from localStorage ──
  const driverName  = localStorage.getItem("driverName")    || "Driver";
  const busId       = localStorage.getItem("driverBusId")   || "bus1";
  const busLabel    = localStorage.getItem("driverBusLabel") || "Bus 01";

  // ── GPS ──
  const [gpsRunning, setGpsRunning] = useState(false);
  const [location, setLocation]     = useState(null);
  const [speed, setSpeed]           = useState(0);
  const [accuracy, setAccuracy]     = useState(null);
  const watchIdRef                  = useRef(null);

  // ── Trip ──
  const [tripActive, setTripActive]       = useState(false);
  const [tripStartTime, setTripStartTime] = useState(null);
  const [elapsed, setElapsed]             = useState(0);

  // ── Route assignment (from Firebase) ──
  const [assignedRoute, setAssignedRoute] = useState(null);
  const [stops, setStops]                 = useState([]);
  const [currentStopIdx, setCurrentStopIdx] = useState(0);

  // ── Passengers ──
  const [passengers, setPassengers] = useState(0);

  // ── Notifications ──
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount]     = useState(0);
  const [showNotifs, setShowNotifs]       = useState(false);

  // ── Tab ──
  const [tab, setTab] = useState("home");

  // ── Debug state ──
  const [debugInfo, setDebugInfo] = useState("");

  // ══════════════════════════════════════════
  // FIREBASE LISTENER — reads driverAssignments/busId
  // ══════════════════════════════════════════
  useEffect(() => {
    const path = `driverAssignments/${busId}`;
    console.log("DriverDashboard: listening to Firebase path:", path);
    console.log("busId:", busId, "| busLabel:", busLabel, "| driverName:", driverName);
    setDebugInfo(`Listening: ${path}`);

    // ✅ Primary: listen to driverAssignments/busX
    const assignRef = ref(database, path);
    const unsubAssign = onValue(assignRef, (snap) => {
      const data = snap.val();
      console.log("driverAssignments snapshot:", data);

      if (data && data.routeName) {
        console.log("✅ Route found:", data.routeName, "| Stops:", data.stops?.length);
        setAssignedRoute(data);
        setStops(Array.isArray(data.stops) ? data.stops : []);
        setDebugInfo(`Route: ${data.routeName} (${data.stops?.length || 0} stops)`);
      } else {
        console.log("⚠️ No assignment at", path, "— checking routesV2 fallback...");
        setDebugInfo(`No assignment at ${path}`);
        setAssignedRoute(null);
        setStops([]);
      }
    });

    // ✅ Fallback: also search routesV2 directly by busId or busLabel
    const routesRef = ref(database, "routesV2");
    const unsubRoutes = onValue(routesRef, (snap) => {
      const data = snap.val();
      if (!data) return;

      const allRoutes = Object.entries(data).map(([id, v]) => ({ id, ...v }));
      console.log("All routes from routesV2:", allRoutes.map(r => ({
        name: r.name,
        assignedBus: r.assignedBus,
        assignedDriver: r.assignedDriver
      })));

      // Match by busLabel OR busId OR driverName
      const found = allRoutes.find(r =>
        r.assignedBus === busLabel ||
        r.assignedBus === busId ||
        r.assignedDriver === driverName
      );

      if (found) {
        console.log("✅ Fallback route found:", found.name);
        // Only use fallback if driverAssignments didn't already set it
        setAssignedRoute(prev => prev ? prev : found);
        setStops(prev => prev.length > 0 ? prev : (Array.isArray(found.stops) ? found.stops : []));

        // Also write to driverAssignments so next time it's found directly
        set(ref(database, `driverAssignments/${busId}`), {
          busId,
          busLabel,
          driverName,
          routeId:    found.id,
          routeName:  found.name,
          startStop:  found.startStop  || (found.stops?.[0]?.name) || "",
          endStop:    found.endStop    || (found.stops?.[found.stops?.length-1]?.name) || "",
          stopCount:  found.stopCount  || found.stops?.length || 0,
          stops:      found.stops      || [],
          assignedAt: new Date().toISOString(),
        });
      }
    });

    // ✅ Notifications
    const notifRef = ref(database, `notifications/${busId}`);
    const unsubNotif = onValue(notifRef, (snap) => {
      const data = snap.val();
      if (data) {
        const list = Object.entries(data)
          .map(([id, v]) => ({ id, ...v }))
          .reverse();
        setNotifications(list);
        setUnreadCount(list.filter(n => !n.read).length);
      }
    });

    return () => {
      unsubAssign();
      unsubRoutes();
      unsubNotif();
    };
  }, [busId, busLabel, driverName]);

  // ── Trip timer ──
  useEffect(() => {
    let interval;
    if (tripActive) {
      interval = setInterval(() => {
        setElapsed(Math.floor((Date.now() - tripStartTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [tripActive, tripStartTime]);

  // ── GPS ──
  const startGPS = () => {
    if (!navigator.geolocation) { alert("GPS not supported!"); return; }
    setGpsRunning(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const spd = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 0;
        const acc = Math.round(pos.coords.accuracy);
        setLocation({ lat, lng });
        setSpeed(spd);
        setAccuracy(acc);
        set(ref(database, `buses/${busId}`), {
          latitude:    lat,
          longitude:   lng,
          speed:       spd,
          busLabel,
          driverName,
          passengers,
          tripActive,
          updatedAt:   Date.now(),
        });
      },
      (err) => console.error("GPS error:", err),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  };

  const stopGPS = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsRunning(false);
  };

  // ── Trip ──
  const startTrip = () => {
    if (!gpsRunning) startGPS();
    setTripActive(true);
    setTripStartTime(Date.now());
    setCurrentStopIdx(0);
    set(ref(database, `trips/${busId}/current`), {
      busId, busLabel, driverName,
      routeName:  assignedRoute?.routeName || assignedRoute?.name || "—",
      startTime:  new Date().toISOString(),
      status:     "ongoing",
    });
    push(ref(database, "tripHistory"), {
      busId, busLabel, driverName,
      routeName:  assignedRoute?.routeName || assignedRoute?.name || "—",
      startTime:  new Date().toISOString(),
      status:     "ongoing",
    });
  };

  const endTrip = () => {
    setTripActive(false);
    setElapsed(0);
    set(ref(database, `trips/${busId}/current`), {
      busId, busLabel, driverName,
      routeName: assignedRoute?.routeName || assignedRoute?.name || "—",
      endTime:   new Date().toISOString(),
      status:    "completed",
    });
  };

  const formatTime = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m ${s}s`;
  };

  const handleLogout = () => {
    stopGPS();
    localStorage.clear();
    navigate("/login");
  };

  const routeDisplayName = assignedRoute?.routeName || assignedRoute?.name || null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{
          --or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);
          --green:#44cc88;--red:#ff5c5c;--blue:#5b9cf6;
          --bg:#0a0a0f;--sur:rgba(255,255,255,0.03);--bdr:rgba(255,255,255,0.07);
          --muted:rgba(255,255,255,0.32);
        }
        body{background:var(--bg);font-family:'DM Sans',sans-serif}
        .dd-root{min-height:100vh;background:var(--bg);display:flex;flex-direction:column;max-width:480px;margin:0 auto;position:relative}
        .dd-grid{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.03) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none}
        @keyframes gm{100%{transform:translateY(60px)}}
        .orb{position:fixed;border-radius:50%;filter:blur(100px);pointer-events:none;z-index:0}
        .orb1{width:400px;height:400px;background:rgba(255,110,26,0.1);top:-100px;left:-100px}
        .orb2{width:300px;height:300px;background:rgba(68,204,136,0.06);bottom:-80px;right:-80px}

        /* HEADER */
        .dd-header{position:sticky;top:0;z-index:20;background:rgba(8,8,14,0.95);backdrop-filter:blur(16px);border-bottom:1px solid var(--bdr);padding:14px 18px;display:flex;align-items:center;justify-content:space-between}
        .dd-hL{display:flex;align-items:center;gap:10px}
        .dd-avatar{width:38px;height:38px;background:linear-gradient(135deg,var(--or),var(--or2));border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0;box-shadow:0 4px 12px rgba(255,100,30,0.4)}
        .dd-name{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:#fff}
        .dd-bus{font-size:11px;color:var(--muted);margin-top:1px}
        .dd-hR{display:flex;align-items:center;gap:8px}
        .notif-btn{position:relative;width:36px;height:36px;background:var(--sur);border:1px solid var(--bdr);border-radius:9px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:16px;transition:background .2s}
        .notif-btn:hover{background:rgba(255,255,255,0.06)}
        .notif-badge{position:absolute;top:-4px;right:-4px;width:16px;height:16px;background:var(--red);border-radius:50%;font-family:'Syne',sans-serif;font-size:9px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg)}
        .out-btn{padding:7px 13px;background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.15);border-radius:8px;font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:rgba(255,100,100,0.7);cursor:pointer;transition:all .2s}
        .out-btn:hover{background:rgba(255,60,60,0.15);color:#ff8080}

        /* CONTENT */
        .dd-content{flex:1;padding:16px 16px 88px;position:relative;z-index:1;overflow-y:auto}

        /* DEBUG BAR */
        .debug-bar{background:rgba(91,156,246,0.08);border:1px solid rgba(91,156,246,0.2);border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:11px;color:var(--blue);font-family:monospace;display:flex;align-items:center;gap:6px}

        /* ROUTE ASSIGNMENT CARD */
        .route-assigned{background:rgba(68,204,136,0.07);border:1px solid rgba(68,204,136,0.2);border-radius:14px;padding:14px 16px;margin-bottom:14px}
        .ra-header{display:flex;align-items:center;gap:8px;margin-bottom:8px}
        .ra-icon{width:30px;height:30px;background:rgba(68,204,136,0.15);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px}
        .ra-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff}
        .ra-sub{font-size:11px;color:var(--muted)}
        .ra-route-name{font-family:'Syne',sans-serif;font-size:16px;font-weight:800;color:var(--green);margin-bottom:6px}
        .ra-tags{display:flex;gap:6px;flex-wrap:wrap}
        .ra-tag{font-size:11px;color:rgba(255,255,255,0.5);background:rgba(255,255,255,0.04);border:1px solid var(--bdr);border-radius:100px;padding:3px 10px}

        .no-route-card{background:rgba(255,140,50,0.05);border:1px dashed rgba(255,140,50,0.2);border-radius:14px;padding:18px 16px;margin-bottom:14px;text-align:center}
        .no-route-card div{font-size:26px;margin-bottom:6px}
        .no-route-card p{font-size:12px;color:var(--muted);line-height:1.5}

        /* GPS */
        .gps-card{background:var(--sur);border:1px solid var(--bdr);border-radius:18px;padding:20px;margin-bottom:14px;text-align:center}
        .gps-ring{width:100px;height:100px;border-radius:50%;margin:0 auto 14px;display:flex;align-items:center;justify-content:center;position:relative;cursor:pointer;transition:transform .15s}
        .gps-ring:hover{transform:scale(1.04)}
        .gps-ring.off{background:rgba(255,255,255,0.04);border:2px solid rgba(255,255,255,0.1)}
        .gps-ring.on{background:rgba(68,204,136,0.1);border:2px solid rgba(68,204,136,0.35);box-shadow:0 0 0 8px rgba(68,204,136,0.06),0 0 0 16px rgba(68,204,136,0.03)}
        .gps-ring.on::before{content:'';position:absolute;inset:-8px;border-radius:50%;border:1px solid rgba(68,204,136,0.2);animation:gpsRing 2s ease-out infinite}
        @keyframes gpsRing{0%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(1.2)}}
        .gps-icon{font-size:38px}
        .gps-st{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:#fff;margin-bottom:3px}
        .gps-hint{font-size:11px;color:var(--muted)}
        .gps-coords{font-family:monospace;font-size:10px;color:rgba(255,140,50,0.7);margin-top:8px;padding:5px 10px;background:rgba(255,140,50,0.06);border-radius:7px;display:inline-block}

        /* STATS */
        .stats-row{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
        .stat-chip{background:var(--sur);border:1px solid var(--bdr);border-radius:13px;padding:13px 10px;text-align:center}
        .sc-val{font-family:'Syne',sans-serif;font-size:20px;font-weight:800;color:#fff;line-height:1;margin-bottom:3px}
        .sc-val.green{color:var(--green)}.sc-val.orange{color:var(--or)}
        .sc-lbl{font-size:9px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}

        /* TRIP CARD */
        .trip-card{background:var(--sur);border:1px solid var(--bdr);border-radius:18px;padding:18px;margin-bottom:14px}
        .tc-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
        .tc-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#fff}
        .tc-timer{font-family:'Syne',sans-serif;font-size:12px;color:var(--green);background:rgba(68,204,136,0.1);border:1px solid rgba(68,204,136,0.2);border-radius:100px;padding:3px 10px}
        .trip-route-info{margin-bottom:11px;padding:9px 12px;background:rgba(255,140,50,0.06);border:1px solid rgba(255,140,50,0.14);border-radius:9px;font-size:12px;color:rgba(255,255,255,0.7)}
        .trip-btn{width:100%;padding:13px;border:none;border-radius:11px;font-family:'Syne',sans-serif;font-size:14px;font-weight:700;cursor:pointer;transition:transform .15s,box-shadow .15s;display:flex;align-items:center;justify-content:center;gap:8px}
        .trip-btn.start{background:linear-gradient(135deg,var(--green),#2eaa66);color:#fff;box-shadow:0 6px 20px rgba(68,204,136,0.3)}
        .trip-btn.end{background:linear-gradient(135deg,var(--red),#cc3333);color:#fff;box-shadow:0 6px 20px rgba(255,92,92,0.3)}
        .trip-btn:hover{transform:translateY(-1px)}

        /* PASSENGER */
        .pax-card{background:var(--sur);border:1px solid var(--bdr);border-radius:18px;padding:18px;margin-bottom:14px}
        .pax-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:13px}
        .pax-controls{display:flex;align-items:center;justify-content:center;gap:18px}
        .pax-btn{width:46px;height:46px;border-radius:12px;border:none;font-size:22px;font-weight:700;cursor:pointer;transition:transform .15s;display:flex;align-items:center;justify-content:center}
        .pax-btn.minus{background:rgba(255,92,92,0.12);color:var(--red);border:1px solid rgba(255,92,92,0.2)}
        .pax-btn.plus{background:rgba(68,204,136,0.12);color:var(--green);border:1px solid rgba(68,204,136,0.2)}
        .pax-btn:hover{transform:scale(1.08)}
        .pax-count{font-family:'Syne',sans-serif;font-size:40px;font-weight:800;color:#fff;min-width:70px;text-align:center;line-height:1}
        .pax-label{font-size:10px;color:var(--muted);text-align:center;margin-top:5px;text-transform:uppercase;letter-spacing:.06em}

        /* ROUTE TAB */
        .route-card{background:var(--sur);border:1px solid var(--bdr);border-radius:18px;padding:18px;margin-bottom:14px}
        .route-card-title{font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:#fff;margin-bottom:13px;display:flex;align-items:center;justify-content:space-between}
        .stops-list{display:flex;flex-direction:column;gap:0}
        .stop-row{display:flex;align-items:center;gap:11px;padding:9px 0;position:relative}
        .stop-row:not(:last-child)::after{content:'';position:absolute;left:10px;top:26px;width:2px;height:calc(100% - 6px);background:rgba(255,255,255,0.07)}
        .stop-dot{width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-size:9px;font-weight:800;flex-shrink:0;z-index:1}
        .stop-dot.done{background:var(--green);color:#fff}
        .stop-dot.current{background:var(--or);color:#fff;box-shadow:0 0 0 4px rgba(255,140,50,0.2);animation:sp 1.5s ease-in-out infinite}
        @keyframes sp{0%,100%{box-shadow:0 0 0 4px rgba(255,140,50,0.2)}50%{box-shadow:0 0 0 8px rgba(255,140,50,0.07)}}
        .stop-dot.upcoming{background:rgba(255,255,255,0.07);color:var(--muted);border:1px solid var(--bdr)}
        .stop-info{flex:1}
        .stop-sname{font-size:13px;font-weight:500;color:rgba(255,255,255,0.8)}
        .stop-sname.done{color:var(--muted);text-decoration:line-through}
        .stop-sname.current{color:#fff;font-weight:700}
        .stop-coords-txt{font-size:10px;color:var(--muted);font-family:monospace;margin-top:1px}
        .next-stop-btn{padding:5px 11px;background:var(--og);border:1px solid rgba(255,140,50,0.2);border-radius:100px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:var(--or);cursor:pointer;white-space:nowrap}

        /* NOTIFICATIONS */
        .notif-panel{position:fixed;top:68px;right:12px;width:290px;background:rgba(14,14,22,0.98);border:1px solid var(--bdr);border-radius:15px;z-index:50;box-shadow:0 16px 48px rgba(0,0,0,0.6);backdrop-filter:blur(20px);animation:sd .25s ease;max-height:70vh;overflow-y:auto}
        @keyframes sd{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}}
        .np-head{padding:13px 15px;border-bottom:1px solid var(--bdr);font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:space-between;position:sticky;top:0;background:rgba(14,14,22,0.98)}
        .np-close{background:none;border:none;color:var(--muted);cursor:pointer;font-size:16px}
        .np-item{padding:11px 15px;border-bottom:1px solid rgba(255,255,255,0.04);display:flex;gap:9px;align-items:flex-start}
        .np-item:last-child{border-bottom:none}
        .np-msg{font-size:12px;color:rgba(255,255,255,0.7);line-height:1.5}
        .np-time{font-size:10px;color:var(--muted);margin-top:2px}
        .np-empty{padding:22px 15px;text-align:center;color:var(--muted);font-size:12px}

        /* STATUS TAB */
        .status-row{display:flex;align-items:center;justify-content:space-between;background:var(--sur);border:1px solid var(--bdr);border-radius:11px;padding:13px 15px;margin-bottom:10px}
        .sr-left{display:flex;align-items:center;gap:9px;font-size:13px;color:var(--muted)}
        .sr-val{font-family:'Syne',sans-serif;font-size:13px;font-weight:700}

        /* BOTTOM NAV */
        .bottom-nav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:rgba(8,8,14,0.97);border-top:1px solid var(--bdr);display:flex;z-index:20;backdrop-filter:blur(16px)}
        .bn-item{flex:1;padding:11px 6px 9px;display:flex;flex-direction:column;align-items:center;gap:3px;cursor:pointer;border:none;background:transparent;transition:all .15s}
        .bn-icon{font-size:19px;transition:transform .2s}
        .bn-lbl{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;color:var(--muted);letter-spacing:.05em;text-transform:uppercase;transition:color .2s}
        .bn-item.active .bn-icon{transform:scale(1.15)}
        .bn-item.active .bn-lbl{color:var(--or)}

        .sec-t{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:11px}
      `}</style>

      <div className="dd-root">
        <div className="dd-grid"/>
        <div className="orb orb1"/><div className="orb orb2"/>

        {/* HEADER */}
        <header className="dd-header">
          <div className="dd-hL">
            <div className="dd-avatar">🚌</div>
            <div>
              <div className="dd-name">{driverName}</div>
              <div className="dd-bus">{busLabel} · Driver</div>
            </div>
          </div>
          <div className="dd-hR">
            <div className="notif-btn" onClick={()=>setShowNotifs(v=>!v)}>
              🔔
              {unreadCount>0 && <div className="notif-badge">{unreadCount}</div>}
            </div>
            <button className="out-btn" onClick={handleLogout}>⎋ Out</button>
          </div>
        </header>

        {/* NOTIFICATIONS */}
        {showNotifs && (
          <div className="notif-panel">
            <div className="np-head">
              Notifications
              <button className="np-close" onClick={()=>setShowNotifs(false)}>✕</button>
            </div>
            {notifications.length===0
              ? <div className="np-empty">📭 No notifications</div>
              : notifications.map(n=>(
                  <div key={n.id} className="np-item">
                    <span style={{fontSize:17}}>📢</span>
                    <div>
                      <div className="np-msg">{n.message||"Message from admin"}</div>
                      <div className="np-time">{n.time||""}</div>
                    </div>
                  </div>
                ))
            }
          </div>
        )}

        {/* CONTENT */}
        <div className="dd-content">

          {/* ══ HOME TAB ══ */}
          {tab==="home" && (<>

            {/* Debug bar — shows what Firebase path is being watched */}
            <div className="debug-bar">
              🔍 {debugInfo || `Watching: driverAssignments/${busId}`}
            </div>

            {/* Route assignment status */}
            {assignedRoute ? (
              <div className="route-assigned">
                <div className="ra-header">
                  <div className="ra-icon">🗺</div>
                  <div>
                    <div className="ra-title">Assigned Route</div>
                    <div className="ra-sub">From admin dashboard</div>
                  </div>
                </div>
                <div className="ra-route-name">
                  {assignedRoute.routeName || assignedRoute.name}
                </div>
                <div className="ra-tags">
                  {(assignedRoute.startStop) && <span className="ra-tag">🟢 {assignedRoute.startStop}</span>}
                  {(assignedRoute.endStop)   && <span className="ra-tag">🔴 {assignedRoute.endStop}</span>}
                  {(assignedRoute.stopCount||stops.length) > 0 && (
                    <span className="ra-tag">📍 {assignedRoute.stopCount||stops.length} stops</span>
                  )}
                </div>
              </div>
            ) : (
              <div className="no-route-card">
                <div>🗺</div>
                <p>No route assigned yet.<br/>Admin will assign your route.<br/>
                  <span style={{color:"rgba(255,140,50,0.6)",fontSize:10}}>
                    Watching: driverAssignments/{busId}
                  </span>
                </p>
              </div>
            )}

            {/* GPS */}
            <div className="gps-card">
              <div className={`gps-ring ${gpsRunning?"on":"off"}`} onClick={gpsRunning?stopGPS:startGPS}>
                <span className="gps-icon">{gpsRunning?"📡":"📍"}</span>
              </div>
              <div className="gps-st">{gpsRunning?"GPS Active":"GPS Stopped"}</div>
              <div className="gps-hint">{gpsRunning?"Tap to stop":"Tap to broadcast location"}</div>
              {location && (
                <div className="gps-coords">
                  {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
                  {accuracy && ` · ±${accuracy}m`}
                </div>
              )}
            </div>

            {/* Stats */}
            <div className="stats-row">
              <div className="stat-chip">
                <div className={`sc-val ${speed>0?"green":""}`}>{speed}</div>
                <div className="sc-lbl">km/h</div>
              </div>
              <div className="stat-chip">
                <div className="sc-val orange">{passengers}</div>
                <div className="sc-lbl">Passengers</div>
              </div>
              <div className="stat-chip">
                <div className={`sc-val ${tripActive?"green":""}`} style={{fontSize:13,marginTop:4}}>
                  {tripActive?formatTime(elapsed):"—"}
                </div>
                <div className="sc-lbl">Trip Time</div>
              </div>
            </div>

            {/* Trip control */}
            <div className="trip-card">
              <div className="tc-head">
                <div className="tc-title">Trip Control</div>
                {tripActive && <div className="tc-timer">⏱ {formatTime(elapsed)}</div>}
              </div>
              {assignedRoute && (
                <div className="trip-route-info">
                  🗺 <b style={{color:"#fff"}}>{assignedRoute.routeName||assignedRoute.name}</b>
                  {assignedRoute.startStop && <> &nbsp;·&nbsp; {assignedRoute.startStop} → {assignedRoute.endStop}</>}
                </div>
              )}
              <button className={`trip-btn ${tripActive?"end":"start"}`} onClick={tripActive?endTrip:startTrip}>
                {tripActive?"🔴 End Trip":"🟢 Start Trip"}
              </button>
            </div>

            {/* Passenger counter */}
            <div className="pax-card">
              <div className="pax-title">👥 Passenger Count</div>
              <div className="pax-controls">
                <button className="pax-btn minus" onClick={()=>setPassengers(p=>Math.max(0,p-1))}>−</button>
                <div>
                  <div className="pax-count">{passengers}</div>
                  <div className="pax-label">on board</div>
                </div>
                <button className="pax-btn plus" onClick={()=>setPassengers(p=>p+1)}>+</button>
              </div>
            </div>
          </>)}

          {/* ══ ROUTE TAB ══ */}
          {tab==="route" && (<>
            <div className="sec-t">Assigned Route</div>
            {!assignedRoute ? (
              <div className="no-route-card">
                <div>🗺</div>
                <p>No route assigned yet.<br/>Contact your admin.<br/>
                  <span style={{color:"rgba(255,140,50,0.6)",fontSize:10}}>
                    Watching: driverAssignments/{busId}
                  </span>
                </p>
              </div>
            ) : (
              <div className="route-card">
                <div className="route-card-title">
                  <span>{assignedRoute.routeName||assignedRoute.name}</span>
                  <span style={{fontSize:11,color:"var(--muted)"}}>{stops.length} stops</span>
                </div>
                <div style={{marginBottom:13,display:"flex",gap:8,flexWrap:"wrap"}}>
                  {assignedRoute.startStop && <span style={{fontSize:11,color:"var(--muted)"}}>🟢 Start: {assignedRoute.startStop}</span>}
                  {assignedRoute.endStop   && <span style={{fontSize:11,color:"var(--muted)"}}>🔴 End: {assignedRoute.endStop}</span>}
                </div>
                {stops.length===0 ? (
                  <p style={{fontSize:12,color:"var(--muted)"}}>No stops data. Admin needs to add stops to this route.</p>
                ) : (
                  <div className="stops-list">
                    {stops.map((stop,i)=>{
                      const isDone    = tripActive && i < currentStopIdx;
                      const isCurrent = tripActive && i === currentStopIdx;
                      return (
                        <div key={i} className="stop-row">
                          <div className={`stop-dot ${isDone?"done":isCurrent?"current":"upcoming"}`}>
                            {isDone?"✓":isCurrent?"→":i+1}
                          </div>
                          <div className="stop-info">
                            <div className={`stop-sname ${isDone?"done":isCurrent?"current":""}`}>
                              {stop.name}
                            </div>
                            {stop.lat && (
                              <div className="stop-coords-txt">
                                {Number(stop.lat).toFixed(4)}, {Number(stop.lng).toFixed(4)}
                              </div>
                            )}
                          </div>
                          {isCurrent && i < stops.length-1 && (
                            <button className="next-stop-btn" onClick={()=>setCurrentStopIdx(p=>p+1)}>
                              Next →
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>)}

          {/* ══ STATUS TAB ══ */}
          {tab==="status" && (<>
            <div className="sec-t">Live Status</div>
            {[
              { icon:"📡", label:"GPS",          val:gpsRunning?"Active":"Stopped",              col:gpsRunning?"var(--green)":"var(--red)"  },
              { icon:"🚌", label:"Bus",           val:busLabel,                                   col:"#fff"                                  },
              { icon:"👤", label:"Driver",        val:driverName,                                 col:"#fff"                                  },
              { icon:"🗺",  label:"Route",         val:routeDisplayName||"Not assigned",           col:routeDisplayName?"#fff":"var(--muted)"  },
              { icon:"📍",  label:"Start → End",   val:assignedRoute?`${assignedRoute.startStop||"?"} → ${assignedRoute.endStop||"?"}`:"—", col:"var(--muted)" },
              { icon:"🚦", label:"Trip",          val:tripActive?"Ongoing":"Not started",         col:tripActive?"var(--green)":"var(--muted)" },
              { icon:"⏱",  label:"Duration",      val:tripActive?formatTime(elapsed):"—",         col:"#fff"                                  },
              { icon:"💨", label:"Speed",         val:`${speed} km/h`,                            col:speed>0?"var(--green)":"var(--muted)"   },
              { icon:"👥", label:"Passengers",    val:passengers,                                 col:"var(--or)"                             },
              { icon:"📌", label:"Location",      val:location?`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`:"No fix", col:location?"#fff":"var(--muted)" },
            ].map((item,i)=>(
              <div key={i} className="status-row">
                <div className="sr-left"><span style={{fontSize:17}}>{item.icon}</span>{item.label}</div>
                <span className="sr-val" style={{color:item.col}}>{item.val}</span>
              </div>
            ))}
          </>)}

        </div>

        {/* BOTTOM NAV */}
        <nav className="bottom-nav">
          {[
            {id:"home",   icon:"🏠", label:"Home"  },
            {id:"route",  icon:"🗺",  label:"Route" },
            {id:"status", icon:"📊", label:"Status"},
          ].map(n=>(
            <button key={n.id} className={`bn-item ${tab===n.id?"active":""}`} onClick={()=>setTab(n.id)}>
              <span className="bn-icon">{n.icon}</span>
              <span className="bn-lbl">{n.label}</span>
            </button>
          ))}
        </nav>
      </div>
    </>
  );
}