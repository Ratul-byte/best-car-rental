import { useEffect, useState, type ReactNode } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
} from "react-simple-maps";
import {
  statsData,
  bestSellers,
  recentTransactions,
  salesAnalyticsData,
  salesByCountryData,
  revenueExpenseData,
  orderStatusData,
  inventoryByCategoryData,
  employeeAttendanceData,
  sidebarMenu,
} from "../data/dashboardData";
import AiLeadsPanel from "../components/AiLeadsPanel";
import {
  fetchDashboardSummary,
  fetchDashboardTransactions,
  fetchSalesAnalytics,
  fetchEmployeeAttendance,
  subscribeToDashboardOrders,
  type DashboardSummary,
  type DashboardTransaction,
  type SalesAnalytics,
  type AttendanceDay,
  type DashboardOrder,
} from "../lib/dashboard/dashboardClient";

const assetPathPrefix = "/assets";
const imgLogo = `${assetPathPrefix}/f93be.png`;
const imgUserIcon = `${assetPathPrefix}/f15b6.png`;
const imgImage = `${assetPathPrefix}/9ba12.png`;
const imgProductImage = `${assetPathPrefix}/e1786.png`;
const imgProductImage1 = `${assetPathPrefix}/f2204.png`;
const imgProductImage2 = `${assetPathPrefix}/59864.png`;
const imgProductImage3 = `${assetPathPrefix}/da5cb.png`;
const imgProductImage4 = `${assetPathPrefix}/60867.png`;
const imgTransactionImage = `${assetPathPrefix}/cb698.png`;

