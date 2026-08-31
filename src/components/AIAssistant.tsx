import { useEffect, useRef, useState } from "react";
import {
  callOpenRouter,
  FREE_MODELS,
  getStoredApiKey,
  getStoredModel,
  hasApiKey,
  OpenRouterError,
  setStoredApiKey,
  setStoredModel,
  type ChatMessage,
} from "../lib/ai/openrouterClient";
import {
  buildSystemPrompt,
  answerAvailabilityConversation,
  answerAvailabilityFollowUp,
  extractLeadFragments,
  extractMentionedCars,
  offlineAssistantReply,
  rentalSearchToLeadFields,
  resolveChosenCar,
  type Car,
  type Lead,
} from "../lib/ai/assistantEngine";
import { getWebhookUrl, isQualified, mergeLead, saveLead, setWebhookUrl } from "../lib/ai/leadStore";
import { checkBackendHealth, chatViaBackend, saveLeadViaBackend, type HealthStatus } from "../lib/ai/backendClient";
import { bookRental, configuredRentalLocations, searchRentals, type RentalSearch, type RentalSearchResult } from "../lib/rentalClient";
import { createOrder } from "../lib/dashboard/dashboardClient";

interface DisplayMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  cars?: Car[];
  isFallback?: boolean;
}

const SUGGESTIONS = [
  "I need an SUV for 5 people under $100/day",
  "What's your cheapest electric car?",
  "Best car for a weekend road trip",
  "Which cars are available in my selected region?",
];

function uid() {
  return Math.random().toString(36).slice(2);
}

function availabilityContext(result: RentalSearchResult) {
  return [
    `Pickup: ${result.pickup.region}, ${result.pickup.city}`,
    `Drop-off: ${result.dropoff.region}, ${result.dropoff.city}`,
    `Time: ${result.pickupAt} to ${result.dropoffAt}`,
    `Available cars (${result.total}): ${result.availableCars.join(", ") || "none"}`,
  ].join("\n");
}

function publishRentalSearch(result: RentalSearchResult) {
  window.dispatchEvent(new CustomEvent("bestcarrental:rental-search", { detail: result }));
}

type SearchDraft = Partial<RentalSearch>;

