// Client for the Admin Dashboard's analytics endpoints in /server (see
// server/dashboard.js). All calls are best-effort: every function returns
// `null` on any failure so Dashboard.tsx can fall back to the static demo
// data in src/data/dashboardData.ts and keep working with the backend off.

const RAW_BASE = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_BACKEND_URL;
// See src/lib/ai/backendClient.ts for why the default differs between dev and
// production builds.
const RAW_DEV = (import.meta as ImportMeta & { env?: Record<string, boolean | undefined> }).env?.DEV;
const BACKEND_URL = RAW_BASE ?? (RAW_DEV ? "http://localhost:8787" : "");

export interface StatCard {
  label: string;
  value: string;
  subtitle: string;
  color: string;
  textColor: string;
}

export interface BestSeller {
  id: number;
  name: string;
  category: string;
  img: string;
  quantity: number;
}

export interface CountrySales {
  country: string;
  sales: number;
  percentage: number;
}

export interface OrderStatusSlice {
  name: string;
  value: number;
  color: string;
}

export interface RevenueExpensePoint {
  month: string;
  revenue: number;
  expense: number;
}

export interface InventoryRow {
  category: string;
  stock: number;
}

export interface DashboardSummary {
  stats: StatCard[];
  bestSellers: BestSeller[];
  salesByCountry: CountrySales[];
  orderStatus: OrderStatusSlice[];
  revenueExpense: RevenueExpensePoint[];
  inventoryByCategory: InventoryRow[];
}

export interface DashboardTransaction {
  id: string;
  name: string;
  img: string;
  orderId: string;
  payment: string;
  paymentLast4?: string;
  status: string;
  amount: string;
  date: string;
}

export interface SalesAnalytics {
  year: number;
  years: number[];
  data: { month: string; value: number }[];
}

export interface AttendanceDay {
  day: string;
  present: number;
  absent: number;
}

async function safeFetch<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T | null> {
  try {
    const url = new URL(BACKEND_URL + path, window.location.origin);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
      }
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(url.toString(), { signal: controller.signal, cache: "no-store" });
    clearTimeout(timeout);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function fetchDashboardSummary(from?: string, to?: string) {
  return safeFetch<DashboardSummary>("/api/dashboard/summary", { from, to });
}

export async function fetchDashboardTransactions(opts: { search?: string; status?: string; from?: string; to?: string; limit?: number } = {}) {
  const result = await safeFetch<{ transactions: DashboardTransaction[] }>("/api/dashboard/transactions", opts);
  return result?.transactions ?? null;
}

export function fetchSalesAnalytics(year?: number) {
  return safeFetch<SalesAnalytics>("/api/dashboard/sales-analytics", { year });
}

export async function fetchEmployeeAttendance() {
  const result = await safeFetch<{ attendance: AttendanceDay[] }>("/api/dashboard/employee-attendance");
  return result?.attendance ?? null;
}

/* ---------------------------------- Live bookings ---------------------------------- */

export interface NewOrderInput {
  carName: string;
  pricePerDay: number;
  days?: number;
  payment?: string;
  country?: string;
  status?: "Completed" | "Pending" | "Cancelled";
  quantity?: number;
}

export interface DashboardOrder {
  id: string;
  carName: string;
  amount: number;
  quantity: number;
  payment: string;
  country: string;
  status: string;
  date: string;
  live?: boolean;
}

/** Records a real booking made on the rental site so it appears on the admin
 * dashboard immediately (via the SSE stream below) and persists across restarts. */
export async function createOrder(input: NewOrderInput): Promise<DashboardOrder | null> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${BACKEND_URL}/api/dashboard/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    return data.order as DashboardOrder;
  } catch {
    return null;
  }
}

/**
 * Subscribes to the dashboard's live event stream (Server-Sent Events). Calls
 * `onOrder` the instant any booking is made anywhere in the app, so the caller
 * can refetch summary/transactions/analytics without polling. Returns an
 * unsubscribe function. No-ops safely (returns a no-op cleanup) if EventSource
 * isn't available or the backend is offline — callers don't need to check.
 */
export function subscribeToDashboardOrders(onOrder: (order: DashboardOrder) => void): () => void {
  if (typeof window === "undefined" || typeof window.EventSource === "undefined") {
    return () => {};
  }
  let closed = false;
  let source: EventSource | null = null;

  try {
    source = new EventSource(`${BACKEND_URL}/api/dashboard/stream`);
    source.addEventListener("order.created", (event) => {
      try {
        onOrder(JSON.parse((event as MessageEvent).data));
      } catch {
        /* ignore malformed event */
      }
    });
    source.onerror = () => {
      // EventSource auto-reconnects on its own; nothing to do here except
      // avoid throwing if the backend is briefly unreachable.
    };
  } catch {
    /* backend offline / EventSource blocked — subscription simply does nothing */
  }

  return () => {
    if (!closed) {
      closed = true;
      source?.close();
    }
  };
}