const productImages = [imgProductImage, imgProductImage1, imgProductImage2, imgProductImage3, imgProductImage4];

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    Completed: "bg-[#28c76f]/10 text-[#28c76f]",
    Pending: "bg-[#ff9900]/10 text-[#ff9900]",
    Cancelled: "bg-red-100 text-red-500",
  };
  return (
    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${map[status] || "bg-gray-100 text-gray-500"}`}>
      {status}
    </span>
  );
};

function SidebarSection({ section, items, activeItem, onSelect }: {
  section: string;
  items: { label: string; icon: string; active?: boolean; hasArrow?: boolean }[];
  activeItem: string;
  onSelect: (label: string) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[11px] font-bold text-[#092c4c] uppercase tracking-wide px-1 font-['Nunito_Sans']">{section}</p>
      <div className="flex flex-col gap-0.5">
        {items.map((item) => (
          <button
            key={item.label}
            onClick={() => onSelect(item.label)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[13px] font-['Nunito_Sans'] font-medium w-full text-left transition-colors ${
              activeItem === item.label
                ? "bg-[#fff6ee] text-[#FF9F43]"
                : "text-[#212b36] hover:bg-gray-50"
            }`}
          >
            <span className="w-4 h-4 flex-shrink-0 opacity-70">
              <MenuIcon name={item.icon} active={activeItem === item.label} />
            </span>
            <span className="flex-1">{item.label}</span>
            {item.hasArrow && <span className="text-gray-400 text-xs">›</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

function MenuIcon({ name, active }: { name: string; active?: boolean }) {
  const color = active ? "#FF9F43" : "#6b7280";
  const icons: Record<string, ReactNode> = {
    grid: (
      <svg viewBox="0 0 16 16" fill="none" width="16" height="16">
        <rect x="1" y="1" width="6" height="6" rx="1" fill={color} />
        <rect x="9" y="1" width="6" height="6" rx="1" fill={color} />
        <rect x="1" y="9" width="6" height="6" rx="1" fill={color} />
        <rect x="9" y="9" width="6" height="6" rx="1" fill={color} />
      </svg>
    ),
    robot: (
      <svg viewBox="0 0 16 16" fill="none" width="16" height="16">
        <rect x="3" y="6" width="10" height="7" rx="2" stroke={color} strokeWidth="1.5" />
        <path d="M8 6V3.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="2.5" r="1" fill={color} />
        <circle cx="6" cy="9.5" r="1" fill={color} />
        <circle cx="10" cy="9.5" r="1" fill={color} />
        <path d="M1 8.5v2M15 8.5v2" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    ),
    default: (
      <svg viewBox="0 0 16 16" fill="none" width="16" height="16">
        <circle cx="8" cy="8" r="5" stroke={color} strokeWidth="1.5" />
      </svg>
    ),
  };
  return icons[name] || icons.default;
}

const WORLD_MAP_URL = "https://unpkg.com/world-atlas@2.0.2/countries-110m.json";

const WorldMap = () => {
  const [selectedCountry, setSelectedCountry] = useState({
    name: "Nigeria",
    sales: 3455,
    coordinates: [8, 9] as [number, number],
  });

  const countrySales: Record<string, number> = {
    "United States of America": 2150,
    Canada: 980,
    Mexico: 720,
    Brazil: 1280,
    Argentina: 640,
    "United Kingdom": 840,
    Germany: 760,
    France: 690,
    Spain: 520,
    Italy: 480,
    Nigeria: 3455,
    Egypt: 2100,
    "South Africa": 1650,
    Kenya: 980,
    India: 3200,
    China: 2800,
    Japan: 1900,
    Australia: 980,
    Indonesia: 1450,
  };

  const countryCoordinates: Record<string, [number, number]> = {
    "United States of America": [-100, 38],
    Canada: [-106, 56],
    Mexico: [-102, 23],
    Brazil: [-52, -10],
    Argentina: [-64, -34],
    "United Kingdom": [-3, 55],
    Germany: [10, 51],
    France: [2, 46],
    Spain: [-4, 40],
    Italy: [12, 42],
    Nigeria: [8, 9],
    Egypt: [30, 27],
    "South Africa": [24, -30],
    Kenya: [37, 0],
    India: [78, 22],
    China: [104, 35],
    Japan: [138, 36],
    Australia: [134, -25],
    Indonesia: [117, -2],
  };

  const getCountryName = (geo: any) =>
    geo.properties?.name ||
    geo.properties?.NAME ||
    geo.properties?.ADMIN ||
    "Unknown";

  const getCountryColor = (countryName: string) => {
    if (countryName === selectedCountry.name) return "#FF9F43";

    const sales = countrySales[countryName];

    if (!sales) return "#e8ecef";
    if (sales >= 2500) return "#092c4c";
    if (sales >= 1500) return "#234a69";
    if (sales >= 800) return "#6f8ca2";
    return "#cbd4da";
  };

  const handleCountryClick = (countryName: string) => {
    const sales = countrySales[countryName];
    const coordinates = countryCoordinates[countryName];

    if (!sales || !coordinates) return;

    setSelectedCountry({
      name: countryName,
      sales,
      coordinates,
    });
  };

  return (
    <div className="relative w-full">
      <div className="w-full h-[185px] sm:h-[195px] overflow-hidden">
        <ComposableMap
          width={800}
          height={400}
          projection="geoEqualEarth"
          projectionConfig={{
            scale: 145,
            center: [10, 5],
          }}
          className="w-full h-full"
        >
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }) =>
              geographies.map((geo: any) => {
                const countryName = getCountryName(geo);

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    onClick={() => handleCountryClick(countryName)}
                    style={{
                      default: {
                        fill: getCountryColor(countryName),
                        stroke: "#ffffff",
                        strokeWidth: 0.55,
                        outline: "none",
                      },
                      hover: {
                        fill:
                          countryName === selectedCountry.name
                            ? "#ff8f28"
                            : countrySales[countryName]
                              ? "#ffb66f"
                              : "#dfe4e8",
                        stroke: "#ffffff",
                        strokeWidth: 0.9,
                        outline: "none",
                        cursor: countrySales[countryName]
                          ? "pointer"
                          : "default",
                      },
                      pressed: {
                        fill: "#FF9F43",
                        stroke: "#ffffff",
                        strokeWidth: 0.9,
                        outline: "none",
                      },
                    }}
                  />
                );
              })
            }
          </Geographies>

          <Marker coordinates={selectedCountry.coordinates}>
            <circle
              r={3}
              fill="#FF9F43"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          </Marker>
        </ComposableMap>
      </div>

      {/* Selected country information - kept outside the map */}
      <div className="flex items-center justify-between border-t border-[#eef0f2] pt-2 px-1 mt-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2.5 h-2.5 rounded-full bg-[#FF9F43] flex-shrink-0" />
          <span className="text-xs font-semibold text-[#212b36] truncate">
            {selectedCountry.name}
          </span>
        </div>
        <span className="text-xs font-bold text-[#092c4c] whitespace-nowrap">
          {selectedCountry.sales.toLocaleString()} Sales
        </span>
      </div>
    </div>
  );
};

