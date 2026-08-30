import { useEffect, useRef, useState } from "react";
import { cars, testimonials, categories } from "../data/carData";
import AIAssistant from "../components/AIAssistant";
import { createOrder } from "../lib/dashboard/dashboardClient";
import { bookRental, configuredRentalLocations, getRentalLocations, searchRentals, type RentalSearchResult } from "../lib/rentalClient";

const imgSiteLogo = "/assets/f93be.png";

/* ---------------------------------- Icons ---------------------------------- */

function IconPin({ className = "", color = "#3563E9" }: { className?: string; color?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" width="14" height="14" fill="none">
      <path d="M8 8.5A2.5 2.5 0 108 3.5a2.5 2.5 0 000 5z" stroke={color} strokeWidth="1.5" />
      <path d="M8 14S3 10.5 3 7a5 5 0 0110 0c0 3.5-5 7-5 7z" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function IconMenu({ open, color = "#1A202C" }: { open: boolean; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
      {open ? (
        <path d="M6 6l12 12M18 6L6 18" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <path d="M4 7h16M4 12h16M4 17h16" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

function IconChevron({ dir = "left" }: { dir?: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
      <path d={dir === "left" ? "M10 3L5 8l5 5" : "M6 3l5 5-5 5"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconFacebook() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="white">
      <path d="M15 8.5h2V5.4c-.35-.05-1.54-.15-2.94-.15C11.5 5.25 10 6.9 10 9.66v2.34H7.5v3.5H10V22h3.5v-6.5h2.9l.5-3.5h-3.4V9.98c0-1 .27-1.48 1.5-1.48z" />
    </svg>
  );
}
function IconTwitter() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="white">
      <path d="M22 6.3c-.7.3-1.4.6-2.2.7.8-.5 1.4-1.2 1.6-2.2-.7.4-1.5.8-2.4.9-.7-.8-1.7-1.2-2.8-1.2-2.1 0-3.8 1.7-3.8 3.9 0 .3 0 .6.1.9-3.2-.2-6-1.7-7.9-4.1-.3.6-.5 1.2-.5 1.9 0 1.3.7 2.5 1.7 3.2-.6 0-1.2-.2-1.7-.5v.1c0 1.9 1.3 3.4 3.1 3.8-.3.1-.7.1-1 .1-.2 0-.5 0-.7-.1.5 1.5 1.9 2.6 3.6 2.7-1.3 1-3 1.6-4.7 1.6-.3 0-.6 0-.9-.1 1.7 1.1 3.7 1.7 5.9 1.7 7 0 10.9-5.9 10.9-11v-.5c.8-.5 1.4-1.2 1.9-2z" />
    </svg>
  );
}
function IconInstagram() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="white" strokeWidth="1.6">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r="1" fill="white" stroke="none" />
    </svg>
  );
}

/* ---------------------------------- Star rating ---------------------------------- */

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} viewBox="0 0 16 16" width="12" height="12" fill={s <= Math.round(rating) ? "#FBBC05" : "#e5e7eb"}>
          <path d="M8 1l1.8 3.6L14 5.3l-3 2.9.7 4.1L8 10.4l-3.7 1.9.7-4.1-3-2.9 4.2-.7z" />
        </svg>
      ))}
    </div>
  );
}

/* ---------------------------------- Header / Nav ---------------------------------- */

const NAV_LINKS = [
  { label: "Home", href: "#home" },
  { label: "How it Work", href: "#how-it-works" },
  { label: "Rental Details", href: "#catalog" },
  { label: "Why Choose Us", href: "#why-choose-us" },
  { label: "Testimonial", href: "#testimonial" },
];

