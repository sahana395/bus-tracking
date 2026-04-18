/* eslint-disable */
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser, FiWifi, FiWifiOff } from "react-icons/fi";
import { useUser } from "../context/UserContext";

/* ─────────────────────────────────────────────
   HAVERSINE — distance in km between two coords
───────────────────────────────────────────── */
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/* ─────────────────────────────────────────────
   SMART FUNCTIONS
───────────────────────────────────────────── */
function calculateETA(distance, speed) {
  if (!distance || !speed || speed <= 0) return "N/A";
  return Math.round((distance / speed) * 60) + " mins";
}

function predictDelay(speed) {
  if (speed < 15) return { text: "High Delay 🚨", color: "#ff5c5c" };
  if (speed < 25) return { text: "Slight Delay ⚠️", color: "#ffaa33" };
  return { text: "On Time ✅", color: "#44cc88" };
}

function crowdLevel(passengers) {
  if (passengers > 40) return { text: "High 🔴", color: "#ff5c5c" };
  if (passengers > 20) return { text: "Medium 🟡", color: "#ffaa33" };
  return { text: "Low 🟢", color: "#44cc88" };
}

function leaveNowAlert(distance, eta) {
  const walkSpeed = 5;
  const timeToReach = (distance / walkSpeed) * 60;
  const etaMin = parseInt(eta);
  if (isNaN(etaMin)) return "⏳ Calculating...";
  if (timeToReach >= etaMin - 2) return "🚶 Leave now!";
  return "⏳ You have time";
}

/* ─────────────────────────────────────────────
   MOCK DATA (offline fallback)
───────────────────────────────────────────── */
const MOCK_ALL_BUSES = {
  bus1: { busLabel: "B-101", distanceToNext: 2.1, speed: 34, passengers: 18, nextStop: "Central Stop", lat: 11.0168, lng: 76.9558 },
  bus2: { busLabel: "B-202", distanceToNext: 3.5, speed: 22, passengers: 30, nextStop: "Market Road", lat: 11.0250, lng: 76.9650 },
  bus3: { busLabel: "B-305", distanceToNext: 1.2, speed: 40, passengers: 10, nextStop: "Lake View", lat: 11.0100, lng: 76.9480 },
};

/* ─────────────────────────────────────────────
   NEAREST BUS SELECTOR
   Returns the bus object closest to user's location
───────────────────────────────────────────── */
function findNearestBus(allBuses, userLat, userLng) {
  let nearest = null;
  let minDist = Infinity;

  Object.entries(allBuses).forEach(([id, bus]) => {
    if (bus.lat == null || bus.lng == null) return;
    const dist = haversine(userLat, userLng, bus.lat, bus.lng);
    if (dist < minDist) {
      minDist = dist;
      nearest = { ...bus, _id: id, _distFromUser: dist };
    }
  });

  return nearest;
}
// Inside UserDashboard, after findNearestBus()
console.log("User location:", userLocation);
console.log("All buses:", allBuses);
console.log("Nearest bus selected:", busData._id, busData._distFromUser + " km");
/* ─────────────────────────────────────────────
   ONLINE / OFFLINE STATUS HOOK
───────────────────────────────────────────── */
function useOnlineStatus() {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const connRef = ref(database, ".info/connected");
    const unsub = onValue(connRef, (snap) => setOnline(snap.val() === true));
    return () => unsub();
  }, []);

  return online;
}

/* ─────────────────────────────────────────────
   AI CHAT WIDGET
───────────────────────────────────────────── */
function AIChatWidget({ busData, onClose }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "🤖 Ask about your bus!" },
  ]);
  const [input, setInput] = useState("");

  const send = () => {
    if (!input.trim()) return;
    const msg = input.toLowerCase();
    setInput("");

    let reply = "🤖 Try asking about arrival, crowd, delay, or leave time.";
    if (msg.includes("arrival") || msg.includes("eta"))
      reply = `🚌 ETA: ${calculateETA(busData.distanceToNext, busData.speed)}`;
    else if (msg.includes("crowd"))
      reply = `👥 ${crowdLevel(busData.passengers).text}`;
    else if (msg.includes("delay"))
      reply = `⚠️ ${predictDelay(busData.speed).text}`;
    else if (msg.includes("leave"))
      reply = leaveNowAlert(
        busData.distanceToNext,
        calculateETA(busData.distanceToNext, busData.speed)
      );
    else if (msg.includes("stop"))
      reply = `🚏 Next stop: ${busData.nextStop}`;
    else if (msg.includes("bus") || msg.includes("number"))
      reply = `🚌 Bus: ${busData.busLabel}`;

    setMessages((p) => [
      ...p,
      { role: "user", content: input },
      { role: "assistant", content: reply },
    ]);
  };

  return (
    <div
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        background: "#111",
        color: "#fff",
        padding: 12,
        maxHeight: "40vh",
        display: "flex",
        flexDirection: "column",
        gap: 8,
        zIndex: 1000,
      }}
    >
      <div style={{ overflowY: "auto", flex: 1 }}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              textAlign: m.role === "user" ? "right" : "left",
              margin: "4px 0",
              color: m.role === "user" ? "#aef" : "#fff",
            }}
          >
            {m.content}
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Ask about arrival, crowd, delay..."
          style={{ flex: 1, padding: "6px 10px", borderRadius: 6, border: "none" }}
        />
        <button onClick={send} style={{ padding: "6px 12px" }}>Send</button>
        <button onClick={onClose} style={{ padding: "6px 12px" }}>✕</button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   MAIN DASHBOARD
