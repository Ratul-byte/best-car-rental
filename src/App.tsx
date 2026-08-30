import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import Dashboard from "./pages/Dashboard";
import CarRental from "./pages/CarRental";

function NavBar() {
  const loc = useLocation();
  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-[#092c4c] text-white flex items-center gap-4 px-6 py-3 text-sm font-['Nunito_Sans'] shadow-lg">
      <span className="font-bold text-[#FF9F43] mr-4 text-base">BestCarRental</span>
      <Link
        to="/"
        className={`px-3 py-1 rounded transition-colors ${loc.pathname === "/" ? "bg-[#FF9F43] text-white" : "hover:bg-white/10"}`}
      >
        Admin Dashboard
      </Link>
      <Link
        to="/rental"
        className={`px-3 py-1 rounded transition-colors ${loc.pathname === "/rental" ? "bg-[#FF9F43] text-white" : "hover:bg-white/10"}`}
      >
        Car Rental Site
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <NavBar />
      <div className="pt-[48px] min-h-full">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/rental" element={<CarRental />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
