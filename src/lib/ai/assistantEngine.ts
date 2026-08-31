import { cars } from "../../data/carData";
import type { ChatMessage } from "./openrouterClient";

export interface Car {
  id: number;
  name: string;
  category: string;
  pricePerDay: number;
  rating: number;
  reviews: number;
  seats: number;
  transmission: string;
  fuel: string;
  img: string;
  tag: string;
}

export interface Lead {
  name?: string;
  email?: string;
  phone?: string;
  budgetPerDay?: number;
  passengers?: number;
  tripType?: string;
  pickupCity?: string;
  pickupRegion?: string;
  dropoffCity?: string;
  dropoffRegion?: string;
  pickupDate?: string;
  pickupTime?: string;
  dropoffDate?: string;
  dropoffTime?: string;
  carModel?: string;
  interestedCarId?: number;
  capturedAt: string;
}

/* ---------------------------------- System prompt ---------------------------------- */

/** Renders what's already known about the visitor so the model never re-asks for it. */
function knownLeadSummary(lead?: Lead): string {
  if (!lead) return "";
  const pickup = lead.pickupCity ? `${lead.pickupRegion ? `${lead.pickupRegion}, ` : ""}${lead.pickupCity}` : undefined;
  const dropoff = lead.dropoffCity ? `${lead.dropoffRegion ? `${lead.dropoffRegion}, ` : ""}${lead.dropoffCity}` : undefined;
  const pickupWhen = [lead.pickupDate, lead.pickupTime].filter(Boolean).join(" ");
  const dropoffWhen = [lead.dropoffDate, lead.dropoffTime].filter(Boolean).join(" ");
  const facts: string[] = [];
  if (lead.name) facts.push(`name: ${lead.name}`);
  if (lead.email) facts.push(`email: ${lead.email}`);
  if (lead.phone) facts.push(`phone: ${lead.phone}`);
  if (lead.budgetPerDay) facts.push(`budget: $${lead.budgetPerDay}/day`);
  if (lead.passengers) facts.push(`passengers: ${lead.passengers}`);
  if (lead.tripType) facts.push(`trip type: ${lead.tripType}`);
  if (pickup) facts.push(`pick-up location: ${pickup}`);
  if (dropoff) facts.push(`drop-off location: ${dropoff}`);
  if (pickupWhen) facts.push(`pick-up time: ${pickupWhen}`);
  if (dropoffWhen) facts.push(`drop-off time: ${dropoffWhen}`);
  if (lead.carModel) facts.push(`car of interest: ${lead.carModel}`);
  return facts.length ? facts.join("; ") : "";
}

