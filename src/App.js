import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { UserProvider } from "./context/UserContext";

import StartPage        from "./pages/StartPage";
import IntroOne         from "./pages/IntroOne";
import IntroTwo         from "./pages/IntroTwo";
import Login            from "./pages/Login";
import Signup           from "./pages/Signup";
import ForgotPassword   from "./pages/ForgotPassword";
import Dashboard        from "./pages/Dashboard";
import AdminDashboard   from "./pages/AdminDashboard";
import UserProfilePage  from "./pages/UserProfilePage";
import TripHistoryPage  from "./pages/TripHistoryPage";
import NotificationPage from "./pages/NotificationPage";
import MapPage          from "./pages/MapPage";
import StopsPage        from "./pages/StopsPage";
import DriverDashboard  from "./pages/DriverDashboard";
import "leaflet/dist/leaflet.css";
function App() {
  return (
    <Router>
      <UserProvider>
        <Routes>
          <Route path="/"            element={<StartPage />} />
          <Route path="/intro-one"   element={<IntroOne />} />
          <Route path="/intro-two"   element={<IntroTwo />} />
          <Route path="/login"       element={<Login />} />
          <Route path="/signup"      element={<Signup />} />
          <Route path="/forgot"      element={<ForgotPassword />} />
          <Route path="/admin-dashboard"  element={<AdminDashboard />} />
          <Route path="/driver-dashboard" element={<DriverDashboard />} />
          <Route path="/user/dashboard"   element={<NotificationPage />} />
          <Route path="/user/history"     element={<TripHistoryPage />} />
          <Route path="/user/profile"     element={<UserProfilePage />} />
          <Route path="/user/map"         element={<MapPage />} />
          <Route path="/user/stops"       element={<StopsPage />} />
          <Route path="/dashboard"        element={<Dashboard />} />
        </Routes>
      </UserProvider>
    </Router>
  );
}

export default App;