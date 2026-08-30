// Dashboard analytics — everything the Admin Dashboard shows (earnings, best
// sellers, transactions, charts) is computed here from raw seed collections
// (orders / expenses / attendance / inventory) instead of being hardcoded.
//
// To replace the demo-sized dataset with a much larger, more realistic one,
// overwrite server/data/dashboard-seed.json with a file following the same
// shape (see server/data/SEED_SCHEMA.md) — no code changes needed here.

import fs from "node:fs";
import path from "node:path";

export function loadDashboardData(__dirname) {
  const seedPath = path.join(__dirname, "data", "dashboard-seed.json");
  const catalogPath = path.join(__dirname, "data", "carCatalog.json");
  const liveOrdersPath = path.join(__dirname, "data", "live-orders.json");

  let seed = { orders: [], expenses: [], attendance: [], inventory: [] };
  let catalog = [];
  let liveOrders = [];

  try {
    seed = JSON.parse(fs.readFileSync(seedPath, "utf8"));
  } catch {
    console.warn("dashboard-seed.json not found or invalid — dashboard will show empty data until it's added.");
  }
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  } catch {
    /* optional — used only to attach car images/categories to best-sellers */
  }
  try {
    liveOrders = JSON.parse(fs.readFileSync(liveOrdersPath, "utf8"));
  } catch {
    liveOrders = []; // no live bookings yet — fine, file is created on first real booking
  }

  // Live orders (real bookings made through the site) are kept separate from the
  // seed file on disk, but merged into one in-memory array so every computation
  // below (stats, best sellers, charts, transactions) automatically includes them.
  return { ...seed, orders: [...liveOrders, ...seed.orders], catalog, __dirname };
}

const PAYMENT_METHODS = ["Visa", "Mastercard", "Paypal", "Stripe", "Apple Pay"];

/** Builds a well-formed order record for a real booking made on the customer site. */
export function createOrderRecord({ carName, pricePerDay, days, payment, country, status, quantity }) {
  const safeDays = Number(days) > 0 ? Number(days) : 1;
  const safeQuantity = Number(quantity) > 0 ? Number(quantity) : 1;
  const rate = Number(pricePerDay) > 0 ? Number(pricePerDay) : 60;
  return {
    id: `LIVE-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    carName: carName || "Unknown Vehicle",
    amount: money(rate * safeDays * safeQuantity),
    quantity: safeQuantity,
    payment: payment && PAYMENT_METHODS.includes(payment) ? payment : PAYMENT_METHODS[Math.floor(Math.random() * PAYMENT_METHODS.length)],
    country: country || "United States",
    status: status && ["Completed", "Pending", "Cancelled"].includes(status) ? status : "Completed",
    date: new Date().toISOString(),
    live: true,
  };
}

/** Appends one order to server/data/live-orders.json so real bookings survive a restart. */
export function appendLiveOrder(__dirname, order) {
  const liveOrdersPath = path.join(__dirname, "data", "live-orders.json");
  let existing = [];
  try {
    existing = JSON.parse(fs.readFileSync(liveOrdersPath, "utf8"));
  } catch {
    existing = [];
  }
  existing.unshift(order);
  fs.writeFileSync(liveOrdersPath, JSON.stringify(existing, null, 2));
}

function inRange(dateStr, from, to) {
  const t = new Date(dateStr).getTime();
  if (from && t < new Date(from).getTime()) return false;
  if (to && t > new Date(to + "T23:59:59.999Z").getTime()) return false;
  return true;
}

function money(n) {
  return Math.round(n * 100) / 100;
}

function percentChange(current, previous) {
  if (!previous) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/** Stats cards + best sellers + sales-by-country + order status + revenue vs expense,
 * all scoped to the given [from, to] date range (falls back to the full dataset). */
export function computeSummary(data, from, to) {
  const { orders, expenses, inventory, catalog } = data;

  const inWindow = orders.filter((o) => !from && !to ? true : inRange(o.date, from, to));

  // Previous period of equal length, for % change on the stat cards.
  let prevWindow = [];
  if (from && to) {
    const fromMs = new Date(from).getTime();
    const toMs = new Date(to).getTime();
    const lengthMs = toMs - fromMs;
    const prevTo = new Date(fromMs - 1).toISOString().slice(0, 10);
    const prevFrom = new Date(fromMs - lengthMs).toISOString().slice(0, 10);
    prevWindow = orders.filter((o) => inRange(o.date, prevFrom, prevTo));
  }

  const completed = inWindow.filter((o) => o.status === "Completed");
  const prevCompleted = prevWindow.filter((o) => o.status === "Completed");

  const earning = money(completed.reduce((s, o) => s + o.amount, 0));
  const prevEarning = money(prevCompleted.reduce((s, o) => s + o.amount, 0));
  const totalSales = inWindow.length;
  const prevTotalSales = prevWindow.length;
  const purchasedGoods = completed.reduce((s, o) => s + (o.quantity || 1), 0);
  const prevPurchasedGoods = prevCompleted.reduce((s, o) => s + (o.quantity || 1), 0);

  const hasRange = Boolean(from && to);
  const stats = [
    {
      label: "Total Earning",
      value: `$${earning.toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      subtitle: hasRange ? `${percentChange(earning, prevEarning) >= 0 ? "+" : ""}${percentChange(earning, prevEarning)}% vs previous period` : "All time",
      color: "bg-[#FF9F43]",
      textColor: "text-white",
    },
    {
      label: "Total Sales",
      value: totalSales.toLocaleString(),
      subtitle: hasRange ? `${percentChange(totalSales, prevTotalSales) >= 0 ? "+" : ""}${percentChange(totalSales, prevTotalSales)}% vs previous period` : "All time",
      color: "bg-[#092C4C]",
      textColor: "text-white",
    },
    {
      label: "Purchased Goods",
      value: purchasedGoods.toLocaleString(),
      subtitle: hasRange ? `${percentChange(purchasedGoods, prevPurchasedGoods) >= 0 ? "+" : ""}${percentChange(purchasedGoods, prevPurchasedGoods)}% vs previous period` : "All time",
      color: "bg-white",
      textColor: "text-[#212b36]",
    },
  ];

  // Best sellers: aggregate quantity sold per car within the window.
  const byCar = new Map();
  for (const o of completed) {
    const cur = byCar.get(o.carName) || 0;
    byCar.set(o.carName, cur + (o.quantity || 1));
  }
  const bestSellers = [...byCar.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, quantity], idx) => {
      const meta = catalog.find((c) => c.name === name);
      return { id: idx + 1, name, category: meta?.category || "—", img: meta?.img || "", quantity };
    });

  // Sales by country.
  const byCountry = new Map();
  for (const o of completed) {
    const cur = byCountry.get(o.country) || { sales: 0, amount: 0 };
    cur.sales += 1;
    cur.amount += o.amount;
    byCountry.set(o.country, cur);
  }
  const totalCountrySales = [...byCountry.values()].reduce((s, v) => s + v.sales, 0) || 1;
  const salesByCountry = [...byCountry.entries()]
    .sort((a, b) => b[1].sales - a[1].sales)
    .slice(0, 6)
    .map(([country, v]) => ({
      country,
      sales: v.sales,
      percentage: Math.round((v.sales / totalCountrySales) * 100),
    }));

  // Order status breakdown.
  const statusCount = { Completed: 0, Pending: 0, Cancelled: 0 };
  for (const o of inWindow) statusCount[o.status] = (statusCount[o.status] || 0) + 1;
  const totalStatus = inWindow.length || 1;
  const orderStatus = [
    { name: "Completed", value: Math.round((statusCount.Completed / totalStatus) * 100), color: "#28c76f" },
    { name: "Pending", value: Math.round((statusCount.Pending / totalStatus) * 100), color: "#ff9900" },
    { name: "Cancelled", value: Math.round((statusCount.Cancelled / totalStatus) * 100), color: "#ea5455" },
  ];

  // Revenue vs expense, last 6 calendar months up to `to` (or now).
  const anchor = to ? new Date(to) : new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-US", { month: "short" }) });
  }
  const revenueExpense = months.map(({ key, label }) => {
    const [y, m] = key.split("-").map(Number);
    const revenue = orders
      .filter((o) => o.status === "Completed" && new Date(o.date).getFullYear() === y && new Date(o.date).getMonth() === m)
      .reduce((s, o) => s + o.amount, 0);
    const expense = expenses
      .filter((e) => new Date(e.date).getFullYear() === y && new Date(e.date).getMonth() === m)
      .reduce((s, e) => s + e.amount, 0);
    return { month: label, revenue: Math.round(revenue / 1000), expense: Math.round(expense / 1000) };
  });

  return { stats, bestSellers, salesByCountry, orderStatus, revenueExpense, inventoryByCategory: inventory };
}