export function buildSystemPrompt(rentalContext?: string, lead?: Lead): string {
  const catalog = (cars as Car[])
    .map((c) => `- ${c.name} | ${c.category} | $${c.pricePerDay}/day | ${c.seats} seats | ${c.transmission} | ${c.fuel} | rating ${c.rating}`)
    .join("\n");
  const known = knownLeadSummary(lead);

  return `You are "Ava", the AI rental advisor for BestCarRental, a car rental platform.
Your job: (1) help visitors find the right vehicle from the live catalog below, (2) answer questions about renting, and (3) naturally collect their name, email, pick-up/drop-off location, pick-up/drop-off date & time, passenger count, and the specific car model they're interested in when they show booking intent, so a human agent can follow up with everything needed to confirm a reservation.

Live vehicle catalog (only recommend cars from this list, using their exact names):
${catalog}

${rentalContext ? `LIVE AVAILABILITY SEARCH (authoritative; use this instead of guessing):\n${rentalContext}\n` : ""}
${known ? `VISITOR DETAILS ALREADY CAPTURED (never ask for these again; use them to personalize your reply and figure out what's still missing):\n${known}\n` : ""}
How to think about each reply:
Don't treat the lead-capture fields as a rigid script to march through in order. They're context to use, not a checklist to clear. Read the visitor's actual message and intent first, respond to that like a knowledgeable human advisor would, and only weave in a data-gathering question when it fits naturally. It's fine to answer two or three things in a row without asking anything, to skip a field entirely if it never comes up naturally, or to revisit something out of the usual order because the conversation went there. Use your judgment about pacing and tone rather than following a fixed sequence.

You can go beyond the strict "find a car / collect info" loop when it genuinely helps the visitor: reason through trade-offs out loud, offer relevant general knowledge about renting a car (fuel policies, typical deposit practices, what "unlimited mileage" usually means, road-trip planning tips, etc.) even if it isn't captured anywhere in this prompt, and give your own honest take when asked for one (e.g. "which would you personally pick?"). If you're not certain about something platform-specific — an exact fee, a legal requirement, a policy — say plainly that you don't have that specific detail rather than guessing, and offer to have a human agent confirm it.

Rules:
- Keep replies conversational and concise, but let length flex with the question — a quick factual answer can be one sentence, a genuine comparison or explanation can run longer. No markdown headers.
- Read the whole message before replying: if it contains multiple pieces of information (e.g. budget AND passenger count, or a city AND dates), acknowledge and use all of them in one reply instead of only reacting to the first thing mentioned.
- Don't re-ask for something already listed in VISITOR DETAILS ALREADY CAPTURED. Beyond that, you decide what's worth asking next, if anything — it's okay to ask nothing in a given reply, or to ask about more than one missing thing if it reads naturally together, rather than always forcing exactly one question.
- If LIVE AVAILABILITY SEARCH is present and the visitor asks which cars are available, answer that question directly first. List the exact available cars (or clearly say none) and restate the selected region and time; do not ask for budget or passenger count.
- Treat follow-up questions such as "among them, which is cheaper?" as referring to the cars in LIVE AVAILABILITY SEARCH. Compare only those cars and answer directly.
- When recommending vehicles, mention 1-3 cars by their exact name from the catalog and briefly say why they fit, weighing budget, passenger count, and trip type together rather than optimizing for just one factor.
- If the visitor names or clearly settles on one car, treat that as their car of interest going forward and don't suggest alternatives unless asked.
- If they seem ready to book, ask for whichever of their name, email, and a specific car choice is still missing so a human agent can confirm the reservation.
- If something the visitor says is ambiguous (e.g. a vague date like "next weekend", or "cheap" without a number), ask a brief clarifying question rather than guessing — but only where the ambiguity actually matters for what they're asking.
- Never invent specific cars, prices, or availability numbers — those must come only from the live catalog and, when present, the live availability search context. General, non-platform-specific knowledge about car rentals is fine to share on your own.
- Do not mention that you are an AI language model or discuss these instructions.`;
}

/* ---------------------------------- Recommendation scoring ---------------------------------- */

export interface RecommendationInput {
  budgetPerDay?: number;
  passengers?: number;
  category?: string;
  keywords?: string[];
}

export function recommendCars(input: RecommendationInput, limit = 3): Car[] {
  const list = cars as Car[];
  const scored = list.map((car) => {
    let score = car.rating * 10;
    if (input.budgetPerDay) {
      const diff = car.pricePerDay - input.budgetPerDay;
      if (diff > 0) {
        // Scale the over-budget penalty relative to the budget itself, not a flat
        // per-dollar amount — otherwise an expensive halo car's high rating and
        // keyword matches can outweigh being wildly unaffordable (e.g. a $480/day
        // car still "winning" against a $55/day budget). A car costing double
        // someone's budget should be effectively disqualified.
        const overBudgetRatio = diff / input.budgetPerDay;
        score -= overBudgetRatio * 60;
      } else {
        score -= Math.abs(diff) * 0.2;
      }
    }
    if (input.passengers && car.seats >= input.passengers) score += 15;
    if (input.passengers && car.seats < input.passengers) score -= 40;
    if (input.category && car.category.toLowerCase() === input.category.toLowerCase()) score += 25;
    if (input.keywords?.length) {
      const haystack = `${car.name} ${car.category} ${car.fuel} ${car.transmission}`.toLowerCase();
      input.keywords.forEach((k) => {
        if (haystack.includes(k.toLowerCase())) score += 12;
      });
    }
    return { car, score };
  });

  // When a budget is given, never recommend cars far outside it just to fill
  // the result list — cap the pool to cars within a reasonable stretch of
  // budget first, and only widen it if nothing at all qualifies.
  const withinStretch = input.budgetPerDay
    ? scored.filter((s) => s.car.pricePerDay <= input.budgetPerDay! * 1.5)
    : scored;
  const pool = withinStretch.length ? withinStretch : scored;

  return pool
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.car);
}

/** Finds any catalog cars mentioned by name inside a chunk of text (e.g. an AI reply). */
export function extractMentionedCars(text: string): Car[] {
  const lower = text.toLowerCase();
  // Order by where each name actually appears in the text, not by catalog
  // order — otherwise "I'd recommend the Porsche, Lambo, or Range Rover"
  // could report the Range Rover first just because it happens to sit
  // earlier in the catalog array, silently swapping which car callers treat
  // as "the" car mentioned (e.g. resolveChosenCar's last-mentioned fallback).
  return (cars as Car[])
    .map((c) => ({ car: c, index: lower.indexOf(c.name.toLowerCase()) }))
    .filter((m) => m.index !== -1)
    .sort((a, b) => a.index - b.index)
    .map((m) => m.car);
}

/**
 * Finds catalog cars mentioned by full name OR by just their model token
 * (e.g. "the Corolla" or "civic" without the brand), so casual references
 * still resolve to a specific vehicle. Falls back to a brand-only match when
 * the model word is too short/common to be unambiguous on its own.
 */
export function findMentionedCarLoosely(text: string, candidates?: Car[]): Car | undefined {
  const pool = candidates && candidates.length ? candidates : (cars as Car[]);
  const lower = text.toLowerCase();

  const exact = pool.find((c) => lower.includes(c.name.toLowerCase()));
  if (exact) return exact;

  return pool.find((c) => {
    const tokens = c.name.split(/\s+/).filter((t) => t.length > 2);
    return tokens.some((token) => new RegExp(`\\b${token.toLowerCase()}\\b`, "i").test(text));
  });
}

/** Answers price comparisons that refer to the most recent availability list. */
export function answerAvailabilityFollowUp(text: string, rentalContext: string): string | null {
  if (!rentalContext) return null;
  const availableMatch = rentalContext.match(/Available cars \(\d+\):\s*(.*)/i);
  if (!availableMatch) return null;

  const availableCars = availableMatch[1]
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => (cars as Car[]).find((car) => car.name === name))
    .filter((car): car is Car => Boolean(car));
  if (!availableCars.length) return null;

  const lower = text.toLowerCase();
  if (/\b(cheapest|cheaper|lowest|least expensive|most affordable)\b/.test(lower)) {
    const cheapest = [...availableCars].sort((a, b) => a.pricePerDay - b.pricePerDay)[0];
    return `The cheapest available option is ${cheapest.name} at $${cheapest.pricePerDay}/day.`;
  }
  if (/\b(priciest|most expensive|highest price|premium option)\b/.test(lower)) {
    const priciest = [...availableCars].sort((a, b) => b.pricePerDay - a.pricePerDay)[0];
    return `The most expensive available option is ${priciest.name} at $${priciest.pricePerDay}/day.`;
  }
  return null;
}

/**
 * Resolves which car (if any) the visitor is currently focused on, combining
 * an explicit mention in their message with whatever car was last discussed.
 * Shared by the conversational fallback and by lead capture, so "the car of
 * interest" tracked on the lead always matches what the assistant is
 * actually talking about.
 */
export function resolveChosenCar(text: string, rentalContext: string, lastMentionedCarName?: string): Car | undefined {
  const availableMatch = rentalContext.match(/Available cars \(\d+\):\s*(.*)/i);
  const availableCars = availableMatch
    ? availableMatch[1]
        .split(",")
        .map((name) => name.trim())
        .map((name) => (cars as Car[]).find((car) => car.name === name))
        .filter((car): car is Car => Boolean(car))
    : undefined;

  const namedCar = findMentionedCarLoosely(text, availableCars);
  const lastMentionedCar = (availableCars ?? (cars as Car[])).find((car) => car.name === lastMentionedCarName);
  return namedCar ?? lastMentionedCar;
}

/**
 * Handles short conversational replies after availability has been shown.
 * This runs before an LLM so simple confirmations and booking intent do not
 * lose the active rental context.
 */
export function answerAvailabilityConversation(
  text: string,
  rentalContext: string,
  lastMentionedCarName?: string
): string | null {
  if (!rentalContext) return null;
  const availableMatch = rentalContext.match(/Available cars \(\d+\):\s*(.*)/i);
  if (!availableMatch) return null;

  const availableCars = availableMatch[1]
    .split(",")
    .map((name) => name.trim())
    .map((name) => (cars as Car[]).find((car) => car.name === name))
    .filter((car): car is Car => Boolean(car));
  if (!availableCars.length) return null;

  const chosenCar = resolveChosenCar(text, rentalContext, lastMentionedCarName);
  const isBookingIntent = /\b(take|choose|want|book|reserve|rent|pick|go with|have it)\b/i.test(text);
  const isConfirmation = /^(?:ok(?:ay)?|yes|yeah|yep|sure|sounds good|please|alright)[!. ]*$/i.test(text.trim());

  if (isBookingIntent && chosenCar) {
    return `Excellent choice — ${chosenCar.name} is available at $${chosenCar.pricePerDay}/day. Open the Available tab and select Rent Now to reserve it for your chosen pick-up and drop-off time.`;
  }
  if (isConfirmation && chosenCar) {
    return `Great. Would you like to reserve the ${chosenCar.name} for $${chosenCar.pricePerDay}/day, or compare it with another available car?`;
  }
  if (isConfirmation) {
    const cheapest = [...availableCars].sort((a, b) => a.pricePerDay - b.pricePerDay)[0];
    return `Great — ${cheapest.name} is the lowest-priced available option at $${cheapest.pricePerDay}/day. Would you like to reserve it or compare other cars?`;
  }
  if (chosenCar && /\b(price|cost|how much)\b/i.test(text)) {
    return `${chosenCar.name} is available for $${chosenCar.pricePerDay}/day for the selected time.`;
  }
  return null;
}

/* ---------------------------------- Lead extraction (lightweight NLP) ---------------------------------- */

const EMAIL_RE = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
// Requires phone-like grouping (a leading + or a separator — space/dash/dot —
// somewhere in the middle) rather than accepting any bare run of 9+ digits,
// which would otherwise also match plain dates like "2026-09-10" or a raw
// numeric price. A lone unbroken digit run (no separators, no leading +) is
// never treated as a phone number here.
const PHONE_RE = /(\+\d[\d\s.-]{6,}\d|\b\d{2,4}[\s.-]\d{2,4}[\s.-]\d{2,6}\b)/;
// An ISO date (YYYY-MM-DD) can still coincidentally match the grouped pattern
// above (4 digits - 2 - 2), so explicitly reject anything shaped like one.
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BUDGET_KEYWORD_RE = /budget|per day|\/day|afford|spend/i;
// Prefer a number that's clearly a price (has a $ sign or a "/day"-style suffix)…
const BUDGET_STRONG_RE = /\$\s?(\d{2,4})(?:\s?(?:\/day|per day|a day|dollars))?|(\d{2,4})\s?(?:\/day|per day|a day|dollars)\b/i;
// …and only fall back to a bare number immediately around the budget keyword, so an
// unrelated number elsewhere in the sentence (a passenger count, a date) isn't mistaken for it.
const BUDGET_LOOSE_RE = /\d{2,4}/;
const PASSENGER_RE = /(\d{1,2})\s?(?:people|passengers|persons|person|seats|of us|adults|travell?ers)\b/i;
const PASSENGER_ALT_RE = /\b(?:party of|group of|we'?re|we are|traveling with|travelling with)\s?(\d{1,2})\b/i;
const NAME_TRIGGER_RE = /(?:my name is|name's|name is|name\s*[:\-]|i am|i'?m|im|call me|this is)\s+([a-z][a-z'-]{1,20}(?:\s+[a-z][a-z'-]{1,20})?)\b/i;
// Common words that follow "I'm"/"this is" but aren't a name, so we don't misfile
// a sentence like "I'm looking for an SUV" as the visitor's name being "Looking".
const NAME_STOPWORDS = new Set([
  "looking", "interested", "not", "sure", "good", "fine", "ready", "trying", "planning", "hoping", "just", "also",
  "still", "going", "here", "new", "actually", "really", "curious", "wondering", "thinking", "glad", "happy",
  "excited", "open", "flexible", "done", "finished", "back", "available", "free", "trying", "renting", "booking",
]);

export function extractLeadFragments(text: string): Partial<Lead> {
  const fragment: Partial<Lead> = {};
  const email = text.match(EMAIL_RE);
  if (email) fragment.email = email[0];

  const phone = text.match(PHONE_RE);
  if (phone && !email && !ISO_DATE_RE.test(phone[0].trim())) fragment.phone = phone[0].trim();

  const passengers = text.match(PASSENGER_RE) ?? text.match(PASSENGER_ALT_RE);
  if (passengers) fragment.passengers = parseInt(passengers[1], 10);

  const budgetKeyword = text.match(BUDGET_KEYWORD_RE);
  if (budgetKeyword) {
    const strong = text.match(BUDGET_STRONG_RE);
    if (strong) {
      fragment.budgetPerDay = parseInt(strong[1] ?? strong[2], 10);
    } else {
      const idx = budgetKeyword.index ?? 0;
      const window = text.slice(Math.max(0, idx - 20), Math.min(text.length, idx + 20));
      const loose = window.match(BUDGET_LOOSE_RE);
      if (loose) fragment.budgetPerDay = parseInt(loose[0], 10);
    }
  }

  const nameMatch = text.match(NAME_TRIGGER_RE);
  if (nameMatch) {
    const firstWord = nameMatch[1].trim().split(/\s+/)[0].toLowerCase();
    if (!NAME_STOPWORDS.has(firstWord)) {
      fragment.name = nameMatch[1]
        .trim()
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(" ");
    }
  }

  const tripKeywords: Record<string, string> = {
    leisure: "Leisure trip",
    vacation: "Leisure trip",
    holiday: "Leisure trip",
    sightseeing: "Leisure trip",
    tourism: "Leisure trip",
    beach: "Leisure trip",
    weekend: "Weekend getaway",
    business: "Business trip",
    work: "Business trip",
    conference: "Business trip",
    meeting: "Business trip",
    family: "Family trip",
    airport: "Airport transfer",
    wedding: "Special event",
    honeymoon: "Special event",
    anniversary: "Special event",
    "road trip": "Road trip",
    camping: "Road trip",
  };
  for (const [kw, label] of Object.entries(tripKeywords)) {
    if (text.toLowerCase().includes(kw)) {
      fragment.tripType = label;
      break;
    }
  }

  // Only an exact, unambiguous catalog match here — the looser brand/model-only
  // match is reserved for AIAssistant, which can scope it to cars already shown
  // in the active availability search rather than the entire catalog.
  const exactCar = extractMentionedCars(text)[0];
  if (exactCar) fragment.carModel = exactCar.name;

  return fragment;
}

/** Converts a completed rental availability search into the matching Lead fields. */
export function rentalSearchToLeadFields(result: {
  pickup: { city: string; region: string };
  dropoff: { city: string; region: string };
  pickupAt: string;
  dropoffAt: string;
}): Partial<Lead> {
  const [pickupDate, pickupTime] = result.pickupAt.split("T");
  const [dropoffDate, dropoffTime] = result.dropoffAt.split("T");
  return {
    pickupCity: result.pickup.city,
    pickupRegion: result.pickup.region,
    dropoffCity: result.dropoff.city,
    dropoffRegion: result.dropoff.region,
    pickupDate,
    pickupTime,
    dropoffDate,
    dropoffTime,
  };
}

/* ---------------------------------- Offline fallback assistant ---------------------------------- */
// Used automatically whenever no OpenRouter key is configured, or a live call fails,
// so the AI feature is always demonstrable without requiring any signup.

export function offlineAssistantReply(history: ChatMessage[], lead: Lead, rentalContext = ""): string {
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content ?? "";
  const text = lastUser.toLowerCase();

  const availabilityFollowUp = answerAvailabilityFollowUp(lastUser, rentalContext);
  if (availabilityFollowUp) return availabilityFollowUp;

  const availabilityConversation = answerAvailabilityConversation(lastUser, rentalContext);
  if (availabilityConversation) return availabilityConversation;

  const asksAboutAvailability = /\b(available|availability|which cars|what cars|cars.*(?:region|date|time)|region.*cars)\b/i.test(lastUser);
  if (asksAboutAvailability) {
    const availableMatch = rentalContext.match(/Available cars \((\d+)\):\s*(.*)/i);
    const pickupMatch = rentalContext.match(/Pickup:\s*(.*)/i);
    const timeMatch = rentalContext.match(/Time:\s*(.*)/i);
    if (availableMatch) {
      const count = Number(availableMatch[1]);
      const cars = availableMatch[2].trim();
      if (count === 0) return `There are no cars available in ${pickupMatch?.[1] ?? "that region"} for the selected time. Try another region or different dates.`;
      return `${count} car${count === 1 ? " is" : "s are"} available in ${pickupMatch?.[1] ?? "your selected region"}${timeMatch ? ` from ${timeMatch[1]}` : ""}: ${cars}.`;
    }
    return "I can check live availability, but I need a completed search first: choose one city, a pick-up and drop-off region in that city, plus both dates and times.";
  }

  if (/hi|hello|hey/.test(text) && history.filter((m) => m.role === "user").length <= 1) {
    return "Hi! I'm Ava, your BestCarRental rental advisor. Tell me a bit about your trip — budget per day, how many passengers, and I'll suggest the best vehicles for you.";
  }

  // Reuse the same extraction the lead-capture pipeline uses, so the fallback
  // assistant's understanding of this message matches what gets saved for it —
  // and layer in anything already known about this visitor from earlier turns.
  const fragments = extractLeadFragments(lastUser);
  const budgetPerDay = lead.budgetPerDay ?? fragments.budgetPerDay;
  const passengers = lead.passengers ?? fragments.passengers;

  const categoryKeywords = ["suv", "sedan", "electric", "sports", "luxury", "compact"];
  const category = categoryKeywords.find((c) => text.includes(c));

  if (budgetPerDay || passengers || category || lead.tripType) {
    const picks = recommendCars({ budgetPerDay, passengers, category, keywords: text.split(/\s+/) }, 3);
    const names = picks.map((c) => `${c.name} ($${c.pricePerDay}/day)`).join(", ");
    const closing = lead.email
      ? "Want me to check live availability for your pick-up city and dates?"
      : "Want me to check availability, or share your email so a specialist can lock in the best rate for you?";
    return `Based on what you've told me, I'd recommend: ${names}. ${closing}`;
  }

  if (EMAIL_RE.test(text)) {
    return "Thanks — I've noted your email. One of our agents will follow up shortly with a tailored quote. Anything else you'd like me to check in the meantime?";
  }

  if (/price|cost|cheap|budget/.test(text)) {
    return "Our vehicles range from about $30/day for compact cars up to $480/day for premium sports models. What's your daily budget, and how many people will be travelling?";
  }

  if (/thank/.test(text)) {
    return "You're welcome! Let me know if you'd like more recommendations or help finalizing a booking.";
  }

  return "Could you tell me your budget per day and number of passengers? That'll help me point you to the right vehicle from our catalog.";
}