function toIsoDate(value: string): string | null {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`;
}

function datesMentionedIn(text: string): string[] {
  const exactDates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const naturalDates = text.match(/\b(?:\d{1,2}\s+)?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+\d{1,2})?(?:,?\s+\d{4})?\b/gi) ?? [];
  return [...exactDates, ...naturalDates]
    .map((date) => toIsoDate(date))
    .filter((date): date is string => Boolean(date));
}

function timesMentionedIn(text: string): string[] {
  const twentyFourHour = text.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/g) ?? [];
  const amPm = text.match(/\b(?:1[0-2]|0?[1-9])(?::[0-5]\d)?\s?(?:am|pm)\b/gi) ?? [];
  return [...twentyFourHour, ...amPm].map((value) => {
    if (!/[ap]m/i.test(value)) return value;
    const match = value.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i);
    if (!match) return value;
    let hour = Number(match[1]);
    if (match[3].toLowerCase() === "pm" && hour !== 12) hour += 12;
    if (match[3].toLowerCase() === "am" && hour === 12) hour = 0;
    return `${String(hour).padStart(2, "0")}:${match[2] ?? "00"}`;
  });
}

function updateSearchDraft(text: string, current: SearchDraft): SearchDraft | null {
  const lower = text.toLocaleLowerCase();
  const city = Object.keys(configuredRentalLocations).find((item) => {
    const cityName = item.split(",")[0].toLocaleLowerCase();
    return lower.includes(item.toLocaleLowerCase()) || lower.includes(cityName);
  });
  const isSearchConversation = Boolean(current.pickupCity || city || /\b(search|available|availability|rent|car)\b/i.test(text));
  if (!isSearchConversation) return null;

  const next: SearchDraft = city && city !== current.pickupCity
    ? { pickupCity: city, dropoffCity: city }
    : { ...current };
  const regions = next.pickupCity
    ? configuredRentalLocations[next.pickupCity].filter((region) => lower.includes(region.toLocaleLowerCase()))
    : [];
  if (regions.length) {
    if (!next.pickupRegion) next.pickupRegion = regions[0];
    if (regions.length > 1) next.dropoffRegion = regions[1];
    else if (next.pickupRegion && regions[0] !== next.pickupRegion) next.dropoffRegion = regions[0];
  }

  // Assign mentioned dates to whichever slot(s) are still missing, in order.
  // A message can supply just one date (e.g. answering "what is your drop-off
  // date?" with only "2026-09-12") — that single value must still fill the
  // next empty slot rather than being dropped because it landed in dates[0]
  // while pickupDate was already set.
  const dates = datesMentionedIn(text);
  const dateSlots: Array<"pickupDate" | "dropoffDate"> = [];
  if (!next.pickupDate) dateSlots.push("pickupDate");
  if (!next.dropoffDate) dateSlots.push("dropoffDate");
  dates.forEach((date, i) => {
    const slot = dateSlots[i];
    if (slot) next[slot] = date;
  });

  const times = timesMentionedIn(text);
  const timeSlots: Array<"pickupTime" | "dropoffTime"> = [];
  if (!next.pickupTime) timeSlots.push("pickupTime");
  if (!next.dropoffTime) timeSlots.push("dropoffTime");
  times.forEach((time, i) => {
    const slot = timeSlots[i];
    if (slot) next[slot] = time;
  });
  return next;
}

function nextSearchQuestion(draft: SearchDraft): string {
  if (!draft.pickupCity) return `Which city would you like to rent in? Available cities include ${Object.keys(configuredRentalLocations).join(", ")}.`;
  const regions = configuredRentalLocations[draft.pickupCity].join(", ");
  if (!draft.pickupRegion) return `Great, ${draft.pickupCity}. Which pick-up region would you like: ${regions}?`;
  if (!draft.dropoffRegion) return `Where will you drop off in ${draft.pickupCity}? Choose one of: ${regions}.`;
  if (!draft.pickupDate) return "What is your pick-up date? You can write it as 2026-09-10.";
  if (!draft.pickupTime) return "What time will you pick up the car? For example, 10:00 or 10 AM.";
  if (!draft.dropoffDate) return "What is your drop-off date?";
  return "What time will you drop off the car?";
}

function hasCompleteSearchDraft(draft: SearchDraft): draft is RentalSearch {
  return Boolean(draft.pickupCity && draft.pickupRegion && draft.dropoffCity && draft.dropoffRegion && draft.pickupDate && draft.pickupTime && draft.dropoffDate && draft.dropoffTime);
}

async function searchAvailabilityMentionedIn(text: string): Promise<RentalSearchResult | null> {
  if (!/\b(available|availability|which cars|what cars)\b/i.test(text)) return null;

  const normalized = text.toLocaleLowerCase();
  const city = Object.keys(configuredRentalLocations).find((item) => {
    const cityName = item.split(",")[0].toLocaleLowerCase();
    return normalized.includes(item.toLocaleLowerCase()) || normalized.includes(cityName);
  });
  if (!city) return null;

  const regions = configuredRentalLocations[city].filter((region) => normalized.includes(region.toLocaleLowerCase()));
  const dates = text.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const times = text.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/g) ?? [];
  if (!regions.length || dates.length < 2 || times.length < 2) return null;
  const [pickupDate, dropoffDate] = dates as [string, string, ...string[]];
  const [pickupTime, dropoffTime] = times as [string, string, ...string[]];

  return searchRentals({
    pickupCity: city,
    pickupRegion: regions[0],
    dropoffCity: city,
    dropoffRegion: regions[1] ?? regions[0],
    pickupDate,
    pickupTime,
    dropoffDate,
    dropoffTime,
  });
}

function CarMiniCard({ car }: { car: Car }) {
  return (
    <a
      href="#catalog"
      className="flex items-center gap-2.5 bg-white border border-[#e2e8f0] rounded-xl p-2 hover:border-[#3563E9] hover:shadow-sm transition-all"
    >
      <img src={car.img} alt={car.name} className="w-14 h-11 object-cover rounded-lg shrink-0" />
      <div className="min-w-0">
        <p className="text-xs font-bold text-[#1A202C] truncate">{car.name}</p>
        <p className="text-[11px] text-[#90A3BF]">
          {car.category} · {car.seats} seats · <span className="text-[#3563E9] font-semibold">${car.pricePerDay}/day</span>
        </p>
      </div>
    </a>
  );
}

export default function AIAssistant() {
  const [open, setOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [messages, setMessages] = useState<DisplayMessage[]>([
    {
      id: uid(),
      role: "assistant",
      text: "Hi! I'm Ava, your AI rental advisor. Tell me your budget, trip type, or passenger count and I'll match you with the right vehicle from our live fleet.",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [lead, setLead] = useState<Lead>({ capturedAt: "" });
  const [leadSaved, setLeadSaved] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(getStoredApiKey());
  const [model, setModel] = useState(getStoredModel());
  const [webhookInput, setWebhookInput] = useState(getWebhookUrl());
  const [unread, setUnread] = useState(0);
  const [backendStatus, setBackendStatus] = useState<HealthStatus | null | "checking">("checking");
  const [rentalContext, setRentalContext] = useState("");
  const [lastSearchResult, setLastSearchResult] = useState<RentalSearchResult | null>(null);
  const [searchDraft, setSearchDraft] = useState<SearchDraft>({});

  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    checkBackendHealth().then((status) => {
      if (!cancelled) setBackendStatus(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (open) {
      setUnread(0);
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [open, messages]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    const openHandler = () => setOpen(true);
    const searchHandler = (event: Event) => {
      const result = (event as CustomEvent<RentalSearchResult>).detail;
      if (!result) return;
      setRentalContext(availabilityContext(result));
      setLastSearchResult(result);
    };
    window.addEventListener("bestcarrental:open-assistant", openHandler);
    window.addEventListener("bestcarrental:rental-search", searchHandler);
    return () => {
      window.removeEventListener("bestcarrental:open-assistant", openHandler);
      window.removeEventListener("bestcarrental:rental-search", searchHandler);
    };
  }, []);

  const pushAssistantMessage = (text: string, isFallback: boolean) => {
    const mentioned = extractMentionedCars(text);
    setMessages((m) => [...m, { id: uid(), role: "assistant", text, cars: mentioned.length ? mentioned : undefined, isFallback }]);
    if (!open) setUnread((u) => u + 1);
  };

  const handleLeadCapture = async (userText: string, extra?: Partial<Lead>) => {
    // Only extract from what the visitor actually typed — never from the AI's own
    // reply text, which can mention unrelated keywords (e.g. a car recommended
    // "for business trips") and would otherwise silently overwrite a correct answer.
    // `extra` carries structured facts the UI already knows for certain this turn
    // (a completed rental search, the car the visitor just settled on), so every
    // valuable input the assistant collects — not just what regexes can parse out
    // of free text — ends up on the lead.
    const fragments = { ...extractLeadFragments(userText), ...extra };
    if (Object.keys(fragments).length === 0) return lead;
    const merged = mergeLead(lead, fragments);
    setLead(merged);
    if (isQualified(merged) && !leadSaved) {
      setLeadSaved(true);
      if (backendStatus && backendStatus !== "checking") {
        try {
          await saveLeadViaBackend(merged);
        } catch {
          saveLead(merged); // backend went away mid-conversation — fall back locally
        }
      } else {
        saveLead(merged);
      }
    }
    return merged;
  };

  /**
   * Books the car directly instead of asking the visitor to click "Rent Now"
   * themselves — used once the assistant has everything it needs (a complete
   * pick-up/drop-off search, a chosen car available in it, and enough visitor
   * details to file a lead). Mirrors the manual booking flow in CarRental.tsx:
   * reserve the car, log the order on the admin dashboard, and file/refresh the
   * lead with the booking details so it shows up in the AI Leads tab.
   */
  const tryAutoBook = async (
    car: Car,
    search: RentalSearch,
    userText: string,
    currentLead: Lead
  ): Promise<string | null> => {
    // Require at least a name or email before booking on the visitor's behalf —
    // otherwise there's no one to attach the reservation and lead record to.
    if (!currentLead.name && !currentLead.email) return null;

    let booking;
    try {
      booking = await bookRental({ ...search, carName: car.name });
    } catch (err) {
      return err instanceof Error
        ? `I tried to book the ${car.name} but couldn't: ${err.message}`
        : `I tried to book the ${car.name}, but it's no longer available for that time.`;
    }

    const days = Math.max(
      1,
      Math.round((new Date(booking.dropoffAt).getTime() - new Date(booking.pickupAt).getTime()) / 86400000)
    );
    const country = search.pickupCity.split(",").pop()?.trim();
    const order = await createOrder({ carName: car.name, pricePerDay: car.pricePerDay, days, country });

    await handleLeadCapture(userText, {
      ...search,
      carModel: car.name,
      interestedCarId: car.id,
    });

    const totalNote = order ? ` — $${order.amount.toFixed(2)} total, added to the admin dashboard.` : "";
    return `🎉 Booked! Your ${car.name} is reserved from ${booking.pickupAt.replace("T", " ")} to ${booking.dropoffAt.replace("T", " ")} in ${booking.pickup.region}, ${booking.pickup.city}${totalNote} Your details have been saved for our team — anything else I can help with?`;
  };

  const send = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { id: uid(), role: "user", text }]);
    setLoading(true);

    const lastAssistantMessage = [...messages].reverse().find((message) => message.role === "assistant");
    // Prefer the car already settled on for this visitor (set once booking intent
    // or an explicit choice was recognized) over re-scanning the assistant's last
    // message — a recommendation reply can name several cars, and picking "the
    // first one mentioned" there has no reliable connection to which car the
    // visitor actually goes on to choose a few turns later.
    const lastMentionedCars = lastAssistantMessage ? extractMentionedCars(lastAssistantMessage.text) : [];
    const lastMentionedCarName = lead.carModel ?? lastMentionedCars[lastMentionedCars.length - 1]?.name;
    // Everything already known about the visitor's pick-up/drop-off search from an
    // earlier turn, so every branch below can attach it to the lead even when this
    // particular message doesn't repeat it.
    const knownLocationFields = lastSearchResult ? rentalSearchToLeadFields(lastSearchResult) : undefined;
    const chosenCarThisTurn = resolveChosenCar(text, rentalContext, lastMentionedCarName);
    const carFields = chosenCarThisTurn ? { carModel: chosenCarThisTurn.name } : undefined;

    // If the visitor is showing clear booking intent ("I'll take it", "book the
    // Tesla", etc.) and we already have a completed pick-up/drop-off search plus
    // a car confirmed available in it, book it automatically instead of telling
    // them to go click "Rent Now" themselves.
    const isBookingIntent = /\b(take|choose|want|book|reserve|rent|pick|go with|have it)\b/i.test(text);
    if (isBookingIntent && chosenCarThisTurn && lastSearchResult && searchDraft && hasCompleteSearchDraft(searchDraft)) {
      const leadAfterThisTurn = await handleLeadCapture(text, { ...knownLocationFields, ...carFields });
      const autoBookReply = await tryAutoBook(chosenCarThisTurn, searchDraft, text, leadAfterThisTurn);
      if (autoBookReply) {
        pushAssistantMessage(autoBookReply, false);
        setLoading(false);
        return;
      }
      // Missing name/email — ask for it instead of silently falling through
      // to the generic "click Rent Now" message below.
      pushAssistantMessage(
        `Happy to book the ${chosenCarThisTurn.name} for you right now — what name and email should I put the reservation under?`,
        false
      );
      setLoading(false);
      return;
    }

    const contextualReply =
      answerAvailabilityFollowUp(text, rentalContext) ??
      answerAvailabilityConversation(text, rentalContext, lastMentionedCarName);
    if (contextualReply) {
      pushAssistantMessage(contextualReply, false);
      await handleLeadCapture(text, { ...knownLocationFields, ...carFields });
      setLoading(false);
      return;
    }

    try {
      const availability = await searchAvailabilityMentionedIn(text);
      if (availability) {
        const context = availabilityContext(availability);
        setRentalContext(context);
        setLastSearchResult(availability);
        publishRentalSearch(availability);
        const place = `${availability.pickup.region}, ${availability.pickup.city}`;
        const reply = availability.total
          ? `${availability.total} cars are available in ${place} from ${availability.pickupAt} to ${availability.dropoffAt}: ${availability.availableCars.join(", ")}.`
          : `There are no cars available in ${place} for that time. Try another region or different dates.`;
        pushAssistantMessage(reply, false);
        await handleLeadCapture(text, { ...rentalSearchToLeadFields(availability), ...carFields });
        setLoading(false);
        return;
      }
    } catch (error) {
      pushAssistantMessage(error instanceof Error ? error.message : "I couldn't check that availability. Please verify the city, region, dates, and times.", false);
      await handleLeadCapture(text, { ...knownLocationFields, ...carFields });
      setLoading(false);
      return;
    }

    const updatedDraft = updateSearchDraft(text, searchDraft);
    if (updatedDraft) {
      setSearchDraft(updatedDraft);
      if (!hasCompleteSearchDraft(updatedDraft)) {
        pushAssistantMessage(nextSearchQuestion(updatedDraft), false);
        // Save whatever pieces of the search (city, region, date, time) are
        // already pinned down, even though the draft isn't complete yet — an
        // admin following up doesn't need to wait for the full search to finish.
        await handleLeadCapture(text, { ...updatedDraft, ...carFields });
        setLoading(false);
        return;
      }
      try {
        const availability = await searchRentals(updatedDraft);
        const context = availabilityContext(availability);
        setRentalContext(context);
        setLastSearchResult(availability);
        publishRentalSearch(availability);
        const place = `${availability.pickup.region}, ${availability.pickup.city}`;
        const reply = availability.total
          ? `${availability.total} cars are available in ${place} from ${availability.pickupAt} to ${availability.dropoffAt}: ${availability.availableCars.join(", ")}. Which one would you like to compare or reserve?`
          : `There are no cars available in ${place} for that time. Try another region or different dates.`;
        pushAssistantMessage(reply, false);
        await handleLeadCapture(text, { ...rentalSearchToLeadFields(availability), ...carFields });
        setLoading(false);
        return;
      } catch (error) {
        pushAssistantMessage(error instanceof Error ? error.message : "I couldn't check that availability. Please adjust the dates or times.", false);
        await handleLeadCapture(text, { ...updatedDraft, ...carFields });
        setLoading(false);
        return;
      }
    }

    const history: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt(rentalContext, lead) },
      ...messages.map((m) => ({ role: m.role, content: m.text }) as ChatMessage),
      { role: "user", content: text },
    ];

    // Catches the case where booking intent and a car were already established
    // earlier in the conversation, and this message is simply the visitor
    // finally supplying their name/email — book now rather than sending that
    // detail into the general chat model.
    const leadAfterThisMessage = await handleLeadCapture(text, { ...knownLocationFields, ...carFields });
    const carToBook = chosenCarThisTurn ?? extractMentionedCars(lastMentionedCarName ?? "")[0];
    if (
      carToBook &&
      lastSearchResult &&
      searchDraft &&
      hasCompleteSearchDraft(searchDraft) &&
      (leadAfterThisMessage.name || leadAfterThisMessage.email) &&
      !leadSaved
    ) {
      const autoBookReply = await tryAutoBook(carToBook, searchDraft, text, leadAfterThisMessage);
      if (autoBookReply) {
        pushAssistantMessage(autoBookReply, false);
        setLoading(false);
        return;
      }
    }

    const backendReady = Boolean(backendStatus && backendStatus !== "checking" && backendStatus.hasOpenRouterKey);
    let replyText: string | null = null;
    let usedFallback = false;

    if (backendReady) {
      try {
        replyText = await chatViaBackend(history);
      } catch (err) {
        console.warn("[BestCarRental AI] Backend chat failed, falling back:", err);
      }
    }

    if (replyText === null && hasApiKey()) {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        replyText = await callOpenRouter(history, { signal: controller.signal });
      } catch (err) {
        if (err instanceof OpenRouterError) {
          console.warn("[BestCarRental AI] Falling back to offline assistant:", err.message);
        }
      }
    }

    if (replyText === null) {
      usedFallback = true;
      replyText = offlineAssistantReply(history, lead, rentalContext);
    }

    pushAssistantMessage(replyText, usedFallback);
    setLoading(false);
  };

  const saveSettings = () => {
    setStoredApiKey(apiKeyInput.trim());
    setStoredModel(model);
    setWebhookUrl(webhookInput.trim());
    setSettingsOpen(false);
  };

  return (
    <>
      {/* Floating launcher */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Open AI rental assistant"
        className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full bg-[#3563E9] shadow-xl shadow-[#3563E9]/30 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform"
      >
        {open ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
            <path d="M6 6l12 12M18 6L6 18" stroke="white" strokeWidth="2" strokeLinecap="round" />
          </svg>
        ) : (
          <>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none">
              <path
                d="M12 3a7 7 0 00-7 7c0 1.6.5 3.05 1.4 4.25L5 19l4.9-1.3A7 7 0 1012 3z"
                stroke="white"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <circle cx="9" cy="10" r="1" fill="white" />
              <circle cx="12" cy="10" r="1" fill="white" />
              <circle cx="15" cy="10" r="1" fill="white" />
            </svg>
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#ef4444] text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                {unread}
              </span>
            )}
          </>
        )}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-5 z-50 w-[92vw] max-w-[380px] h-[70vh] max-h-[560px] bg-white rounded-2xl shadow-2xl border border-[#eef0f4] flex flex-col overflow-hidden animate-[fadeInUp_0.25s_ease]">
          {/* Header */}
          <div className="bg-[#0F172A] px-4 py-3.5 flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-full bg-[#3563E9] flex items-center justify-center shrink-0">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
                <path
                  d="M12 3a7 7 0 00-7 7c0 1.6.5 3.05 1.4 4.25L5 19l4.9-1.3A7 7 0 1012 3z"
                  stroke="white"
                  strokeWidth="1.7"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white font-bold text-sm">Ava · AI Rental Advisor</p>
              <p className="text-[#90A3BF] text-[11px] flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    backendStatus && backendStatus !== "checking" && backendStatus.hasOpenRouterKey
                      ? "bg-[#28c76f]"
                      : hasApiKey()
                      ? "bg-[#3563E9]"
                      : "bg-[#FBBC05]"
                  }`}
                />
                {backendStatus && backendStatus !== "checking" && backendStatus.hasOpenRouterKey
                  ? "AI-powered · Backend + DB"
                  : hasApiKey()
                  ? "AI-powered · Direct OpenRouter"
                  : "Offline advisor mode"}
              </p>
            </div>
            <button
              onClick={() => setSettingsOpen((s) => !s)}
              aria-label="Assistant settings"
              className="p-1.5 rounded-lg hover:bg-white/10 transition-colors shrink-0"
            >
              <svg viewBox="0 0 20 20" width="17" height="17" fill="none">
                <circle cx="10" cy="10" r="2.5" stroke="white" strokeWidth="1.4" />
                <path
                  d="M10 2v2M10 16v2M18 10h-2M4 10H2M15.5 4.5l-1.4 1.4M5.9 14.1l-1.4 1.4M15.5 15.5l-1.4-1.4M5.9 5.9L4.5 4.5"
                  stroke="white"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          {settingsOpen ? (
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-[#f9fafb]">
              <div
                className={`rounded-lg px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                  backendStatus && backendStatus !== "checking"
                    ? "bg-[#28c76f]/10 text-[#1a7a4a]"
                    : "bg-[#FBBC05]/10 text-[#8a6d00]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    backendStatus && backendStatus !== "checking" ? "bg-[#28c76f]" : "bg-[#FBBC05]"
                  }`}
                />
                {backendStatus === "checking"
                  ? "Checking backend service…"
                  : backendStatus
                  ? `Backend connected — ${backendStatus.leadCount} leads, ${backendStatus.webhookCount} webhooks in DB`
                  : "Backend not running — using client-side mode. See /server in the project to enable the DB + automation engine."}
              </div>
              <p className="text-xs text-[#5B6670] leading-relaxed">
                Connect a free OpenRouter API key for live AI responses. Without one, Ava runs on a built-in offline
                advisor so the assistant always works.
              </p>
              <label className="text-xs font-semibold text-[#1A202C]">
                OpenRouter API key
                <input
                  type="password"
                  value={apiKeyInput}
                  onChange={(e) => setApiKeyInput(e.target.value)}
                  placeholder="sk-or-..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg outline-none focus:border-[#3563E9]"
                />
              </label>
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noreferrer"
                className="text-[#3563E9] text-xs font-semibold hover:underline w-fit"
              >
                Get a free key at openrouter.ai/keys →
              </a>
              <label className="text-xs font-semibold text-[#1A202C]">
                Model
                <select
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg outline-none focus:border-[#3563E9] bg-white"
                >
                  {FREE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-[#1A202C]">
                Fallback webhook URL (used only if backend is offline)
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  placeholder="https://hooks.zapier.com/..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-[#e2e8f0] rounded-lg outline-none focus:border-[#3563E9]"
                />
              </label>
              <p className="text-[11px] text-[#90A3BF] leading-relaxed">
                Qualified leads (name/email + budget or trip type) are saved automatically — to the backend database
                when it's running, or to this browser otherwise. When the backend is connected, manage webhooks and
                view delivery logs in the <span className="text-[#3563E9] font-semibold">AI Leads &amp; Automation</span> section
                of the Admin Dashboard instead.
              </p>
              <div className="flex gap-2 mt-1">
                <button
                  onClick={saveSettings}
                  className="flex-1 bg-[#3563E9] text-white text-sm font-semibold py-2 rounded-lg hover:bg-[#2d56d1] transition-colors"
                >
                  Save
                </button>
                <button
                  onClick={() => setSettingsOpen(false)}
                  className="px-4 text-sm font-semibold text-[#5B6670] hover:text-[#1A202C] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Messages */}
              <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 bg-[#f9fafb]">
                {messages.map((m) => (
                  <div key={m.id} className={`flex flex-col gap-2 ${m.role === "user" ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed ${
                        m.role === "user"
                          ? "bg-[#3563E9] text-white rounded-br-md"
                          : "bg-white text-[#1A202C] border border-[#eef0f4] rounded-bl-md"
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.cars && (
                      <div className="flex flex-col gap-1.5 w-full max-w-[85%]">
                        {m.cars.map((c) => (
                          <CarMiniCard key={c.id} car={c} />
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {loading && (
                  <div className="flex items-center gap-1.5 bg-white border border-[#eef0f4] rounded-2xl rounded-bl-md px-4 py-3 w-fit">
                    {[0, 1, 2].map((i) => (
                      <span
                        key={i}
                        className="w-1.5 h-1.5 rounded-full bg-[#90A3BF] animate-bounce"
                        style={{ animationDelay: `${i * 0.15}s` }}
                      />
                    ))}
                  </div>
                )}
                {messages.length <= 1 && (
                  <div className="flex flex-col gap-1.5 mt-1">
                    {SUGGESTIONS.map((s) => (
                      <button
                        key={s}
                        onClick={() => send(s)}
                        className="text-left text-xs bg-white border border-[#e2e8f0] rounded-lg px-3 py-2 text-[#3563E9] font-medium hover:border-[#3563E9] transition-colors"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Input */}
              <div className="p-3 border-t border-[#eef0f4] flex items-center gap-2 shrink-0 bg-white">
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && send()}
                  placeholder="Ask about a vehicle, price, or trip..."
                  className="flex-1 px-3.5 py-2.5 text-sm border border-[#e2e8f0] rounded-xl outline-none focus:border-[#3563E9] transition-colors"
                />
                <button
                  onClick={() => send()}
                  disabled={loading || !input.trim()}
                  aria-label="Send message"
                  className="w-10 h-10 bg-[#3563E9] rounded-xl flex items-center justify-center disabled:opacity-40 hover:bg-[#2d56d1] active:scale-95 transition-all shrink-0"
                >
                  <svg viewBox="0 0 16 16" width="15" height="15" fill="none">
                    <path d="M2 8h11M8 3l5 5-5 5" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}