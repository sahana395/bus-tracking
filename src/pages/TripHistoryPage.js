/* eslint-disable */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser } from "react-icons/fi";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { useUser } from "../context/UserContext";

// ✅ A trip is REALLY live only if:
// 1. status === "ongoing" AND
// 2. bus updatedAt was within last 60 seconds
const isReallyLive = (trip, busPositions) => {
  if (trip.status !== "ongoing") return false;
  // Check if the bus for this trip is still transmitting
  const busEntry = Object.values(busPositions).find(b =>
    b.busLabel === trip.busLabel || b.busLabel === trip.bus
  );
  if (!busEntry) return false;
  if (!busEntry.updatedAt) return false;
  // Must have updated within 60 seconds
  return (Date.now() - busEntry.updatedAt) < 60000;
};

export default function TripHistoryPage() {
  const { t, darkMode } = useUser();

  const [trips,        setTrips]        = useState([]);
  const [busPositions, setBusPositions] = useState({});
  const [filter,       setFilter]       = useState("all");
  const [loading,      setLoading]      = useState(true);
  const [now,          setNow]          = useState(Date.now());

  // Update "now" every 10s to re-evaluate live status
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Load real trips from Firebase
    onValue(ref(database, "tripHistory"), snap => {
      setLoading(false);
      const d = snap.val();
      if (!d) { setTrips([]); return; }

      const list = Object.entries(d)
        .map(([id, v]) => ({
          id,
          bus:       v.busLabel    || v.bus    || "Unknown Bus",
          busLabel:  v.busLabel    || v.bus    || "Unknown Bus",
          route:     v.routeName   || v.route  || "Unknown Route",
          driver:    v.driverName  || v.driver || "—",
          start:     v.startTime   ? new Date(v.startTime) : null,
          end:       v.endTime     ? new Date(v.endTime)   : null,
          status:    v.status      || "completed",
          updatedAt: v.updatedAt   || 0,
        }))
        .sort((a, b) => (b.start || 0) - (a.start || 0));

      setTrips(list);
    });

    // Also listen to active trips from trips/busX/current
    ["bus1","bus2","bus3","bus4","bus5"].forEach(busId => {
      onValue(ref(database, `trips/${busId}/current`), snap => {
        const d = snap.val();
        if (d?.status === "ongoing") {
          setTrips(prev => {
            if (prev.find(t => t.id === `active_${busId}`)) return prev;
            return [{
              id:       `active_${busId}`,
              bus:      d.busLabel   || busId,
              busLabel: d.busLabel   || busId,
              route:    d.routeName  || "—",
              driver:   d.driverName || "—",
              start:    d.startTime  ? new Date(d.startTime) : null,
              end:      null,
              status:   "ongoing",
              updatedAt: d.updatedAt || 0,
            }, ...prev];
          });
        }
      });
    });

    // Listen to live bus positions to check real-time status
    ["bus1","bus2","bus3","bus4","bus5"].forEach((busId, i) => {
      onValue(ref(database, `buses/${busId}`), snap => {
        const d = snap.val();
        if (d) {
          setBusPositions(prev => ({
            ...prev,
            [busId]: {
              busLabel:  d.busLabel  || `Bus 0${i+1}`,
              tripActive: d.tripActive || false,
              updatedAt:  d.updatedAt  || 0,
              online:     d.online !== false,
            }
          }));
        }
      });
    });
  }, []);

  const fmtDate = (d) => {
    if (!d) return "—";
    const today = new Date(), y = new Date(today);
    y.setDate(y.getDate() - 1);
    if (d.toDateString() === today.toDateString()) return "Today";
    if (d.toDateString() === y.toDateString())     return "Yesterday";
    return d.toLocaleDateString("en-IN", { day:"numeric", month:"short" });
  };

  const fmtTime = (d) => {
    if (!d) return "—";
    return d.toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit" });
  };

  const calcDur = (s, e) => {
    if (!s || !e) return "—";
    const m = Math.round((e - s) / 60000);
    return m < 60 ? `${m} min` : `${Math.floor(m/60)}h ${m%60}m`;
  };

  // ✅ Use real-time check for live status
  const tripIsLive = (trip) => isReallyLive(trip, busPositions);

  // For display: if trip says ongoing but bus is offline → show as completed
  const effectiveStatus = (trip) => {
    if (trip.status === "ongoing" && !tripIsLive(trip)) return "completed";
    return trip.status;
  };

  const filtered = filter === "all"
    ? trips
    : filter === "ongoing"
    ? trips.filter(t => tripIsLive(t))
    : trips.filter(t => effectiveStatus(t) === "completed");

  const liveCount      = trips.filter(t => tripIsLive(t)).length;
  const completedCount = trips.filter(t => effectiveStatus(t) === "completed").length;

  const grouped = filtered.reduce((acc, t) => {
    const key = t.start ? fmtDate(t.start) : "Unknown";
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});

  const bg   = darkMode ? "#0a0a0f" : "#f0f0f5";
  const card = darkMode ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.9)";
  const bdr  = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.09)";
  const text = darkMode ? "#ffffff" : "#0a0a0f";
  const muted= darkMode ? "rgba(255,255,255,0.32)" : "rgba(0,0,0,0.45)";
  const hdr  = darkMode ? "rgba(8,8,14,0.97)"      : "rgba(255,255,255,0.97)";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);--green:#44cc88;--red:#ff5c5c;--blue:#5b9cf6}
        body{background:${bg};transition:background .3s}
        .r{min-height:100vh;background:${bg};font-family:'DM Sans',sans-serif;display:flex;flex-direction:column;max-width:480px;margin:0 auto;transition:background .3s}
        .bg-g{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.03) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none}
        @keyframes gm{100%{transform:translateY(60px)}}
        .ob{position:fixed;border-radius:50%;filter:blur(100px);pointer-events:none;z-index:0}
        .ob1{width:400px;height:400px;background:rgba(255,110,26,0.1);top:-100px;right:-80px}
        .ob2{width:300px;height:300px;background:rgba(68,204,136,0.06);bottom:-80px;left:-60px}
        .hdr{position:sticky;top:0;z-index:10;background:${hdr};backdrop-filter:blur(16px);border-bottom:1px solid ${bdr};padding:14px 18px;transition:background .3s}
        .hdr-t{font-family:'Syne',sans-serif;font-size:16px;font-weight:800;color:${text}}
        .hdr-s{font-size:11px;color:${muted};margin-top:1px}
        .cnt{flex:1;padding:14px 14px 86px;position:relative;z-index:1;overflow-y:auto}

        /* STATS */
        .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
        .sc{background:${card};border:1px solid ${bdr};border-radius:13px;padding:13px 10px;text-align:center;transition:all .3s}
        .sc-v{font-family:'Syne',sans-serif;font-size:22px;font-weight:800;line-height:1;margin-bottom:3px}
        .sc-v.o{color:var(--or)}.sc-v.g{color:var(--green)}.sc-v.b{color:var(--blue)}
        .sc-l{font-size:9px;color:${muted};text-transform:uppercase;letter-spacing:.06em}

        /* FILTER */
        .fps{display:flex;gap:7px;margin-bottom:13px}
        .fp{padding:7px 15px;border-radius:100px;border:1px solid ${bdr};font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:${muted};cursor:pointer;background:transparent;transition:all .15s}
        .fp.active{background:var(--og);border-color:rgba(255,140,50,.25);color:var(--or)}

        /* DATE LABEL */
        .date-lbl{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:${muted};text-transform:uppercase;letter-spacing:.08em;margin-bottom:8px;margin-top:6px;display:flex;align-items:center;gap:6px}
        .date-lbl::after{content:'';flex:1;height:1px;background:${bdr}}

        /* TRIP CARD */
        .tc{background:${card};border:1px solid ${bdr};border-radius:14px;padding:14px 15px;margin-bottom:10px;transition:all .2s}
        .tc:hover{border-color:rgba(255,140,50,0.18)}
        .tc.live{border-color:rgba(68,204,136,0.25);background:rgba(68,204,136,0.04)}
        .tc-top{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px}
        .tc-route{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:${text};margin-bottom:2px}
        .tc-bus{font-size:11px;color:${muted}}

        /* BADGES */
        .badge{display:inline-flex;align-items:center;gap:4px;border-radius:100px;padding:3px 9px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700}
        .b-live{background:rgba(68,204,136,0.15);color:var(--green);border:1px solid rgba(68,204,136,0.3);animation:blink 1.5s ease-in-out infinite}
        @keyframes blink{0%,100%{opacity:1}50%{opacity:.6}}
        .b-done{background:rgba(91,156,246,0.1);color:var(--blue);border:1px solid rgba(91,156,246,0.18)}
        .b-dot{width:5px;height:5px;border-radius:50%;background:currentColor}

        /* TIME ROW */
        .tr{display:flex;align-items:center;gap:8px;margin-bottom:10px;padding:10px 12px;background:${darkMode?"rgba(255,255,255,0.03)":"rgba(0,0,0,0.04)"};border-radius:9px}
        .tr-s{text-align:center}
        .tr-lbl{font-size:9px;color:${muted};text-transform:uppercase;letter-spacing:.06em;margin-bottom:2px;font-family:'Syne',sans-serif}
        .tr-t{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:${text}}
        .tr-mid{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px}
        .tr-line{width:100%;height:1px;background:linear-gradient(90deg,rgba(255,140,50,0.3),rgba(255,140,50,0.6),rgba(255,140,50,0.3))}
        .tr-dur{font-size:10px;color:var(--or);font-family:'Syne',sans-serif;font-weight:700}

        /* META */
        .tc-meta{display:flex;gap:7px;flex-wrap:wrap}
        .tc-tag{font-size:10px;color:${muted};background:${darkMode?"rgba(255,255,255,0.04)":"rgba(0,0,0,0.05)"};border:1px solid ${bdr};border-radius:100px;padding:3px 9px}

        /* EMPTY/LOADING */
        .empty{text-align:center;padding:48px 20px;color:${muted};font-size:13px}
        .empty div{font-size:32px;margin-bottom:10px}
        .empty p{line-height:1.6}
        .loading{text-align:center;padding:48px;color:${muted}}
        .spin{width:28px;height:28px;border:2px solid ${bdr};border-top-color:var(--or);border-radius:50%;animation:spin .8s linear infinite;margin:0 auto 12px}
        @keyframes spin{to{transform:rotate(360deg)}}

        /* BOTTOM NAV */
        .bnav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:${hdr};border-top:1px solid ${bdr};display:flex;z-index:20;transition:background .3s}
        .bni{flex:1;padding:10px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:${muted};transition:color .2s}
        .bni span{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
        .bni:hover{color:rgba(255,140,50,.7)}.bni.active{color:var(--or)}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:3px}
      `}</style>

      <div className="r">
        <div className="bg-g"/><div className="ob ob1"/><div className="ob ob2"/>

        <header className="hdr">
          <div className="hdr-t">{t.tripHistory}</div>
          <div className="hdr-s">{trips.length} {t.trips?.toLowerCase() || "trips"} · {liveCount} live now</div>
        </header>

        <div className="cnt">
          {/* STATS */}
          <div className="stats">
            <div className="sc"><div className="sc-v o">{trips.length}</div><div className="sc-l">{t.total}</div></div>
            <div className="sc"><div className="sc-v g">{completedCount}</div><div className="sc-l">{t.completed}</div></div>
            <div className="sc"><div className="sc-v b">{liveCount}</div><div className="sc-l">{t.liveNow}</div></div>
          </div>

          {/* FILTERS */}
          <div className="fps">
            {[
              {id:"all",      label:t.allTrips || "All Trips"},
              {id:"ongoing",  label:t.live     || "● Live"},
              {id:"completed",label:t.done     || "✓ Done"},
            ].map(f=>(
              <button key={f.id} className={`fp ${filter===f.id?"active":""}`} onClick={()=>setFilter(f.id)}>
                {f.label}
              </button>
            ))}
          </div>

          {/* CONTENT */}
          {loading ? (
            <div className="loading"><div className="spin"/>{t.loadingTrips || "Loading trips..."}</div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <div>📋</div>
              <p>{trips.length === 0
                ? (t.noTrips || "No trips yet. Driver needs to start a trip.")
                : "No trips match this filter."
              }</p>
            </div>
          ) : (
            Object.entries(grouped).map(([date, dayTrips]) => (
              <div key={date}>
                <div className="date-lbl">📅 {date}</div>
                {dayTrips.map(trip => {
                  const live   = tripIsLive(trip);
                  const status = effectiveStatus(trip);
                  return (
                    <div key={trip.id} className={`tc ${live?"live":""}`}>
                      <div className="tc-top">
                        <div>
                          <div className="tc-route">{trip.route}</div>
                          <div className="tc-bus">🚌 {trip.bus} · 👤 {trip.driver}</div>
                        </div>
                        {/* ✅ Only show Live badge if bus is ACTUALLY transmitting */}
                        <span className={`badge ${live?"b-live":"b-done"}`}>
                          <span className="b-dot"/>
                          {live ? "● Live" : "✓ Done"}
                        </span>
                      </div>

                      {/* TIME ROW */}
                      <div className="tr">
                        <div className="tr-s">
                          <div className="tr-lbl">{t.started || "Started"}</div>
                          <div className="tr-t">{fmtTime(trip.start)}</div>
                        </div>
                        <div className="tr-mid">
                          <div className="tr-line"/>
                          <div className="tr-dur">
                            {live ? "Live" : calcDur(trip.start, trip.end)}
                          </div>
                        </div>
                        <div className="tr-s">
                          <div className="tr-lbl">{t.ended || "Ended"}</div>
                          <div className="tr-t" style={{color: trip.end ? text : muted}}>
                            {live ? "—" : fmtTime(trip.end)}
                          </div>
                        </div>
                      </div>

                      <div className="tc-meta">
                        {trip.start && <span className="tc-tag">📅 {fmtDate(trip.start)}</span>}
                        {live && <span className="tc-tag" style={{color:"var(--green)"}}>🟢 GPS Active</span>}
                        {!live && trip.end && <span className="tc-tag">✅ Completed</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <nav className="bnav">
          <Link to="/user/dashboard" className="bni"><FiHome   size={18}/><span>{t.home}</span></Link>
          <Link to="/user/map"       className="bni"><FiMap    size={18}/><span>{t.map}</span></Link>
          <Link to="/user/stops"     className="bni"><FiMapPin size={18}/><span>{t.stops}</span></Link>
          <Link to="/user/history"   className="bni active"><FiClock size={18}/><span>{t.history}</span></Link>
          <Link to="/user/profile"   className="bni"><FiUser   size={18}/><span>{t.profile}</span></Link>
        </nav>
      </div>
    </>
  );
}