export default function Dashboard() {
  const [activeItem, setActiveItem] = useState("Dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);

  // Live data from the backend (server/dashboard.js), each falling back to the
  // static demo arrays in dashboardData.ts whenever the backend is unreachable
  // or hasn't returned yet, so the page never shows a blank state.
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [transactions, setTransactions] = useState<DashboardTransaction[] | null>(null);
  const [analytics, setAnalytics] = useState<SalesAnalytics | null>(null);
  const [attendance, setAttendance] = useState<AttendanceDay[] | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoadingSummary(true);
    fetchDashboardSummary(fromDate || undefined, toDate || undefined).then((data) => {
      if (!cancelled) {
        setSummary(data);
        setLoadingSummary(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fromDate, toDate]);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardTransactions({ search: searchQuery || undefined, from: fromDate || undefined, to: toDate || undefined, limit: 20 }).then((data) => {
      if (!cancelled) setTransactions(data);
    });
    return () => {
      cancelled = true;
    };
  }, [searchQuery, fromDate, toDate]);

  useEffect(() => {
    let cancelled = false;
    fetchSalesAnalytics(selectedYear).then((data) => {
      if (!cancelled && data) {
        setAnalytics(data);
        if (selectedYear === undefined) setSelectedYear(data.year);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedYear]);

  useEffect(() => {
    let cancelled = false;
    fetchEmployeeAttendance().then((data) => {
      if (!cancelled) setAttendance(data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Real-time: an open connection to the backend's event stream. The instant any
  // booking happens anywhere (rental site, POS, etc.), every widget on this page
  // refetches using whatever filters/year/search are currently selected — so a
  // new rental shows up immediately without a manual refresh, and it's reflected
  // correctly whether or not it falls inside the active date range or chart year.
  const [liveOrderNotice, setLiveOrderNotice] = useState<DashboardOrder | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToDashboardOrders((order) => {
      setLiveConnected(true);
      setLiveOrderNotice(order);
      window.setTimeout(() => setLiveOrderNotice((cur) => (cur?.id === order.id ? null : cur)), 6000);

      fetchDashboardSummary(fromDate || undefined, toDate || undefined).then((data) => data && setSummary(data));
      fetchDashboardTransactions({ search: searchQuery || undefined, from: fromDate || undefined, to: toDate || undefined, limit: 20 }).then(
        (data) => data && setTransactions(data)
      );
      fetchSalesAnalytics(selectedYear).then((data) => data && setAnalytics(data));
      fetchEmployeeAttendance().then((data) => data && setAttendance(data));
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromDate, toDate, searchQuery, selectedYear]);

  // Resolved values: backend data when available, static demo data otherwise.
  const stats = summary?.stats ?? statsData;
  const bestSellersList = summary?.bestSellers ?? bestSellers;
  const salesByCountryList = summary?.salesByCountry ?? salesByCountryData;
  const orderStatusList = summary?.orderStatus ?? orderStatusData;
  const revenueExpenseList = summary?.revenueExpense ?? revenueExpenseData;
  const inventoryList = summary?.inventoryByCategory ?? inventoryByCategoryData;
  const salesAnalyticsList = analytics?.data ?? salesAnalyticsData;
  const availableYears = analytics?.years ?? [];
  const attendanceList = attendance ?? employeeAttendanceData;

  // When the backend is offline, transactions falls back to filtering the
  // static demo list client-side so search still works in demo mode.
  const filteredTransactions =
    transactions ??
    recentTransactions.filter(
      (t) =>
        t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        t.status.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const toggleSidebar = () => {
    // On small screens, toggle the off-canvas drawer. On lg+ screens, collapse/expand.
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileSidebarOpen((v) => !v);
    } else {
      setSidebarOpen((v) => !v);
    }
  };

  return (
    <div className="flex h-full bg-[#fbfbfb] font-['Nunito_Sans']" style={{ minHeight: "calc(100vh - 48px)" }}>
      {/* Live booking toast */}
      {liveOrderNotice && (
        <div className="fixed top-[58px] left-1/2 -translate-x-1/2 z-[60] bg-[#28c76f] text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-[fadeInUp_0.3s_ease]">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          New booking: {liveOrderNotice.carName} — ${liveOrderNotice.amount.toFixed(2)} ({liveOrderNotice.status})
        </div>
      )}

      {/* Mobile overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky top-[48px] lg:top-0 left-0 h-[calc(100vh-48px)] lg:h-auto z-50 lg:z-auto
          bg-white border-r border-[#e6eaed] flex flex-col flex-shrink-0
          transition-transform duration-300 lg:transition-[width] w-[252px]
          ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
          ${sidebarOpen ? "lg:w-[252px]" : "lg:w-0 lg:overflow-hidden"}
        `}
      >
        <div className="border-b border-[#e6eaed] px-4 py-3 flex items-center justify-between gap-2 h-[65px]">
          <img src={imgLogo} alt="Logo" className="h-8 object-contain" />
          <button
            className="lg:hidden p-1.5 rounded hover:bg-gray-50 transition-colors"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close menu"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
              <path d="M3 3l10 10M13 3L3 13" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
          {sidebarMenu.map((group) => (
            <div key={group.section}>
              <SidebarSection
                section={group.section}
                items={group.items}
                activeItem={activeItem}
                onSelect={setActiveItem}
              />
              <div className="h-px bg-[#e6eaed] mt-3" />
            </div>
          ))}
        </div>
        <div className="border-t border-[#e5e7eb] px-4 py-2 flex gap-3 items-center">
          <button className="p-1.5 rounded hover:bg-gray-50 transition-colors">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
              <circle cx="8" cy="5" r="3" stroke="#6b7280" strokeWidth="1.5" />
              <path d="M2 14c0-3.314 2.686-6 6-6s6 2.686 6 6" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
          <button className="p-1.5 rounded hover:bg-gray-50 transition-colors">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
              <path d="M8 1l1.5 3 3.5.5-2.5 2.5.5 3.5L8 9 5 10.5l.5-3.5L3 4.5l3.5-.5z" stroke="#6b7280" strokeWidth="1.5" />
            </svg>
          </button>
          <button className="p-1.5 rounded hover:bg-gray-50 transition-colors">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
              <circle cx="8" cy="8" r="3" stroke="#6b7280" strokeWidth="1.5" />
              <path d="M8 1v2M8 13v2M1 8h2M13 8h2M3.05 3.05l1.41 1.41M11.54 11.54l1.41 1.41M3.05 12.95l1.41-1.41M11.54 4.46l1.41-1.41" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="bg-white border-b border-[#e6eaed] px-3 sm:px-5 py-2.5 sm:py-3 flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            onClick={toggleSidebar}
            className="p-1.5 rounded hover:bg-gray-50 transition-colors flex-shrink-0"
            aria-label="Toggle sidebar"
          >
            <svg viewBox="0 0 20 20" width="20" height="20" fill="none">
              <path d="M3 5h14M3 10h14M3 15h14" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
          </button>

          <div className="relative order-3 sm:order-none w-full sm:w-auto sm:flex-1 mt-2 sm:mt-0">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2" viewBox="0 0 16 16" width="14" height="14" fill="none">
              <circle cx="6.5" cy="6.5" r="4.5" stroke="#9ca3af" strokeWidth="1.5" />
              <path d="M11 11l3 3" stroke="#9ca3af" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              placeholder="Search..."
              className="pl-8 pr-3 py-1.5 text-sm border border-[#e6eaed] rounded-lg w-full sm:max-w-[260px] outline-none focus:border-[#FF9F43] transition-colors"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="hidden md:flex items-center gap-2">
            {liveConnected && (
              <span
                className="flex items-center gap-1.5 text-[11px] font-semibold text-[#28c76f] bg-[#28c76f]/10 px-2.5 py-1.5 rounded-lg"
                title="Live connection to backend — new bookings appear instantly"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#28c76f] animate-pulse" />
                Live
              </span>
            )}
            <select
              className="text-xs sm:text-sm border border-[#e6eaed] rounded-lg px-2.5 py-1.5 outline-none cursor-pointer text-[#5B6670] font-semibold"
              defaultValue="Coming Soon"
            >
              <option>Coming Soon</option>
              <option>Live</option>
              <option>Maintenance</option>
            </select>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <button className="hidden sm:flex items-center gap-1.5 bg-[#FF9F43] text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg hover:bg-[#f38f28] transition-colors">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                <path d="M8 2v12M2 8h12" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              Add New
            </button>
            <button className="hidden sm:flex items-center gap-1.5 bg-[#092c4c] text-white text-xs sm:text-sm font-semibold px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg hover:bg-[#0b3a63] transition-colors">
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                <rect x="2" y="3" width="12" height="8" rx="1" stroke="white" strokeWidth="1.5" />
                <path d="M6 14h4" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              POS
            </button>

            <span className="hidden lg:inline-block h-6 w-px bg-[#e6eaed] mx-1" />

            <button className="hidden lg:flex p-1.5 rounded hover:bg-gray-50 transition-colors" aria-label="Language" title="English">
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
                <circle cx="10" cy="10" r="8" stroke="#6b7280" strokeWidth="1.5" />
                <path d="M2 10h16M10 2c2.2 2.2 3.3 5.2 3.3 8s-1.1 5.8-3.3 8c-2.2-2.2-3.3-5.2-3.3-8s1.1-5.8 3.3-8z" stroke="#6b7280" strokeWidth="1.2" />
              </svg>
            </button>
            <button className="hidden lg:flex p-1.5 rounded hover:bg-gray-50 transition-colors" aria-label="Fullscreen">
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
                <path d="M3 7V4a1 1 0 011-1h3M17 7V4a1 1 0 00-1-1h-3M3 13v3a1 1 0 001 1h3M17 13v3a1 1 0 01-1 1h-3" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <button className="hidden sm:flex p-1.5 rounded hover:bg-gray-50 transition-colors relative" aria-label="Messages">
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
                <rect x="2" y="4" width="16" height="12" rx="2" stroke="#6b7280" strokeWidth="1.5" />
                <path d="M2 5l8 6 8-6" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <button className="relative p-1.5 rounded hover:bg-gray-50 transition-colors" aria-label="Notifications">
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
                <path d="M10 2a6 6 0 00-6 6v2l-1.5 3h15L16 10V8a6 6 0 00-6-6z" stroke="#6b7280" strokeWidth="1.5" />
                <path d="M8 17a2 2 0 004 0" stroke="#6b7280" strokeWidth="1.5" />
              </svg>
              <span className="absolute -top-1 -right-1 min-w-[15px] h-[15px] px-[3px] flex items-center justify-center bg-red-500 text-white text-[9px] font-bold rounded-full">
                1
              </span>
            </button>
            <button className="hidden sm:flex p-1.5 rounded hover:bg-gray-50 transition-colors" aria-label="Settings">
              <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
                <circle cx="10" cy="10" r="2.5" stroke="#6b7280" strokeWidth="1.5" />
                <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
            <img src={imgUserIcon} alt="User" className="w-8 h-8 rounded-full object-cover border-2 border-[#FF9F43] flex-shrink-0" />
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-5 flex flex-col gap-4 sm:gap-5">
          {activeItem === "AI Leads & Automation" ? (
            <AiLeadsPanel />
          ) : (
            <>
          {/* Welcome Banner */}
          <div className="bg-[#FF9F43] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 relative overflow-hidden">
            <div>
              <p className="text-white/80 text-sm font-['Nunito']">Welcome Back,</p>
              <h2 className="text-white text-lg sm:text-xl font-bold font-['Nunito']">Hi Mike Witzel 👋</h2>
              <p className="text-white/80 text-xs mt-1 font-['Nunito']">{"Here's what's happening with your store today"}</p>
            </div>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
              <div className="flex flex-col items-start sm:items-end gap-1.5">
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bg-white/20 text-white text-xs px-2 py-1 rounded-lg outline-none [color-scheme:dark] placeholder:text-white/70"
                  />
                  <span className="text-white/70 text-xs">to</span>
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bg-white/20 text-white text-xs px-2 py-1 rounded-lg outline-none [color-scheme:dark] placeholder:text-white/70"
                  />
                  {(fromDate || toDate) && (
                    <button
                      onClick={() => {
                        setFromDate("");
                        setToDate("");
                      }}
                      className="text-white/80 text-xs px-2 py-1 rounded-lg hover:bg-white/20 transition-colors"
                      title="Clear date filter"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <span className="text-white/70 text-[11px]">
                  {fromDate || toDate ? "Filtered range" : "Showing all-time totals"}
                </span>
              </div>
              <img src={imgImage} alt="Welcome illustration" className="h-14 sm:h-16 object-contain opacity-90" />
            </div>
          </div>

          {/* Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            {stats.map((stat, i) => (
              <div
                key={i}
                className={`${stat.color} rounded-xl p-4 flex items-center gap-4 shadow-[0_4px_60px_rgba(231,231,231,0.47)] ${loadingSummary ? "opacity-60" : ""} transition-opacity`}
              >
                <div className="flex-1">
                  <p className={`text-xs ${stat.textColor} opacity-70 font-['Nunito']`}>{stat.label}</p>
                  <p className={`text-2xl font-bold font-['Nunito'] ${stat.textColor}`}>{stat.value}</p>
                  <p className={`text-[11px] ${stat.textColor} opacity-60 mt-0.5`}>{stat.subtitle}</p>
                </div>
                {i === 0 && (
                  <div className="w-12 h-12 bg-white/20 rounded-lg flex items-center justify-center">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17.93V18c0-.55-.45-1-1-1s-1 .45-1 1v1.93C7.06 19.44 4.56 16.94 4.07 14H6c.55 0 1-.45 1-1s-.45-1-1-1H4.07C4.56 8.06 7.06 5.56 10 5.07V7c0 .55.45 1 1 1s1-.45 1-1V5.07c2.94.49 5.44 2.99 5.93 5.93H16c-.55 0-1 .45-1 1s.45 1 1 1h1.93c-.49 2.94-2.99 5.44-5.93 5.93z" fill="white" />
                    </svg>
                  </div>
                )}
                {i === 1 && (
                  <div className="w-12 h-12 bg-white/10 rounded-lg flex items-center justify-center">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                      <path d="M20 7H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zm0 12H4V9h16v10zm-8-1c1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3 1.34 3 3 3z" fill="white" />
                    </svg>
                  </div>
                )}
                {i === 2 && (
                  <div className="w-12 h-12 bg-[#FF9F43]/10 rounded-lg flex items-center justify-center">
                    <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
                      <path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5z" fill="#FF9F43" />
                    </svg>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Best Sellers + Transactions */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
            {/* Best Sellers */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Best Seller</h3>
                <button className="text-[#FF9F43] text-xs font-semibold hover:underline">View All</button>
              </div>
              <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[280px]">
                <thead>
                  <tr className="border-b border-[#f5f5f5]">
                    <th className="text-left text-[#5B6670] font-semibold py-2 text-xs">Product</th>
                    <th className="text-right text-[#5B6670] font-semibold py-2 text-xs">Qty</th>
                  </tr>
                </thead>
                <tbody>
                  {bestSellersList.map((item, i) => (
                    <tr key={item.id} className="border-b border-[#f9f9f9] hover:bg-[#fafafa] transition-colors">
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <img
                            src={item.img || productImages[i]}
                            alt={item.name}
                            className="w-10 h-8 rounded object-cover bg-gray-100"
                            onError={(e) => { (e.target as HTMLImageElement).src = productImages[i] || item.img; }}
                          />
                          <div>
                            <p className="font-semibold text-[#212b36] font-['Nunito'] text-xs">{item.name}</p>
                            <p className="text-[#5B6670] text-[11px]">{item.category}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2 text-right font-semibold text-[#212b36] text-xs">
                        {item.quantity.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>

            {/* Recent Transactions */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Recent Transactions</h3>
                <button className="text-[#FF9F43] text-xs font-semibold hover:underline">View All</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs min-w-[420px]">
                  <thead>
                    <tr className="border-b border-[#f5f5f5]">
                      <th className="text-left text-[#5B6670] font-semibold py-2">Order Details</th>
                      <th className="text-left text-[#5B6670] font-semibold py-2">Payment</th>
                      <th className="text-left text-[#5B6670] font-semibold py-2">Status</th>
                      <th className="text-right text-[#5B6670] font-semibold py-2">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTransactions.map((t) => (
                      <tr key={t.id} className="border-b border-[#f9f9f9] hover:bg-[#fafafa] transition-colors">
                        <td className="py-2">
                          <div className="flex items-center gap-2">
                            <img
                              src={t.img || imgTransactionImage}
                              alt={t.name}
                              className="w-8 h-8 rounded object-cover bg-gray-100"
                              onError={(e) => { (e.target as HTMLImageElement).src = imgTransactionImage; }}
                            />
                            <div>
                              <p className="font-semibold text-[#212b36]">{t.name}</p>
                              <p className="text-[#919eab] text-[10px]">{t.orderId.split("\n")[0]}</p>
                              <p className="text-[#919eab] text-[10px]">{t.date}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2">
                          <p className="text-[#212b36]">{t.payment}</p>
                          {t.paymentLast4 && <p className="text-[#919eab] text-[10px]">****{t.paymentLast4}</p>}
                        </td>
                        <td className="py-2">{statusBadge(t.status)}</td>
                        <td className="py-2 text-right font-bold text-[#212b36]">{t.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Sales Analytics */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Sales Analytics</h3>
                <div className="flex items-center gap-2">
                  <select
                    className="text-xs border border-[#e6eaed] rounded-lg px-2 py-1.5 outline-none cursor-pointer"
                    value={selectedYear ?? analytics?.year ?? ""}
                    onChange={(e) => setSelectedYear(Number(e.target.value))}
                  >
                    {(availableYears.length ? availableYears : [2026, 2025, 2024]).map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                  <button className="p-1.5 rounded hover:bg-gray-50 transition-colors">
                    <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                      <path d="M8 1v14M1 8h14" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round" />
                    </svg>
                  </button>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={220}>
                <AreaChart data={salesAnalyticsList} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FF9F43" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#FF9F43" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ border: "1px solid #e6eaed", borderRadius: "8px", fontSize: "12px" }}
                    formatter={(val) => [`$${Number(val).toFixed(1)}k`, "Sales"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke="#FF9F43"
                    strokeWidth={2}
                    fill="url(#salesGrad)"
                    dot={{ fill: "#FF9F43", r: 3 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
              <p className="text-center text-xs text-[#5B6670] mt-1">State in any alpha/purchase period</p>
            </div>

            {/* Sales by Country */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Sales by Countries</h3>
                <button className="text-[#FF9F43] text-xs font-semibold hover:underline">View More</button>
              </div>
              <WorldMap />
              <div className="mt-3 flex flex-col gap-2">
                {salesByCountryList.map((item) => (
                  <div key={item.country} className="flex items-center gap-2">
                    <div className="flex-1">
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="text-[#212b36] font-medium">{item.country}</span>
                        <span className="text-[#5B6670]">{item.percentage}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#FF9F43] rounded-full"
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[#5B6670] mt-3 text-center">
                +40% of volume contacts for last week
              </p>
            </div>
          </div>

          {/* Additional Reports / Finance / HRM charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-5">
            {/* Revenue vs Expense (Finance & Accounts) */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Revenue vs Expense</h3>
                <span className="text-[10px] font-semibold text-[#5B6670] bg-gray-50 px-2 py-1 rounded">Finance</span>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueExpenseList} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ border: "1px solid #e6eaed", borderRadius: "8px", fontSize: "12px" }}
                    formatter={(val: any) => [`$${Number(val)}k`]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                  <Bar dataKey="revenue" fill="#FF9F43" radius={[4, 4, 0, 0]} name="Revenue" />
                  <Bar dataKey="expense" fill="#092c4c" radius={[4, 4, 0, 0]} name="Expense" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Order Status (Sales) */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Order Status</h3>
                <span className="text-[10px] font-semibold text-[#5B6670] bg-gray-50 px-2 py-1 rounded">Sales</span>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={orderStatusList}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                  >
                    {orderStatusList.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ border: "1px solid #e6eaed", borderRadius: "8px", fontSize: "12px" }}
                    formatter={(val: any, name: any) => [`${Number(val)}%`, name]}
                  />
                  <Legend wrapperStyle={{ fontSize: "11px" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Inventory by Category */}
            <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Inventory by Category</h3>
                <span className="text-[10px] font-semibold text-[#5B6670] bg-gray-50 px-2 py-1 rounded">Inventory</span>
              </div>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart layout="vertical" data={inventoryList} margin={{ top: 5, right: 15, left: 5, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    tick={{ fontSize: 11, fill: "#5B6670" }}
                    axisLine={false}
                    tickLine={false}
                    width={60}
                  />
                  <Tooltip contentStyle={{ border: "1px solid #e6eaed", borderRadius: "8px", fontSize: "12px" }} />
                  <Bar dataKey="stock" fill="#FF9F43" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Employee Attendance (HRM) */}
          <div className="bg-white rounded-xl shadow-[0_1px_1px_rgba(198,198,198,0.2)] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-[#212b36] font-['Nunito'] text-base">Employee Attendance</h3>
              <span className="text-[10px] font-semibold text-[#5B6670] bg-gray-50 px-2 py-1 rounded">HRM</span>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={attendanceList} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ border: "1px solid #e6eaed", borderRadius: "8px", fontSize: "12px" }}
                  formatter={(val: any) => [`${Number(val)}%`]}
                />
                <Legend wrapperStyle={{ fontSize: "11px" }} />
                <Bar dataKey="present" stackId="a" fill="#28c76f" radius={[0, 0, 0, 0]} name="Present" />
                <Bar dataKey="absent" stackId="a" fill="#ea5455" radius={[4, 4, 0, 0]} name="Absent" />
              </BarChart>
            </ResponsiveContainer>
          </div>
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="border-t border-[#e6eaed] px-6 py-2.5 flex items-center justify-between text-xs text-[#212b36] bg-white">
          <span className="font-['Nunito_Sans']">2026 © All Right Reserved</span>
          <span className="text-[#646b72] font-['Nunito_Sans']">Designed &amp; Developed</span>
        </footer>
      </div>
    </div>
  );
}
