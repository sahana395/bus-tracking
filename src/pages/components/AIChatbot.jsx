import React, { useState } from "react";

export default function AIChatbot({ nearestBus, nearestStop }) {
  const [messages, setMessages] = useState([
    { from: "bot", text: "Hi 👋 Ask me about buses!" },
  ]);
  const [input, setInput] = useState("");

  const getBotReply = (msg) => {
    msg = msg.toLowerCase();

    if (msg.includes("when") || msg.includes("eta")) {
      if (!nearestBus || !nearestStop) return "No bus data available.";

      const distance = nearestStop.distance || 1;
      const speed = nearestBus.speed || 30;
      const eta = ((distance / speed) * 60).toFixed(1);

      return `🚌 Bus will arrive in ~${eta} minutes`;
    }

    if (msg.includes("nearest bus")) {
      return nearestBus
        ? `🚌 Nearest bus: ${nearestBus.busLabel || "Bus"}`
        : "No buses found";
    }

    if (msg.includes("stop")) {
      return nearestStop
        ? `🚏 Nearest stop: ${nearestStop.name}`
        : "No stops found";
    }

    return "🤖 I can help with bus ETA, nearest bus, and stops!";
  };

  const sendMessage = () => {
    if (!input.trim()) return;

    const userMsg = { from: "user", text: input };
    const botMsg = { from: "bot", text: getBotReply(input) };

    setMessages([...messages, userMsg, botMsg]);
    setInput("");
  };

  return (
    <div style={styles.chatBox}>
      <div style={styles.messages}>
        {messages.map((m, i) => (
          <div key={i} style={m.from === "user" ? styles.user : styles.bot}>
            {m.text}
          </div>
        ))}
      </div>

      <div style={styles.inputRow}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about bus..."
          style={styles.input}
        />
        <button onClick={sendMessage}>Send</button>
      </div>
    </div>
  );
}

const styles = {
  chatBox: {
    marginTop: 20,
    background: "#111",
    padding: 10,
    borderRadius: 10,
  },
  messages: {
    maxHeight: 200,
    overflowY: "auto",
    marginBottom: 10,
  },
  user: { textAlign: "right", color: "#0af" },
  bot: { textAlign: "left", color: "#0f0" },
  inputRow: { display: "flex", gap: 5 },
  input: { flex: 1 },
};