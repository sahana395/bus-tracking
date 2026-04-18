/* eslint-disable */
import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser, FiSearch } from "react-icons/fi";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { useUser } from "../context/UserContext";

// ── Haversine distance in km ──
const distKm = (lat1, lng1, lat2, lng2) => {
  if (!lat1 || !lat2) return 999;
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 +
    Math.cos(lat1*Math.PI/180) * Math.cos(lat2*Math.PI/180) * Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
};

// ── ETA in minutes at avg 30km/h ──
const etaMins = (km) => Math.max(1, Math.round((km / 30) * 60));

// ── Status based on ETA ──
const getStatus = (bus, stop) => {
  if (!bus || !bus.position || !bus.tripActive) {
    return { label: "No Bus", color: "rgba(255,255,255,0.3)", bg: "rgba(255,255,255,0.05)", icon: "—" };
  }

  // Check if bus updated recently (within 60s)
  const isOnline = bus.updatedAt && (Date.now() - bus.updatedAt) < 60000;
  if (!isOnline) {
    return { label: "Offline", color: "rgba(255,255,255,0.3)", bg: "rgba(255,255,255,0.05)", icon: "📴" };
  }

  const km   = distKm(bus.position[0], bus.position[1], stop.lat, stop.lng);
  const mins = etaMins(km);

  if (km < 0.2) {
    return { label: "Arriving", color: "#44cc88", bg: "rgba(68,204,136,0.12)", icon: "🟢", mins: 0, km };
  }
  if (mins <= 5) {
    return { label: `${mins} min`, color: "#44cc88", bg: "rgba(68,204,136,0.12)", icon: "✓ On Time", mins, km };
  }
  if (mins <= 15) {
    return { label: `${mins} min`, color: "#ff8c32", bg: "rgba(255,140,50,0.1)", icon: "⏱ On Time", mins, km };
  }
  return { label: `${mins} min`, color: "#ff5c5c", bg: "rgba(255,92,92,0.1)", icon: "⚠ Delayed", mins, km };
};

