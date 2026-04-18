// src/context/UserContext.js
import React, { createContext, useContext, useState, useEffect } from "react";

// ── All translations ──
export const TRANSLATIONS = {
  en: {
    // NAV
    home:"Home", map:"Map", stops:"Stops", history:"History", profile:"Profile",
    // HOME
    goodMorning:"Good Morning", goodAfternoon:"Good Afternoon", goodEvening:"Good Evening",
    passenger:"Passenger", liveBuses:"Live Buses", routes:"Routes", trips:"Trips",
    quickAccess:"Quick Access", liveMap:"Live Map", liveFleet:"Live Fleet",
    activeRoutes:"Active Routes", notifications:"Notifications", markRead:"Mark all read",
    noNotifs:"No notifications yet.", noBuses:"No buses transmitting",
    assignedBus:"Assigned Bus", myBusEta:"My Bus ETA", awayFromYou:"away from you",
    noBusAssigned:"No bus assigned", gettingLocation:"Getting location...",
    aiPlaceholder:"Ask AI: When will my bus arrive?",
    aiGreeting:"👋 Hi! I'm your BusTrack AI. Ask me anything about your bus!",
    quickQ:["When will my bus arrive?","Which bus goes to my destination?","How many stops away?","Is my bus delayed?","Fastest route?"],
    // STOPS
    busStops:"Bus Stops & Routes", searchPlaceholder:"Search stop or route...",
    stopsTab:"Stops", routesTab:"Routes", viewOnMap:"View on Map →", onTime:"On Time",
    noStops:"No stops found.", noRoutes:"No routes yet.",
    // HISTORY
    tripHistory:"Trip History", total:"Total", completed:"Completed", liveNow:"Live Now",
    allTrips:"All Trips", live:"● Live", done:"✓ Done",
    noTrips:"No trips yet. Drivers need to start trips.", started:"Started", ended:"Ended",
    loadingTrips:"Loading trips...",
    // PROFILE
    myProfile:"My Profile", studentId:"Student", assignedBusLabel:"Assigned Bus",
    active:"Active", northRoute:"North Campus Route", notificationsSection:"Notifications",
    busArrival:"Bus Arrival Alerts", busArrivalSub:"Get notified when bus is near",
    delay:"Delay Notifications", delaySub:"Alerts for route delays",
    reminders:"Trip Reminders", remindersSub:"Daily trip notifications",
    appearance:"Appearance", darkMode:"Dark Mode", darkModeSub:"Switch light and dark",
    language:"Language", languageSub:"Change app language",
    about:"About", terms:"Terms of Service", termsSub:"Read our terms",
    privacy:"Privacy Policy", privacySub:"How we use your data",
    version:"App Version", logout:"Logout", travelHours:"Travel",
    currentlyDark:"Currently: Dark", currentlyLight:"Currently: Light",
  },
  ta: {
    home:"முகப்பு", map:"வரைபடம்", stops:"நிறுத்தங்கள்", history:"வரலாறு", profile:"சுயவிவரம்",
    goodMorning:"காலை வணக்கம்", goodAfternoon:"மதிய வணக்கம்", goodEvening:"மாலை வணக்கம்",
    passenger:"பயணி", liveBuses:"நேரடி பேருந்துகள்", routes:"பாதைகள்", trips:"பயணங்கள்",
    quickAccess:"விரைவு அணுகல்", liveMap:"நேரடி வரைபடம்", liveFleet:"நேரடி பேருந்துகள்",
    activeRoutes:"செயலில் உள்ள பாதைகள்", notifications:"அறிவிப்புகள்", markRead:"அனைத்தையும் படித்தது",
    noNotifs:"அறிவிப்புகள் இல்லை.", noBuses:"பேருந்துகள் இல்லை",
    assignedBus:"ஒதுக்கப்பட்ட பேருந்து", myBusEta:"என் பேருந்து வரும் நேரம்", awayFromYou:"தொலைவில் உள்ளது",
    noBusAssigned:"பேருந்து ஒதுக்கப்படவில்லை", gettingLocation:"இடம் கண்டறிகிறது...",
    aiPlaceholder:"AI கேளுங்கள்: என் பேருந்து எப்போது வரும்?",
    aiGreeting:"👋 வணக்கம்! நான் BusTrack AI. உங்கள் பேருந்து பற்றி கேளுங்கள்!",
    quickQ:["என் பேருந்து எப்போது வரும்?","சின்கனல்லூருக்கு எந்த பேருந்து?","எத்தனை நிறுத்தங்கள் தொலைவில்?","என் பேருந்து தாமதமா?","வேகமான பாதை எது?"],
    busStops:"பேருந்து நிறுத்தங்கள்", searchPlaceholder:"நிறுத்தம் அல்லது பாதை தேடுங்கள்...",
    stopsTab:"நிறுத்தங்கள்", routesTab:"பாதைகள்", viewOnMap:"வரைபடத்தில் காண்க →", onTime:"சரியான நேரம்",
    noStops:"நிறுத்தங்கள் இல்லை.", noRoutes:"பாதைகள் இல்லை.",
    tripHistory:"பயண வரலாறு", total:"மொத்தம்", completed:"முடிந்தது", liveNow:"நேரடி",
    allTrips:"அனைத்து பயணங்கள்", live:"● நேரடி", done:"✓ முடிந்தது",
    noTrips:"பயணங்கள் இல்லை. ஓட்டுநர்கள் பயணத்தை தொடங்க வேண்டும்.", started:"தொடங்கியது", ended:"முடிந்தது",
    loadingTrips:"பயணங்கள் ஏற்றுகிறது...",
    myProfile:"என் சுயவிவரம்", studentId:"மாணவர்", assignedBusLabel:"ஒதுக்கப்பட்ட பேருந்து",
    active:"செயலில்", northRoute:"வடக்கு வளாக பாதை", notificationsSection:"அறிவிப்புகள்",
    busArrival:"பேருந்து வருகை எச்சரிக்கை", busArrivalSub:"பேருந்து அருகில் வரும்போது அறிவிக்கவும்",
    delay:"தாமத அறிவிப்புகள்", delaySub:"பாதை தாமதங்களுக்கான எச்சரிக்கைகள்",
    reminders:"பயண நினைவூட்டல்கள்", remindersSub:"தினசரி பயண அறிவிப்புகள்",
    appearance:"தோற்றம்", darkMode:"இரவு பயன்முறை", darkModeSub:"ஒளி மற்றும் இருளுக்கு இடையில் மாற்றவும்",
    language:"மொழி", languageSub:"செயலி மொழியை மாற்றவும்",
    about:"பற்றி", terms:"சேவை விதிமுறைகள்", termsSub:"எங்கள் விதிமுறைகளைப் படிக்கவும்",
    privacy:"தனியுரிமைக் கொள்கை", privacySub:"நாங்கள் உங்கள் தரவை எவ்வாறு பயன்படுத்துகிறோம்",
    version:"பயன்பாட்டு பதிப்பு", logout:"வெளியேறு", travelHours:"பயணம்",
    currentlyDark:"தற்போது: இரவு பயன்முறை", currentlyLight:"தற்போது: ஒளி பயன்முறை",
  },
  hi: {
    home:"होम", map:"नक्शा", stops:"स्टॉप", history:"इतिहास", profile:"प्रोफ़ाइल",
    goodMorning:"सुप्रभात", goodAfternoon:"नमस्कार", goodEvening:"शुभ संध्या",
    passenger:"यात्री", liveBuses:"लाइव बसें", routes:"मार्ग", trips:"यात्राएं",
    quickAccess:"त्वरित पहुंच", liveMap:"लाइव मैप", liveFleet:"लाइव बसें",
    activeRoutes:"सक्रिय मार्ग", notifications:"सूचनाएं", markRead:"सभी पढ़ें",
    noNotifs:"कोई सूचना नहीं।", noBuses:"कोई बस नहीं",
    assignedBus:"असाइन की गई बस", myBusEta:"मेरी बस का ETA", awayFromYou:"दूर है",
    noBusAssigned:"कोई बस असाइन नहीं", gettingLocation:"स्थान प्राप्त हो रहा है...",
    aiPlaceholder:"AI से पूछें: मेरी बस कब आएगी?",
    aiGreeting:"👋 नमस्ते! मैं BusTrack AI हूं। अपनी बस के बारे में पूछें!",
    quickQ:["मेरी बस कब आएगी?","सिंगानल्लूर कौन सी बस जाती है?","कितने स्टॉप दूर है?","क्या बस लेट है?","सबसे तेज़ रास्ता?"],
    busStops:"बस स्टॉप और मार्ग", searchPlaceholder:"स्टॉप या मार्ग खोजें...",
    stopsTab:"स्टॉप", routesTab:"मार्ग", viewOnMap:"मैप पर देखें →", onTime:"समय पर",
    noStops:"कोई स्टॉप नहीं।", noRoutes:"कोई मार्ग नहीं।",
    tripHistory:"यात्रा इतिहास", total:"कुल", completed:"पूर्ण", liveNow:"लाइव",
    allTrips:"सभी यात्राएं", live:"● लाइव", done:"✓ पूर्ण",
    noTrips:"कोई यात्रा नहीं। ड्राइवर को यात्रा शुरू करनी होगी।", started:"शुरू हुई", ended:"समाप्त",
    loadingTrips:"यात्राएं लोड हो रही हैं...",
    myProfile:"मेरी प्रोफ़ाइल", studentId:"छात्र", assignedBusLabel:"असाइन की गई बस",
    active:"सक्रिय", northRoute:"नॉर्थ कैंपस रूट", notificationsSection:"सूचनाएं",
    busArrival:"बस आगमन अलर्ट", busArrivalSub:"जब बस पास हो तब सूचित करें",
    delay:"देरी सूचनाएं", delaySub:"मार्ग देरी के लिए अलर्ट",
    reminders:"यात्रा अनुस्मारक", remindersSub:"दैनिक यात्रा सूचनाएं",
    appearance:"दिखावट", darkMode:"डार्क मोड", darkModeSub:"लाइट और डार्क के बीच स्विच करें",
    language:"भाषा", languageSub:"ऐप भाषा बदलें",
    about:"के बारे में", terms:"सेवा की शर्तें", termsSub:"हमारी शर्तें पढ़ें",
    privacy:"गोपनीयता नीति", privacySub:"हम आपका डेटा कैसे उपयोग करते हैं",
    version:"ऐप संस्करण", logout:"लॉग आउट", travelHours:"यात्रा",
    currentlyDark:"अभी: डार्क मोड", currentlyLight:"अभी: लाइट मोड",
  },
};

