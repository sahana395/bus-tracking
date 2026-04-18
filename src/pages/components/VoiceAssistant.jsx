import React from "react";

export default function VoiceAssistant({ nearestBus, nearestStop }) {

  const startListening = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert("Voice not supported");
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.start();

    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript.toLowerCase();
      handleCommand(text);
    };
  };

  const speak = (msg) => {
    const speech = new SpeechSynthesisUtterance(msg);
    window.speechSynthesis.speak(speech);
  };

  const handleCommand = (text) => {
    if (text.includes("when")) {
      const distance = nearestStop?.distance || 1;
      const speed = nearestBus?.speed || 30;
      const eta = ((distance / speed) * 60).toFixed(1);

      speak(`Your bus will arrive in ${eta} minutes`);
    }

    else if (text.includes("nearest bus")) {
      speak(`Nearest bus is ${nearestBus?.busLabel || "unknown"}`);
    }

    else if (text.includes("stop")) {
      speak(`Nearest stop is ${nearestStop?.name || "unknown"}`);
    }

    else {
      speak("Sorry, I didn't understand");
    }
  };

  return (
    <button onClick={startListening} style={styles.btn}>
      🎤 Talk to AI
    </button>
  );
}

const styles = {
  btn: {
    marginTop: 20,
    padding: 10,
    borderRadius: 10,
    background: "#0077ff",
    color: "#fff",
    border: "none",
  },
};