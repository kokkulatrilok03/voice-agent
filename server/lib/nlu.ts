import { normalizeDateToken } from "./time.ts";
import type { IntentName, ParsedRequest } from "../types.ts";

const doctorHints: Record<string, string> = {
  mehta: "dr-mehta",
  iyer: "dr-iyer",
  ramachandran: "dr-ramachandran"
};

export function parseUtterance(utterance: string): ParsedRequest {
  const lower = utterance.toLowerCase();
  const intent = detectIntent(lower);
  const doctorHint = Object.entries(doctorHints).find(([key]) => lower.includes(key))?.[1];

  const isoDateMatch = lower.match(/\b(2026-\d{2}-\d{2}|today|tomorrow)\b/);
  const isoDate = isoDateMatch ? normalizeDateToken(isoDateMatch[1]) : undefined;

  const timeWindow = lower.includes("morning") || lower.includes("subah") || lower.includes("kaalai")
    ? "morning"
    : lower.includes("afternoon") || lower.includes("dopahar")
      ? "afternoon"
      : lower.includes("evening") || lower.includes("shaam") || lower.includes("maalai")
        ? "evening"
        : undefined;

  const timeText = lower.match(/\b(\d{1,2})(?::(\d{2}))?\s?(am|pm)?\b/)?.[0];
  const wantsNextAvailable = lower.includes("next available") || lower.includes("earliest") || lower.includes("jaldi") || lower.includes("seekiram");

  return { intent, doctorHint, isoDate, timeText, timeWindow, wantsNextAvailable };
}

function detectIntent(lower: string): IntentName {
  if (includesAny(lower, ["yes", "confirm", "haan", "ok", "sure", "ஆம்"])) {
    return "confirm";
  }
  if (includesAny(lower, ["no", "reject", "nahin", "vendam", "வேண்டாம்"])) {
    return "reject";
  }
  if (
    includesAny(lower, [
      "reschedule",
      "move",
      "change",
      "badal",
      "maatru",
      "रीशेड्यूल",
      "रिशेड्यूल",
      "शिफ्ट",
      "बदल",
      "மாற்று",
      "மாத்து",
      "shift"
    ])
  ) {
    return "reschedule";
  }
  if (
    includesAny(lower, [
      "cancel",
      "drop",
      "radd",
      "ரத்து",
      "cancel pann",
      "कैंसल",
      "कैंसिल",
      "कॅन्सल",
      "कॅन्सिल",
      "cancel karo",
      "cancellation",
      "ரத்து பண்ணு",
      "கேன்சல்"
    ])
  ) {
    return "cancel";
  }
  if (
    includesAny(lower, [
      "book",
      "schedule",
      "appointment",
      "slot",
      "buk",
      "பதிவு",
      "बुक",
      "बुकिंग",
      "अपॉइंटमेंट",
      "स्लॉट",
      "ஷெட்யூல்",
      "அப்பாயின்ட்மெண்ட்",
      "slot venum"
    ])
  ) {
    return "book";
  }
  if (includesAny(lower, ["what", "status", "upcoming"])) {
    return "status";
  }
  return "fallback";
}

function includesAny(text: string, tokens: string[]): boolean {
  return tokens.some((token) => {
    if (/^[a-z]+$/i.test(token)) {
      return new RegExp(`\\b${escapeRegex(token)}\\b`, "i").test(text);
    }
    return text.includes(token);
  });
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