───────────────────────────────────────────── */
export default function UserDashboard() {
  const { darkMode = true } = useUser?.() || {};

  const [allBuses, setAllBuses] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAI, setShowAI] = useState(false);
  const isOnline = useOnlineStatus();

  /* ── Get user's GPS location once ── */
  useEffect(() => {
    if (!navigator.geolocation) {
      // Fallback: Salem, Tamil Nadu
      setUserLocation({ lat: 11.6643, lng: 78.1460 });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setUserLocation({ lat: coords.latitude, lng: coords.longitude }),
      () => setUserLocation({ lat: 11.6643, lng: 78.1460 }) // fallback on deny
    );
  }, []);

  /* ── Firebase: listen to ALL buses in real-time ── */
  useEffect(() => {
    let unsub;
    try {
      const busesRef = ref(database, "buses");

      unsub = onValue(
        busesRef,
        (snap) => {
          const data = snap.exists() ? snap.val() : MOCK_ALL_BUSES;
          localStorage.setItem("allBusData", JSON.stringify(data));
          setAllBuses(data);
          setLoading(false);
        },
        (error) => {
          console.error("Firebase error:", error);
          const cached = JSON.parse(localStorage.getItem("allBusData") || "null");
          setAllBuses(cached || MOCK_ALL_BUSES);
          setLoading(false);
        }
      );
    } catch {
      const cached = JSON.parse(localStorage.getItem("allBusData") || "null");
      setAllBuses(cached || MOCK_ALL_BUSES);
      setLoading(false);
    }

    return () => unsub?.();
  }, []);

  if (loading || !userLocation) return <div style={{ padding: 20 }}>Loading...</div>;

  /* ── Pick nearest bus ── */
  const busData = findNearestBus(allBuses, userLocation.lat, userLocation.lng);

  if (!busData) return <div style={{ padding: 20 }}>No buses found.</div>;

  const eta = calculateETA(busData.distanceToNext, busData.speed);
  const delay = predictDelay(busData.speed);
  const crowd = crowdLevel(busData.passengers);
  const leaveMsg = leaveNowAlert(busData.distanceToNext, eta);
  const distFromUser = busData._distFromUser?.toFixed(2);

  return (
    <div style={{ padding: 20 }}>
      {/* Online/offline banner */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 6,
          marginBottom: 12,
          fontSize: 13,
          color: isOnline ? "#44cc88" : "#ff5c5c",
        }}
      >
        {isOnline ? <FiWifi /> : <FiWifiOff />}
        {isOnline ? "Live data" : "Offline — showing cached data"}
      </div>

      <h2>🚌 SmartBus AI Dashboard</h2>

      {/* MAIN CARD */}
      <div style={{ background: "#222", padding: 20, borderRadius: 10, marginBottom: 16 }}>
        <h3 style={{ margin: "0 0 4px" }}>{busData.busLabel}</h3>
        <p style={{ margin: "0 0 8px", fontSize: 13, color: "#aaa" }}>
          Nearest bus · {distFromUser} km from you
        </p>
        <h1 style={{ margin: "0 0 8px" }}>{eta}</h1>
        <p style={{ margin: "0 0 4px" }}>Next Stop: {busData.nextStop}</p>
        <p style={{ color: delay.color, margin: "4px 0" }}>{delay.text}</p>
        <p style={{ color: crowd.color, margin: "4px 0" }}>{crowd.text}</p>
        <p style={{ margin: "8px 0 0" }}>{leaveMsg}</p>
      </div>

      {/* Nearby buses list */}
      <div style={{ marginBottom: 16 }}>
        <h4 style={{ marginBottom: 8 }}>All buses nearby</h4>
        {Object.entries(allBuses)
          .map(([id, bus]) => ({
            ...bus,
            _id: id,
            _dist: bus.lat && bus.lng
              ? haversine(userLocation.lat, userLocation.lng, bus.lat, bus.lng).toFixed(2)
              : "?",
          }))
          .sort((a, b) => parseFloat(a._dist) - parseFloat(b._dist))
          .map((bus) => (
            <div
              key={bus._id}
              style={{
                background: bus._id === busData._id ? "#2a3a2a" : "#1a1a1a",
                border: bus._id === busData._id ? "1px solid #44cc88" : "1px solid #333",
                borderRadius: 8,
                padding: "10px 14px",
                marginBottom: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong>{bus.busLabel}</strong>
                <span style={{ marginLeft: 8, fontSize: 12, color: "#aaa" }}>
                  → {bus.nextStop}
                </span>
              </div>
              <div style={{ fontSize: 13, color: "#ccc" }}>
                {bus._dist} km · ETA {calculateETA(bus.distanceToNext, bus.speed)}
                {bus._id === busData._id && (
                  <span style={{ marginLeft: 8, color: "#44cc88", fontSize: 12 }}>● Nearest</span>
                )}
              </div>
            </div>
          ))}
      </div>

      {/* ACTIONS */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          onClick={() =>
            window.open(
              `https://www.google.com/maps/dir/?api=1&destination=${busData.lat},${busData.lng}`
            )
          }
        >
          📍 Navigate
        </button>
        <button onClick={() => setShowAI(true)}>🤖 AI Chat</button>
      </div>

      {showAI && <AIChatWidget busData={busData} onClose={() => setShowAI(false)} />}

      {/* NAVBAR */}
      <nav style={{ marginTop: 10, display: "flex", gap: 16 }}>
        <button><FiHome /> Home</button>
        <button><FiMap /> Map</button>
        <button><FiMapPin /> Stops</button>
        <button><FiClock /> Nearby</button>
        <Link to="/user/profile"><FiUser /> Profile</Link>
      </nav>
    </div>
  );
}