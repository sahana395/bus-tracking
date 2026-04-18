import React, { useState, useEffect } from "react";
import { database } from "../firebase";
import { ref, onValue } from "firebase/database";
import { useNavigate } from "react-router-dom";

const Stops = () => {
  const [search, setSearch] = useState("");
  const [routes, setRoutes] = useState([]);
  const navigate = useNavigate();

  // 🔥 FETCH REAL DATA FROM FIREBASE
  useEffect(() => {
    const routesRef = ref(database, "routesV2");

    onValue(routesRef, (snapshot) => {
      const data = snapshot.val();

      if (data) {
        const routeList = Object.entries(data).map(([id, value]) => ({
          id,
          ...value,
        }));

        setRoutes(routeList);
      } else {
        setRoutes([]);
      }
    });
  }, []);

  // 🔍 SEARCH FILTER
  const filteredRoutes = routes.filter((route) =>
    route.name?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <h1 className="text-3xl font-bold text-center mb-6">
        🚌 Bus Routes
      </h1>

      {/* SEARCH */}
      <div className="max-w-md mx-auto mb-6">
        <input
          type="text"
          placeholder="Search route..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full p-3 rounded-xl border shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
        />
      </div>

      {/* ROUTES GRID */}
      <div className="grid md:grid-cols-3 gap-6">
        {filteredRoutes.length === 0 ? (
          <p className="text-center col-span-3 text-gray-500">
            No routes found
          </p>
        ) : (
          filteredRoutes.map((route) => (
            <div
              key={route.id}
              className="bg-white p-5 rounded-2xl shadow-md hover:shadow-xl transition"
            >
              <h2 className="text-xl font-semibold mb-2">
                {route.name || "Unnamed Route"}
              </h2>

              <p className="text-gray-600 mb-1">
                🟢 {route.startStop || "Start"} → 🔴 {route.endStop || "End"}
              </p>

              <p className="text-gray-600 mb-1">
                📍 Stops: {route.stops?.length || 0}
              </p>

              <p className="text-gray-600 mb-1">
                🚌 Bus: {route.assignedBus || "Not Assigned"}
              </p>

              <button
                onClick={() => navigate(`/map/${route.id}`)}
                className="mt-4 w-full bg-blue-600 text-white py-2 rounded-xl hover:bg-blue-700 transition"
              >
                View on Map →
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Stops;