import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

function IntroTwo() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 100);
    const t2 = setTimeout(() => setPhase(2), 400);
    const t3 = setTimeout(() => setPhase(3), 700);
    const t4 = setTimeout(() => setPhase(4), 1000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); clearTimeout(t4); };
  }, []);

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .intro2-root {
          min-height: 100vh;
          background: #0a0a0f;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          font-family: 'DM Sans', sans-serif;
          overflow: hidden;
          position: relative;
          padding: 48px 28px 52px;
        }

        .intro2-grid {
          position: fixed;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,140,50,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,140,50,0.04) 1px, transparent 1px);
          background-size: 60px 60px;
          animation: gridMove 20s linear infinite;
          z-index: 0;
        }
        @keyframes gridMove {
          0% { transform: translateY(0); }
          100% { transform: translateY(60px); }
        }

        .orb {
          position: fixed;
          border-radius: 50%;
          filter: blur(100px);
          pointer-events: none;
          z-index: 0;
          animation: orbFloat 8s ease-in-out infinite;
        }
        .orb-1 { width: 450px; height: 450px; background: rgba(255,110,26,0.12); top: -100px; right: -120px; animation-delay: -2s; }
        .orb-2 { width: 350px; height: 350px; background: rgba(255,149,0,0.09); bottom: -80px; left: -80px; animation-delay: -5s; }
        @keyframes orbFloat {
          0%, 100% { transform: translate(0,0); }
          50% { transform: translate(20px, 15px); }
        }

        .corner {
          position: fixed;
          width: 50px; height: 50px;
          z-index: 1; opacity: 0.18;
        }
        .corner-tl { top: 20px; left: 20px; border-top: 1px solid #ff8c32; border-left: 1px solid #ff8c32; border-radius: 4px 0 0 0; }
        .corner-tr { top: 20px; right: 20px; border-top: 1px solid #ff8c32; border-right: 1px solid #ff8c32; border-radius: 0 4px 0 0; }
        .corner-bl { bottom: 20px; left: 20px; border-bottom: 1px solid #ff8c32; border-left: 1px solid #ff8c32; border-radius: 0 0 0 4px; }
        .corner-br { bottom: 20px; right: 20px; border-bottom: 1px solid #ff8c32; border-right: 1px solid #ff8c32; border-radius: 0 0 4px 0; }

        /* Top bar */
        .intro2-topbar {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          position: relative;
          z-index: 2;
          opacity: 0;
          transition: opacity 0.4s ease;
        }
        .intro2-topbar.show { opacity: 1; }

        .back-btn {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 100px;
          padding: 8px 16px;
          font-size: 13px;
          font-family: 'DM Sans', sans-serif;
          color: rgba(255,255,255,0.35);
          cursor: pointer;
          transition: background 0.2s, color 0.2s;
          display: flex; align-items: center; gap: 6px;
        }
        .back-btn:hover { background: rgba(255,255,255,0.09); color: rgba(255,255,255,0.6); }

        /* Visual scene */
        .intro2-visual {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          flex: 1;
          justify-content: center;
        }

        /* Map card illustration */
        .map-scene {
          width: 300px;
          height: 230px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 24px;
          position: relative;
          overflow: hidden;
          margin-bottom: 48px;
          opacity: 0;
          transform: translateY(24px) scale(0.95);
          transition: opacity 0.6s ease, transform 0.6s cubic-bezier(0.34,1.3,0.64,1);
          box-shadow: 0 20px 60px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05);
        }
        .map-scene.show { opacity: 1; transform: translateY(0) scale(1); }

        /* Map grid lines */
        .map-grid {
          position: absolute;
          inset: 0;
          background-image:
            linear-gradient(rgba(255,140,50,0.06) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,140,50,0.06) 1px, transparent 1px);
          background-size: 32px 32px;
        }

        /* Route path */
        .route-svg {
          position: absolute;
          inset: 0;
          width: 100%; height: 100%;
        }

        /* Stop dots */
        .stop {
          position: absolute;
          display: flex; align-items: center; justify-content: center;
        }
        .stop-dot {
          width: 10px; height: 10px;
          border-radius: 50%;
          background: rgba(255,140,50,0.3);
          border: 2px solid #ff8c32;
          box-shadow: 0 0 10px rgba(255,140,50,0.5);
        }
        .stop-dot.active {
          background: #ff8c32;
          animation: stopPulse 1.5s ease-in-out infinite;
        }
        @keyframes stopPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(255,140,50,0.6); }
          50% { box-shadow: 0 0 0 8px rgba(255,140,50,0); }
        }

        /* Bus marker on map */
        .bus-marker {
          position: absolute;
          font-size: 26px;
          filter: drop-shadow(0 4px 12px rgba(255,120,40,0.6));
          animation: markerMove 3s ease-in-out infinite;
          z-index: 2;
        }
        @keyframes markerMove {
          0%, 100% { transform: translate(0, 0); }
          33% { transform: translate(8px, -4px); }
          66% { transform: translate(-4px, 6px); }
        }

        /* ETA badge */
        .eta-badge {
          position: absolute;
          top: 14px;
          right: 14px;
          background: rgba(255,140,50,0.12);
          border: 1px solid rgba(255,140,50,0.25);
          border-radius: 10px;
          padding: 8px 12px;
          z-index: 3;
        }
        .eta-label {
          font-size: 9px;
          color: rgba(255,255,255,0.3);
          letter-spacing: 0.1em;
          text-transform: uppercase;
          font-family: 'Syne', sans-serif;
          display: block;
          margin-bottom: 2px;
        }
        .eta-value {
          font-family: 'Syne', sans-serif;
          font-size: 18px;
          font-weight: 800;
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          line-height: 1;
        }

        /* Feature chips */
        .chips-row {
          position: absolute;
          bottom: 14px;
          left: 14px;
          display: flex;
          gap: 6px;
        }
        .chip {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 100px;
          padding: 4px 10px;
          font-size: 10px;
          font-family: 'Syne', sans-serif;
          color: rgba(255,255,255,0.4);
          font-weight: 600;
          letter-spacing: 0.05em;
        }
        .chip.lit {
          background: rgba(255,140,50,0.1);
          border-color: rgba(255,140,50,0.2);
          color: #ff9d54;
        }

        /* Step pill */
        .step-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: rgba(255,140,50,0.1);
          border: 1px solid rgba(255,140,50,0.2);
          border-radius: 100px;
          padding: 5px 14px;
          margin-bottom: 20px;
          opacity: 0;
          transform: translateY(8px);
          transition: opacity 0.4s ease, transform 0.4s ease;
        }
        .step-pill.show { opacity: 1; transform: translateY(0); }
        .step-dot { width: 6px; height: 6px; border-radius: 50%; background: #ff8c32; box-shadow: 0 0 6px #ff8c32; }
        .step-pill span {
          font-family: 'Syne', sans-serif;
          font-size: 11px;
          font-weight: 600;
          color: #ff9d54;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        /* Heading */
        .intro2-heading {
          font-family: 'Syne', sans-serif;
          font-size: 36px;
          font-weight: 800;
          color: #fff;
          text-align: center;
          line-height: 1.1;
          letter-spacing: -0.02em;
          margin-bottom: 16px;
          opacity: 0;
          transform: translateY(14px);
          transition: opacity 0.5s ease, transform 0.5s ease;
        }
        .intro2-heading.show { opacity: 1; transform: translateY(0); }
        .intro2-heading span {
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        /* Feature list */
        .feature-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-bottom: 0;
          width: 100%;
          max-width: 320px;
          opacity: 0;
          transform: translateY(10px);
          transition: opacity 0.5s ease, transform 0.5s ease;
        }
        .feature-list.show { opacity: 1; transform: translateY(0); }

        .feature-item {
          display: flex;
          align-items: center;
          gap: 12px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.06);
          border-radius: 12px;
          padding: 12px 16px;
        }
        .feature-icon {
          width: 36px; height: 36px;
          border-radius: 10px;
          background: rgba(255,140,50,0.1);
          border: 1px solid rgba(255,140,50,0.18);
          display: flex; align-items: center; justify-content: center;
          font-size: 16px;
          flex-shrink: 0;
        }
        .feature-text strong {
          display: block;
          font-family: 'Syne', sans-serif;
          font-size: 13px;
          font-weight: 700;
          color: rgba(255,255,255,0.85);
          margin-bottom: 2px;
        }
        .feature-text span {
          font-size: 12px;
          color: rgba(255,255,255,0.3);
          font-weight: 300;
        }

        /* Bottom */
        .intro2-bottom {
          width: 100%;
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
          opacity: 0;
          transform: translateY(14px);
          transition: opacity 0.5s ease, transform 0.5s ease;
        }
        .intro2-bottom.show { opacity: 1; transform: translateY(0); }

        .dots-row {
          display: flex;
          gap: 6px;
          align-items: center;
        }
        .dot {
          width: 6px; height: 6px;
          border-radius: 3px;
          background: rgba(255,255,255,0.15);
          transition: all 0.3s;
        }
        .dot.active {
          width: 22px;
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          box-shadow: 0 0 8px rgba(255,140,50,0.5);
        }

        /* CTA button */
        .cta-btn {
          width: 100%;
          max-width: 340px;
          padding: 16px;
          background: linear-gradient(135deg, #ff8c32 0%, #ff4f1a 100%);
          border: none;
          border-radius: 14px;
          font-family: 'Syne', sans-serif;
          font-size: 16px;
          font-weight: 700;
          color: #fff;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 0 8px 28px rgba(255,100,30,0.38);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          position: relative;
          overflow: hidden;
          letter-spacing: 0.01em;
        }
        .cta-btn::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.15), transparent);
          opacity: 0;
          transition: opacity 0.2s;
        }
        .cta-btn:hover::before { opacity: 1; }
        .cta-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 36px rgba(255,100,30,0.45);
        }
        .cta-btn:active { transform: translateY(0); }

        .arrow-icon {
          width: 22px; height: 22px;
          background: rgba(255,255,255,0.2);
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 12px;
          transition: transform 0.2s;
        }
        .cta-btn:hover .arrow-icon { transform: translateX(3px); }
      `}</style>

      <div className="intro2-root">
        <div className="intro2-grid" />
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="corner corner-tl" />
        <div className="corner corner-tr" />
        <div className="corner corner-bl" />
        <div className="corner corner-br" />

        {/* Top bar */}
        <div className={`intro2-topbar ${phase >= 1 ? "show" : ""}`}>
          <button className="back-btn" onClick={() => navigate("/intro-one")}>
            ← Back
          </button>
          <div style={{ fontSize: 11, fontFamily: "'Syne',sans-serif", color: "rgba(255,255,255,0.18)", letterSpacing: "0.08em", textTransform: "uppercase" }}>
            2 of 2
          </div>
        </div>

        {/* Center */}
        <div className="intro2-visual">
          {/* Map scene */}
          <div className={`map-scene ${phase >= 1 ? "show" : ""}`}>
            <div className="map-grid" />

            {/* SVG route line */}
            <svg className="route-svg" viewBox="0 0 300 230" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M 40 180 Q 80 140 120 160 Q 160 180 200 130 Q 230 90 260 60"
                stroke="rgba(255,140,50,0.35)"
                strokeWidth="2"
                strokeDasharray="6 4"
                fill="none"
              />
              <path
                d="M 40 180 Q 80 140 120 160 Q 160 180 200 130 Q 230 90 260 60"
                stroke="rgba(255,140,50,0.15)"
                strokeWidth="6"
                fill="none"
              />
            </svg>

            {/* Stops */}
            <div className="stop" style={{ bottom: 40, left: 30 }}>
              <div className="stop-dot" />
            </div>
            <div className="stop" style={{ bottom: 62, left: 110 }}>
              <div className="stop-dot" />
            </div>
            <div className="stop" style={{ bottom: 90, left: 190 }}>
              <div className="stop-dot active" />
            </div>
            <div className="stop" style={{ top: 48, right: 32 }}>
              <div className="stop-dot" />
            </div>

            {/* Bus marker */}
            <div className="bus-marker" style={{ bottom: 88, left: 170 }}>🚌</div>

            {/* ETA badge */}
            <div className="eta-badge">
              <span className="eta-label">ETA</span>
              <span className="eta-value">3 min</span>
            </div>

            {/* Chips */}
            <div className="chips-row">
              <div className="chip lit">LIVE</div>
              <div className="chip">Route 42</div>
            </div>
          </div>

          {/* Step pill */}
          <div className={`step-pill ${phase >= 2 ? "show" : ""}`}>
            <div className="step-dot" />
            <span>Step 2 of 2</span>
          </div>

          {/* Heading */}
          <h2 className={`intro2-heading ${phase >= 3 ? "show" : ""}`}>
            Quick &amp; <span>Reliable</span><br />Bus Tracking
          </h2>

          {/* Features */}
          <div className={`feature-list ${phase >= 3 ? "show" : ""}`}>
            <div className="feature-item">
              <div className="feature-icon">📡</div>
              <div className="feature-text">
                <strong>Live GPS Updates</strong>
                <span>Real-time bus location every 5 seconds</span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">⏱</div>
              <div className="feature-text">
                <strong>Accurate ETA</strong>
                <span>Know exactly when your bus arrives</span>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">🔔</div>
              <div className="feature-text">
                <strong>Smart Alerts</strong>
                <span>Get notified before your stop</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom */}
        <div className={`intro2-bottom ${phase >= 4 ? "show" : ""}`}>
          <div className="dots-row">
            <div className="dot" />
            <div className="dot active" />
          </div>
          <button className="cta-btn" onClick={() => navigate("/login")}>
            Get Started
            <span className="arrow-icon">→</span>
          </button>
        </div>
      </div>
    </>
  );
}

export default IntroTwo;