/** Filtered/sorted transaction list for the Recent Transactions table. */
export function computeTransactions(data, { search, status, from, to, limit } = {}) {
  const { orders, catalog } = data;
  let rows = orders;
  if (from || to) rows = rows.filter((o) => inRange(o.date, from, to));
  if (status && status !== "all") rows = rows.filter((o) => o.status.toLowerCase() === status.toLowerCase());
  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(
      (o) => o.carName.toLowerCase().includes(q) || o.status.toLowerCase().includes(q) || o.id.toLowerCase().includes(q) || o.payment.toLowerCase().includes(q)
    );
  }
  rows = [...rows].sort((a, b) => new Date(b.date) - new Date(a.date));
  if (limit) rows = rows.slice(0, limit);

  return rows.map((o) => {
    const meta = catalog.find((c) => c.name === o.carName);
    return {
      id: o.id,
      name: o.carName,
      img: meta?.img || "",
      orderId: `#${o.id}`,
      payment: o.payment,
      status: o.status,
      amount: `$${o.amount.toFixed(2)}`,
      date: new Date(o.date).toLocaleString("en-US", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }),
    };
  });
}

/** 12 monthly totals (Completed order revenue) for the requested year, plus the
 * list of years that actually have data, for populating the chart's year dropdown. */
export function computeSalesAnalytics(data, year) {
  const { orders } = data;
  const years = [...new Set(orders.map((o) => new Date(o.date).getFullYear()))].sort((a, b) => b - a);
  const targetYear = year ? Number(year) : years[0];

  const monthLabels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthly = monthLabels.map((label, m) => {
    const value = orders
      .filter((o) => o.status === "Completed" && new Date(o.date).getFullYear() === targetYear && new Date(o.date).getMonth() === m)
      .reduce((s, o) => s + o.amount, 0);
    return { month: label, value: Math.round(value / 100) / 10 };
  });

  return { year: targetYear, years, data: monthly };
}

/** Present/absent counts per weekday, aggregated across all attendance records. */
export function computeEmployeeAttendance(data) {
  const { attendance } = data;
  const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const buckets = dayLabels.map(() => ({ present: 0, total: 0 }));

  for (const a of attendance) {
    const day = new Date(a.date).getDay();
    buckets[day].total += 1;
    if (a.status === "Present") buckets[day].present += 1;
  }

  // Show Mon–Sat, matching the original widget's layout.
  return [1, 2, 3, 4, 5, 6].map((day) => {
    const b = buckets[day];
    const presentPct = b.total ? Math.round((b.present / b.total) * 100) : 0;
    return { day: dayLabels[day], present: presentPct, absent: 100 - presentPct };
  });
}
