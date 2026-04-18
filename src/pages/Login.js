import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";

const USERS = [
  { email: "admin@gmail.com",   password: "1234", role: "admin"  },
  { email: "user@gmail.com",    password: "1234", role: "user"   },
  { email: "driver1@gmail.com", password: "1234", role: "driver", name: "Rajan K.",  busId: "bus1" },
  { email: "driver2@gmail.com", password: "1234", role: "driver", name: "Suresh M.", busId: "bus2" },
  { email: "driver3@gmail.com", password: "1234", role: "driver", name: "Arjun P.",  busId: "bus3" },
];

const BUS_OPTIONS = [
  { id: "bus1", label: "Bus 01" },
  { id: "bus2", label: "Bus 02" },
  { id: "bus3", label: "Bus 03" },
  { id: "bus4", label: "Bus 04" },
  { id: "bus5", label: "Bus 05" },
];

function Login() {
  const navigate = useNavigate();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole]         = useState("user");
  const [busId, setBusId]       = useState("bus1");
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [mounted, setMounted]   = useState(false);

  useEffect(() => {
    setMounted(true);
    const isLoggedIn = localStorage.getItem("isLoggedIn");
    const r = localStorage.getItem("role");
    if (isLoggedIn === "true") {
      if (r === "admin")  navigate("/admin-dashboard");
      else if (r === "user")   navigate("/user/dashboard");
      else if (r === "driver") navigate("/driver-dashboard");
    }
  }, [navigate]);

  const handleLogin = (e) => {
    e.preventDefault();
    setError("");
    if (!email || !password) { setError("All fields are required!"); return; }

    setLoading(true);
    setTimeout(() => {
      const user = USERS.find(u => u.email === email && u.password === password && u.role === role);

      if (user) {
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("role", user.role);
        localStorage.setItem("userEmail", user.email);

        if (user.role === "driver") {
          // Driver selects bus manually on login form
          localStorage.setItem("driverName", user.name || email.split("@")[0]);
          localStorage.setItem("driverBusId", busId);
          localStorage.setItem("driverBusLabel", BUS_OPTIONS.find(b => b.id === busId)?.label || busId);
          navigate("/driver-dashboard");
        } else if (user.role === "admin") {
          navigate("/admin-dashboard");
        } else {
          navigate("/user/dashboard");
        }
      } else {
        setError("Invalid credentials or wrong role selected.");
        setLoading(false);
      }
    }, 900);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        .lg-root{min-height:100vh;background:#0a0a0f;display:flex;align-items:center;justify-content:center;font-family:'DM Sans',sans-serif;overflow:hidden;position:relative}
        .lg-root::before{content:'';position:fixed;inset:0;background:radial-gradient(ellipse 80% 60% at 20% 10%,rgba(255,140,50,0.12) 0%,transparent 60%),radial-gradient(ellipse 60% 80% at 80% 90%,rgba(255,80,30,0.10) 0%,transparent 60%);pointer-events:none;z-index:0}
        .lg-grid{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.04) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none}
        @keyframes gm{100%{transform:translateY(60px)}}
        .orb{position:fixed;border-radius:50%;filter:blur(80px);opacity:.15;pointer-events:none;z-index:0;animation:of 8s ease-in-out infinite}
        .orb1{width:400px;height:400px;background:#ff6b1a;top:-100px;left:-100px}
        .orb2{width:300px;height:300px;background:#ff9500;bottom:-50px;right:-50px;animation-delay:-4s}
        @keyframes of{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(30px,20px) scale(1.05)}}
        .card{position:relative;z-index:1;width:100%;max-width:460px;margin:20px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.08);border-radius:24px;padding:44px 42px;backdrop-filter:blur(20px);box-shadow:0 0 0 1px rgba(255,140,50,0.08),0 40px 80px rgba(0,0,0,0.6),inset 0 1px 0 rgba(255,255,255,0.06);opacity:${mounted?1:0};transform:${mounted?'translateY(0)':'translateY(30px)'};transition:opacity .6s ease,transform .6s ease}
        .badge{display:inline-flex;align-items:center;gap:8px;background:rgba(255,140,50,0.12);border:1px solid rgba(255,140,50,0.25);border-radius:100px;padding:6px 14px 6px 8px;margin-bottom:26px}
        .badge-icon{width:28px;height:28px;background:linear-gradient(135deg,#ff8c32,#ff4f1a);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px}
        .badge span{font-family:'Syne',sans-serif;font-size:12px;font-weight:600;color:#ff9d54;letter-spacing:.08em;text-transform:uppercase}
        .title{font-family:'Syne',sans-serif;font-size:34px;font-weight:800;color:#fff;line-height:1.1;margin-bottom:6px;letter-spacing:-.02em}
        .title span{background:linear-gradient(90deg,#ff8c32,#ffb347);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
        .subtitle{font-size:13px;color:rgba(255,255,255,0.3);margin-bottom:28px;font-weight:300}
        .err{background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.2);border-radius:10px;padding:11px 13px;margin-bottom:16px;display:flex;align-items:center;gap:8px;animation:shake .4s ease;font-size:13px;color:#ff7a7a}
        @keyframes shake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
        .fg{margin-bottom:14px}
        .flabel{display:block;font-size:11px;font-weight:500;color:rgba(255,255,255,0.35);letter-spacing:.06em;text-transform:uppercase;margin-bottom:7px}
        .iw{position:relative}
        .ii{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:rgba(255,255,255,0.18);font-size:15px;pointer-events:none;transition:color .2s}
        .inp{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:11px;padding:13px 14px 13px 42px;font-size:14px;font-family:'DM Sans',sans-serif;color:#fff;outline:none;transition:border-color .2s,box-shadow .2s}
        .inp::placeholder{color:rgba(255,255,255,0.15)}
        .inp:focus{border-color:rgba(255,140,50,.5);box-shadow:0 0 0 3px rgba(255,140,50,.08)}
        .iw:focus-within .ii{color:rgba(255,140,50,.6)}
        .pw-toggle{position:absolute;right:12px;top:50%;transform:translateY(-50%);background:none;border:none;color:rgba(255,255,255,0.22);cursor:pointer;font-size:15px;padding:4px;transition:color .2s}
        .pw-toggle:hover{color:rgba(255,255,255,.6)}
        /* Role tabs */
        .role-tabs{display:flex;gap:6px;margin-bottom:14px;padding:4px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);border-radius:11px}
        .role-tab{flex:1;padding:9px;border:none;border-radius:8px;font-family:'Syne',sans-serif;font-size:11px;font-weight:700;cursor:pointer;transition:all .2s;background:transparent;color:rgba(255,255,255,0.3);letter-spacing:.05em;text-transform:uppercase}
        .role-tab.active{background:linear-gradient(135deg,#ff8c32,#ff4f1a);color:#fff;box-shadow:0 4px 12px rgba(255,100,30,0.35)}
        .role-tab.driver-tab.active{background:linear-gradient(135deg,#44cc88,#2eaa66);box-shadow:0 4px 12px rgba(68,204,136,0.35)}
        /* Bus selector */
        .bus-sel-row{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px}
        .bus-chip{padding:8px 14px;border-radius:100px;border:1px solid rgba(255,255,255,0.08);background:rgba(255,255,255,0.03);font-family:'Syne',sans-serif;font-size:11px;font-weight:700;color:rgba(255,255,255,0.3);cursor:pointer;transition:all .2s}
        .bus-chip.active{background:rgba(68,204,136,0.12);border-color:rgba(68,204,136,0.3);color:#44cc88}
        .sel{width:100%;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.08);border-radius:11px;padding:13px 14px;font-size:14px;font-family:'DM Sans',sans-serif;color:#fff;outline:none}
        .sel option{background:#1a1a24}
        .btn{width:100%;margin-top:20px;padding:14px;background:linear-gradient(135deg,#ff8c32,#ff4f1a);border:none;border-radius:11px;font-family:'Syne',sans-serif;font-size:15px;font-weight:700;color:#fff;cursor:pointer;transition:transform .15s,box-shadow .15s;box-shadow:0 8px 24px rgba(255,100,30,0.35);display:flex;align-items:center;justify-content:center;gap:8px;position:relative;overflow:hidden}
        .btn.driver{background:linear-gradient(135deg,#44cc88,#2eaa66);box-shadow:0 8px 24px rgba(68,204,136,0.3)}
        .btn::before{content:'';position:absolute;inset:0;background:linear-gradient(135deg,rgba(255,255,255,0.15),transparent);opacity:0;transition:opacity .2s}
        .btn:hover:not(:disabled)::before{opacity:1}
        .btn:hover:not(:disabled){transform:translateY(-2px)}
        .btn:disabled{opacity:.7;cursor:not-allowed}
        .spinner{width:17px;height:17px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite}
        @keyframes spin{to{transform:rotate(360deg)}}
        .divider{display:flex;align-items:center;gap:10px;margin:22px 0}
        .divider::before,.divider::after{content:'';flex:1;height:1px;background:rgba(255,255,255,0.07)}
        .divider span{font-size:11px;color:rgba(255,255,255,0.2)}
        .link-row{text-align:center;font-size:13px;color:rgba(255,255,255,0.28)}
        a.lnk{color:#ff8c32;text-decoration:none;font-weight:500;transition:color .2s}
        a.lnk:hover{color:#ffb347}
        .dots{position:absolute;bottom:-1px;left:50%;transform:translateX(-50%);display:flex;gap:6px}
        .dots span{width:4px;height:4px;border-radius:50%;background:rgba(255,140,50,0.4)}
        .dots span:nth-child(2){background:rgba(255,140,50,0.6);width:24px;border-radius:2px}
      `}</style>

      <div className="lg-root">
        <div className="lg-grid"/>
        <div className="orb orb1"/><div className="orb orb2"/>

        <div className="card">
          <div className="badge">
            <div className="badge-icon">🚌</div>
            <span>BusTrack Pro</span>
          </div>

          <h1 className="title">Welcome<br/><span>back.</span></h1>
          <p className="subtitle">Sign in to continue to your dashboard.</p>

          {/* Role tabs */}
          <div className="fg">
            <span className="flabel">Sign in as</span>
            <div className="role-tabs">
              <button className={`role-tab ${role==="user"?"active":""}`} onClick={()=>setRole("user")}>👤 User</button>
              <button className={`role-tab ${role==="admin"?"active":""}`} onClick={()=>setRole("admin")}>🛡 Admin</button>
              <button className={`role-tab driver-tab ${role==="driver"?"active":""}`} onClick={()=>setRole("driver")}>🚌 Driver</button>
            </div>
          </div>

          {/* Bus selector (driver only) */}
          {role === "driver" && (
            <div className="fg">
              <span className="flabel">Select Your Bus</span>
              <div className="bus-sel-row">
                {BUS_OPTIONS.map(b => (
                  <div key={b.id} className={`bus-chip ${busId===b.id?"active":""}`} onClick={()=>setBusId(b.id)}>
                    🚌 {b.label}
                  </div>
                ))}
              </div>
            </div>
          )}

          {error && <div className="err">⚠️ {error}</div>}

          <form onSubmit={handleLogin}>
            <div className="fg">
              <label className="flabel">Email address</label>
              <div className="iw">
                <input className="inp" type="email" placeholder="you@example.com"
                  value={email} onChange={e=>{setEmail(e.target.value);setError("")}}/>
                <span className="ii">✉</span>
              </div>
            </div>
            <div className="fg">
              <label className="flabel">Password</label>
              <div className="iw">
                <input className="inp" type={showPw?"text":"password"} placeholder="••••••••"
                  value={password} onChange={e=>{setPassword(e.target.value);setError("")}}/>
                <span className="ii">🔒</span>
                <button type="button" className="pw-toggle" onClick={()=>setShowPw(v=>!v)}>{showPw?"🙈":"👁"}</button>
              </div>
            </div>

            <div style={{textAlign:"right",marginBottom:20,marginTop:-4}}>
              <Link to="/forgot" className="lnk" style={{fontSize:12}}>Forgot password?</Link>
            </div>

            <button type="submit" className={`btn ${role==="driver"?"driver":""}`} disabled={loading}>
              {loading ? <><div className="spinner"/> Signing in...</> : <>Sign In →</>}
            </button>
          </form>

          <div className="divider"><span>don't have an account?</span></div>
          <div className="link-row"><Link to="/signup" className="lnk">Create a free account</Link></div>

          <div className="dots"><span/><span/><span/></div>
        </div>
      </div>
    </>
  );
}

export default Login;