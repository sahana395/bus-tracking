import { useState, useRef, useCallback } from "react";

const API_BASE = "http://localhost:5000";

export default function useVoiceETA({ distance, speed, passengers }) {
  const [transcript, setTranscript] = useState("");
  const [response, setResponse]     = useState("");
  const [listening, setListening]   = useState(false);
  const [loading, setLoading]       = useState(false);
  const recognitionRef = useRef(null);

  const speak = useCallback((text) => {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }, []);

  const fetchETA = useCallback(async (d, s, p) => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/predict-eta`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ distance: d, speed: s, passengers: p }),
      });
      const data = await res.json();
      const msg = data.message || `ETA is ${data.eta_minutes} minutes`;
      setResponse(msg);
      speak(msg);
    } catch {
      const fallback = "Sorry, I could not reach the ETA service.";
      setResponse(fallback);
      speak(fallback);
    } finally {
      setLoading(false);
    }
  }, [speak]);

  const startListening = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { alert("Speech recognition not supported."); return; }

    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.interimResults = false;

    recognition.onstart  = () => setListening(true);
    recognition.onend    = () => setListening(false);
    recognition.onerror  = () => setListening(false);

    recognition.onresult = (e) => {
      const said = e.results[0][0].transcript.toLowerCase();
      setTranscript(said);
      const isETA = said.includes("when") || said.includes("arrive") ||
                    said.includes("eta")  || said.includes("how long") || said.includes("bus");
      if (isETA) fetchETA(distance, speed, passengers);
      else { const m = "Try asking: When will my bus arrive?"; setResponse(m); speak(m); }
    };

    recognition.start();
  }, [distance, speed, passengers, fetchETA, speak]);

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  return { transcript, response, listening, loading, startListening, stopListening, fetchETA };
}