export const LANGUAGES = [
  { code:"en", name:"English",  flag:"🇬🇧" },
  { code:"ta", name:"தமிழ்",   flag:"🇮🇳" },
  { code:"hi", name:"हिंदी",   flag:"🇮🇳" },
];

const UserContext = createContext();

export function UserProvider({ children }) {
  const [language, setLanguage] = useState(()=>localStorage.getItem("language")||"en");
  const [darkMode, setDarkMode] = useState(()=>localStorage.getItem("darkMode")!=="false");
  const [alerts,   setAlerts]   = useState(()=>localStorage.getItem("alerts")!=="false");
  const [delays,   setDelays]   = useState(()=>localStorage.getItem("delays")!=="false");
  const [reminders,setReminders]= useState(()=>localStorage.getItem("reminders")==="true");

  const t = TRANSLATIONS[language] || TRANSLATIONS.en;

  useEffect(() => {
    localStorage.setItem("language", language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem("darkMode", darkMode);
    const bg   = darkMode ? "#0a0a0f" : "#f0f0f5";
    const text = darkMode ? "#ffffff" : "#0a0a0f";
    document.body.style.background = bg;
    document.body.style.color      = text;
    document.documentElement.setAttribute("data-theme", darkMode?"dark":"light");
  }, [darkMode]);

  useEffect(() => { localStorage.setItem("alerts",    String(alerts));    }, [alerts]);
  useEffect(() => { localStorage.setItem("delays",    String(delays));    }, [delays]);
  useEffect(() => { localStorage.setItem("reminders", String(reminders)); }, [reminders]);

  return (
    <UserContext.Provider value={{
      language, setLanguage,
      darkMode,  setDarkMode,
      alerts,    setAlerts,
      delays,    setDelays,
      reminders, setReminders,
      t,
    }}>
      {children}
    </UserContext.Provider>
  );
}

export const useUser = () => useContext(UserContext);