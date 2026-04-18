import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";

function IntroOne() {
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

        .intro-root {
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

        /* Grid */
        .intro-grid {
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
        .orb-1 { width: 450px; height: 450px; background: rgba(255,110,26,0.12); top: -100px; left: -120px; }
        .orb-2 { width: 350px; height: 350px; background: rgba(255,149,0,0.09); bottom: -80px; right: -80px; animation-delay: -4s; }
        @keyframes orbFloat {
          0%, 100% { transform: translate(0,0); }
          50% { transform: translate(20px, 15px); }
        }

        /* Corner accents */
        .corner {
          position: fixed;
          width: 50px; height: 50px;
          z-index: 1; opacity: 0.18;
        }
        .corner-tl { top: 20px; left: 20px; border-top: 1px solid #ff8c32; border-left: 1px solid #ff8c32; border-radius: 4px 0 0 0; }
        .corner-tr { top: 20px; right: 20px; border-top: 1px solid #ff8c32; border-right: 1px solid #ff8c32; border-radius: 0 4px 0 0; }
        .corner-bl { bottom: 20px; left: 20px; border-bottom: 1px solid #ff8c32; border-left: 1px solid #ff8c32; border-radius: 0 0 0 4px; }
        .corner-br { bottom: 20px; right: 20px; border-bottom: 1px solid #ff8c32; border-right: 1px solid #ff8c32; border-radius: 0 0 4px 0; }

        /* Top bar: skip */
        .intro-topbar {
          width: 100%;
          display: flex;
          justify-content: flex-end;
          position: relative;
          z-index: 2;
          opacity: 0;
          transition: opacity 0.4s ease;
        }
        .intro-topbar.show { opacity: 1; }

        .skip-btn {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 100px;
          padding: 8px 18px;
          font-size: 13px;
          font-family: 'DM Sans', sans-serif;
          color: rgba(255,255,255,0.35);
          cursor: pointer;
          transition: background 0.2s, color 0.2s, border-color 0.2s;
        }
        .skip-btn:hover {
          background: rgba(255,255,255,0.09);
          color: rgba(255,255,255,0.6);
          border-color: rgba(255,255,255,0.15);
        }

        /* Center illustration */
        .intro-visual {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          flex: 1;
          justify-content: center;
          gap: 0;
        }

        /* Road illustration */
        .road-scene {
          position: relative;
          width: 280px;
          height: 220px;
          margin-bottom: 48px;
          opacity: 0;
          transform: translateY(24px) scale(0.95);
          transition: opacity 0.6s ease, transform 0.6s cubic-bezier(0.34,1.3,0.64,1);
        }
        .road-scene.show { opacity: 1; transform: translateY(0) scale(1); }

        /* Road */
        .road {
          position: absolute;
          bottom: 0; left: 0; right: 0;
          height: 70px;
          background: rgba(255,255,255,0.04);
          border-radius: 16px;
          border: 1px solid rgba(255,255,255,0.06);
          overflow: hidden;
        }
        .road-line {
          position: absolute;
          top: 50%; left: -100%;
          transform: translateY(-50%);
          width: 300%;
          height: 2px;
          background: repeating-linear-gradient(
            90deg,
            rgba(255,140,50,0.4) 0px, rgba(255,140,50,0.4) 30px,
            transparent 30px, transparent 60px
          );
          animation: roadScroll 1.2s linear infinite;
        }
        @keyframes roadScroll {
          0% { transform: translateY(-50%) translateX(0); }
          100% { transform: translateY(-50%) translateX(60px); }
        }

        /* Bus on road */
        .bus-vehicle {
          position: absolute;
          bottom: 58px;
          left: 50%;
          transform: translateX(-50%);
          font-size: 72px;
          line-height: 1;
          filter: drop-shadow(0 8px 24px rgba(255,120,40,0.35));
          animation: busHover 2.5s ease-in-out infinite;
        }
        @keyframes busHover {
          0%, 100% { transform: translateX(-50%) translateY(0px); }
          50% { transform: translateX(-50%) translateY(-6px); }
        }

        /* Signal dots */
        .signal-dots {
          position: absolute;
          top: 10px;
          right: 24px;
          display: flex;
          flex-direction: column;
          gap: 5px;
          align-items: flex-end;
        }
        .signal-dot {
          height: 6px;
          border-radius: 3px;
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          opacity: 0;
          animation: signalPop 1.5s ease-in-out infinite;
        }
        .signal-dot:nth-child(1) { width: 8px; animation-delay: 0s; }
        .signal-dot:nth-child(2) { width: 16px; animation-delay: 0.15s; }
        .signal-dot:nth-child(3) { width: 24px; animation-delay: 0.3s; }
        @keyframes signalPop {
          0%, 60%, 100% { opacity: 0.15; }
          30% { opacity: 1; }
        }

        /* Location pin */
        .location-pin {
          position: absolute;
          top: 8px;
          left: 28px;
          font-size: 22px;
          animation: pinBounce 2s ease-in-out infinite;
          filter: drop-shadow(0 4px 8px rgba(255,100,30,0.5));
        }
        @keyframes pinBounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-5px); }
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
        .step-dot {
          width: 6px; height: 6px;
          border-radius: 50%;
          background: #ff8c32;
          box-shadow: 0 0 6px #ff8c32;
        }
        .step-pill span {
          font-family: 'Syne', sans-serif;
          font-size: 11px;
          font-weight: 600;
          color: #ff9d54;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        /* Heading */
        .intro-heading {
          font-family: 'Syne', sans-serif;
          font-size: 38px;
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
        .intro-heading.show { opacity: 1; transform: translateY(0); }
        .intro-heading span {
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }

        /* Subtext */
        .intro-sub {
          font-size: 15px;
          color: rgba(255,255,255,0.35);
          text-align: center;
          font-weight: 300;
          line-height: 1.6;
          max-width: 300px;
          opacity: 0;
          transform: translateY(10px);
          transition: opacity 0.5s ease, transform 0.5s ease;
        }
        .intro-sub.show { opacity: 1; transform: translateY(0); }

        /* Bottom section */
        .intro-bottom {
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
        .intro-bottom.show { opacity: 1; transform: translateY(0); }

        /* Dots indicator */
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

        /* Next button */
        .next-btn {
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
        .next-btn::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.15), transparent);
          opacity: 0;
          transition: opacity 0.2s;
        }
        .next-btn:hover::before { opacity: 1; }
        .next-btn:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 36px rgba(255,100,30,0.45);
        }
        .next-btn:active { transform: translateY(0); }

        .arrow-icon {
          width: 22px; height: 22px;
          background: rgba(255,255,255,0.2);
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 12px;
          transition: transform 0.2s;
        }
        .next-btn:hover .arrow-icon { transform: translateX(3px); }
      `}</style>

      <div className="intro-root">
        <div className="intro-grid" />
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="corner corner-tl" />
        <div className="corner corner-tr" />
        <div className="corner corner-bl" />
        <div className="corner corner-br" />

        {/* Top bar */}
        <div className={`intro-topbar ${phase >= 1 ? "show" : ""}`}>
          <button className="skip-btn" onClick={() => navigate("/login")}>Skip</button>
        </div>

        {/* Center content */}
        <div className="intro-visual">
          {/* Illustration */}
          <div className={`road-scene ${phase >= 1 ? "show" : ""}`}>
            <span className="location-pin">📍</span>
            <div className="signal-dots">
              <div className="signal-dot" />
              <div className="signal-dot" />
              <div className="signal-dot" />
            </div>
            <span className="bus-vehicle">🚌</span>
            <div className="road">
              <div className="road-line" />
            </div>
          </div>

          {/* Step pill */}
          <div className={`step-pill ${phase >= 2 ? "show" : ""}`}>
            <div className="step-dot" />
            <span>Step 1 of 2</span>
          </div>

          {/* Heading */}
          <h2 className={`intro-heading ${phase >= 3 ? "show" : ""}`}>
            Welcome to<br /><span>Bus Tracking</span>
          </h2>

          {/* Subtext */}
          <p className={`intro-sub ${phase >= 3 ? "show" : ""}`}>
            From your stop to your destination —<br />smarter, faster, always on time.
          </p>
        </div>

        {/* Bottom */}
        <div className={`intro-bottom ${phase >= 4 ? "show" : ""}`}>
          <div className="dots-row">
            <div className="dot active" />
            <div className="dot" />
          </div>
          <button className="next-btn" onClick={() => navigate("/intro-two")}>
            Continue
            <span className="arrow-icon">→</span>
          </button>
        </div>
      </div>
    </>
  );
}

export default IntroOne;