/* eslint-disable */
import React, { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { FiHome, FiMap, FiMapPin, FiClock, FiUser } from "react-icons/fi";

// ── Translations ──
const LANG = {
  en: {
    profile:"My Profile", passenger:"Passenger", assignedBus:"Assigned Bus",
    active:"Active", notifications:"Notifications", appearance:"Appearance",
    about:"About", logout:"Logout", busArrival:"Bus Arrival Alerts",
    busArrivalSub:"Get notified when bus is near", delay:"Delay Notifications",
    delaySub:"Alerts for route delays", reminders:"Trip Reminders",
    remindersSub:"Daily trip notifications", darkMode:"Dark Mode",
    darkModeSub:"Switch between light and dark", language:"Language",
    languageSub:"Change app language", terms:"Terms of Service",
    termsSub:"Read our terms", privacy:"Privacy Policy",
    privacySub:"How we use your data", version:"App Version",
    trips:"Trips", routes:"Routes", travel:"Travel",
    home:"Home", map:"Map", stops:"Stops", history:"History",
    north:"North Campus Route",
  },
  ta: {
    profile:"என் சுயவிவரம்", passenger:"பயணி", assignedBus:"ஒதுக்கப்பட்ட பேருந்து",
    active:"செயலில்", notifications:"அறிவிப்புகள்", appearance:"தோற்றம்",
    about:"பற்றி", logout:"வெளியேறு", busArrival:"பேருந்து வருகை எச்சரிக்கை",
    busArrivalSub:"பேருந்து அருகில் வரும்போது அறிவிக்கவும்", delay:"தாமத அறிவிப்புகள்",
    delaySub:"பாதை தாமதங்களுக்கான எச்சரிக்கைகள்", reminders:"பயண நினைவூட்டல்கள்",
    remindersSub:"தினசரி பயண அறிவிப்புகள்", darkMode:"இரவு பயன்முறை",
    darkModeSub:"ஒளி மற்றும் இருளுக்கு இடையில் மாற்றவும்", language:"மொழி",
    languageSub:"செயலி மொழியை மாற்றவும்", terms:"சேவை விதிமுறைகள்",
    termsSub:"எங்கள் விதிமுறைகளைப் படிக்கவும்", privacy:"தனியுரிமைக் கொள்கை",
    privacySub:"நாங்கள் உங்கள் தரவை எவ்வாறு பயன்படுத்துகிறோம்", version:"பயன்பாட்டு பதிப்பு",
    trips:"பயணங்கள்", routes:"பாதைகள்", travel:"பயணம்",
    home:"முகப்பு", map:"வரைபடம்", stops:"நிறுத்தங்கள்", history:"வரலாறு",
    north:"வடக்கு வளாக பாதை",
  },
  hi: {
    profile:"मेरी प्रोफ़ाइल", passenger:"यात्री", assignedBus:"असाइन की गई बस",
    active:"सक्रिय", notifications:"सूचनाएं", appearance:"दिखावट",
    about:"के बारे में", logout:"लॉग आउट", busArrival:"बस आगमन अलर्ट",
    busArrivalSub:"जब बस पास हो तब सूचित करें", delay:"देरी सूचनाएं",
    delaySub:"मार्ग देरी के लिए अलर्ट", reminders:"यात्रा अनुस्मारक",
    remindersSub:"दैनिक यात्रा सूचनाएं", darkMode:"डार्क मोड",
    darkModeSub:"लाइट और डार्क के बीच स्विच करें", language:"भाषा",
    languageSub:"ऐप भाषा बदलें", terms:"सेवा की शर्तें",
    termsSub:"हमारी शर्तें पढ़ें", privacy:"गोपनीयता नीति",
    privacySub:"हम आपका डेटा कैसे उपयोग करते हैं", version:"ऐप संस्करण",
    trips:"यात्राएं", routes:"मार्ग", travel:"यात्रा",
    home:"होम", map:"नक्शा", stops:"स्टॉप", history:"इतिहास",
    north:"नॉर्थ कैंपस रूट",
  },
};

export default function UserProfilePage() {
  const navigate = useNavigate();
  const email = localStorage.getItem("userEmail") || "user@gmail.com";
  const name  = email.split("@")[0].replace(/\./g," ").replace(/\b\w/g,c=>c.toUpperCase());

  // Load saved preferences
  const [darkMode,   setDarkMode]   = useState(()=> localStorage.getItem("darkMode")!=="false");
  const [language,   setLanguage]   = useState(()=> localStorage.getItem("language")||"en");
  const [alerts,     setAlerts]     = useState(()=> localStorage.getItem("alerts")!=="false");
  const [delays,     setDelays]     = useState(()=> localStorage.getItem("delays")!=="false");
  const [reminders,  setReminders]  = useState(()=> localStorage.getItem("reminders")==="true");
  const [showLangPicker, setShowLangPicker] = useState(false);

  const t = LANG[language] || LANG.en;

  // ── Apply dark/light mode to entire app ──
  useEffect(() => {
    localStorage.setItem("darkMode", darkMode);
    if (darkMode) {
      document.documentElement.style.setProperty("--bg",      "#0a0a0f");
      document.documentElement.style.setProperty("--sur",     "rgba(255,255,255,0.03)");
      document.documentElement.style.setProperty("--bdr",     "rgba(255,255,255,0.07)");
      document.documentElement.style.setProperty("--muted",   "rgba(255,255,255,0.32)");
      document.documentElement.style.setProperty("--text",    "#ffffff");
      document.body.style.background = "#0a0a0f";
      document.body.style.color = "#ffffff";
    } else {
      document.documentElement.style.setProperty("--bg",      "#f4f4f8");
      document.documentElement.style.setProperty("--sur",     "rgba(0,0,0,0.04)");
      document.documentElement.style.setProperty("--bdr",     "rgba(0,0,0,0.1)");
      document.documentElement.style.setProperty("--muted",   "rgba(0,0,0,0.45)");
      document.documentElement.style.setProperty("--text",    "#0a0a0f");
      document.body.style.background = "#f4f4f8";
      document.body.style.color = "#0a0a0f";
    }
  }, [darkMode]);

  // ── Save preferences ──
  useEffect(() => { localStorage.setItem("language",  language);  }, [language]);
  useEffect(() => { localStorage.setItem("alerts",    alerts);    }, [alerts]);
  useEffect(() => { localStorage.setItem("delays",    delays);    }, [delays]);
  useEffect(() => { localStorage.setItem("reminders", reminders); }, [reminders]);

  const handleLogout = () => { localStorage.clear(); navigate("/login"); };

  const LANGUAGES = [
    { code:"en", name:"English",    flag:"🇬🇧" },
    { code:"ta", name:"தமிழ்",      flag:"🇮🇳" },
    { code:"hi", name:"हिंदी",      flag:"🇮🇳" },
  ];

  const bg    = darkMode ? "#0a0a0f" : "#f4f4f8";
  const card  = darkMode ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.9)";
  const bdr   = darkMode ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
  const text  = darkMode ? "#ffffff" : "#0a0a0f";
  const muted = darkMode ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.45)";
  const hdr   = darkMode ? "rgba(8,8,14,0.97)"     : "rgba(255,255,255,0.97)";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=DM+Sans:wght@300;400;500&display=swap');
        *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
        :root{--or:#ff8c32;--or2:#ff4f1a;--og:rgba(255,140,50,0.14);--green:#44cc88}
        body{font-family:'DM Sans',sans-serif;transition:background .3s,color .3s}

        .r{min-height:100vh;background:${bg};font-family:'DM Sans',sans-serif;display:flex;flex-direction:column;max-width:480px;margin:0 auto;transition:background .3s}
        .bg-g{position:fixed;inset:0;background-image:linear-gradient(rgba(255,140,50,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(255,140,50,0.03) 1px,transparent 1px);background-size:60px 60px;animation:gm 20s linear infinite;z-index:0;pointer-events:none;opacity:${darkMode?1:0.4}}
        @keyframes gm{100%{transform:translateY(60px)}}
        .ob{position:fixed;border-radius:50%;filter:blur(100px);pointer-events:none;z-index:0;opacity:${darkMode?1:0.3}}
        .ob1{width:400px;height:400px;background:rgba(255,110,26,0.1);top:-100px;right:-80px}
        .ob2{width:300px;height:300px;background:rgba(68,204,136,0.06);bottom:-80px;left:-60px}

        /* HEADER */
        .hdr{position:sticky;top:0;z-index:10;background:${hdr};backdrop-filter:blur(16px);border-bottom:1px solid ${bdr};padding:14px 18px;transition:background .3s}
        .hdr-t{font-family:'Syne',sans-serif;font-size:16px;font-weight:800;color:${text}}
        .hdr-s{font-size:11px;color:${muted};margin-top:1px}

        .cnt{flex:1;padding:16px 14px 86px;position:relative;z-index:1;overflow-y:auto}

        /* AVATAR */
        .av-card{background:linear-gradient(135deg,rgba(255,140,50,0.12),rgba(255,80,26,0.06));border:1px solid rgba(255,140,50,0.2);border-radius:20px;padding:22px;text-align:center;margin-bottom:16px;position:relative;overflow:hidden}
        .av-ring{width:68px;height:68px;border-radius:50%;background:linear-gradient(135deg,var(--or),var(--or2));display:flex;align-items:center;justify-content:center;font-size:30px;margin:0 auto 11px;box-shadow:0 8px 24px rgba(255,100,30,0.4)}
        .av-name{font-family:'Syne',sans-serif;font-size:18px;font-weight:800;color:#fff;margin-bottom:3px}
        .av-email{font-size:12px;color:rgba(255,255,255,0.6);margin-bottom:10px}
        .av-badge{display:inline-flex;align-items:center;gap:5px;background:rgba(255,140,50,0.12);border:1px solid rgba(255,140,50,0.22);border-radius:100px;padding:4px 12px;font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:var(--or);text-transform:uppercase;letter-spacing:.06em}

        /* STATS */
        .stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:16px}
        .sc{background:${card};border:1px solid ${bdr};border-radius:13px;padding:13px 10px;text-align:center;transition:background .3s,border-color .3s}
        .sc-v{font-family:'Syne',sans-serif;font-size:22px;font-weight:800;color:${text};line-height:1;margin-bottom:3px}
        .sc-v.o{color:var(--or)}.sc-v.g{color:var(--green)}
        .sc-l{font-size:9px;color:${muted};text-transform:uppercase;letter-spacing:.06em}

        /* BUS CARD */
        .bus-card{background:rgba(68,204,136,0.07);border:1px solid rgba(68,204,136,0.2);border-radius:14px;padding:13px 15px;margin-bottom:16px;display:flex;align-items:center;gap:12px}
        .bc-ic{width:38px;height:38px;background:rgba(68,204,136,0.12);border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
        .bc-lbl{font-size:10px;color:var(--green);font-family:'Syne',sans-serif;font-weight:700;text-transform:uppercase;letter-spacing:.07em;margin-bottom:2px}
        .bc-name{font-family:'Syne',sans-serif;font-size:13px;font-weight:800;color:#44cc88}
        .bc-route{font-size:11px;color:${muted};margin-top:1px}

        /* SEC LABEL */
        .sec-l{font-family:'Syne',sans-serif;font-size:10px;font-weight:700;color:${muted};text-transform:uppercase;letter-spacing:.08em;margin-bottom:9px;margin-top:4px}

        /* SETTINGS */
        .set-card{background:${card};border:1px solid ${bdr};border-radius:15px;overflow:hidden;margin-bottom:14px;transition:background .3s,border-color .3s}
        .set-row{display:flex;align-items:center;gap:11px;padding:14px 15px;border-bottom:1px solid ${bdr};cursor:pointer;transition:background .2s}
        .set-row:last-child{border-bottom:none}
        .set-row:active{background:rgba(255,140,50,0.05)}
        .sr-ic{width:32px;height:32px;background:var(--og);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0}
        .sr-title{font-size:13px;color:${text};font-weight:500;margin-bottom:1px;transition:color .3s}
        .sr-sub{font-size:11px;color:${muted};transition:color .3s}
        .sr-arrow{font-size:14px;color:${muted};margin-left:auto}

        /* TOGGLE */
        .tog{position:relative;width:44px;height:24px;flex-shrink:0}
        .tog input{opacity:0;width:0;height:0;position:absolute}
        .ts{position:absolute;inset:0;background:rgba(255,255,255,0.1);border:1px solid ${bdr};border-radius:100px;cursor:pointer;transition:all .3s}
        .ts::before{content:'';position:absolute;width:18px;height:18px;left:2px;top:2px;background:rgba(255,255,255,0.35);border-radius:50%;transition:all .3s;box-shadow:0 1px 4px rgba(0,0,0,0.2)}
        input:checked+.ts{background:linear-gradient(135deg,var(--or),var(--or2));border-color:transparent;box-shadow:0 0 12px rgba(255,140,50,0.4)}
        input:checked+.ts::before{transform:translateX(20px);background:#fff;box-shadow:0 2px 6px rgba(0,0,0,0.2)}
        .tog.green input:checked+.ts{background:linear-gradient(135deg,var(--green),#2eaa66);box-shadow:0 0 12px rgba(68,204,136,0.35)}

        /* LANGUAGE PICKER */
        .lang-picker{position:fixed;inset:0;background:rgba(0,0,0,0.6);z-index:100;display:flex;align-items:flex-end;animation:fadeIn .2s ease}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        .lang-sheet{background:${darkMode?"#131318":"#ffffff"};border-radius:20px 20px 0 0;padding:20px 16px 36px;width:100%;max-width:480px;margin:0 auto;animation:slideUp .3s cubic-bezier(.34,1.2,.64,1)}
        @keyframes slideUp{from{transform:translateY(100%)}to{transform:translateY(0)}}
        .lang-title{font-family:'Syne',sans-serif;font-size:15px;font-weight:800;color:${darkMode?"#fff":"#0a0a0f"};margin-bottom:16px;text-align:center}
        .lang-opt{display:flex;align-items:center;gap:12px;padding:14px 16px;border-radius:12px;cursor:pointer;transition:background .2s;margin-bottom:6px}
        .lang-opt:hover{background:rgba(255,140,50,0.08)}
        .lang-opt.active{background:rgba(255,140,50,0.1);border:1px solid rgba(255,140,50,0.2)}
        .lang-flag{font-size:24px}
        .lang-name{font-family:'Syne',sans-serif;font-size:14px;font-weight:700;color:${darkMode?"#fff":"#0a0a0f"}}
        .lang-check{margin-left:auto;color:var(--or);font-size:18px;font-weight:700}

        /* LOGOUT */
        .logout{width:100%;padding:13px;background:rgba(255,60,60,0.08);border:1px solid rgba(255,60,60,0.15);border-radius:12px;font-family:'Syne',sans-serif;font-size:13px;font-weight:700;color:rgba(255,80,80,0.85);cursor:pointer;transition:all .2s;display:flex;align-items:center;justify-content:center;gap:8px;margin-bottom:14px}
        .logout:hover{background:rgba(255,60,60,0.15);color:#ff6060}

        /* DARK MODE PREVIEW BANNER */
        .mode-banner{background:${darkMode?"rgba(255,140,50,0.08)":"rgba(255,200,50,0.12)"};border:1px solid ${darkMode?"rgba(255,140,50,0.2)":"rgba(255,180,0,0.25)"};border-radius:12px;padding:10px 14px;margin-bottom:14px;display:flex;align-items:center;gap:10px;font-size:12px;color:${darkMode?"rgba(255,140,50,0.9)":"rgba(180,120,0,0.9)"}}

        /* BOTTOM NAV */
        .bnav{position:fixed;bottom:0;left:50%;transform:translateX(-50%);width:100%;max-width:480px;background:${hdr};border-top:1px solid ${bdr};display:flex;z-index:20;transition:background .3s}
        .bni{flex:1;padding:10px 4px 8px;display:flex;flex-direction:column;align-items:center;gap:3px;text-decoration:none;color:${muted};transition:color .2s}
        .bni span{font-family:'Syne',sans-serif;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
        .bni:hover{color:rgba(255,140,50,.7)}.bni.active{color:var(--or)}
        ::-webkit-scrollbar{width:3px}::-webkit-scrollbar-thumb{background:rgba(255,140,50,0.2);border-radius:3px}
      `}</style>

      {/* Language Picker Sheet */}
      {showLangPicker && (
        <div className="lang-picker" onClick={()=>setShowLangPicker(false)}>
          <div className="lang-sheet" onClick={e=>e.stopPropagation()}>
            <div className="lang-title">🌐 {t.language}</div>
            {LANGUAGES.map(l=>(
              <div key={l.code} className={`lang-opt ${language===l.code?"active":""}`}
                onClick={()=>{ setLanguage(l.code); setShowLangPicker(false); }}>
                <span className="lang-flag">{l.flag}</span>
                <span className="lang-name">{l.name}</span>
                {language===l.code && <span className="lang-check">✓</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="r">
        <div className="bg-g"/><div className="ob ob1"/><div className="ob ob2"/>

        <header className="hdr">
          <div className="hdr-t">{t.profile}</div>
          <div className="hdr-s">BusTrack · {t.passenger}</div>
        </header>

        <div className="cnt">
          {/* AVATAR */}
          <div className="av-card">
            <div className="av-ring">👤</div>
            <div className="av-name">{name}</div>
            <div className="av-email">{email}</div>
            <div className="av-badge">🎓 Student · #445325</div>
          </div>

          {/* STATS */}
          <div className="stats">
            <div className="sc"><div className="sc-v o">12</div><div className="sc-l">{t.trips}</div></div>
            <div className="sc"><div className="sc-v g">3</div><div className="sc-l">{t.routes}</div></div>
            <div className="sc"><div className="sc-v">48h</div><div className="sc-l">{t.travel}</div></div>
          </div>

          {/* MODE BANNER */}
          <div className="mode-banner">
            {darkMode ? "🌙 Dark mode is ON" : "☀️ Light mode is ON — tap Dark Mode below to switch back"}
          </div>

          {/* ASSIGNED BUS */}
          <div className="sec-l">{t.assignedBus}</div>
          <div className="bus-card">
            <div className="bc-ic">🚌</div>
            <div>
              <div className="bc-lbl">{t.active}</div>
              <div className="bc-name">Bus #B-203</div>
              <div className="bc-route">{t.north}</div>
            </div>
          </div>

          {/* NOTIFICATIONS */}
          <div className="sec-l">{t.notifications}</div>
          <div className="set-card">
            <div className="set-row">
              <div className="sr-ic">🔔</div>
              <div style={{flex:1}}>
                <div className="sr-title">{t.busArrival}</div>
                <div className="sr-sub">{t.busArrivalSub}</div>
              </div>
              <label className="tog" onClick={e=>e.stopPropagation()}>
                <input type="checkbox" checked={alerts} onChange={()=>setAlerts(v=>!v)}/>
                <span className="ts"/>
              </label>
            </div>
            <div className="set-row">
              <div className="sr-ic">⚠️</div>
              <div style={{flex:1}}>
                <div className="sr-title">{t.delay}</div>
                <div className="sr-sub">{t.delaySub}</div>
              </div>
              <label className="tog" onClick={e=>e.stopPropagation()}>
                <input type="checkbox" checked={delays} onChange={()=>setDelays(v=>!v)}/>
                <span className="ts"/>
              </label>
            </div>
            <div className="set-row">
              <div className="sr-ic">⏰</div>
              <div style={{flex:1}}>
                <div className="sr-title">{t.reminders}</div>
                <div className="sr-sub">{t.remindersSub}</div>
              </div>
              <label className="tog" onClick={e=>e.stopPropagation()}>
                <input type="checkbox" checked={reminders} onChange={()=>setReminders(v=>!v)}/>
                <span className="ts"/>
              </label>
            </div>
          </div>

          {/* APPEARANCE */}
          <div className="sec-l">{t.appearance}</div>
          <div className="set-card">
            {/* DARK MODE TOGGLE */}
            <div className="set-row">
              <div className="sr-ic">{darkMode?"🌙":"☀️"}</div>
              <div style={{flex:1}}>
                <div className="sr-title">{t.darkMode}</div>
                <div className="sr-sub">{darkMode?"Currently: Dark":"Currently: Light"} — {t.darkModeSub}</div>
              </div>
              <label className="tog green" onClick={e=>e.stopPropagation()}>
                <input type="checkbox" checked={darkMode} onChange={()=>setDarkMode(v=>!v)}/>
                <span className="ts"/>
              </label>
            </div>
            {/* LANGUAGE */}
            <div className="set-row" onClick={()=>setShowLangPicker(true)}>
              <div className="sr-ic">🌐</div>
              <div style={{flex:1}}>
                <div className="sr-title">{t.language}</div>
                <div className="sr-sub">
                  {LANGUAGES.find(l=>l.code===language)?.flag} {LANGUAGES.find(l=>l.code===language)?.name}
                </div>
              </div>
              <span className="sr-arrow">›</span>
            </div>
          </div>

          {/* ABOUT */}
          <div className="sec-l">{t.about}</div>
          <div className="set-card">
            {[
              {icon:"📋", title:t.terms,   sub:t.termsSub  },
              {icon:"🔒", title:t.privacy,  sub:t.privacySub},
              {icon:"ℹ️", title:t.version,  sub:"v1.0.0"    },
            ].map((item,i)=>(
              <div key={i} className="set-row">
                <div className="sr-ic">{item.icon}</div>
                <div style={{flex:1}}>
                  <div className="sr-title">{item.title}</div>
                  <div className="sr-sub">{item.sub}</div>
                </div>
                <span className="sr-arrow">›</span>
              </div>
            ))}
          </div>

          <button className="logout" onClick={handleLogout}>⎋ {t.logout}</button>
        </div>

        <nav className="bnav">
          <Link to="/user/dashboard" className="bni"><FiHome   size={19}/><span>{t.home}</span></Link>
          <Link to="/user/map"       className="bni"><FiMap    size={19}/><span>{t.map}</span></Link>
          <Link to="/user/stops"     className="bni"><FiMapPin size={19}/><span>{t.stops}</span></Link>
          <Link to="/user/history"   className="bni"><FiClock  size={19}/><span>{t.history}</span></Link>
          <Link to="/user/profile"   className="bni active"><FiUser size={19}/><span>{t.profile}</span></Link>
        </nav>
      </div>
    </>
  );
}