import inventoryData from "../../server/data/rentalInventory.json";

type InventoryRow = {
  carName: string;
  city: string;
  region: string;
  available: boolean;
};

const rentalInventory = inventoryData as InventoryRow[];
export const configuredRentalLocations = rentalInventory.reduce<Record<string, string[]>>((locations, row) => {
  locations[row.city] ||= [];
  if (!locations[row.city].includes(row.region)) locations[row.city].push(row.region);
  return locations;
}, {});

export interface RentalSearch {
  pickupCity: string;
  pickupRegion: string;
  dropoffCity: string;
  dropoffRegion: string;
  pickupDate: string;
  pickupTime: string;
  dropoffDate: string;
  dropoffTime: string;
}

export interface RentalSearchResult {
  pickup: { city: string; region: string };
  dropoff: { city: string; region: string };
  pickupAt: string;
  dropoffAt: string;
  availableCars: string[];
  total: number;
}

export interface RentalBookingResult {
  bookingId: string;
  carName: string;
  pickup: { city: string; region: string };
  dropoff: { city: string; region: string };
  pickupAt: string;
  dropoffAt: string;
}

export interface RentalLocationsResult {
  locations: Record<string, string[]>;
}

const RAW_BASE = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_BACKEND_URL;
const RAW_DEV = (import.meta as ImportMeta & { env?: Record<string, boolean | undefined> }).env?.DEV;
const BASE = RAW_BASE ?? (RAW_DEV ? "http://localhost:8787" : "");

class RentalRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "RentalRequestError";
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new RentalRequestError(body.error || `Request failed (${res.status})`, res.status);
  return body as T;
}

function configuredSearch(search: RentalSearch): RentalSearchResult {
  const pickupAt = `${search.pickupDate}T${search.pickupTime}`;
  const dropoffAt = `${search.dropoffDate}T${search.dropoffTime}`;
  const pickupRegions = configuredRentalLocations[search.pickupCity] ?? [];

  if (search.pickupCity !== search.dropoffCity) throw new Error("Pick-up and drop-off must be in the same city.");
  if (!pickupRegions.includes(search.pickupRegion) || !pickupRegions.includes(search.dropoffRegion)) {
    throw new Error("Choose pick-up and drop-off regions from the selected city.");
  }
  if (Number.isNaN(new Date(pickupAt).getTime()) || Number.isNaN(new Date(dropoffAt).getTime())) {
    throw new Error("Valid pick-up and drop-off date/time are required.");
  }
  if (new Date(dropoffAt).getTime() <= new Date(pickupAt).getTime()) throw new Error("Drop-off must be after pick-up.");

  return {
    pickup: { city: search.pickupCity, region: search.pickupRegion },
    dropoff: { city: search.dropoffCity, region: search.dropoffRegion },
    pickupAt,
    dropoffAt,
    availableCars: rentalInventory
      .filter((row) => row.city === search.pickupCity && row.region === search.pickupRegion && row.available !== false)
      .map((row) => row.carName),
    total: rentalInventory.filter((row) => row.city === search.pickupCity && row.region === search.pickupRegion && row.available !== false).length,
  };
}

/**
 * Returns the locations maintained by the inventory service. The bundled map
 * keeps the search form usable in a frontend-only preview, where no API server
 * is running yet.
 */
export async function getRentalLocations(): Promise<RentalLocationsResult> {
  try {
    return await request<RentalLocationsResult>("/api/rentals/locations");
  } catch {
    return { locations: configuredRentalLocations };
  }
}

export async function searchRentals(search: RentalSearch): Promise<RentalSearchResult> {
  const params = new URLSearchParams({
    pickupCity: search.pickupCity,
    pickupRegion: search.pickupRegion,
    dropoffCity: search.dropoffCity,
    dropoffRegion: search.dropoffRegion,
    pickupAt: `${search.pickupDate}T${search.pickupTime}`,
    dropoffAt: `${search.dropoffDate}T${search.dropoffTime}`,
  });
  try {
    return await request<RentalSearchResult>(`/api/rentals/search?${params}`);
  } catch (error) {
    // A static preview does not run Express, but it should still allow users
    // to search the complete configured region inventory. Validation remains
    // identical; confirmed bookings still require the live server.
    if (error instanceof TypeError || (error instanceof RentalRequestError && error.status === 404)) return configuredSearch(search);
    throw error;
  }
}

export async function bookRental(payload: RentalSearch & { carName: string }): Promise<RentalBookingResult> {
  return request<RentalBookingResult>("/api/rentals/bookings", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      pickupAt: `${payload.pickupDate}T${payload.pickupTime}`,
      dropoffAt: `${payload.dropoffDate}T${payload.dropoffTime}`,
    }),
  });
}
