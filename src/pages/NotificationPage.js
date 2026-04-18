/* eslint-disable */
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser, FiSend } from "react-icons/fi";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { useUser } from "../context/UserContext";

const haversine = (p1, p2) => {
  const R=6371, dLat=(p2[0]-p1[0])*Math.PI/180, dLng=(p2[1]-p1[1])*Math.PI/180;
  const a=Math.sin(dLat/2)**2+Math.cos(p1[0]*Math.PI/180)*Math.cos(p2[0]*Math.PI/180)*Math.sin(dLng/2)**2;
  return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
};
const etaMins = (b,u) => !b||!u ? null : Math.max(1,Math.round((haversine(b,u)/30)*60));

export default function NotificationPage() {
  const navigate = useNavigate();
  const { t, darkMode, language } = useUser();
  const email = localStorage.getItem("userEmail")||"user@gmail.com";
  const name  = email.split("@")[0].replace(/\./g," ").replace(/\b\w/g,c=>c.toUpperCase());
  const hour  = new Date().getHours();
  const greeting = hour<12?t.goodMorning:hour<17?t.goodAfternoon:t.goodEvening;

  const [buses,       setBuses]       = useState({});
  const [routes,      setRoutes]      = useState([]);
  const [tripHistory, setTripHistory] = useState([]);
  const [userPos,     setUserPos]     = useState(null);
  const [assignedBus, setAssignedBus] = useState(null);
  const [notifs,      setNotifs]      = useState([]);

  const [query,    setQuery]    = useState("");
  const [messages, setMessages] = useState([{ role:"assistant", text:t.aiGreeting, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) }]);
  const [aiLoad,   setAiLoad]   = useState(false);
  const [showChat, setShowChat] = useState(false);
  const chatEnd = useRef(null);

  const activeBuses = Object.keys(buses).length;
  const unread      = notifs.filter(n=>n.unread).length;

  useEffect(() => {
    navigator.geolocation.getCurrentPosition(pos=>setUserPos([pos.coords.latitude,pos.coords.longitude]));
    ["bus1","bus2","bus3","bus4","bus5"].forEach((id,i)=>{
      onValue(ref(database,`buses/${id}`),snap=>{
        const d=snap.val();
        if(d?.latitude&&d?.longitude) setBuses(prev=>({...prev,[id]:{
          id, label:d.busLabel||`Bus 0${i+1}`, position:[d.latitude,d.longitude],
          speed:d.speed||0, driver:d.driverName||"—", passengers:d.passengers||0,
          tripActive:d.tripActive||false, updated:new Date().toLocaleTimeString(),
        }}));
      });
    });
    onValue(ref(database,"routesV2"),snap=>{ const d=snap.val(); if(d) setRoutes(Object.values(d)); });
    onValue(ref(database,"tripHistory"),snap=>{ const d=snap.val(); if(d) setTripHistory(Object.values(d).slice(-10)); });
    onValue(ref(database,"driverAssignments"),snap=>{ const d=snap.val(); if(d) setAssignedBus(Object.values(d)[0]||null); });
    onValue(ref(database,"userNotifications"),snap=>{ const d=snap.val(); if(d) setNotifs(Object.entries(d).map(([id,v])=>({id,...v,unread:v.unread!==false})).reverse()); });
  }, []);

  useEffect(()=>{ chatEnd.current?.scrollIntoView({behavior:"smooth"}); },[messages]);

  // Update AI greeting when language changes
  useEffect(()=>{
    setMessages([{ role:"assistant", text:t.aiGreeting, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) }]);
  },[language]);

  const buildContext = () => {
    const busInfo = Object.values(buses).map(b=>{
      const eta = userPos ? etaMins(b.position,userPos) : null;
      return `- ${b.label}: driver=${b.driver}, speed=${b.speed}km/h, passengers=${b.passengers}, tripActive=${b.tripActive}, ETA=${eta?eta+" mins":"unknown"}`;
    }).join("\n");
    const routeInfo = routes.map(r=>`- ${r.name}: ${r.startStop} to ${r.endStop}, ${r.stopCount} stops, bus=${r.assignedBus||"unassigned"}, driver=${r.assignedDriver||"unassigned"}`).join("\n");
    const tripsInfo = tripHistory.slice(-5).map(t=>`- Bus=${t.busLabel||"?"}, Route=${t.routeName||"?"}, Status=${t.status}`).join("\n");
    const assigned  = assignedBus ? `User's bus: ${assignedBus.busLabel}, Route: ${assignedBus.routeName}, From: ${assignedBus.startStop} To: ${assignedBus.endStop}` : "No bus assigned";

    const langInstr = language==="ta"
      ? "IMPORTANT: Always respond in Tamil (தமிழ்) language."
      : language==="hi"
      ? "IMPORTANT: Always respond in Hindi (हिंदी) language."
      : "Respond in English.";

    return `You are BusTrack AI for Coimbatore, India. ${langInstr}

LIVE BUS DATA:
${busInfo||"No buses transmitting GPS"}

ROUTES:
${routeInfo||"No routes defined"}

RECENT TRIPS:
${tripsInfo||"No trip history"}

USER:
${assigned}
Location: ${userPos?`${userPos[0].toFixed(4)}, ${userPos[1].toFixed(4)}`:"unknown"}

Use ONLY this real data. Be concise (2-4 sentences). Use emojis. If data unavailable, say so honestly.`;
  };

  const askAI = async () => {
    if (!query.trim()||aiLoad) return;
    const userMsg = { role:"user", text:query, time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) };
    setMessages(prev=>[...prev,userMsg]);
    const q = query;
    setQuery(""); setAiLoad(true); setShowChat(true);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          model:"claude-sonnet-4-20250514", max_tokens:1000,
          system: buildContext(),
          messages:[...messages.filter((_,i)=>i>0).map(m=>({role:m.role,content:m.text})),{role:"user",content:q}],
        }),
      });
      const data = await res.json();
      setMessages(prev=>[...prev,{ role:"assistant", text:data.content?.[0]?.text||"Sorry, try again.", time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) }]);
    } catch(e) {
      setMessages(prev=>[...prev,{ role:"assistant", text:"❌ Connection error. Try again.", time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) }]);
    }
    setAiLoad(false);
  };

  const assignedBusData = assignedBus ? buses[assignedBus.busId] : null;
  const myEta = assignedBusData&&userPos ? etaMins(assignedBusData.position,userPos) : null;

  const bg   = darkMode?"#0a0a0f":"#f0f0f5";
  const card = darkMode?"rgba(255,255,255,0.03)":"rgba(255,255,255,0.9)";
  const bdr  = darkMode?"rgba(255,255,255,0.07)":"rgba(0,0,0,0.09)";
  const text = darkMode?"#ffffff":"#0a0a0f";
  const muted= darkMode?"rgba(255,255,255,0.32)":"rgba(0,0,0,0.45)";
  const hdr  = darkMode?"rgba(8,8,14,0.97)":"rgba(255,255,255,0.97)";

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
        .hdr{position:sticky;top:0;z-index:11;background:${hdr};backdrop-filter:blur(16px);border-bottom:1px solid ${bdr};padding:13px 16px;display:flex;align-items:center;justify-content:space-between;transition:background .3s}
        .hdr-name{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:${text};transition:color .3s}
        .hdr-sub{font-size:10px;color:${muted};margin-top:1px}
        .nb{position:relative;width:34px;height:34px;background:${card};border:1px solid ${bdr};border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer}
        .nbc{position:absolute;top:-4px;right:-4px;width:15px;height:15px;background:var(--red);border-radius:50%;font-size:8px;font-weight:700;color:#fff;display:flex;align-items:center;justify-content:center;border:2px solid ${bg}}

        /* AI BAR */
        .ai-bar{padding:10px 14px;background:${hdr};border-bottom:1px solid ${bdr};position:sticky;top:60px;z-index:10;transition:background .3s}
        .ai-wrap{display:flex;gap:8px;align-items:center}
        .ai-inp{flex:1;background:${darkMode?"rgba(255,255,255,0.05)":"rgba(0,0,0,0.06)"};border:1px solid rgba(255,140,50,0.25);border-radius:100px;padding:9px 15px;font-size:13px;font-family:'DM Sans',sans-serif;color:${text};outline:none;transition:border-color .2s}
        .ai-inp::placeholder{color:${muted}}
        .ai-inp:focus{border-color:rgba(255,140,50,.5);box-shadow:0 0 0 3px rgba(255,140,50,.08)}
        .ai-send{width:34px;height:34px;background:linear-gradient(135deg,var(--or),var(--or2));border:none;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;box-shadow:0 4px 12px rgba(255,100,30,0.35);transition:transform .15s}
        .ai-send:hover{transform:scale(1.08)}.ai-send:disabled{opacity:.5;cursor:not-allowed}

        /* QUICK CHIPS */
        .qchips{display:flex;gap:6px;overflow-x:auto;padding:8px 14px 4px;border-bottom:1px solid ${bdr}}
        .qchips::-webkit-scrollbar{display:none}
        .qc{padding:5px 11px;background:rgba(255,140,50,0.07);border:1px solid rgba(255,140,50,0.15);border-radius:100px;font-size:11px;color:rgba(255,140,50,0.85);cursor:pointer;white-space:nowrap;font-family:'Syne',sans-serif;font-weight:600;transition:all .15s;flex-shrink:0}
        .qc:hover{background:rgba(255,140,50,0.14);color:var(--or)}

        /* CHAT */
        .chat-panel{background:${darkMode?"rgba(8,8,14,0.98)":"rgba(255,255,255,0.98)"};border-bottom:1px solid ${bdr};max-height:300px;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:9px}
        .msg{display:flex;gap:8px;animation:fu .25s ease}
        @keyframes fu{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
        .msg.user{flex-direction:row-reverse}
        .mv{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;margin-top:2px}
        .mv.ai{background:linear-gradient(135deg,var(--or),var(--or2))}
        .mv.user{background:rgba(91,156,246,0.15);border:1px solid rgba(91,156,246,0.2)}
        .mb{max-width:82%;padding:9px 13px;border-radius:13px;font-size:13px;line-height:1.5;color:${text}}
        .mb.ai{background:rgba(255,140,50,0.08);border:1px solid rgba(255,140,50,0.15);border-radius:4px 13px 13px 13px}
        .mb.user{background:rgba(91,156,246,0.1);border:1px solid rgba(91,156,246,0.2);border-radius:13px 4px 13px 13px}
        .mt{font-size:9px;color:${muted};margin-top:3px;text-align:right}
        .typing{display:flex;gap:4px;align-items:center;padding:9px 13px;background:rgba(255,140,50,0.06);border:1px solid rgba(255,140,50,0.12);border-radius:4px 13px 13px 13px}
        .td{width:6px;height:6px;border-radius:50%;background:rgba(255,140,50,0.5);animation:td 1.2s ease-in-out infinite}
        .td:nth-child(2){animation-delay:.2s}.td:nth-child(3){animation-delay:.4s}
        @keyframes td{0%,60%,100%{transform:translateY(0);opacity:.5}30%{transform:translateY(-6px);opacity:1}}
        .chat-close-btn{font-size:10px;color:${muted};background:${card};border:1px solid ${bdr};border-radius:100px;padding:3px 10px;cursor:pointer;font-family:'Syne',sans-serif;font-weight:600}

        /* CONTENT */
        .cnt{flex:1;padding:13px 13px 86px;position:relative;z-index:1;overflow-y:auto}
        .hero{background:linear-gradient(135deg,rgba(255,140,50,0.12),rgba(255,80,26,0.06));border:1px solid rgba(255,140,50,0.2);border-radius:18px;padding:17px;margin-bottom:13px;position:relative;overflow:hidden}
        .hero::before{content:'';position:absolute;top:-30px;right:-30px;width:120px;height:120px;background:rgba(255,140,50,0.08);border-radius:50%;filter:blur(30px)}
        .hg{font-size:11px;color:rgba(255,140,50,0.7);font-family:'Syne',sans-serif;font-weight:600;text-transform:uppercase;letter-spacing:.08em;margin-bottom:3px}
        .hn{font-family:'Syne',sans-serif;font-size:19px;font-weight:800;color:#fff;margin-bottom:7px}
        .hb{display:inline-flex;align-items:center;gap:5px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.1);border-radius:100px;padding:4px 11px;font-size:11px;color:rgba(255,255,255,0.7);margin-bottom:7px}
        .hl{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--green)}
        .ld{width:6px;height:6px;border-radius:50%;background:var(--green);box-shadow:0 0 6px var(--green);animation:lp 1.5s ease-in-out infinite}
        @keyframes lp{0%,100%{opacity:1}50%{opacity:.3}}

        /* ETA */
        .eta{background:linear-gradient(135deg,rgba(68,204,136,0.1),rgba(68,204,136,0.04));border:1px solid rgba(68,204,136,0.25);border-radius:14px;padding:14px 15px;margin-bottom:13px;display:flex;align-items:center;justify-content:space-between}
        .eta-l{display:flex;align-items:center;gap:10px}
        .eta-ic{width:40px;height:40px;background:rgba(68,204,136,0.15);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0}
        .eta-lbl{font-size:10px;color:var(--green);font-family:'Syne',sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.07em;margin-bottom:2px}
        .eta-bus{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:${text}}
        .eta-route{font-size:11px;color:${muted};margin-top:1px}
        .eta-t{font-family:'Syne',sans-serif;font-size:24px;font-weight:800;color:var(--green);text-align:right}
        .eta-a{font-size:10px;color:${muted};text-align:right;margin-top:1px}

        /* STATS */
        .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:13px}
        .sc{background:${card};border:1px solid ${bdr};border-radius:11px;padding:11px 8px;text-align:center;cursor:pointer;transition:all .2s}
        .sc:hover{border-color:rgba(255,140,50,0.2)}
        .sc-v{font-family:'Syne',sans-serif;font-size:20px;font-weight:800;color:${text};line-height:1;margin-bottom:2px}
        .sc-v.o{color:var(--or)}.sc-v.g{color:var(--green)}.sc-v.b{color:var(--blue)}
        .sc-l{font-size:9px;color:${muted};text-transform:uppercase;letter-spacing:.06em}

        .sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;margin-top:4px}
        .st{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:${muted};text-transform:uppercase;letter-spacing:.08em}
        .sl{font-size:11px;color:var(--or);text-decoration:none;font-family:'Syne',sans-serif;font-weight:600;cursor:pointer}

        .qa-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:13px}
        .qa{background:${card};border:1px solid ${bdr};border-radius:11px;padding:11px 6px;text-align:center;text-decoration:none;transition:border-color .2s}
        .qa:hover{border-color:rgba(255,140,50,0.2)}
        .qa-ic{font-size:19px;margin-bottom:5px}
        .qa-lbl{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;color:${muted};text-transform:uppercase;letter-spacing:.05em}

        .bc-row{display:flex;gap:7px;overflow-x:auto;margin-bottom:13px;padding-bottom:3px}
        .bc-row::-webkit-scrollbar{display:none}
        .bc{background:${card};border:1px solid ${bdr};border-radius:10px;padding:10px 12px;flex-shrink:0;min-width:115px;cursor:pointer;transition:border-color .2s}
        .bc:hover{border-color:rgba(255,140,50,0.2)}
        .bc-top{display:flex;align-items:center;gap:5px;margin-bottom:4px}
        .bc-dot{width:6px;height:6px;border-radius:50%;background:var(--green);box-shadow:0 0 5px var(--green)}
        .bc-lbl{font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:${text}}
        .bc-drv{font-size:10px;color:${muted};margin-bottom:3px}
        .bc-eta{font-size:11px;color:var(--or);font-family:'Syne',sans-serif;font-weight:700}

        .rc{background:${card};border:1px solid ${bdr};border-radius:11px;padding:11px 13px;margin-bottom:7px;display:flex;align-items:center;gap:10px;cursor:pointer;transition:border-color .2s}
        .rc:hover{border-color:rgba(255,140,50,0.2)}
        .rc-ic{width:32px;height:32px;background:var(--og);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}
        .rc-name{font-family:'Syne',sans-serif;font-size:12px;font-weight:700;color:${text};margin-bottom:1px}
        .rc-path{font-size:11px;color:${muted}}
        .rc-stops{font-family:'Syne',sans-serif;font-size:10px;color:var(--or);background:var(--og);border-radius:100px;padding:3px 8px;margin-left:auto;white-space:nowrap}

        .nc{background:${card};border:1px solid ${bdr};border-radius:11px;padding:11px 13px;margin-bottom:7px;display:flex;gap:9px;cursor:pointer;transition:border-color .2s}
        .nc.unread{border-color:rgba(255,140,50,0.18);background:rgba(255,140,50,0.04)}
        .nc-ic{width:32px;height:32px;background:var(--og);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}
        .nc-title{font-size:12px;font-weight:600;color:${text};margin-bottom:1px}
        .nc-sub{font-size:11px;color:${muted};line-height:1.4}
        .nc-time{font-size:10px;color:${muted};font-family:'Syne',sans-serif;white-space:nowrap}
        .nc-dot{width:6px;height:6px;border-radius:50%;background:var(--or);flex-shrink:0;margin-top:3px}
        .no-data{text-align:center;padding:22px;color:${muted};font-size:12px}
        .no-data div{font-size:22px;margin-bottom:6px}

        .bnav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:${hdr};border-top:1px solid ${bdr};display:flex;z-index:20;transition:background .3s}
        .bni{flex:1;padding:10px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:${muted};transition:color .2s}
        .bni span{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
        .bni:hover{color:rgba(255,140,50,.7)}.bni.active{color:var(--or)}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:3px}
      `}</style>

      <div className="r">
        <div className="bg-g"/><div className="ob ob1"/><div className="ob ob2"/>

        <header className="hdr">
          <div><div className="hdr-name">{greeting} 👋</div><div className="hdr-sub">{name} · {t.passenger}</div></div>
          <div className="nb" onClick={()=>navigate("/user/profile")}>🔔{unread>0&&<div className="nbc">{unread}</div>}</div>
        </header>

        {/* AI SEARCH */}
        <div className="ai-bar">
          <div className="ai-wrap">
            <span style={{fontSize:18}}>🤖</span>
            <input className="ai-inp" placeholder={t.aiPlaceholder} value={query}
              onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&askAI()}
              onFocus={()=>setShowChat(true)}/>
            <button className="ai-send" onClick={askAI} disabled={aiLoad||!query.trim()}>
              <FiSend size={13} color="#fff"/>
            </button>
          </div>
        </div>

        {/* QUICK CHIPS */}
        <div className="qchips">
          {t.quickQ.map((q,i)=>(
            <button key={i} className="qc" onClick={()=>{ setQuery(q); setShowChat(true); setTimeout(()=>askAI(),50); }}>{q}</button>
          ))}
        </div>

        {/* CHAT */}
        {showChat&&(
          <div className="chat-panel">
            <div style={{display:"flex",justifyContent:"flex-end",marginBottom:4}}>
              <button className="chat-close-btn" onClick={()=>setShowChat(false)}>✕ Close</button>
            </div>
            {messages.map((m,i)=>(
              <div key={i} className={`msg ${m.role}`}>
                <div className={`mv ${m.role==="assistant"?"ai":"user"}`}>{m.role==="assistant"?"🤖":"👤"}</div>
                <div><div className={`mb ${m.role==="assistant"?"ai":"user"}`}>{m.text}</div><div className="mt">{m.time}</div></div>
              </div>
            ))}
            {aiLoad&&<div style={{display:"flex",gap:8}}><div className="mv ai">🤖</div><div className="typing"><div className="td"/><div className="td"/><div className="td"/></div></div>}
            <div ref={chatEnd}/>
          </div>
        )}

        <div className="cnt">
          {/* HERO */}
          <div className="hero">
            <div className="hg">🚌 BusTrack Pro</div>
            <div className="hn">Track your bus,<br/>travel smarter.</div>
            <div className="hb">🎫 {assignedBus?.busLabel||t.noBusAssigned} · {assignedBus?.routeName||""}</div>
            <div className="hl"><div className="ld"/>{activeBuses>0?`${activeBuses} ${t.liveBuses.toLowerCase()}`:t.noBuses}</div>
          </div>

          {/* ETA */}
          <div className="sh"><span className="st">{t.myBusEta}</span></div>
          <div className="eta">
            <div className="eta-l">
              <div className="eta-ic">🚌</div>
              <div>
                <div className="eta-lbl">{t.assignedBus}</div>
                <div className="eta-bus">{assignedBus?.busLabel||t.noBusAssigned}</div>
                <div className="eta-route">{assignedBus?.routeName||""}</div>
              </div>
            </div>
            {myEta
              ? <div><div className="eta-t">{myEta} min</div><div className="eta-a">{t.awayFromYou}</div></div>
              : <div style={{fontSize:11,color:muted,fontStyle:"italic",textAlign:"right"}}>{assignedBus?t.gettingLocation:t.noBusAssigned}</div>
            }
          </div>

          {/* STATS */}
          <div className="stats">
            <div className="sc" onClick={()=>navigate("/user/map")}><div className={`sc-v ${activeBuses>0?"g":""}`}>{activeBuses}</div><div className="sc-l">{t.liveBuses}</div></div>
            <div className="sc" onClick={()=>navigate("/user/stops")}><div className="sc-v b">{routes.length}</div><div className="sc-l">{t.routes}</div></div>
            <div className="sc" onClick={()=>navigate("/user/history")}><div className="sc-v o">{tripHistory.length}</div><div className="sc-l">{t.trips}</div></div>
          </div>

          {/* QUICK ACCESS */}
          <div className="sh"><span className="st">{t.quickAccess}</span></div>
          <div className="qa-grid">
            <Link to="/user/map"     className="qa"><div className="qa-ic">🗺</div><div className="qa-lbl">{t.liveMap}</div></Link>
            <Link to="/user/stops"   className="qa"><div className="qa-ic">📍</div><div className="qa-lbl">{t.stops}</div></Link>
            <Link to="/user/history" className="qa"><div className="qa-ic">📋</div><div className="qa-lbl">{t.history}</div></Link>
            <Link to="/user/profile" className="qa"><div className="qa-ic">👤</div><div className="qa-lbl">{t.profile}</div></Link>
          </div>

          {/* LIVE BUSES */}
          {activeBuses>0&&(<>
            <div className="sh"><span className="st">{t.liveFleet}</span><Link to="/user/map" className="sl">{t.liveMap} →</Link></div>
            <div className="bc-row">
              {Object.values(buses).map((bus,i)=>(
                <div key={i} className="bc" onClick={()=>navigate("/user/map")}>
                  <div className="bc-top"><div className="bc-dot"/><span className="bc-lbl">{bus.label}</span></div>
                  <div className="bc-drv">👤 {bus.driver}</div>
                  <div className="bc-eta">{userPos&&bus.position?`ETA: ${etaMins(bus.position,userPos)} min`:`${bus.speed} km/h`}</div>
                </div>
              ))}
            </div>
          </>)}

          {/* ROUTES */}
          {routes.length>0&&(<>
            <div className="sh"><span className="st">{t.activeRoutes}</span><Link to="/user/stops" className="sl">{t.stops} →</Link></div>
            {routes.slice(0,3).map((r,i)=>(
              <div key={i} className="rc" onClick={()=>navigate("/user/map")}>
                <div className="rc-ic">🗺</div>
                <div><div className="rc-name">{r.name}</div><div className="rc-path">{r.startStop} → {r.endStop}</div></div>
                <div className="rc-stops">{r.stopCount} stops</div>
              </div>
            ))}
          </>)}

          {/* NOTIFICATIONS */}
          <div className="sh" style={{marginTop:6}}>
            <span className="st">{t.notifications} {unread>0&&`(${unread})`}</span>
            {unread>0&&<span className="sl" onClick={()=>setNotifs(p=>p.map(n=>({...n,unread:false})))}>{t.markRead}</span>}
          </div>
          {notifs.length===0
            ? <div className="no-data"><div>🔔</div>{t.noNotifs}</div>
            : notifs.slice(0,5).map(n=>(
              <div key={n.id} className={`nc ${n.unread?"unread":""}`} onClick={()=>setNotifs(p=>p.map(x=>x.id===n.id?{...x,unread:false}:x))}>
                <div className="nc-ic">{n.icon||"📢"}</div>
                <div style={{flex:1}}><div className="nc-title">{n.title||n.message||t.notifications}</div><div className="nc-sub">{n.sub||n.body||""}</div></div>
                <div style={{display:"flex",flexDirection:"column",alignItems:"flex-end",gap:4}}>
                  <span className="nc-time">{n.time||""}</span>
                  {n.unread&&<div className="nc-dot"/>}
                </div>
              </div>
            ))
          }
        </div>

        <nav className="bnav">
          <Link to="/user/dashboard" className="bni active"><FiHome size={18}/><span>{t.home}</span></Link>
          <Link to="/user/map"       className="bni"><FiMap   size={18}/><span>{t.map}</span></Link>
          <Link to="/user/stops"     className="bni"><FiMapPin size={18}/><span>{t.stops}</span></Link>
          <Link to="/user/history"   className="bni"><FiClock size={18}/><span>{t.history}</span></Link>
          <Link to="/user/profile"   className="bni"><FiUser  size={18}/><span>{t.profile}</span></Link>
        </nav>
      </div>
    </>
  );
}