export default function StopsPage() {
  const navigate = useNavigate();
  const { t, darkMode } = useUser();

  const [search,  setSearch]  = useState("");
  const [routes,  setRoutes]  = useState([]);
  const [buses,   setBuses]   = useState({});
  const [tab,     setTab]     = useState("stops");
  const [loading, setLoading] = useState(true);
  const [now,     setNow]     = useState(Date.now());

  // Refresh every 10s so ETAs update automatically
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Load routes from Firebase
    onValue(ref(database, "routesV2"), snap => {
      setLoading(false);
      const d = snap.val();
      if (d) setRoutes(Object.entries(d).map(([id,v]) => ({ id, ...v })));
      else   setRoutes([]);
    });

    // Live bus positions
    ["bus1","bus2","bus3","bus4","bus5"].forEach((busId, i) => {
      onValue(ref(database, `buses/${busId}`), snap => {
        const d = snap.val();
        if (d?.latitude && d?.longitude) {
          setBuses(prev => ({
            ...prev,
            [busId]: {
              id:        busId,
              label:     d.busLabel   || `Bus 0${i+1}`,
              position:  [d.latitude, d.longitude],
              speed:     d.speed      || 0,
              driver:    d.driverName || "—",
              tripActive: d.tripActive || false,
              updatedAt:  d.updatedAt  || 0,
            }
          }));
        }
      });
    });
  }, []);

  // ── Find the bus assigned to a route ──
  const getBusForRoute = (route) => {
    // Match by busLabel
    const match = Object.values(buses).find(b =>
      b.label === route.assignedBus ||
      b.id    === route.assignedBus
    );
    // Fallback: any active bus
    if (!match) return Object.values(buses).find(b => b.tripActive) || null;
    return match;
  };

  // ── All stops from Firebase routes ──
  const allStops = routes.flatMap(route => {
    const bus = getBusForRoute(route);
    return (route.stops || []).map((stop, idx) => {
      const status = getStatus(bus, stop);
      return {
        key:        `${route.id}_${idx}`,
        name:       stop.name,
        lat:        stop.lat,
        lng:        stop.lng,
        routeName:  route.name,
        routeId:    route.id,
        assignedBus: route.assignedBus || "—",
        assignedDriver: route.assignedDriver || "—",
        isStart:    idx === 0,
        isEnd:      idx === (route.stops?.length - 1),
        stopNum:    idx + 1,
        totalStops: route.stops?.length || 0,
        bus,
        status,
      };
    });
  });

  const filteredStops  = allStops.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.routeName.toLowerCase().includes(search.toLowerCase())
  );

  const filteredRoutes = routes.filter(r =>
    !search ||
    r.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.startStop?.toLowerCase().includes(search.toLowerCase()) ||
    r.endStop?.toLowerCase().includes(search.toLowerCase())
  );

  const bg   = darkMode ? "#0a0a0f" : "#f0f0f5";
  const card = darkMode ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.92)";
  const bdr  = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.09)";
  const text = darkMode ? "#ffffff" : "#0a0a0f";
  const muted= darkMode ? "rgba(255,255,255,0.32)" : "rgba(0,0,0,0.45)";
  const hdr  = darkMode ? "rgba(8,8,14,0.97)"      : "rgba(255,255,255,0.97)";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);--green:#44cc88;--red:#ff5c5c}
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

        /* SEARCH */
        .sw{position:relative;margin-bottom:12px}
        .si{position:absolute;left:13px;top:50%;transform:translateY(-50%);color:${muted};font-size:14px;pointer-events:none}
        .inp{width:100%;background:${card};border:1px solid ${bdr};border-radius:12px;padding:12px 14px 12px 40px;font-size:13px;font-family:'DM Sans',sans-serif;color:${text};outline:none;transition:border-color .2s}
        .inp::placeholder{color:${muted}}
        .inp:focus{border-color:rgba(255,140,50,.45);box-shadow:0 0 0 3px rgba(255,140,50,.07)}

        /* TABS */
        .tabs{display:flex;gap:5px;margin-bottom:13px;padding:4px;background:${darkMode?"rgba(255,255,255,0.03)":"rgba(0,0,0,0.05)"};border:1px solid ${bdr};border-radius:11px}
        .tab{flex:1;padding:9px;border:none;border-radius:8px;font-family:'Syne',sans-serif;font-size:11px;font-weight:700;cursor:pointer;transition:all .2s;background:transparent;color:${muted};text-transform:uppercase;letter-spacing:.05em}
        .tab.active{background:linear-gradient(135deg,var(--or),var(--or2));color:#fff;box-shadow:0 4px 12px rgba(255,100,30,0.3)}

        /* STOP CARD */
        .stop-card{background:${card};border:1px solid ${bdr};border-radius:15px;padding:15px;margin-bottom:10px;transition:border-color .2s,box-shadow .2s}
        .stop-card:hover{border-color:rgba(255,140,50,0.2)}

        /* STOP HEADER */
        .stop-head{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px}
        .stop-head-left{flex:1}
        .stop-num-row{display:flex;align-items:center;gap:7px;margin-bottom:5px}
        .stop-badge{width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:'Syne',sans-serif;font-size:10px;font-weight:800;flex-shrink:0}
        .stop-badge.start{background:var(--green);color:#fff}
        .stop-badge.end{background:var(--red);color:#fff}
        .stop-badge.mid{background:rgba(255,140,50,0.15);color:var(--or);border:1px solid rgba(255,140,50,0.3)}
        .route-chip{font-size:10px;color:var(--or);background:var(--og);border-radius:100px;padding:2px 9px;font-family:'Syne',sans-serif;font-weight:700;border:1px solid rgba(255,140,50,0.2)}
        .stop-name{font-family:'Syne',sans-serif;font-size:16px;font-weight:800;color:${text};margin-bottom:3px;transition:color .3s}
        .stop-sub{font-size:11px;color:${muted}}

        /* STATUS BADGE — the key element */
        .status-badge{display:inline-flex;align-items:center;gap:5px;border-radius:100px;padding:5px 12px;font-family:'Syne',sans-serif;font-size:11px;font-weight:700;white-space:nowrap;flex-shrink:0}

        /* BUS INFO ROW */
        .bus-info{border-radius:10px;padding:10px 12px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between}
        .bus-info-left{display:flex;align-items:center;gap:8px}
        .bus-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0;animation:lp 1.5s ease-in-out infinite}
        @keyframes lp{0%,100%{opacity:1}50%{opacity:.3}}
        .bus-info-label{font-size:12px;font-weight:500}
        .bus-info-driver{font-size:10px;color:${muted};margin-top:1px}
        .bus-dist{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:${muted}}

        /* DISTANCE BAR */
        .dist-bar-wrap{margin-bottom:10px}
        .dist-bar-label{display:flex;justify-content:space-between;margin-bottom:4px;font-size:10px;color:${muted};font-family:'Syne',sans-serif}
        .dist-bar-track{height:4px;background:${bdr};border-radius:2px;overflow:hidden}
        .dist-bar-fill{height:100%;border-radius:2px;transition:width .5s ease}

        /* META TAGS */
        .meta-tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
        .meta-tag{font-size:10px;color:${muted};background:${darkMode?"rgba(255,255,255,0.04)":"rgba(0,0,0,0.05)"};border:1px solid ${bdr};border-radius:100px;padding:3px 9px}

        /* GPS COORDS */
        .coords{font-family:monospace;font-size:10px;color:rgba(255,140,50,0.45);margin-bottom:9px}

        /* VIEW BTN */
        .vbtn{width:100%;padding:10px;background:var(--og);border:1px solid rgba(255,140,50,0.2);border-radius:9px;font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:var(--or);cursor:pointer;transition:background .2s}
        .vbtn:hover{background:rgba(255,140,50,0.22)}

        /* ROUTE CARD */
        .rc{background:${card};border:1px solid ${bdr};border-radius:15px;padding:15px;margin-bottom:10px;transition:border-color .2s}
        .rc:hover{border-color:rgba(255,140,50,0.2)}
        .rc-head{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px}
        .rc-name{font-family:'Syne',sans-serif;font-size:14px;font-weight:800;color:${text};margin-bottom:3px}
        .rc-path{font-size:11px;color:${muted}}
        .rc-count{font-family:'Syne',sans-serif;font-size:10px;color:var(--or);background:var(--og);border-radius:100px;padding:3px 9px;border:1px solid rgba(255,140,50,0.2);white-space:nowrap}
        .rc-tags{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
        .rc-tag{font-size:11px;color:${muted};background:${darkMode?"rgba(255,255,255,0.04)":"rgba(0,0,0,0.05)"};border:1px solid ${bdr};border-radius:100px;padding:3px 9px}
        .rc-stops{border-top:1px solid ${bdr};padding-top:10px}
        .rc-stop-row{display:flex;align-items:center;gap:8px;padding:5px 0;position:relative}
        .rc-stop-row:not(:last-child)::after{content:'';position:absolute;left:7px;top:20px;width:2px;height:calc(100% - 2px);background:${bdr}}
        .rc-dot{width:14px;height:14px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:7px;font-weight:800;font-family:'Syne',sans-serif;flex-shrink:0;z-index:1}
        .rc-dot.s{background:var(--green);color:#fff}
        .rc-dot.e{background:var(--red);color:#fff}
        .rc-dot.m{background:var(--og);color:var(--or);border:1px solid rgba(255,140,50,0.3)}
        .rc-stop-name{font-size:12px;color:${text};flex:1}
        .rc-stop-eta{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;white-space:nowrap}

        /* EMPTY / LOADING */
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
          <div className="hdr-t">{t.busStops || "Bus Stops & Routes"}</div>
          <div className="hdr-s">
            {loading ? "Loading..." : `${allStops.length} stops · ${routes.length} routes · ${Object.values(buses).filter(b=>b.tripActive).length} buses active`}
          </div>
        </header>

        <div className="cnt">
          {/* SEARCH */}
          <div className="sw">
            <FiSearch className="si"/>
            <input className="inp"
              placeholder={t.searchPlaceholder || "Search stop or route..."}
              value={search} onChange={e=>setSearch(e.target.value)}/>
          </div>

          {/* TABS */}
          <div className="tabs">
            <button className={`tab ${tab==="stops"?"active":""}`} onClick={()=>setTab("stops")}>
              📍 {t.stopsTab || "Stops"} ({allStops.length})
            </button>
            <button className={`tab ${tab==="routes"?"active":""}`} onClick={()=>setTab("routes")}>
              🗺 {t.routesTab || "Routes"} ({routes.length})
            </button>
          </div>

          {loading ? (
            <div className="loading"><div className="spin"/>Loading from Firebase...</div>
          ) : (<>

            {/* ══ STOPS TAB ══ */}
            {tab==="stops" && (<>
              {allStops.length === 0 ? (
                <div className="empty">
                  <div>📍</div>
                  <p>No stops yet.<br/>Admin needs to create routes<br/>with stops using the Route Builder.</p>
                </div>
              ) : filteredStops.length === 0 ? (
                <div className="empty"><div>🔍</div><p>No stops match "{search}"</p></div>
              ) : (
                filteredStops.map(stop => {
                  const { label, color, bg: sbg, icon, mins, km } = stop.status;
                  const busOnline = stop.bus && stop.bus.tripActive &&
                    stop.bus.updatedAt && (Date.now() - stop.bus.updatedAt) < 60000;

                  // Distance bar: 0-10km range
                  const barPct = km ? Math.max(5, Math.min(100, 100-(km/10)*100)) : 0;
                  const barColor = km < 1 ? "#44cc88" : km < 3 ? "#ff8c32" : "#ff5c5c";

                  return (
                    <div key={stop.key} className="stop-card">
                      {/* HEADER */}
                      <div className="stop-head">
                        <div className="stop-head-left">
                          <div className="stop-num-row">
                            <div className={`stop-badge ${stop.isStart?"start":stop.isEnd?"end":"mid"}`}>
                              {stop.isStart?"S":stop.isEnd?"E":stop.stopNum}
                            </div>
                            <span className="route-chip">{stop.routeName}</span>
                          </div>
                          <div className="stop-name">{stop.name}</div>
                          <div className="stop-sub">
                            Stop {stop.stopNum} of {stop.totalStops}
                            {stop.isStart && " · 🟢 Start"}{stop.isEnd && " · 🔴 End"}
                          </div>
                        </div>

                        {/* STATUS BADGE */}
                        <div className="status-badge" style={{background:sbg, color}}>
                          {icon}
                        </div>
                      </div>

                      {/* BUS INFO */}
                      {busOnline ? (
                        <>
                          <div className="bus-info" style={{background:sbg,border:`1px solid ${color}33`}}>
                            <div className="bus-info-left">
                              <div className="bus-dot" style={{background:color}}/>
                              <div>
                                <div className="bus-info-label" style={{color}}>
                                  🚌 {stop.bus.label} · {stop.bus.driver}
                                </div>
                                <div className="bus-info-driver">
                                  Speed: {stop.bus.speed} km/h
                                </div>
                              </div>
                            </div>
                            <div>
                              <div style={{fontFamily:"'Syne',sans-serif",fontSize:20,fontWeight:800,color,textAlign:"right"}}>
                                {label}
                              </div>
                              <div className="bus-dist">
                                {km < 1 ? `${Math.round(km*1000)}m away` : `${km.toFixed(1)}km away`}
                              </div>
                            </div>
                          </div>

                          {/* DISTANCE BAR */}
                          <div className="dist-bar-wrap">
                            <div className="dist-bar-label">
                              <span>Bus distance</span>
                              <span style={{color:barColor}}>{km < 1 ? `${Math.round(km*1000)}m` : `${km.toFixed(1)}km`}</span>
                            </div>
                            <div className="dist-bar-track">
                              <div className="dist-bar-fill" style={{width:`${barPct}%`,background:barColor}}/>
                            </div>
                          </div>
                        </>
                      ) : (
                        <div style={{
                          background:darkMode?"rgba(255,255,255,0.03)":"rgba(0,0,0,0.04)",
                          border:`1px solid ${bdr}`,borderRadius:9,padding:"9px 12px",
                          marginBottom:10,fontSize:12,color:muted,display:"flex",
                          alignItems:"center",gap:8
                        }}>
                          <span>📴</span>
                          <span>
                            {Object.keys(buses).length === 0
                              ? "No buses transmitting GPS"
                              : "No active bus for this route"}
                          </span>
                        </div>
                      )}

                      {/* COORDS + META */}
                      {stop.lat && (
                        <div className="coords">
                          📍 {Number(stop.lat).toFixed(5)}, {Number(stop.lng).toFixed(5)}
                        </div>
                      )}
                      <div className="meta-tags">
                        <span className="meta-tag">🚌 {stop.assignedBus}</span>
                        {stop.assignedDriver !== "—" &&
                          <span className="meta-tag">👤 {stop.assignedDriver}</span>}
                      </div>

                      <button className="vbtn" onClick={()=>navigate("/user/map")}>
                        📍 View This Stop on Map →
                      </button>
                    </div>
                  );
                })
              )}
            </>)}

            {/* ══ ROUTES TAB ══ */}
            {tab==="routes" && (<>
              {routes.length === 0 ? (
                <div className="empty">
                  <div>🗺</div>
                  <p>No routes yet.<br/>Admin needs to create routes.</p>
                </div>
              ) : filteredRoutes.length === 0 ? (
                <div className="empty"><div>🔍</div><p>No routes match "{search}"</p></div>
              ) : (
                filteredRoutes.map((route, i) => {
                  const bus      = getBusForRoute(route);
                  const busOnline= bus && bus.tripActive && bus.updatedAt && (Date.now()-bus.updatedAt)<60000;
                  return (
                    <div key={route.id} className="rc">
                      <div className="rc-head">
                        <div>
                          <div className="rc-name">{route.name}</div>
                          <div className="rc-path">{route.startStop} → {route.endStop}</div>
                        </div>
                        <span className="rc-count">{route.stopCount} stops</span>
                      </div>

                      <div className="rc-tags">
                        {route.assignedBus && <span className="rc-tag">🚌 {route.assignedBus}</span>}
                        {route.assignedDriver && <span className="rc-tag">👤 {route.assignedDriver}</span>}
                        {busOnline
                          ? <span style={{fontSize:11,color:"var(--green)",background:"rgba(68,204,136,0.1)",border:"1px solid rgba(68,204,136,0.2)",borderRadius:100,padding:"3px 9px"}}>● Live · {bus.speed}km/h</span>
                          : <span style={{fontSize:11,color:muted,background:darkMode?"rgba(255,255,255,0.04)":"rgba(0,0,0,0.05)",border:`1px solid ${bdr}`,borderRadius:100,padding:"3px 9px"}}>📴 Offline</span>
                        }
                      </div>

                      {/* All stops with real ETA */}
                      {route.stops?.length > 0 && (
                        <div className="rc-stops">
                          {route.stops.map((stop, j) => {
                            const st = getStatus(bus, stop);
                            return (
                              <div key={j} className="rc-stop-row">
                                <div className={`rc-dot ${j===0?"s":j===route.stops.length-1?"e":"m"}`}>
                                  {j===0?"S":j===route.stops.length-1?"E":j+1}
                                </div>
                                <div className="rc-stop-name">{stop.name}</div>
                                {busOnline && (
                                  <div className="rc-stop-eta" style={{color:st.color}}>
                                    {st.mins === 0 ? "🟢 Now" : `⏱ ${st.label}`}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <button className="vbtn" style={{marginTop:10}} onClick={()=>navigate("/user/map")}>
                        📍 View Route on Map →
                      </button>
                    </div>
                  );
                })
              )}
            </>)}

          </>)}
        </div>

        {/* BOTTOM NAV */}
        <nav className="bnav">
          <Link to="/user/dashboard" className="bni"><FiHome   size={18}/><span>{t.home||"Home"}</span></Link>
          <Link to="/user/map"       className="bni"><FiMap    size={18}/><span>{t.map||"Map"}</span></Link>
          <Link to="/user/stops"     className="bni active"><FiMapPin size={18}/><span>{t.stops||"Stops"}</span></Link>
          <Link to="/user/history"   className="bni"><FiClock  size={18}/><span>{t.history||"History"}</span></Link>
          <Link to="/user/profile"   className="bni"><FiUser   size={18}/><span>{t.profile||"Profile"}</span></Link>
        </nav>
      </div>
    </>
  );
}