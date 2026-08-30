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
  extractLeadFragments,
  extractMentionedCars,
  offlineAssistantReply,
  type Car,
  type Lead,
} from "../lib/ai/assistantEngine";
import { getWebhookUrl, isQualified, mergeLead, saveLead, setWebhookUrl } from "../lib/ai/leadStore";
import { checkBackendHealth, chatViaBackend, saveLeadViaBackend, type HealthStatus } from "../lib/ai/backendClient";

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
];

function uid() {
  return Math.random().toString(36).slice(2);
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
    window.addEventListener("bestcarrental:open-assistant", openHandler);
    return () => window.removeEventListener("bestcarrental:open-assistant", openHandler);
  }, []);

  const pushAssistantMessage = (text: string, isFallback: boolean) => {
    const mentioned = extractMentionedCars(text);
    setMessages((m) => [...m, { id: uid(), role: "assistant", text, cars: mentioned.length ? mentioned : undefined, isFallback }]);
    if (!open) setUnread((u) => u + 1);
  };

  const handleLeadCapture = async (userText: string) => {
    // Only extract from what the visitor actually typed — never from the AI's own
    // reply text, which can mention unrelated keywords (e.g. a car recommended
    // "for business trips") and would otherwise silently overwrite a correct answer.
    const fragments = extractLeadFragments(userText);
    if (Object.keys(fragments).length === 0) return;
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
  };

  const send = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { id: uid(), role: "user", text }]);
    setLoading(true);

    const history: ChatMessage[] = [
      { role: "system", content: buildSystemPrompt() },
      ...messages.map((m) => ({ role: m.role, content: m.text }) as ChatMessage),
      { role: "user", content: text },
    ];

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
      replyText = offlineAssistantReply(history, lead);
    }

    pushAssistantMessage(replyText, usedFallback);
    await handleLeadCapture(text);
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