function SiteHeader() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNavClick = (href: string) => {
    setMobileOpen(false);
    const el = document.querySelector(href);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <header
      className={`fixed top-[48px] left-0 right-0 z-40 transition-all duration-300 ${
        scrolled ? "bg-white/95 backdrop-blur-md shadow-[0_2px_20px_rgba(16,24,40,0.06)]" : "bg-transparent"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 md:px-10 flex items-center justify-between h-[76px]">
        <a
          href="#home"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick("#home");
          }}
          className="flex items-center gap-2 shrink-0"
        >
          <div className="bg-white rounded-lg px-2 py-1 shadow-sm">
            <img src={imgSiteLogo} alt="Best Car" className="h-7 w-auto object-contain" />
          </div>
        </a>

        <nav className="hidden lg:flex items-center gap-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${
                scrolled ? "text-[#1A202C]/80 hover:text-[#3563E9] hover:bg-[#3563E9]/5" : "text-white/85 hover:text-white hover:bg-white/10"
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-4">
          <a href="#" className={`text-sm font-semibold transition-colors ${scrolled ? "text-[#1A202C]/80 hover:text-[#3563E9]" : "text-white/85 hover:text-white"}`}>
            Register
          </a>
          <span className={`h-4 w-px ${scrolled ? "bg-[#1A202C]/15" : "bg-white/25"}`} />
          <a
            href="#"
            className="bg-[#3563E9] text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-[#2d56d1] active:scale-95 transition-all shadow-md shadow-[#3563E9]/25"
          >
            Log In
          </a>
        </div>

        <button
          className="lg:hidden w-10 h-10 flex items-center justify-center rounded-lg"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle menu"
        >
          <IconMenu open={mobileOpen} color={scrolled || mobileOpen ? "#1A202C" : "white"} />
        </button>
      </div>

      {/* Mobile menu */}
      <div
        className={`lg:hidden overflow-hidden transition-all duration-300 bg-white shadow-xl ${
          mobileOpen ? "max-h-[420px] border-t border-[#f0f1f4]" : "max-h-0"
        }`}
      >
        <div className="px-6 py-4 flex flex-col gap-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="px-3 py-3 text-sm font-semibold text-[#1A202C] rounded-lg hover:bg-[#f6f7f9] transition-colors"
            >
              {link.label}
            </a>
          ))}
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-[#f0f1f4]">
            <a href="#" className="flex-1 text-center text-sm font-semibold text-[#1A202C] border border-[#e2e8f0] px-4 py-2.5 rounded-xl">
              Register
            </a>
            <a href="#" className="flex-1 text-center text-sm font-semibold text-white bg-[#3563E9] px-4 py-2.5 rounded-xl">
              Log In
            </a>
          </div>
        </div>
      </div>
    </header>
  );
}

/* ---------------------------------- Car Card ---------------------------------- */

function CarCard({
  car,
  featured = false,
  onRent,
}: {
  car: (typeof cars)[0];
  featured?: boolean;
  onRent: (car: (typeof cars)[0]) => Promise<boolean>;
}) {
  const [liked, setLiked] = useState(false);
  const [bookingState, setBookingState] = useState<"idle" | "booking" | "booked">("idle");

  const handleRentClick = async () => {
    if (bookingState !== "idle") return;
    setBookingState("booking");
    const ok = await onRent(car);
    setBookingState(ok ? "booked" : "idle");
    if (ok) {
      window.setTimeout(() => setBookingState("idle"), 2500);
    }
  };

  return (
    <div
      className={`bg-white rounded-2xl overflow-hidden shadow-[0_4px_30px_rgba(0,0,0,0.06)] hover:shadow-[0_10px_40px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-300 group ${
        featured ? "ring-2 ring-[#3563E9]" : ""
      }`}
    >
      <div className="relative overflow-hidden bg-[#f6f7f9] h-48">
        <img src={car.img} alt={car.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" loading="lazy" />
        <button
          onClick={() => setLiked(!liked)}
          aria-label="Save to favorites"
          className="absolute top-3 right-3 w-8 h-8 bg-white/95 backdrop-blur rounded-full flex items-center justify-center shadow-md hover:scale-110 active:scale-95 transition-transform"
        >
          <svg viewBox="0 0 20 20" width="14" height="14" fill={liked ? "#ef4444" : "none"} stroke={liked ? "#ef4444" : "#9ca3af"} strokeWidth="1.5">
            <path d="M10 17.5s-7-4.5-7-9a4 4 0 018 0 4 4 0 018 0c0 4.5-7 9-7 9z" />
          </svg>
        </button>
        {car.tag && (
          <span className="absolute top-3 left-3 bg-[#3563E9] text-white text-[10px] font-bold px-2.5 py-1 rounded-full">{car.tag}</span>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-start justify-between mb-1.5">
          <div>
            <h3 className="font-bold text-[#1A202C] text-base leading-tight">{car.name}</h3>
            <p className="text-[#90A3BF] text-xs mt-0.5">{car.category}</p>
          </div>
          <div className="flex items-center gap-1 mt-0.5 shrink-0">
            <svg viewBox="0 0 12 12" width="12" height="12" fill="#FBBC05">
              <path d="M6 1l1.4 2.8 3 .4-2.2 2.2.5 3.1L6 8.1 3.3 9.5l.5-3.1L1.6 4.2l3-.4z" />
            </svg>
            <span className="text-xs font-semibold text-[#1A202C]">{car.rating}</span>
            <span className="text-[10px] text-[#90A3BF]">({car.reviews})</span>
          </div>
        </div>
        <div className="flex items-center gap-3 my-3 text-[#90A3BF] text-xs">
          <div className="flex items-center gap-1">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="8" cy="8" r="5" />
              <path d="M8 5v3l2 2" strokeLinecap="round" />
            </svg>
            {car.transmission}
          </div>
          <div className="flex items-center gap-1">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M8 1v8M5 12h6M3 14h10" strokeLinecap="round" />
            </svg>
            {car.fuel}
          </div>
          <div className="flex items-center gap-1">
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 12c0-3.314 2.686-6 6-6s6 2.686 6 6" strokeLinecap="round" />
              <circle cx="8" cy="6" r="2" />
            </svg>
            {car.seats} Seats
          </div>
        </div>
        <div className="flex items-center justify-between pt-3 border-t border-[#f6f7f9]">
          <div>
            <span className="text-xl font-bold text-[#1A202C]">${car.pricePerDay}</span>
            <span className="text-[#90A3BF] text-xs">/day</span>
          </div>
          <button
            onClick={handleRentClick}
            disabled={bookingState !== "idle"}
            className={`text-sm font-semibold px-4 py-2 rounded-lg active:scale-95 transition-all flex items-center gap-1.5 ${
              bookingState === "booked"
                ? "bg-[#28c76f] text-white"
                : "bg-[#3563E9] text-white hover:bg-[#2d56d1] disabled:opacity-70"
            }`}
          >
            {bookingState === "booking" && (
              <svg className="animate-spin" viewBox="0 0 16 16" width="13" height="13" fill="none">
                <circle cx="8" cy="8" r="6" stroke="white" strokeWidth="2" strokeOpacity="0.3" />
                <path d="M14 8a6 6 0 00-6-6" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
            )}
            {bookingState === "booked" && (
              <svg viewBox="0 0 16 16" width="13" height="13" fill="none">
                <path d="M3 8.5l3.5 3.5L13 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {bookingState === "booked" ? "Booked!" : bookingState === "booking" ? "Booking..." : "Rent Now"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function CarRental() {
  const [activeTab, setActiveTab] = useState("Popular");
  const [visibleCount, setVisibleCount] = useState(8);

  const [pickupLocation, setPickupLocation] = useState("");
  const [locationRegions, setLocationRegions] = useState<Record<string, string[]>>(configuredRentalLocations);
  const [pickupRegion, setPickupRegion] = useState("");
  const [dropoffLocation, setDropoffLocation] = useState("");
  const [dropoffRegion, setDropoffRegion] = useState("");
  const [pickupDate, setPickupDate] = useState("");
  const [dropoffDate, setDropoffDate] = useState("");
  const [pickupTime, setPickupTime] = useState("");
  const [dropoffTime, setDropoffTime] = useState("");
  const [searchNotice, setSearchNotice] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<RentalSearchResult | null>(null);

  const [currentTestimonial, setCurrentTestimonial] = useState(0);
  const autoplayRef = useRef<number | null>(null);

  useEffect(() => {
    autoplayRef.current = window.setInterval(() => {
      setCurrentTestimonial((i) => (i + 1) % testimonials.length);
    }, 5000);
    return () => {
      if (autoplayRef.current) window.clearInterval(autoplayRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    getRentalLocations().then((result) => {
      if (active && Object.keys(result.locations).length > 0) setLocationRegions(result.locations);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const searchHandler = (event: Event) => {
      const result = (event as CustomEvent<RentalSearchResult>).detail;
      if (!result) return;
      setPickupLocation(result.pickup.city);
      setPickupRegion(result.pickup.region);
      setDropoffLocation(result.dropoff.city);
      setDropoffRegion(result.dropoff.region);
      const [pickupDate, pickupTime = ""] = result.pickupAt.split("T");
      const [dropoffDate, dropoffTime = ""] = result.dropoffAt.split("T");
      setPickupDate(pickupDate);
      setPickupTime(pickupTime.slice(0, 5));
      setDropoffDate(dropoffDate);
      setDropoffTime(dropoffTime.slice(0, 5));
      setSearchResult(result);
      setActiveTab("Available");
      setVisibleCount(8);
      setSearchNotice(`${result.total} car${result.total !== 1 ? "s" : ""} available in ${result.pickup.region}, ${result.pickup.city} for your selected time.`);
    };
    window.addEventListener("bestcarrental:rental-search", searchHandler);
    return () => window.removeEventListener("bestcarrental:rental-search", searchHandler);
  }, []);

  const restartAutoplay = () => {
    if (autoplayRef.current) window.clearInterval(autoplayRef.current);
    autoplayRef.current = window.setInterval(() => {
      setCurrentTestimonial((i) => (i + 1) % testimonials.length);
    }, 5000);
  };

  const filteredCars = cars.filter((c) => {
    if (searchResult && !searchResult.availableCars.includes(c.name)) return false;
    if (activeTab === "Popular") return true;
    if (activeTab === "Large Car") return ["SUV", "Luxury"].includes(c.category);
    if (activeTab === "Small Car") return ["Sedan", "Compact"].includes(c.category);
    if (activeTab === "Exclusive Car") return ["Sports", "Electric"].includes(c.category);
    return true;
  });

  const visibleCars = filteredCars.slice(0, visibleCount);

  const handleTabChange = (cat: string) => {
    setActiveTab(cat);
    setVisibleCount(8);
  };

  const handleSwap = () => {
    // Pick-up and drop-off are always in the same city. Only the region and
    // rental time are swappable; swapping the cities could otherwise create an
    // invalid location pair.
    setPickupRegion(dropoffRegion); setDropoffRegion(pickupRegion);
    setPickupDate(dropoffDate); setDropoffDate(pickupDate);
    setPickupTime(dropoffTime); setDropoffTime(pickupTime); setSearchResult(null);
  };

  const handleSearch = async () => {
    if (!pickupLocation || !pickupRegion || !dropoffLocation || !dropoffRegion) {
      setSearchNotice("Choose a city and one of its regions for both pick-up and drop-off."); return;
    }
    if (!pickupDate || !pickupTime || !dropoffDate || !dropoffTime) {
      setSearchNotice("Choose both pick-up and drop-off date and time."); return;
    }
    if (pickupLocation !== dropoffLocation) {
      setSearchNotice("Pick-up and drop-off must be in the same city. Choose a different region for drop-off instead."); return;
    }
    if (new Date(`${dropoffDate}T${dropoffTime}`).getTime() <= new Date(`${pickupDate}T${pickupTime}`).getTime()) {
      setSearchNotice("Drop-off must be after pick-up."); return;
    }
    setSearching(true);
    try {
      const result = await searchRentals({ pickupCity: pickupLocation, pickupRegion, dropoffCity: dropoffLocation, dropoffRegion, pickupDate, pickupTime, dropoffDate, dropoffTime });
      setSearchResult(result);
      setActiveTab("Available");
      setVisibleCount(8);
      window.dispatchEvent(new CustomEvent("bestcarrental:rental-search", { detail: result }));
      document.querySelector("#catalog")?.scrollIntoView({ behavior: "smooth", block: "start" });
      setSearchNotice(`${result.total} car${result.total !== 1 ? "s" : ""} available in ${pickupRegion}, ${pickupLocation} for your selected time.`);
    } catch (err) {
      setSearchResult(null); setSearchNotice(err instanceof Error ? err.message : "Unable to search availability. Please try again.");
    } finally { setSearching(false); }
  };

  const [rentNotice, setRentNotice] = useState("");

  const handleRent = async (car: (typeof cars)[0]) => {
    const days =
      pickupDate && dropoffDate
        ? Math.max(1, Math.round((new Date(dropoffDate).getTime() - new Date(pickupDate).getTime()) / 86400000))
        : 1;
    if (!searchResult || !searchResult.availableCars.includes(car.name)) {
      setRentNotice("Search for availability first so the selected car and time can be reserved safely."); return false;
    }
    try {
      await bookRental({ carName: car.name, pickupCity: pickupLocation, pickupRegion, dropoffCity: dropoffLocation, dropoffRegion, pickupDate, pickupTime, dropoffDate, dropoffTime });
    } catch (err) {
      setRentNotice(err instanceof Error ? err.message : "This car is no longer available for the selected time."); return false;
    }
    const rawLocation = pickupLocation || dropoffLocation;
    const country = rawLocation ? rawLocation.split(",").pop()?.trim() : undefined;

    const order = await createOrder({
      carName: car.name,
      pricePerDay: car.pricePerDay,
      days,
      country,
    });

    if (order) {
      setRentNotice(`🎉 ${car.name} booked for ${days} day${days > 1 ? "s" : ""} — $${order.amount.toFixed(2)} total. Reflected on the admin dashboard instantly.`);
    } else {
      setRentNotice(`${car.name} booked! (Backend offline — this booking isn't recorded on the dashboard until the server is running.)`);
    }
    window.setTimeout(() => setRentNotice(""), 5000);
    return true;
  };

  return (
    <div className="bg-white font-['Plus_Jakarta_Sans'] min-h-screen">
      <SiteHeader />

      {rentNotice && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#1A202C] text-white text-sm font-medium px-5 py-3 rounded-xl shadow-2xl max-w-[90vw] text-center animate-[fadeInUp_0.3s_ease]">
          {rentNotice}
        </div>
      )}

      {/* Hero */}
      <section id="home" className="relative bg-[#0F172A] overflow-hidden scroll-mt-[124px]">
        <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#16213e] to-[#1e3a8a]/50" />
        <div className="absolute -top-32 -right-32 w-[480px] h-[480px] bg-[#3563E9]/20 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/4 w-[320px] h-[320px] bg-[#FBBC05]/10 rounded-full blur-3xl" />

        <div className="relative z-10 max-w-7xl mx-auto px-6 md:px-10 pt-[130px] pb-28 md:pt-[140px] md:pb-32 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div className="animate-[fadeInUp_0.7s_ease]">
            <p className="inline-flex items-center gap-2 text-[#a9c1ff] text-xs font-bold uppercase tracking-widest mb-5 bg-white/5 border border-white/10 px-3 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#3563E9] animate-pulse" />
              100% Trusted Car Rental Platform in the UK
            </p>
            <h1 className="text-white text-4xl sm:text-5xl md:text-[3.4rem] font-extrabold leading-[1.08] tracking-tight mb-5 uppercase">
              Fast and Easy Way<br />
              <span className="text-[#5C86FF]">to Rent a Car</span>
            </h1>
            <p className="text-[#a7b3c9] text-base mb-8 leading-relaxed max-w-md">
              Our car rental booking platform is designed to meet the specific needs of car rental businesses. Browse premium vehicles, pick your dates, and drive away in style.
            </p>
            <div className="flex gap-3 flex-wrap mb-10">
              <button
                onClick={() => document.querySelector("#catalog")?.scrollIntoView({ behavior: "smooth" })}
                className="bg-[#3563E9] text-white px-7 py-3.5 rounded-xl font-semibold hover:bg-[#2d56d1] active:scale-95 transition-all text-sm shadow-lg shadow-[#3563E9]/30"
              >
                Booking Now
              </button>
              <button
                onClick={() => document.querySelector("#catalog")?.scrollIntoView({ behavior: "smooth" })}
                className="text-white/90 px-2 py-3.5 font-semibold text-sm inline-flex items-center gap-2 hover:text-white transition-colors group"
              >
                See all cars
                <span className="group-hover:translate-x-1 transition-transform"><IconChevron dir="right" /></span>
              </button>
              <button
                onClick={() => window.dispatchEvent(new CustomEvent("bestcarrental:open-assistant"))}
                className="flex items-center gap-2 bg-white/10 border border-white/15 text-white px-5 py-3.5 rounded-xl font-semibold text-sm hover:bg-white/15 transition-all backdrop-blur"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
                  <path
                    d="M12 3a7 7 0 00-7 7c0 1.6.5 3.05 1.4 4.25L5 19l4.9-1.3A7 7 0 1012 3z"
                    stroke="#5C86FF"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  <circle cx="9" cy="10" r="1" fill="#5C86FF" />
                  <circle cx="12" cy="10" r="1" fill="#5C86FF" />
                  <circle cx="15" cy="10" r="1" fill="#5C86FF" />
                </svg>
                Ask AI Advisor
              </button>
            </div>
            <div className="flex items-center gap-8">
              {[
                ["120+", "Vehicles"],
                ["50k+", "Happy renters"],
                ["4.9", "Avg. rating"],
              ].map(([num, label]) => (
                <div key={label}>
                  <p className="text-white text-2xl font-extrabold">{num}</p>
                  <p className="text-[#90A3BF] text-xs">{label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="relative hidden lg:block">
            <div className="relative rounded-[48px] rounded-tl-none overflow-hidden shadow-2xl shadow-black/40 aspect-[4/3]">
              <img
                src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=900&h=680&fit=crop&auto=format"
                alt="Premium rental car"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
            </div>
            <div className="absolute -bottom-6 -left-8 bg-white rounded-2xl shadow-xl px-5 py-4 flex items-center gap-3 w-56">
              <div className="w-11 h-11 rounded-full bg-[#3563E9]/10 flex items-center justify-center">
                <svg viewBox="0 0 20 20" width="20" height="20" fill="none">
                  <path d="M4 10.5l3.5 3.5L16 5.5" stroke="#3563E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div>
                <p className="text-[#1A202C] font-bold text-sm">Booking Confirmed</p>
                <p className="text-[#90A3BF] text-xs">Range Rover Sport</p>
              </div>
            </div>
            <div className="absolute -top-5 -right-5 bg-white rounded-2xl shadow-xl px-4 py-3 flex items-center gap-2">
              <StarRating rating={5} />
              <span className="text-[#1A202C] font-bold text-sm">4.9</span>
            </div>
          </div>
        </div>
      </section>

      {/* Search / Booking Bar */}
      <section className="max-w-7xl mx-auto px-6 md:px-10 -mt-16 md:-mt-20 relative z-20">
        <div className="bg-white rounded-2xl shadow-[0_20px_60px_rgba(15,23,42,0.18)] p-5 md:p-6 border border-[#f0f1f4]">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr_auto] gap-4 items-end">
            {/* Pick-Up */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#1A202C] mb-2 uppercase tracking-wide">
                <IconPin /> Pick-Up
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="grid grid-cols-1 gap-2">
                  <select value={pickupLocation} onChange={(e) => { const city = e.target.value; setPickupLocation(city); setDropoffLocation(city); setPickupRegion(""); setDropoffRegion(""); setSearchResult(null); setSearchNotice(""); }} className="px-3 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] bg-white text-[#1A202C] appearance-none">
                    <option value="">Select your city</option>
                    {Object.keys(locationRegions).map((loc) => <option key={loc} value={loc}>{loc}</option>)}
                  </select>
                  <select value={pickupRegion} onChange={(e) => { setPickupRegion(e.target.value); setSearchResult(null); }} disabled={!pickupLocation} className="px-3 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] bg-white text-[#1A202C] appearance-none disabled:bg-[#f8fafc] disabled:text-[#94a3b8]">
                    <option value="">Select pick-up region</option>
                    {(locationRegions[pickupLocation] || []).map((region) => <option key={region} value={region}>{region}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={pickupDate}
                    onChange={(e) => setPickupDate(e.target.value)}
                    className="px-2.5 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] transition-colors flex-1 min-w-0"
                  />
                  <input
                    type="time"
                    value={pickupTime}
                    onChange={(e) => setPickupTime(e.target.value)}
                    className="px-2 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] transition-colors w-[92px]"
                  />
                </div>
              </div>
            </div>

            {/* Swap button */}
            <div className="hidden lg:flex items-center justify-center pb-1">
              <button
                onClick={handleSwap}
                aria-label="Swap pick-up and drop-off"
                className="w-11 h-11 bg-[#3563E9] rounded-full flex items-center justify-center hover:bg-[#2d56d1] active:scale-90 transition-all shadow-md shadow-[#3563E9]/25"
              >
                <svg viewBox="0 0 16 16" width="16" height="16" fill="none">
                  <path d="M2 6h9M8 3l3 3-3 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M14 10H5m3 3l-3-3 3-3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>

            {/* Drop-Off */}
            <div>
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#1A202C] mb-2 uppercase tracking-wide">
                <IconPin color="#90A3BF" /> Drop-Off
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="grid grid-cols-1 gap-2">
                  <select value={dropoffLocation} disabled className="px-3 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none bg-[#f8fafc] text-[#64748b] disabled:cursor-not-allowed">
                    <option value="">Choose pick-up city first</option>
                    {pickupLocation && <option value={pickupLocation}>{pickupLocation}</option>}
                  </select>
                  <select value={dropoffRegion} onChange={(e) => { setDropoffRegion(e.target.value); setSearchResult(null); }} disabled={!pickupLocation} className="px-3 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] bg-white text-[#1A202C] appearance-none disabled:bg-[#f8fafc] disabled:text-[#94a3b8]">
                    <option value="">Select drop-off region</option>
                    {(locationRegions[pickupLocation] || []).map((region) => <option key={region} value={region}>{region}</option>)}
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    value={dropoffDate}
                    onChange={(e) => setDropoffDate(e.target.value)}
                    className="px-2.5 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] transition-colors flex-1 min-w-0"
                  />
                  <input
                    type="time"
                    value={dropoffTime}
                    onChange={(e) => setDropoffTime(e.target.value)}
                    className="px-2 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] transition-colors w-[92px]"
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleSearch}
              className="bg-[#3563E9] text-white px-7 py-3 rounded-xl font-semibold hover:bg-[#2d56d1] active:scale-95 transition-all text-sm flex items-center justify-center gap-2 h-[46px] whitespace-nowrap"
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                <circle cx="6.5" cy="6.5" r="4.5" stroke="white" strokeWidth="1.5" />
                <path d="M11 11l3 3" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              {searching ? "Searching…" : "Search"}
            </button>
          </div>
          {searchNotice && (
            <p className="mt-4 text-sm text-[#3563E9] font-semibold bg-[#3563E9]/5 border border-[#3563E9]/15 rounded-xl px-4 py-2.5 animate-[fadeInUp_0.3s_ease]">
              {searchNotice}
            </p>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 md:py-24 bg-[#f6f7f9] scroll-mt-[124px]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 text-center">
          <p className="text-[#3563E9] font-bold text-xs uppercase tracking-widest mb-2">Simple process</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#1A202C] mb-2">How it works</h2>
          <p className="text-[#90A3BF] text-sm mb-14 max-w-md mx-auto">
            A high-performing car rental service platform for anyone, a car company and website.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-10 md:gap-8 relative">
            <div className="hidden md:block absolute top-10 left-1/3 right-1/3 h-px border-t-2 border-dashed border-[#3563E9]/30" />
            {[
              {
                step: "01",
                title: "Choose Location",
                desc: "Choose your pickup location from thousands of available cities and airports worldwide.",
                icon: (
                  <path d="M20 22a3 3 0 100-6 3 3 0 000 6z M20 30s-7-5-7-11a7 7 0 0114 0c0 6-7 11-7 11z" stroke="#3563E9" strokeWidth="1.5" fill="none" />
                ),
              },
              {
                step: "02",
                title: "Pick-up Date",
                desc: "Select your rental start and end dates for a seamless and flexible booking experience.",
                icon: (
                  <>
                    <rect x="11" y="13" width="18" height="16" rx="2" stroke="#3563E9" strokeWidth="1.5" fill="none" />
                    <path d="M11 17h18M15 11v4M25 11v4" stroke="#3563E9" strokeWidth="1.5" strokeLinecap="round" />
                    <path d="M15 22h2M19 22h2M23 22h2M15 25h2M19 25h2" stroke="#3563E9" strokeWidth="1.5" strokeLinecap="round" />
                  </>
                ),
              },
              {
                step: "03",
                title: "Book your car",
                desc: "Complete your booking in seconds and get instant confirmation with flexible payment options.",
                icon: <path d="M12 22l5 5 11-12" stroke="#3563E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />,
              },
            ].map((item) => (
              <div key={item.step} className="flex flex-col items-center gap-4 group">
                <div className="relative">
                  <svg viewBox="0 0 40 40" width="76" height="76" fill="none" className="bg-white rounded-3xl shadow-[0_8px_24px_rgba(53,99,233,0.12)] p-2 group-hover:-translate-y-1.5 group-hover:shadow-[0_14px_30px_rgba(53,99,233,0.2)] transition-all duration-300">
                    <circle cx="20" cy="20" r="20" fill="#3563E9" fillOpacity="0.08" />
                    {item.icon}
                  </svg>
                  <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#3563E9] text-white text-[10px] font-bold flex items-center justify-center">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-bold text-[#1A202C] text-lg">{item.title}</h3>
                <p className="text-[#90A3BF] text-sm leading-relaxed max-w-[240px]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Car Catalog */}
      <section id="catalog" className="py-20 md:py-24 scroll-mt-[124px]">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-[#3563E9] font-bold text-xs uppercase tracking-widest mb-2">Rental Details</p>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[#1A202C]">
                {activeTab === "Available" ? "Cars available for your search" : "Most popular car rental deals"}
              </h2>
              <p className="text-[#90A3BF] text-sm mt-1 max-w-md">
                {activeTab === "Available" && searchResult
                  ? `${searchResult.total} vehicles available in ${searchResult.pickup.region}, ${searchResult.pickup.city} for the selected time.`
                  : "A high-performing car rental website platform for any car company."}
              </p>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex gap-2 flex-wrap mb-8 border-b border-[#f6f7f9] pb-4">
            {(searchResult ? [...categories, "Available"] : categories).map((cat) => (
              <button
                key={cat}
                onClick={() => handleTabChange(cat)}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                  activeTab === cat
                    ? "bg-[#3563E9] text-white shadow-md shadow-[#3563E9]/25"
                    : "text-[#90A3BF] hover:text-[#1A202C] hover:bg-[#f6f7f9]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {visibleCars.length === 0 ? (
            <p className="text-center text-[#90A3BF] py-16">No vehicles found in this category yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {visibleCars.map((car, i) => (
                <CarCard key={car.id} car={car} featured={activeTab === "Popular" && i === 0} onRent={handleRent} />
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-10">
            {visibleCount < filteredCars.length ? (
              <button
                onClick={() => setVisibleCount((v) => v + 4)}
                className="border border-[#3563E9] text-[#3563E9] px-8 py-3 rounded-xl font-semibold hover:bg-[#3563E9] hover:text-white transition-all text-sm"
              >
                Show more car
              </button>
            ) : (
              <span />
            )}
            <p className="text-[#90A3BF] text-sm font-medium">{filteredCars.length} Car{filteredCars.length !== 1 ? "s" : ""}</p>
          </div>
        </div>
      </section>

      {/* Ads / Promo band */}
      <section className="py-16 md:py-20 bg-[#F3F3F3]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 grid grid-cols-1 md:grid-cols-2 gap-6">
          {[
            {
              title: "Weekend Getaway Deal",
              desc: "Save up to 25% on SUVs and convertibles for 3-day weekend trips.",
              img: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=700&h=420&fit=crop&auto=format",
              cta: "Grab the deal",
            },
            {
              title: "Corporate Fleet Discounts",
              desc: "Flexible long-term rentals with dedicated support for your business fleet.",
              img: "https://images.unsplash.com/photo-1502877338535-766e1452684a?w=700&h=420&fit=crop&auto=format",
              cta: "Talk to sales",
            },
          ].map((ad) => (
            <div key={ad.title} className="relative rounded-2xl overflow-hidden h-[300px] group shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
              <img src={ad.img} alt={ad.title} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="relative z-10 h-full flex flex-col justify-end p-7">
                <h3 className="text-white text-2xl font-bold mb-1.5">{ad.title}</h3>
                <p className="text-white/80 text-sm mb-4 max-w-sm">{ad.desc}</p>
                <button className="self-start bg-white text-[#1A202C] text-sm font-semibold px-5 py-2.5 rounded-lg hover:bg-[#3563E9] hover:text-white transition-colors">
                  {ad.cta}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Why Choose Us */}
      <section id="why-choose-us" className="py-20 md:py-24 scroll-mt-[124px]">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <div>
              <p className="text-[#3563E9] font-bold text-xs uppercase tracking-widest mb-2">Why choose us</p>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[#1A202C] mb-3">Built for a better rental experience</h2>
              <p className="text-[#90A3BF] text-sm mb-8 max-w-sm leading-relaxed">
                A high-performing car rental website platform for anyone, a car company and website.
              </p>
              <img
                src="https://images.unsplash.com/photo-1563720360172-67b8f3dce741?w=700&h=460&fit=crop&auto=format"
                alt="Why choose us"
                className="rounded-2xl w-full shadow-lg object-cover"
              />
            </div>
            <div className="flex flex-col gap-6">
              {[
                {
                  icon: (
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#3563E9" strokeWidth="1.6">
                      <path d="M4 15v-3a8 8 0 0116 0v3" strokeLinecap="round" />
                      <rect x="2" y="14" width="5" height="6" rx="1.5" />
                      <rect x="17" y="14" width="5" height="6" rx="1.5" />
                    </svg>
                  ),
                  title: "Customer Support",
                  desc: "Our dedicated 24/7 support team ensures you're never stranded. Reach us by phone, chat, or email, any time of day.",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#3563E9" strokeWidth="1.6">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v10M9 9.5c0-1.4 1.3-2.5 3-2.5s3 1.1 3 2.5-1.3 2-3 2.5-3 1.1-3 2.5 1.3 2.5 3 2.5 3-1.1 3-2.5" strokeLinecap="round" />
                    </svg>
                  ),
                  title: "Best Price Guarantee",
                  desc: "We constantly monitor the market to offer you the most competitive rates. Found it cheaper? We'll match the price.",
                },
                {
                  icon: (
                    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#3563E9" strokeWidth="1.6">
                      <path d="M12 21s-7-5.5-7-11a7 7 0 0114 0c0 5.5-7 11-7 11z" />
                      <circle cx="12" cy="10" r="2.5" />
                    </svg>
                  ),
                  title: "Many Locations",
                  desc: "With over 500 pickup and drop-off locations globally, we make car rental convenient wherever you travel.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl p-5 flex gap-4 items-start shadow-[0_4px_20px_rgba(0,0,0,0.05)] border border-[#f0f1f4] hover:shadow-[0_10px_30px_rgba(53,99,233,0.1)] hover:border-[#3563E9]/20 transition-all"
                >
                  <div className="w-12 h-12 bg-[#3563E9]/10 rounded-xl flex items-center justify-center flex-shrink-0">{item.icon}</div>
                  <div>
                    <h4 className="font-bold text-[#1A202C] mb-1">{item.title}</h4>
                    <p className="text-[#90A3BF] text-sm leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonial" className="py-20 md:py-24 bg-[#f6f7f9] scroll-mt-[124px]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 text-center">
          <p className="text-[#3563E9] font-bold text-xs uppercase tracking-widest mb-2">Testimonial</p>
          <h2 className="text-3xl md:text-4xl font-extrabold text-[#1A202C] mb-2">Trusted by Thousands of Happy Customers</h2>
          <p className="text-[#90A3BF] text-sm mb-12 max-w-lg mx-auto">
            A high-performing car rental website platform for anyone, a car company and website.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((t, i) => (
              <button
                key={t.id}
                onClick={() => {
                  setCurrentTestimonial(i);
                  restartAutoplay();
                }}
                className={`bg-white rounded-2xl p-6 shadow-[0_4px_20px_rgba(0,0,0,0.06)] text-left transition-all font-['Rubik'] ${
                  i === currentTestimonial ? "ring-2 ring-[#3563E9] shadow-[0_10px_40px_rgba(53,99,233,0.15)] -translate-y-1" : "hover:-translate-y-0.5"
                }`}
              >
                <div className="flex items-center gap-3 mb-4">
                  <img src={t.avatar} alt={t.name} className="w-12 h-12 rounded-full object-cover" />
                  <div>
                    <p className="font-semibold text-[#0B132A] text-sm">{t.name}</p>
                    <p className="text-[#4F5665] text-xs">{t.location}</p>
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    <StarRating rating={t.rating} />
                    <span className="text-[#0B132A] text-xs font-medium ml-0.5">{t.rating.toFixed(1)}</span>
                  </div>
                </div>
                <p className="text-[#4F5665] text-sm leading-relaxed">&ldquo;{t.review}&rdquo;</p>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between mt-8">
            <div className="flex items-center gap-2">
              {testimonials.map((_, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setCurrentTestimonial(i);
                    restartAutoplay();
                  }}
                  aria-label={`Go to testimonial ${i + 1}`}
                  className={`rounded-full transition-all ${i === currentTestimonial ? "w-7 h-2.5 bg-[#3563E9]" : "w-2.5 h-2.5 bg-[#e2e8f0] hover:bg-[#90A3BF]"}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setCurrentTestimonial((i) => (i - 1 + testimonials.length) % testimonials.length);
                  restartAutoplay();
                }}
                aria-label="Previous testimonial"
                className="w-10 h-10 rounded-full bg-white border border-[#e2e8f0] flex items-center justify-center text-[#1A202C] hover:bg-[#3563E9] hover:text-white hover:border-[#3563E9] transition-colors"
              >
                <IconChevron dir="left" />
              </button>
              <button
                onClick={() => {
                  setCurrentTestimonial((i) => (i + 1) % testimonials.length);
                  restartAutoplay();
                }}
                aria-label="Next testimonial"
                className="w-10 h-10 rounded-full bg-white border border-[#e2e8f0] flex items-center justify-center text-[#1A202C] hover:bg-[#3563E9] hover:text-white hover:border-[#3563E9] transition-colors"
              >
                <IconChevron dir="right" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Newsletter CTA */}
      <section className="py-16">
        <div className="max-w-7xl mx-auto px-6 md:px-10">
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#1A202C] via-[#1e293b] to-[#3563E9] px-8 py-12 md:px-16 md:py-14 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="absolute -top-16 -right-16 w-64 h-64 bg-white/5 rounded-full blur-2xl" />
            <div className="relative z-10 text-center md:text-left">
              <h3 className="text-white text-2xl md:text-3xl font-extrabold mb-2">Ready to hit the road?</h3>
              <p className="text-[#a7b3c9] text-sm max-w-md">Sign up for exclusive discounts, early access to new vehicles, and travel tips.</p>
            </div>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="relative z-10 flex w-full md:w-auto flex-col sm:flex-row gap-3"
            >
              <input
                type="email"
                required
                placeholder="Enter your email"
                className="px-4 py-3 rounded-xl text-sm outline-none w-full sm:w-64 border border-white/10 bg-white/10 text-white placeholder-white/50 focus:border-white/40 transition-colors"
              />
              <button className="bg-white text-[#1A202C] px-6 py-3 rounded-xl font-semibold text-sm hover:bg-[#f6f7f9] active:scale-95 transition-all whitespace-nowrap">
                Subscribe
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#1A202C] text-white">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-12">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-8 mb-8">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="bg-white rounded-lg px-2 py-1 inline-flex">
                  <img src={imgSiteLogo} alt="Best Car" className="h-7 w-auto object-contain" />
                </div>
              </div>
              <p className="text-[#90A3BF] text-sm leading-relaxed mb-4 max-w-xs">
                Our vision is to provide convenience and help increase your sales business with a premium car rental platform.
              </p>
              <div className="flex gap-3">
                <a href="#" aria-label="Facebook" className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#3563E9] transition-colors">
                  <IconFacebook />
                </a>
                <a href="#" aria-label="Twitter" className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#3563E9] transition-colors">
                  <IconTwitter />
                </a>
                <a href="#" aria-label="Instagram" className="w-9 h-9 bg-white/10 rounded-full flex items-center justify-center hover:bg-[#3563E9] transition-colors">
                  <IconInstagram />
                </a>
              </div>
            </div>
            {[
              { title: "About", links: ["How it works", "Featured", "Partnership", "Business Relation"] },
              { title: "Community", links: ["Events", "Blog", "Podcast", "Invite a friend"] },
              { title: "Socials", links: ["Discord", "Instagram", "Twitter", "Facebook"] },
            ].map((col) => (
              <div key={col.title}>
                <h4 className="font-bold text-white mb-4 text-sm">{col.title}</h4>
                <ul className="flex flex-col gap-2">
                  {col.links.map((link) => (
                    <li key={link}>
                      <a href="#" className="text-[#90A3BF] text-sm hover:text-white transition-colors">
                        {link}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-[#90A3BF] text-xs">©2026 Best Car. All rights reserved.</p>
            <div className="flex gap-4">
              <a href="#" className="text-[#90A3BF] text-xs hover:text-white transition-colors">
                Privacy Policy
              </a>
              <a href="#" className="text-[#90A3BF] text-xs hover:text-white transition-colors">
                Terms &amp; Condition
              </a>
            </div>
          </div>
        </div>
      </footer>

      <AIAssistant />
    </div>
  );
}
