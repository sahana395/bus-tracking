/* eslint-disable */
import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";

function Signup() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleSignup = (e) => {
    e.preventDefault();
    setError("");

    if (!name || !email || !password) {
      setError("All fields are required!");
      return;
    }
    if (password.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    setIsLoading(true);
    setTimeout(() => {
      setIsLoading(false);
      setSuccess(true);
    }, 1200);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .signup-root {
          min-height: 100vh;
          background: #0a0a0f;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: 'DM Sans', sans-serif;
          overflow: hidden;
          position: relative;
        }

        .signup-grid {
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
        .orb-1 { width: 450px; height: 450px; background: rgba(255,110,26,0.12); bottom: -120px; left: -100px; animation-delay: -3s; }
        .orb-2 { width: 350px; height: 350px; background: rgba(255,149,0,0.09); top: -80px; right: -80px; animation-delay: -6s; }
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

        /* Card */
        .signup-card {
          position: relative;
          z-index: 1;
          width: 100%;
          max-width: 440px;
          margin: 20px;
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 24px;
          padding: 48px 44px;
          backdrop-filter: blur(20px);
          box-shadow:
            0 0 0 1px rgba(255,140,50,0.06),
            0 40px 80px rgba(0,0,0,0.6),
            inset 0 1px 0 rgba(255,255,255,0.06);
        }

        /* Badge */
        .bus-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(255,140,50,0.1);
          border: 1px solid rgba(255,140,50,0.22);
          border-radius: 100px;
          padding: 6px 14px 6px 8px;
          margin-bottom: 28px;
        }
        .bus-icon {
          width: 28px; height: 28px;
          background: linear-gradient(135deg, #ff8c32, #ff4f1a);
          border-radius: 8px;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px;
        }
        .bus-badge span {
          font-family: 'Syne', sans-serif;
          font-size: 12px;
          font-weight: 600;
          color: #ff9d54;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .signup-title {
          font-family: 'Syne', sans-serif;
          font-size: 34px;
          font-weight: 800;
          color: #fff;
          line-height: 1.1;
          margin-bottom: 6px;
          letter-spacing: -0.02em;
        }
        .signup-title span {
          background: linear-gradient(90deg, #ff8c32, #ffb347);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .signup-subtitle {
          font-size: 14px;
          color: rgba(255,255,255,0.3);
          margin-bottom: 32px;
          font-weight: 300;
        }

        /* Error */
        .error-box {
          background: rgba(255,60,60,0.08);
          border: 1px solid rgba(255,60,60,0.2);
          border-radius: 10px;
          padding: 12px 14px;
          margin-bottom: 18px;
          display: flex;
          align-items: center;
          gap: 8px;
          animation: shake 0.4s ease;
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20%, 60% { transform: translateX(-6px); }
          40%, 80% { transform: translateX(6px); }
        }
        .error-box p { font-size: 13px; color: #ff7a7a; }

        /* Success */
        .success-box {
          text-align: center;
          padding: 24px 0 8px;
          animation: fadeUp 0.5s ease;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .success-icon {
          width: 72px; height: 72px;
          background: linear-gradient(135deg, rgba(255,140,50,0.15), rgba(255,80,26,0.08));
          border: 1px solid rgba(255,140,50,0.25);
          border-radius: 20px;
          display: flex; align-items: center; justify-content: center;
          font-size: 34px;
          margin: 0 auto 20px;
          box-shadow: 0 0 40px rgba(255,140,50,0.2);
        }
        .success-title {
          font-family: 'Syne', sans-serif;
          font-size: 22px;
          font-weight: 800;
          color: #fff;
          margin-bottom: 8px;
        }
        .success-sub {
          font-size: 14px;
          color: rgba(255,255,255,0.3);
          margin-bottom: 28px;
          font-weight: 300;
        }

        /* Form */
        .form-group { margin-bottom: 15px; }
        .form-label {
          display: block;
          font-size: 12px;
          font-weight: 500;
          color: rgba(255,255,255,0.35);
          letter-spacing: 0.06em;
          text-transform: uppercase;
          margin-bottom: 8px;
        }
        .input-wrapper { position: relative; }
        .input-icon {
          position: absolute;
          left: 16px;
          top: 50%;
          transform: translateY(-50%);
          color: rgba(255,255,255,0.18);
          font-size: 15px;
          pointer-events: none;
          transition: color 0.2s;
        }
        .form-input {
          width: 100%;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          padding: 14px 16px 14px 44px;
          font-size: 15px;
          font-family: 'DM Sans', sans-serif;
          color: #fff;
          outline: none;
          transition: border-color 0.2s, background 0.2s, box-shadow 0.2s;
        }
        .form-input::placeholder { color: rgba(255,255,255,0.15); }
        .form-input:focus {
          border-color: rgba(255,140,50,0.5);
          background: rgba(255,255,255,0.06);
          box-shadow: 0 0 0 3px rgba(255,140,50,0.08);
        }
        .input-wrapper:focus-within .input-icon { color: rgba(255,140,50,0.6); }

        .password-toggle {
          position: absolute;
          right: 14px;
          top: 50%;
          transform: translateY(-50%);
          background: none;
          border: none;
          color: rgba(255,255,255,0.22);
          cursor: pointer;
          font-size: 15px;
          padding: 4px;
          transition: color 0.2s;
          line-height: 1;
        }
        .password-toggle:hover { color: rgba(255,255,255,0.6); }

        /* Password strength */
        .strength-row {
          display: flex;
          gap: 4px;
          margin-top: 8px;
          align-items: center;
        }
        .strength-bar {
          flex: 1;
          height: 3px;
          border-radius: 2px;
          background: rgba(255,255,255,0.07);
          transition: background 0.3s;
        }
        .strength-bar.weak { background: #ff4444; }
        .strength-bar.fair { background: #ffaa00; }
        .strength-bar.strong { background: #44cc88; }
        .strength-label {
          font-size: 11px;
          color: rgba(255,255,255,0.25);
          margin-left: 6px;
          min-width: 40px;
          font-family: 'Syne', sans-serif;
        }
        .strength-label.weak { color: #ff6666; }
        .strength-label.fair { color: #ffaa00; }
        .strength-label.strong { color: #44cc88; }

        /* Submit */
        .submit-btn {
          width: 100%;
          margin-top: 24px;
          padding: 15px;
          background: linear-gradient(135deg, #ff8c32 0%, #ff4f1a 100%);
          border: none;
          border-radius: 12px;
          font-family: 'Syne', sans-serif;
          font-size: 16px;
          font-weight: 700;
          color: #fff;
          cursor: pointer;
          transition: transform 0.15s, box-shadow 0.15s;
          box-shadow: 0 8px 24px rgba(255,100,30,0.35);
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          letter-spacing: 0.01em;
          position: relative;
          overflow: hidden;
        }
        .submit-btn::before {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(135deg, rgba(255,255,255,0.15), transparent);
          opacity: 0;
          transition: opacity 0.2s;
        }
        .submit-btn:hover:not(:disabled)::before { opacity: 1; }
        .submit-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 12px 32px rgba(255,100,30,0.45);
        }
        .submit-btn:active:not(:disabled) { transform: translateY(0); }
        .submit-btn:disabled { opacity: 0.65; cursor: not-allowed; }

        .spinner {
          width: 18px; height: 18px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Login link */
        .login-row {
          text-align: center;
          margin-top: 24px;
          font-size: 14px;
          color: rgba(255,255,255,0.25);
        }
        .login-link {
          color: #ff8c32;
          text-decoration: none;
          font-weight: 500;
          transition: color 0.2s;
          margin-left: 4px;
        }
        .login-link:hover { color: #ffb347; }

        /* Terms note */
        .terms-note {
          text-align: center;
          font-size: 11px;
          color: rgba(255,255,255,0.15);
          margin-top: 16px;
          line-height: 1.6;
        }

        /* Card bottom dots */
        .card-dots {
          position: absolute;
          bottom: -1px;
          left: 50%;
          transform: translateX(-50%);
          display: flex;
          gap: 6px;
        }
        .card-dots span {
          width: 4px; height: 4px;
          border-radius: 50%;
          background: rgba(255,140,50,0.35);
        }
        .card-dots span:nth-child(2) { background: rgba(255,140,50,0.55); width: 24px; border-radius: 2px; }
        .card-dots span:nth-child(3) { background: rgba(255,140,50,0.35); }
      `}</style>

      <div className="signup-root">
        <div className="signup-grid" />
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="corner corner-tl" />
        <div className="corner corner-tr" />
        <div className="corner corner-bl" />
        <div className="corner corner-br" />

        <motion.div
          className="signup-card"
          initial={{ x: 300, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.34, 1.2, 0.64, 1] }}
        >
          {success ? (
            /* ── Success state ── */
            <div className="success-box">
              <div className="success-icon">🎉</div>
              <div className="success-title">You're all set!</div>
              <p className="success-sub">Your account has been created.<br />Welcome aboard.</p>
              <Link to="/" style={{ textDecoration: "none" }}>
                <button className="submit-btn" style={{ marginTop: 0 }}>
                  Go to Login →
                </button>
              </Link>
            </div>
          ) : (
            <>
              {/* Badge */}
              <div className="bus-badge">
                <div className="bus-icon">🚌</div>
                <span>BusTrack Pro</span>
              </div>

              <h1 className="signup-title">Create your<br /><span>account.</span></h1>
              <p className="signup-subtitle">Join thousands tracking smarter every day.</p>

              {/* Error */}
              {error && (
                <div className="error-box">
                  <span>⚠️</span>
                  <p>{error}</p>
                </div>
              )}

              <form onSubmit={handleSignup}>
                {/* Name */}
                <div className="form-group">
                  <label className="form-label">Full name</label>
                  <div className="input-wrapper">
                    <input
                      className="form-input"
                      type="text"
                      placeholder="John Doe"
                      value={name}
                      onChange={(e) => { setName(e.target.value); setError(""); }}
                    />
                    <span className="input-icon">👤</span>
                  </div>
                </div>

                {/* Email */}
                <div className="form-group">
                  <label className="form-label">Email address</label>
                  <div className="input-wrapper">
                    <input
                      className="form-input"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => { setEmail(e.target.value); setError(""); }}
                    />
                    <span className="input-icon">✉</span>
                  </div>
                </div>

                {/* Password */}
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <div className="input-wrapper">
                    <input
                      className="form-input"
                      type={showPassword ? "text" : "password"}
                      placeholder="Min. 4 characters"
                      value={password}
                      onChange={(e) => { setPassword(e.target.value); setError(""); }}
                    />
                    <span className="input-icon">🔒</span>
                    <button
                      type="button"
                      className="password-toggle"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? "🙈" : "👁"}
                    </button>
                  </div>
                  {/* Strength meter */}
                  {password.length > 0 && (() => {
                    const len = password.length;
                    const level = len < 4 ? "weak" : len < 8 ? "fair" : "strong";
                    const bars = level === "weak" ? 1 : level === "fair" ? 2 : 3;
                    return (
                      <div className="strength-row">
                        {[1,2,3].map(i => (
                          <div key={i} className={`strength-bar ${i <= bars ? level : ""}`} />
                        ))}
                        <span className={`strength-label ${level}`}>
                          {level.charAt(0).toUpperCase() + level.slice(1)}
                        </span>
                      </div>
                    );
                  })()}
                </div>

                <button type="submit" className="submit-btn" disabled={isLoading}>
                  {isLoading ? (
                    <><div className="spinner" /> Creating account...</>
                  ) : (
                    <>Create Account →</>
                  )}
                </button>
              </form>

              <p className="terms-note">
                By signing up, you agree to our Terms of Service<br />and Privacy Policy.
              </p>

              <div className="login-row">
                Already have an account?
                <Link to="/" className="login-link">Sign in</Link>
              </div>
            </>
          )}

          <div className="card-dots">
            <span /><span /><span />
          </div>
        </motion.div>
      </div>
    </>
  );
}

export default Signup;