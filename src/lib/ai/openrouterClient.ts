// Thin client for OpenRouter's chat-completions API (https://openrouter.ai).
// OpenRouter offers a set of genuinely free models (suffixed ":free") that work
// with a free account API key, so this feature costs nothing to run.
//
// The key is supplied by the person using the app (Settings panel in the widget)
// and is only ever stored in localStorage + sent directly from the browser to
// OpenRouter over HTTPS — it never touches any server of ours.

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export const FREE_MODELS = [
  { id: "meta-llama/llama-3.3-70b-instruct:free", label: "Llama 3.3 70B (free)" },
  { id: "google/gemini-2.0-flash-exp:free", label: "Gemini 2.0 Flash (free)" },
  { id: "mistralai/mistral-7b-instruct:free", label: "Mistral 7B (free)" },
  { id: "qwen/qwen-2.5-72b-instruct:free", label: "Qwen 2.5 72B (free)" },
];

const STORAGE_KEY_API = "bestcarrental_openrouter_key";
const STORAGE_KEY_MODEL = "bestcarrental_openrouter_model";
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export function getStoredApiKey(): string {
  try {
    const envKey = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_OPENROUTER_API_KEY;
    return localStorage.getItem(STORAGE_KEY_API) || envKey || "";
  } catch {
    return "";
  }
}

export function setStoredApiKey(key: string) {
  try {
    if (key) localStorage.setItem(STORAGE_KEY_API, key);
    else localStorage.removeItem(STORAGE_KEY_API);
  } catch {
    /* ignore storage errors (private browsing, etc.) */
  }
}

export function getStoredModel(): string {
  try {
    return localStorage.getItem(STORAGE_KEY_MODEL) || FREE_MODELS[0].id;
  } catch {
    return FREE_MODELS[0].id;
  }
}

export function setStoredModel(model: string) {
  try {
    localStorage.setItem(STORAGE_KEY_MODEL, model);
  } catch {
    /* ignore */
  }
}

export function hasApiKey(): boolean {
  return getStoredApiKey().trim().length > 0;
}

export class OpenRouterError extends Error {}

/**
 * Calls OpenRouter's chat completions endpoint. Throws OpenRouterError with a
 * human-readable message on failure so the UI can gracefully fall back to the
 * offline rule-based assistant (see assistantEngine.ts).
 */
export async function callOpenRouter(messages: ChatMessage[], opts?: { signal?: AbortSignal }): Promise<string> {
  const apiKey = getStoredApiKey();
  if (!apiKey) throw new OpenRouterError("No API key configured");

  const model = getStoredModel();

  const res = await fetch(ENDPOINT, {
    method: "POST",
    signal: opts?.signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      // OpenRouter uses these for its free public leaderboard attribution; harmless to include.
      "HTTP-Referer": typeof window !== "undefined" ? window.location.origin : "https://bestcarrental.app",
      "X-Title": "BestCarRental Assistant",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.6,
      max_tokens: 500,
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    if (res.status === 401) throw new OpenRouterError("Invalid API key. Check your OpenRouter key in Settings.");
    if (res.status === 429) throw new OpenRouterError("Rate limit reached on the free tier. Try again shortly.");
    throw new OpenRouterError(`OpenRouter request failed (${res.status}): ${body.slice(0, 160)}`);
  }

  const data = await res.json();
  const content: string | undefined = data?.choices?.[0]?.message?.content;
  if (!content) throw new OpenRouterError("Empty response from model");
  return content.trim();
}
